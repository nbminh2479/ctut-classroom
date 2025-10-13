// src/app/api/test/[testId]/start/route.ts
// API để bắt đầu bài test với shuffled questions

import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const requestBody = await request.json()
    const { studentId, studentName, testPassword } = requestBody
    const { testId } = await params

    console.log('🚀 Start test API called:', {
      testId,
      studentId,
      studentName,
      testPassword: testPassword ? '[PROVIDED]' : '[EMPTY]',
      timestamp: new Date().toISOString()
    })

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // Debug: Kiểm tra existing sessions cho student này
    const allSessionsForStudent = await db.collection('test_restore').find({
      studentId,
      testId
    }).toArray()
    
    console.log('🔍 Existing sessions for this student:', {
      studentId,
      testId,
      sessionsCount: allSessionsForStudent.length,
      sessions: allSessionsForStudent.map((s: any) => ({
        sessionId: s.sessionId,
        status: s.status,
        createdAt: s.startTime,
        answersCount: Object.keys(s.selectedAnswers || {}).length
      }))
    })
    
    // 1. Lấy thông tin bài test từ collection "test"
    const testConfig = await db.collection('test').findOne({ _id: new ObjectId(testId) })
    if (!testConfig) {
      return NextResponse.json({ 
        error: 'Test not found',
        message: 'Không tìm thấy bài kiểm tra'
      }, { status: 404 })
    }

    console.log('📋 Found test config:', {
      title: testConfig.title,
      totalQuestions: testConfig.totalQuestions,
      duration: testConfig.duration,
      questionsCount: testConfig.questions?.length
    })

    // 1.5. Kiểm tra mật khẩu bài kiểm tra (nếu có password và được cung cấp)
    if (testConfig.password && testConfig.password.trim() !== '') {
      // Nếu test yêu cầu password nhưng chưa được cung cấp
      if (!testPassword || testPassword.trim() === '') {
        return NextResponse.json({ 
          error: 'Password required',
          message: 'Bài kiểm tra yêu cầu mật khẩu',
          requirePassword: true,
          testTitle: testConfig.title || 'Bài kiểm tra'
        }, { status: 401 })
      }
      
      // Kiểm tra mật khẩu có đúng không
      if (testConfig.password !== testPassword) {
        return NextResponse.json({ 
          error: 'Invalid password',
          message: 'Mật khẩu bài kiểm tra không đúng',
          requirePassword: true,
          testTitle: testConfig.title || 'Bài kiểm tra'
        }, { status: 401 })
      }
    }

    // 2. Kiểm tra có session backup không (theo studentId và testId)
    const existingSession = await db.collection('test_restore').findOne({
      studentId,
      testId,
      status: { $in: ['ACTIVE', 'PAUSED'] }
    })

    if (existingSession) {
      console.log('🔄 Found existing session for student:', {
        studentId,
        testId,
        sessionId: existingSession.sessionId,
        questionsCount: existingSession.shuffledQuestions?.length || 0,
        selectedAnswersCount: Object.keys(existingSession.selectedAnswers || {}).length
      })
      
      // Cập nhật thời gian truy cập
      await db.collection('test_restore').updateOne(
        { _id: existingSession._id },
        { 
          $set: { 
            lastAccessTime: new Date(),
            // Cập nhật thông tin student nếu cần
            studentName: studentName || existingSession.studentName
          } 
        }
      )
      
      return NextResponse.json({
        success: true,
        action: 'RESTORE',
        session: {
          ...existingSession,
          shuffledQuestions: existingSession.shuffledQuestions || [],
          selectedAnswers: existingSession.selectedAnswers || {},
          answerOrders: existingSession.answerOrders || [],
          questionImages: existingSession.questionImages || [],
          lastAccessTime: new Date()
        },
        message: `Khôi phục bài làm của "${studentName}" - Đã làm ${Object.keys(existingSession.selectedAnswers || {}).length}/${existingSession.totalQuestions || 0} câu`
      })
    }

    // 3. Tạo session mới - Lấy ngẫu nhiên số lượng câu hỏi theo cấu hình
    console.log('🎲 Creating new session - selecting random questions')
    
    console.log('🔍 Test config debug:', {
      testConfigQuestions: testConfig.questions,
      testConfigQuestionsType: typeof testConfig.questions,
      testConfigQuestionsIsArray: Array.isArray(testConfig.questions),
      testConfigQuestionsLength: testConfig.questions?.length,
      testConfigKeys: Object.keys(testConfig)
    })
    
    const allQuestions = testConfig.questions || []
    const totalQuestionsInTest = testConfig.totalQuestions || allQuestions.length
    
    console.log('📊 Questions analysis:', {
      allQuestionsLength: allQuestions.length,
      totalQuestionsInTest,
      testConfigTotalQuestions: testConfig.totalQuestions,
      firstQuestionKeys: allQuestions[0] ? Object.keys(allQuestions[0]) : [],
      hasValidQuestions: allQuestions.every((q: any) => q != null),
      questionsPreview: allQuestions.slice(0, 2).map((q: any) => ({
        id: q._id,
        question: q.question?.substring(0, 50)
      }))
    })
    
    // Kiểm tra số lượng câu hỏi khả dụng
    if (allQuestions.length === 0) {
      return NextResponse.json({ 
        error: 'No questions available',
        message: 'Bài kiểm tra không có câu hỏi nào'
      }, { status: 400 })
    }

    if (totalQuestionsInTest > allQuestions.length) {
      console.log('⚠️ Requested questions exceed available questions')
      return NextResponse.json({ 
        error: 'Not enough questions',
        message: `Bài kiểm tra yêu cầu ${totalQuestionsInTest} câu nhưng chỉ có ${allQuestions.length} câu khả dụng`
      }, { status: 400 })
    }
    
    // Generate seeds for randomization
    const questionSeed = `${studentId}_${testId}_${Date.now()}`
    const shuffleSeed = `${studentId}_${testId}_shuffle_${Date.now()}`
    
    // Lấy ngẫu nhiên câu hỏi từ pool
    const originalIndices = allQuestions.map((_: any, idx: number) => idx)
    console.log(`🔍 Original indices:`, {
      originalIndices,
      length: originalIndices.length,
      questionSeed,
      allQuestionsType: typeof allQuestions,
      allQuestionsIsArray: Array.isArray(allQuestions),
      sampleQuestion: allQuestions[0] ? Object.keys(allQuestions[0]) : 'NO_QUESTIONS'
    })
    
    const shuffledIndices = shuffleArray(originalIndices, questionSeed)
    console.log(`🔍 Shuffled indices:`, {
      shuffledIndices,
      length: shuffledIndices.length,
      shuffleResult: shuffledIndices.map((idx, i) => ({
        position: i,
        value: idx,
        type: typeof idx,
        isValid: idx !== undefined && idx !== null && typeof idx === 'number'
      }))
    })
    
    // Chọn số lượng câu hỏi theo cấu hình
    const selectedIndices = shuffledIndices.slice(0, totalQuestionsInTest)
    console.log(`🔍 Selection process:`, {
      totalQuestionsInTest,
      shuffledIndicesLength: shuffledIndices.length,
      shuffledIndices,
      selectedIndicesBeforeMap: selectedIndices,
      selectedIndicesLength: selectedIndices.length
    })
    
    const selectedQuestions = selectedIndices
      .map((idx: any) => allQuestions[idx as number])
      .filter(question => question != null) // Loại bỏ undefined/null
    
    console.log(`🔍 Selected questions check:`, {
      selectedIndicesLength: selectedIndices.length,
      selectedQuestionsLength: selectedQuestions.length,
      allQuestionsLength: allQuestions.length,
      firstFewIndices: selectedIndices.slice(0, 3)
    })
    
    // Kiểm tra nếu không đủ câu hỏi hợp lệ
    if (selectedQuestions.length < totalQuestionsInTest) {
      console.log('⚠️ Some questions are invalid, using available valid questions')
    }
    
    // Trộn thứ tự câu hỏi cho học sinh
    const shuffledQuestions = testConfig.randomizeQuestions 
      ? shuffleArray(selectedQuestions, shuffleSeed)
      : selectedQuestions
    
    console.log('🔄 After shuffling:', {
      shuffledQuestionsLength: shuffledQuestions.length,
      randomizeQuestions: testConfig.randomizeQuestions,
      shuffledQuestionsPreview: shuffledQuestions.slice(0, 2).map((q: any) => ({
        id: q._id,
        question: q.question?.substring(0, 30)
      }))
    })
    
    // Xử lý từng câu hỏi để chuẩn bị cho học sinh
    const processedQuestions = shuffledQuestions
      .filter(question => question != null) // Đảm bảo question không null/undefined
      .map((question: any, index: number) => {
        // Convert image từ chuỗi base64 về format hiển thị
        const processedImage = question?.image 
          ? (question.image.startsWith('data:') ? question.image : question.image)
          : null

        return {
          _id: question._id || `temp_${index}`,
          question: question.question || 'Câu hỏi không xác định',
          type: question.type || '1A',
          answers: Array.isArray(question.answer) ? question.answer : [], // Sửa thành 'answers'
          image: processedImage,
          // Không trả về correctAnswer cho học sinh
          index: index,
          // Metadata để tracking
          originalId: question._id,
          difficulty: question.difficulty
        }
      })
    
    console.log(`✅ Final processed questions:`, {
      processedQuestionsLength: processedQuestions.length,
      totalAvailable: allQuestions.length,
      finalQuestions: processedQuestions.map((q: any) => ({
        id: q._id,
        question: q.question?.substring(0, 40),
        answersCount: q.answers?.length
      }))
    })

    // 4. Lưu session vào test_restore để có thể khôi phục
    const sessionData = {
      // *** Thông tin cơ bản ***
      studentId,
      testId,
      sessionId: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      
      // *** Thông tin test ***
      testTitle: testConfig?.title || 'Bài kiểm tra',
      testDuration: testConfig?.duration || 30,
      testMaxAttempts: testConfig?.maxAttempts || 1,
      testPassword: testPassword, // *** Lưu mật khẩu để tự load lại ***
      
      // *** Thông tin học sinh ***
      studentName: studentName || 'Học sinh',
      
      // *** Trạng thái làm bài ***
      status: 'ACTIVE', // ACTIVE, PAUSED, COMPLETED
      isSubmitted: false,
      
      // *** Câu hỏi đã được random và shuffle theo thứ tự cố định ***
      shuffledQuestions: processedQuestions,
      totalQuestions: processedQuestions.length,
      
      // *** Seeds để tái tạo lại nếu cần ***
      questionSeed,
      shuffleSeed,
      
      // *** Thông tin thời gian ***
      startTime: new Date(),
      remainingTime: (testConfig?.duration || 30) * 60, // minutes to seconds
      lastAccessTime: new Date(), // *** Để tính thời gian đã trôi qua ***
      
      // *** Đáp án học sinh đã chọn (real-time) ***
      selectedAnswers: {}, // { questionIndex: selectedAnswer }
      
      // *** Thứ tự câu hỏi và đáp án cố định ***
      questionOrder: processedQuestions.map((_, index) => index), // [0, 1, 2, 3, ...]
      answerOrders: processedQuestions.map((q: any) => 
        // Giữ nguyên thứ tự đáp án như lần đầu hiển thị
        Array.isArray(q.answers) ? q.answers.map((_: any, idx: number) => idx) : []
      ),
      
      // *** Hình ảnh câu hỏi ***
      questionImages: processedQuestions.map((q: any) => q.image || null),
      
      // *** Thông tin session ***
      currentQuestionIndex: 0,
      violations: [],
      deviceFingerprint: request.headers.get('user-agent') || '',
      
      // *** TTL ***
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    }

    const insertResult = await db.collection('test_restore').insertOne(sessionData)
    
    console.log(`✅ Created new session with ${processedQuestions.length} questions`)
    console.log(`📝 Session saved to test_restore with ID: ${insertResult.insertedId}`)

    return NextResponse.json({
      success: true,
      action: 'NEW',
      session: {
        ...sessionData,
        _id: insertResult.insertedId,
        shuffledQuestions: processedQuestions
      },
      message: `Bài kiểm tra "${testConfig?.title || 'Không xác định'}" với ${processedQuestions.length} câu đã sẵn sàng`
    })

  } catch (error) {
    console.error('❌ Start test error:', error)
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : null,
      testId: await params.then(p => p.testId),
      timestamp: new Date().toISOString()
    })
    
    return NextResponse.json({ 
      error: 'Failed to start test',
      message: 'Lỗi hệ thống khi khởi tạo bài kiểm tra',
      details: error instanceof Error ? error.message : 'Lỗi không xác định'
    }, { status: 500 })
  } finally {
    await client.close()
  }
}

// Utility functions
function shuffleArray<T>(array: T[], seed: string): T[] {
  const shuffled = [...array]
  
  // Tạo seed number từ string
  let seedNumber = 0
  for (let i = 0; i < seed.length; i++) {
    seedNumber = seedNumber * 31 + seed.charCodeAt(i)
  }
  
  // Simple Linear Congruential Generator
  let rng = Math.abs(seedNumber) % 2147483647
  const random = () => {
    rng = (rng * 16807) % 2147483647
    return rng / 2147483647
  }
  
  // Fisher-Yates shuffle với RNG deterministic
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    if (j >= 0 && j < shuffled.length && i >= 0 && i < shuffled.length) {
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
  }
  
  return shuffled
}

function isCorrectAnswer(answer: any, correctAnswer: any): boolean {
  const answerText = typeof answer === 'string' ? answer : answer.text
  
  if (Array.isArray(correctAnswer)) {
    return correctAnswer.includes(answerText)
  }
  
  return answerText === correctAnswer
}
