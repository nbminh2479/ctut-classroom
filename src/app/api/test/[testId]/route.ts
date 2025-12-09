import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Lấy thông tin bài kiểm tra để làm bài
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId: id } = await params
    const { searchParams } = new URL(request.url)
    const password = searchParams.get('password')
    const includeQuestions = searchParams.get('includeQuestions') === 'true'
    const includeAllQuestions = searchParams.get('includeAllQuestions') === 'true' // *** MỚI: Lấy toàn bộ câu hỏi gốc ***

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'ID bài kiểm tra không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testsCollection = db.collection('test')

    const test = await testsCollection.findOne({ _id: new ObjectId(id) })

    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    // Kiểm tra mật khẩu nếu bài kiểm tra có mật khẩu
    if (test.password && test.password !== password) {
      return NextResponse.json(
        { message: 'Mật khẩu không đúng' },
        { status: 401 }
      )
    }

    // Kiểm tra thời gian (trừ giáo viên tạo bài test)
    const now = new Date()
    const teacherOverride = searchParams.get('teacherOverride') === 'true'
    const requestingUserId = searchParams.get('userId')
    
    // Chỉ cho phép giáo viên tạo bài test bypass thời gian
    const canBypassTime = teacherOverride && requestingUserId === test.createdBy
    
    if (!canBypassTime) {
      if (test.startDate && now < new Date(test.startDate)) {
        const startTime = new Date(test.startDate).toLocaleString('vi-VN', {
          year: 'numeric',
          month: '2-digit', 
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        })
        return NextResponse.json(
          { 
            message: `Bài kiểm tra chưa bắt đầu. Thời gian bắt đầu: ${startTime}`,
            startDate: test.startDate
          },
          { status: 403 }
        )
      }

      if (test.endDate && now > new Date(test.endDate)) {
        const endTime = new Date(test.endDate).toLocaleString('vi-VN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit', 
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        })
        return NextResponse.json(
          { 
            message: `Bài kiểm tra đã kết thúc. Thời gian kết thúc: ${endTime}`,
            endDate: test.endDate
          },
          { status: 403 }
        )
      }
    }

    let responseData: any = {
      _id: test._id,
      title: test.title,
      description: test.description,
      duration: test.duration,
      totalQuestions: test.totalQuestions,
      randomizeQuestions: test.randomizeQuestions,
      randomizeAnswers: test.randomizeAnswers,
      allowReview: test.allowReview,
      showResults: test.showResults,
      passingScore: test.passingScore,
      maxAttempts: test.maxAttempts,
      createdBy: test.createdBy // Thêm createdBy để frontend kiểm tra ownership
    }

    // Chỉ trả về câu hỏi khi cần thiết (khi bắt đầu làm bài)
    if (includeQuestions || includeAllQuestions) {
      let questions = [...test.questions]

      // *** LOGIC MỚI: LUÔN SỬ DỤNG CÂU HỎI TỪ COLLECTION TEST ***
      if (includeAllQuestions) {
        console.log(`🔄 RETAKE MODE: Bài test có ${test.questions.length} câu hỏi`)
        
        const requiredQuestions = test.totalQuestions || test.questions.length
        console.log(`📊 Cần ${requiredQuestions} câu hỏi cho bài test`)
        console.log(`📦 Pool có sẵn: ${test.questions.length} câu hỏi`)
        
        // *** LUÔN SỬ DỤNG CÂU HỎI ĐÃ LƯU TRONG COLLECTION TEST ***
        if (test.questions.length > 0) {
          console.log(`✅ RETAKE: Sử dụng ${test.questions.length} câu hỏi từ collection test`)
          
          // Debug image field
          const questionsWithImages = test.questions.filter((q: any) => q.image)
          console.log(`🖼️ Số câu hỏi có hình ảnh: ${questionsWithImages.length}/${test.questions.length}`)
          if (questionsWithImages.length > 0) {
            questionsWithImages.slice(0, 3).forEach((q: any, index: number) => {
              console.log(`🖼️ Question ${index + 1} có image: ${q.image ? 'có' : 'không'}`)
            })
          }
          
          responseData.questions = test.questions // SỬ DỤNG TẤT CẢ CÂU HỎI TỪ TEST
          responseData.isFullQuestionPool = true
          responseData.originalPoolSize = test.questions.length
          responseData.requiredQuestionCount = requiredQuestions
          responseData.sourceTitle = "Câu hỏi từ collection test"
          
          console.log(`🎯 THÀNH CÔNG: Trả về ${test.questions.length} câu hỏi từ collection test`)
          console.log(`📊 Frontend sẽ random ${requiredQuestions} câu từ pool ${test.questions.length} câu`)
          
          return NextResponse.json(responseData, { status: 200 })
        } else {
          // Trường hợp hiếm hoi: test không có câu hỏi
          console.error('❌ CRITICAL: Test không có câu hỏi nào trong collection!')
          return NextResponse.json(
            { message: 'Bài kiểm tra không có câu hỏi' },
            { status: 400 }
          )
        }
      }

      // *** LOGIC CŨ: Cho lần đầu làm bài - Chọn ngẫu nhiên theo số lượng ***

      // Trộn câu hỏi nếu cần
      if (test.randomizeQuestions) {
        questions = questions.sort(() => Math.random() - 0.5)
      }

      // Lấy số lượng câu hỏi theo cấu hình
      if (test.questionDistribution) {
        // Logic phân bổ câu hỏi theo level - LẤY NGẪU NHIÊN từ mỗi cấp độ
        const { understand, apply, analyze } = test.questionDistribution
        
        console.log('🔍 DEBUG - Phân loại câu hỏi:')
        console.log('- Yêu cầu Thông hiểu:', understand)
        console.log('- Yêu cầu Vận dụng:', apply)
        console.log('- Yêu cầu Vận dụng cao:', analyze)
        
        // Lọc câu hỏi theo từng cấp độ
        const allUnderstandQuestions = questions.filter(q => q.level === 'understand')
        const allApplyQuestions = questions.filter(q => q.level === 'apply')
        const allAnalyzeQuestions = questions.filter(q => q.level === 'analyze')
        
        console.log('- Có sẵn Thông hiểu:', allUnderstandQuestions.length)
        console.log('- Có sẵn Vận dụng:', allApplyQuestions.length)
        console.log('- Có sẵn Vận dụng cao:', allAnalyzeQuestions.length)
        
        // Function để lấy ngẫu nhiên từ mảng
        function getRandomItems(array: any[], count: number) {
          if (count <= 0) return []
          if (count >= array.length) return [...array] // Lấy hết nếu yêu cầu nhiều hơn có sẵn
          
          const shuffled = [...array]
          const result: any[] = []
          for (let i = 0; i < count; i++) {
            const randomIndex = Math.floor(Math.random() * shuffled.length)
            result.push(shuffled.splice(randomIndex, 1)[0])
          }
          return result
        }
        
        // Lấy ngẫu nhiên từ mỗi cấp độ
        const understandQuestions = getRandomItems(allUnderstandQuestions, understand)
        const applyQuestions = getRandomItems(allApplyQuestions, apply)
        const analyzeQuestions = getRandomItems(allAnalyzeQuestions, analyze)
        
        console.log('- Đã lấy Thông hiểu:', understandQuestions.length)
        console.log('- Đã lấy Vận dụng:', applyQuestions.length)
        console.log('- Đã lấy Vận dụng cao:', analyzeQuestions.length)
        
        // Hợp nhất các câu hỏi đã chọn
        questions = [...understandQuestions, ...applyQuestions, ...analyzeQuestions]
        
        console.log('- Tổng câu hỏi sau phân loại:', questions.length)
        console.log('- Chi tiết ID câu hỏi:', questions.map(q => q._id.toString()))
        
        // Kiểm tra xem có đủ câu hỏi không
        const totalRequired = understand + apply + analyze
        if (questions.length < totalRequired) {
          console.log('⚠️ CẢNH BÁO: Không đủ câu hỏi theo phân loại!')
          console.log('- Yêu cầu:', totalRequired, 'câu')
          console.log('- Có thể lấy:', questions.length, 'câu')
          
          // Nếu thiếu câu hỏi, thử lấy từ tất cả câu hỏi có sẵn
          if (questions.length < totalRequired) {
            console.log('- Đang lấy thêm câu hỏi từ tất cả cấp độ...')
            const allAvailableQuestions = [...test.questions]
            const usedIds = questions.map(q => q._id.toString())
            const remainingQuestions = allAvailableQuestions.filter(q => !usedIds.includes(q._id.toString()))
            
            const additionalNeeded = totalRequired - questions.length
            const additionalQuestions = getRandomItems(remainingQuestions, additionalNeeded)
            
            questions = [...questions, ...additionalQuestions]
            console.log('- Đã bổ sung thêm:', additionalQuestions.length, 'câu')
            console.log('- Tổng câu hỏi sau bổ sung:', questions.length)
          }
        }
        
        // Chỉ xáo trộn THỨ TỰ câu hỏi (không làm mất câu hỏi)
        if (test.randomizeQuestions && questions.length > 1) {
          questions = questions.sort(() => Math.random() - 0.5)
          console.log('- Đã xáo trộn thứ tự câu hỏi')
        }
        
        // Cập nhật totalQuestions để phản ánh số câu thực tế
        responseData.totalQuestions = questions.length
        console.log('- Cập nhật totalQuestions thành:', questions.length)
      } else {
        // Lấy ngẫu nhiên số lượng câu hỏi cần thiết
        questions = questions.slice(0, test.totalQuestions)
      }

      responseData.questions = questions.map(q => ({
        _id: q._id,
        question: q.question,
        answer: q.answer,
        correctAnswer: q.correctAnswer, // *** FIX: THÊM correctAnswer ĐỂ CHẤM ĐIỂM ĐƯỢC LẦN ĐẦU ***
        image: q.image,
        level: q.level
      }))
    }

    // *** THÊM ATTEMPT COUNT CHO FRONTEND ***
    if (!canBypassTime) { // Chỉ tính attempt count cho học sinh, không phải teacher
      try {
        const attemptsCollection = db.collection('testAttempt')
        const clientFingerprint = request.headers.get('X-Device-Fingerprint') || 
                                  searchParams.get('deviceId') || ''
        const userAgent = request.headers.get('User-Agent') || ''
        const ip = request.headers.get('X-Forwarded-For') || 
                   request.headers.get('X-Real-IP') || 'unknown'
        
        // Tạo device fingerprint tương tự như check-attempts API
        const deviceFingerprint = clientFingerprint || `${ip}_${userAgent.substring(0, 100)}`
        
        const attemptCount = await attemptsCollection.countDocuments({
          testId: new ObjectId(id),
          deviceFingerprint: deviceFingerprint,
          $or: [
            { status: 'completed' },
            { status: 'time-up' },
            { status: 'terminated-cheating' },
            { isCompleted: true }
          ]
        })
        
        responseData.attemptCount = attemptCount
        responseData.currentAttemptNumber = attemptCount + 1
        
        console.log(`📊 Added attempt info to test response:`)
        console.log(`- Device fingerprint: ${deviceFingerprint.substring(0, 30)}...`)
        console.log(`- Attempt count: ${attemptCount}`)
        console.log(`- Current attempt number: ${attemptCount + 1}`)
        
      } catch (error) {
        console.warn('Could not calculate attempt count:', error)
        responseData.attemptCount = 0
        responseData.currentAttemptNumber = 1
      }
    }

    return NextResponse.json(responseData, { status: 200 })

  } catch (error) {
    console.error('Error fetching test:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy thông tin bài kiểm tra' },
      { status: 500 }
    )
  }
}

// PUT - Cập nhật bài kiểm tra
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params
    const body = await request.json()

    if (!ObjectId.isValid(testId)) {
      return NextResponse.json(
        { message: 'ID bài kiểm tra không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testsCollection = db.collection('test')

    const updateData = {
      ...body,
      updatedAt: new Date()
    }

    const result = await testsCollection.updateOne(
      { _id: new ObjectId(testId) },
      { $set: updateData }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Cập nhật bài kiểm tra thành công'
    }, { status: 200 })

  } catch (error) {
    console.error('Error updating test:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi cập nhật bài kiểm tra' },
      { status: 500 }
    )
  }
}

// DELETE - Xóa bài kiểm tra (xóa thật nếu chưa có ai làm, ẩn nếu đã có học sinh làm)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params

    if (!ObjectId.isValid(testId)) {
      return NextResponse.json(
        { message: 'ID bài kiểm tra không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testsCollection = db.collection('test')
    const attemptsCollection = db.collection('testAttempt')

    // Lấy thông tin bài kiểm tra để biết ai là người tạo
    const test = await testsCollection.findOne({ _id: new ObjectId(testId) })
    
    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    // Kiểm tra xem có học sinh nào (đừợc định nghĩa là không phải giáo viên tạo bài) đã làm bài này chưa
    const attemptCount = await attemptsCollection.countDocuments({ 
      $or: [
        { testId: testId },
        { testId: new ObjectId(testId) }
      ],
      studentId: { $ne: test.createdBy }  // Loại bỏ attempt của giáo viên ra đề
    })
    
    console.log('Found attempts count (excluding test creator):', attemptCount)

    if (attemptCount === 0) {
      // Không có học sinh nào làm (chỉ có giáo viên hoặc không ai làm) -> xóa hoàn toàn
      const result = await testsCollection.deleteOne({ _id: new ObjectId(testId) })

      if (result.deletedCount === 0) {
        return NextResponse.json(
          { message: 'Không tìm thấy bài kiểm tra' },
          { status: 404 }
        )
      }

      console.log('Test deleted permanently (no student attempts)')
      return NextResponse.json({
        message: 'Xóa bài kiểm tra thành công',
        type: 'deleted'
      }, { status: 200 })
    } else {
      // Có học sinh đã làm -> chỉ ẩn đi
      const result = await testsCollection.updateOne(
        { _id: new ObjectId(testId) },
        { 
          $set: {
            isHidden: true,
            hiddenAt: new Date(),
            updatedAt: new Date()
          }
        }
      )

      if (result.matchedCount === 0) {
        return NextResponse.json(
          { message: 'Không tìm thấy bài kiểm tra' },
          { status: 404 }
        )
      }

      console.log('Test hidden from view (has student attempts)')
      return NextResponse.json({
        message: 'Bài kiểm tra đã được ẩn vì có học sinh đã làm bài',
        type: 'hidden',
        attemptCount
      }, { status: 200 })
    }
  } catch (error) {
    console.error('Error deleting test:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi xóa bài kiểm tra' },
      { status: 500 }
    )
  }
}
