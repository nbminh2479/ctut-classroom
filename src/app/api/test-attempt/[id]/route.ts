import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// POST - Tạo hoặc cập nhật test attempt
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: testId } = await params
    const body = await request.json()
    const { 
      studentId, 
      studentName, 
      answers, 
      startTime, 
      endTime, 
      status,
      isRegistered = false,
      registeredUserId = null,
      ipAddress = 'unknown',
      userAgent = 'unknown'
    } = body

    // *** GIẢI PHÁP MỚI: DEVICE FINGERPRINT KHÔNG PHỤ THUỘC IP ***
    // Lấy device fingerprint từ client request
    const clientFingerprint = body.deviceFingerprint || ''
    const requestUserAgent = request.headers.get('User-Agent') || userAgent || ''
    const requestIP = request.headers.get('X-Forwarded-For') || 
                     request.headers.get('X-Real-IP') || 
                     'unknown'
    
    // Ưu tiên client fingerprint (browser-based) thay vì IP-based
    const deviceFingerprint = clientFingerprint || `${requestIP}_${requestUserAgent.substring(0, 100)}`

    console.log('📱 Device identification (POST):')
    console.log('- Client fingerprint:', clientFingerprint ? clientFingerprint.substring(0, 20) + '...' : 'none')
    console.log('- IP:', requestIP)
    console.log('- Final fingerprint:', deviceFingerprint.substring(0, 20) + '...')

    if (!ObjectId.isValid(testId)) {
      return NextResponse.json(
        { message: 'ID bài kiểm tra không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testAttemptsCollection = db.collection('testAttempt')
    const testsCollection = db.collection('test')

    // Kiểm tra bài kiểm tra có tồn tại không
    const test = await testsCollection.findOne({ _id: new ObjectId(testId) })
    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    // *** FIX: Kiểm tra xem đã có attempt in-progress chưa trước khi tạo mới ***
    const existingInProgressAttempt = await testAttemptsCollection.findOne({
      testId: testId,
      deviceFingerprint: deviceFingerprint,
      status: 'in-progress'
    })

    // Nếu đã có attempt in-progress, trả về attempt đó thay vì tạo mới
    if (existingInProgressAttempt && status === 'in-progress') {
      console.log('♻️ Found existing in-progress attempt, reusing:', existingInProgressAttempt._id)
      return NextResponse.json({
        message: 'Attempt đã tồn tại',
        attemptId: existingInProgressAttempt._id,
        isExisting: true
      })
    }

    // Đếm số lần làm bài đã hoàn thành theo device fingerprint
    const completedAttempts = await testAttemptsCollection.countDocuments({
      testId: testId,
      deviceFingerprint: deviceFingerprint,
      $or: [
        { status: 'completed' },
        { status: 'time-up' },
        { status: 'terminated-cheating' },
        { isCompleted: true }
      ]
    })

    

    // Kiểm tra số lần làm bài đã hoàn thành (nếu maxAttempts = -1 thì không giới hạn)
    if (test.maxAttempts !== -1 && completedAttempts >= test.maxAttempts) {
     
      return NextResponse.json(
        { message: 'Đã vượt quá số lần làm bài cho phép' },
        { status: 403 }
      )
    }

    // Tính điểm nếu bài làm đã hoàn thành
    let score = 0
    let correctAnswers = 0
    let isSubmitted = false

    // *** FIX: CHỈ CHẤM ĐIỂM KHI CÓ ANSWERS, KHÔNG CHẤM KHI START TEST ***
    if (status === 'completed' && answers && answers.length > 0) {
      // Tính điểm dựa trên câu trả lời với hỗ trợ 3 loại câu hỏi
     answers.forEach((answer: any, index: number) => {
        const question = test.questions.find((q: any) => q._id.toString() === answer.questionId)
        if (question) {
          // *** UPDATED: HỖ TRỢ 3 LOẠI CÂU HỎI (1A, 2A, FORM) ***
          const questionType = question.questionType || question.type || '1A' // Fallback to 1A
          
          console.log(`- Chấm câu ${index + 1}:`, questionType, question.questionText?.substring(0, 50) + '...')
          
          if (questionType === '1A') {
            // Type 1A: Trắc nghiệm 1 đáp án đúng
            const correctAnswer = question.correctAnswer
            if (correctAnswer && answer.selectedAnswer) {
              const normalizedCorrect = String(correctAnswer).trim().toLowerCase()
              const normalizedSelected = String(answer.selectedAnswer).trim().toLowerCase()
              
              console.log(`  + 1A: "${normalizedSelected}" vs "${normalizedCorrect}"`)
              if (normalizedSelected === normalizedCorrect) {
                correctAnswers += 1
                console.log('  ✅ ĐÚNG')
              } else {
                console.log('  ❌ SAI')
              }
            }
          } else if (questionType === '2A') {
            // Type 2A: Trắc nghiệm 2 đáp án đúng
            const correctAnswer1 = question.correctAnswer
            const correctAnswer2 = question.correctAnswer2
            const selectedAnswers = Array.isArray(answer.selectedAnswer) ? answer.selectedAnswer : [answer.selectedAnswer]
            
            console.log(`  + 2A: Selected [${selectedAnswers.join(', ')}] vs Correct ["${correctAnswer1}", "${correctAnswer2}"]`)
            
            if (correctAnswer1 && correctAnswer2 && selectedAnswers.length === 2) {
              const normalizedCorrect1 = String(correctAnswer1).trim().toLowerCase()
              const normalizedCorrect2 = String(correctAnswer2).trim().toLowerCase()
              const normalizedSelected1 = String(selectedAnswers[0]).trim().toLowerCase()
              const normalizedSelected2 = String(selectedAnswers[1]).trim().toLowerCase()
              
              // Kiểm tra cả 2 đáp án đúng (có thể theo thứ tự khác nhau)
              const isCorrect = (
                (normalizedSelected1 === normalizedCorrect1 && normalizedSelected2 === normalizedCorrect2) ||
                (normalizedSelected1 === normalizedCorrect2 && normalizedSelected2 === normalizedCorrect1)
              )
              
              if (isCorrect) {
                correctAnswers += 1
                console.log('  ✅ ĐÚNG (cả 2 đáp án)')
              } else {
                console.log('  ❌ SAI (thiếu hoặc sai đáp án)')
              }
            } else {
              console.log('  ❌ SAI (thiếu dữ liệu hoặc không chọn đủ 2 đáp án)')
            }
          } else if (questionType === 'Form') {
            // Type Form: Điền khuyết
            const correctAnswer = question.correctAnswer
            if (correctAnswer && answer.selectedAnswer) {
              const normalizedCorrect = String(correctAnswer).trim().toLowerCase()
              const normalizedSelected = String(answer.selectedAnswer).trim().toLowerCase()
              
              console.log(`  + Form: "${normalizedSelected}" vs "${normalizedCorrect}"`)
              // Có thể thêm logic fuzzy matching hoặc keyword matching cho form
              if (normalizedSelected === normalizedCorrect) {
                correctAnswers += 1
                console.log('  ✅ ĐÚNG')
              } else {
                console.log('  ❌ SAI')
              }
            }
          } else {
            console.log(`  ⚠️ Unknown question type: ${questionType}`)
          }
        }
      })
      
      // Tính điểm theo thang 10 
      score = Math.round((correctAnswers / test.totalQuestions) * 10 * 10) / 10  // Làm tròn 1 chữ số thập phân
      isSubmitted = true
    }

    const attemptData = {
      _id: new ObjectId(),
      testId: testId,
      studentId: studentId,
      studentName: studentName,
      isRegistered: isRegistered,
      registeredUserId: registeredUserId,
      answers: answers || [],
      score: score,
      startTime: startTime ? new Date(startTime) : new Date(),
      endTime: endTime ? new Date(endTime) : null,
      status: status || 'in-progress',
      attemptNumber: completedAttempts + 1,
      isSubmitted: isSubmitted,
      warningCount: 0,
      violations: [],
      ipAddress: ipAddress,
      userAgent: userAgent,
      deviceFingerprint: deviceFingerprint, // Thêm device fingerprint
      createdAt: new Date(),
      updatedAt: new Date()
    }

    const result = await testAttemptsCollection.insertOne(attemptData)

    console.log('✅ Attempt saved successfully:')
    console.log('- Attempt ID:', result.insertedId)
    return NextResponse.json({
      message: 'Lưu bài làm thành công',
      attemptId: result.insertedId,
      score: score,
      correctAnswers: correctAnswers,
      totalQuestions: test.totalQuestions,
      isSubmitted: isSubmitted
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating test attempt:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lưu bài làm' },
      { status: 500 }
    )
  }
}

// GET - Lấy kết quả bài làm
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: testId } = await params
    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')
    const attemptId = searchParams.get('attemptId')

    if (!ObjectId.isValid(testId)) {
      return NextResponse.json(
        { message: 'ID bài kiểm tra không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testAttemptsCollection = db.collection('testAttempt')

    let filter: any = { testId: testId }

    if (studentId) {
      filter.studentId = studentId
    }

    if (attemptId && ObjectId.isValid(attemptId)) {
      filter._id = new ObjectId(attemptId)
    }

    const attempts = await testAttemptsCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray()

    return NextResponse.json({ attempts }, { status: 200 })

  } catch (error) {
    console.error('Error fetching test attempts:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy kết quả bài làm' },
      { status: 500 }
    )
  }
}

// PUT - Cập nhật test attempt (submit bài làm)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: testId } = await params
    const body = await request.json()
    const { attemptId, answers, endTime, status, deviceFingerprint, shuffledQuestions } = body

    // *** GIẢI PHÁP MỚI: DEVICE FINGERPRINT KHÔNG PHỤ THUỘC IP ***
    // Lấy device fingerprint từ client request
    const clientFingerprint = body.clientDeviceFingerprint || deviceFingerprint || ''
    const requestUserAgent = request.headers.get('User-Agent') || ''
    const requestIP = request.headers.get('X-Forwarded-For') || 
                     request.headers.get('X-Real-IP') || 
                     '::1'
    
    // Ưu tiên client fingerprint (browser-based) thay vì IP-based
    const finalDeviceFingerprint = clientFingerprint || `${requestIP}_${requestUserAgent.substring(0, 100)}`

   
    if (!ObjectId.isValid(testId) || !ObjectId.isValid(attemptId)) {
      return NextResponse.json(
        { message: 'ID không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testAttemptsCollection = db.collection('testAttempt')
    const testsCollection = db.collection('test')

    // Lấy thông tin bài kiểm tra để tính điểm
    const test = await testsCollection.findOne({ _id: new ObjectId(testId) })
    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    // Tính điểm
    let score = 0
    let correctAnswers = 0
    if (answers && answers.length > 0) {
      // *** FIX: SỬ DỤNG SHUFFLED QUESTIONS NẾU CÓ, FALLBACK VỀ TEST.QUESTIONS ***
      const questionsToUse = shuffledQuestions && shuffledQuestions.length > 0 ? shuffledQuestions : test.questions
      console.log('- Sử dụng questions từ:', shuffledQuestions && shuffledQuestions.length > 0 ? 'shuffled (client)' : 'test gốc')
      
      answers.forEach((answer: any, index: number) => {
        const question = questionsToUse.find((q: any) => q._id.toString() === answer.questionId)
        if (question) {
          // *** UPDATED: HỖ TRỢ 3 LOẠI CÂU HỎI (1A, 2A, FORM) ***
          const questionType = question.questionType || question.type || '1A' // Fallback to 1A
          
          console.log(`- Chấm câu ${index + 1}:`, questionType, question.questionText?.substring(0, 50) + '...')
          
          if (questionType === '1A') {
            // Type 1A: Trắc nghiệm 1 đáp án đúng
            const correctAnswer = question.correctAnswer
            if (correctAnswer && answer.selectedAnswer) {
              const normalizedCorrect = String(correctAnswer).trim().toLowerCase()
              const normalizedSelected = String(answer.selectedAnswer).trim().toLowerCase()
              
              console.log(`  + 1A: "${normalizedSelected}" vs "${normalizedCorrect}"`)
              if (normalizedSelected === normalizedCorrect) {
                correctAnswers += 1
                console.log('  ✅ ĐÚNG')
              } else {
                console.log('  ❌ SAI')
              }
            }
          } else if (questionType === '2A') {
            // Type 2A: Trắc nghiệm 2 đáp án đúng
            const correctAnswer1 = question.correctAnswer
            const correctAnswer2 = question.correctAnswer2
            const selectedAnswers = Array.isArray(answer.selectedAnswer) ? answer.selectedAnswer : [answer.selectedAnswer]
            
            console.log(`  + 2A: Selected [${selectedAnswers.join(', ')}] vs Correct ["${correctAnswer1}", "${correctAnswer2}"]`)
            
            if (correctAnswer1 && correctAnswer2 && selectedAnswers.length === 2) {
              const normalizedCorrect1 = String(correctAnswer1).trim().toLowerCase()
              const normalizedCorrect2 = String(correctAnswer2).trim().toLowerCase()
              const normalizedSelected1 = String(selectedAnswers[0]).trim().toLowerCase()
              const normalizedSelected2 = String(selectedAnswers[1]).trim().toLowerCase()
              
              // Kiểm tra cả 2 đáp án đúng (có thể theo thứ tự khác nhau)
              const isCorrect = (
                (normalizedSelected1 === normalizedCorrect1 && normalizedSelected2 === normalizedCorrect2) ||
                (normalizedSelected1 === normalizedCorrect2 && normalizedSelected2 === normalizedCorrect1)
              )
              
              if (isCorrect) {
                correctAnswers += 1
                console.log('  ✅ ĐÚNG (cả 2 đáp án)')
              } else {
                console.log('  ❌ SAI (thiếu hoặc sai đáp án)')
              }
            } else {
              console.log('  ❌ SAI (thiếu dữ liệu hoặc không chọn đủ 2 đáp án)')
            }
          } else if (questionType === 'Form') {
            // Type Form: Điền khuyết
            const correctAnswer = question.correctAnswer
            if (correctAnswer && answer.selectedAnswer) {
              const normalizedCorrect = String(correctAnswer).trim().toLowerCase()
              const normalizedSelected = String(answer.selectedAnswer).trim().toLowerCase()
              
              console.log(`  + Form: "${normalizedSelected}" vs "${normalizedCorrect}"`)
              // Có thể thêm logic fuzzy matching hoặc keyword matching cho form
              if (normalizedSelected === normalizedCorrect) {
                correctAnswers += 1
                console.log('  ✅ ĐÚNG')
              } else {
                console.log('  ❌ SAI')
              }
            }
          } else {
            console.log(`  ⚠️ Unknown question type: ${questionType}`)
          }
        } else {
          console.log(`❌ Không tìm thấy câu hỏi với ID: ${answer.questionId}`)
        }
      })
      
      score = Math.round((correctAnswers / test.totalQuestions) * 10 * 10) / 10  // Thang điểm 10
    
    }

    const updateData = {
      answers: answers || [],
      score: score,
      endTime: endTime ? new Date(endTime) : new Date(),
      status: status || 'completed',
      isSubmitted: true,
      deviceFingerprint: finalDeviceFingerprint, // Thêm device fingerprint
      updatedAt: new Date()
    }

    const result = await testAttemptsCollection.updateOne(
      { _id: new ObjectId(attemptId), testId: testId },
      { $set: updateData }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài làm' },
        { status: 404 }
      )
    }

    // *** TÍNH ATTEMPT COUNT SAU KHI NỘP BÀI ĐỂ TRẢ VỀ FRONTEND ***
    const currentAttemptCount = await testAttemptsCollection.countDocuments({
      testId: testId,
      deviceFingerprint: finalDeviceFingerprint,
      $or: [
        { status: 'completed' },
        { status: 'time-up' },
        { status: 'terminated-cheating' },
        { isCompleted: true }
      ]
    })

    console.log(`📊 After submit - Attempt count: ${currentAttemptCount}`)

    return NextResponse.json({
      message: 'Nộp bài thành công',
      score: score,
      correctAnswers: correctAnswers,
      totalQuestions: test.totalQuestions,
      questions: test.questions,
      userAnswers: answers,
      attemptCount: currentAttemptCount,  // *** SỐ LẦN ĐÃ HOÀN THÀNH (INCLUDING CURRENT) ***
      currentAttemptNumber: currentAttemptCount  // *** SỐ LẦN ĐÃ HOÀN THÀNH (SAME AS attemptCount) ***
    }, { status: 200 })

  } catch (error) {
    console.error('Error updating test attempt:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi nộp bài' },
      { status: 500 }
    )
  }
}
