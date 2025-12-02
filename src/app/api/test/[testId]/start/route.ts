// src/app/api/test/[testId]/start/route.ts
// API để bắt đầu bài test với shuffled questions

import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'
import { processTestImages } from '@/lib/imageProcessor'
import { convertIdFormatToImgTag } from '@/lib/answerImageId'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const requestBody = await request.json()
    const { studentId, studentName, testPassword, forceNewSession = false } = requestBody
    const { testId } = await params

    // Validate studentId là ObjectId hợp lệ
    if (!studentId || !ObjectId.isValid(studentId)) {
      return NextResponse.json({
        error: 'Invalid student ID',
        message: 'ID học sinh không hợp lệ'
      }, { status: 400 })
    }

    console.log('🚀 Start test API called:', {
      testId,
      studentId,
      studentName,
      testPassword: testPassword ? '[PROVIDED]' : '[EMPTY]',
      forceNewSession,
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
    // LUÔN kiểm tra session ACTIVE/PAUSED trước, bất kể đã submit hay chưa
    
    // *** FIX: Cleanup any orphaned sessions first for consistency ***
    const cleanupResult = await db.collection('test_restore').deleteMany({
      studentId: new ObjectId(studentId),
      testId: testId, // Keep consistent - use string as stored
      isSubmitted: true // Clean up submitted sessions that weren't properly deleted
    })

    if (cleanupResult.deletedCount > 0) {
      console.log('🧹 Cleaned up orphaned sessions:', cleanupResult.deletedCount)
    }

    // *** CHECK: Force new session for testing/retake ***
    if (forceNewSession) {
      console.log('🔄 Force new session requested - cleaning up existing sessions')
      await db.collection('test_restore').deleteMany({
        studentId: new ObjectId(studentId),
        testId: testId
      })
    }

    // *** ALWAYS check for active sessions first (could be resume or retake in progress) ***
    const activeSession = !forceNewSession ? await db.collection('test_restore').findOne({
      studentId: new ObjectId(studentId), // Dùng ObjectId thay vì string
      testId: testId, // *** FIX: Use consistent string format as stored in sessionData ***
      status: { $in: ['ACTIVE', 'PAUSED'] }
    }) : null

    // Kiểm tra xem đã từng nộp bài chưa (để biết đây là lần đầu hay retake)
    const hasSubmittedBefore = await db.collection('testAttempt').findOne({
      studentId: new ObjectId(studentId), // Dùng ObjectId thay vì string
      testId: new ObjectId(testId),
      isSubmitted: true
    })

    console.log('🔍 Session restoration check:', {
      studentId,
      testId,
      hasActiveSession: !!activeSession,
      hasSubmittedBefore: !!hasSubmittedBefore,
      sessionId: activeSession?.sessionId,
      sessionStatus: activeSession?.status,
      sessionQuestionCount: activeSession?.shuffledQuestions?.length,
      cleanupCount: cleanupResult.deletedCount,
      decision: activeSession ? 'RESTORE existing session' : hasSubmittedBefore ? 'CREATE new session (retake)' : 'CREATE new session (first time)'
    })

    if (activeSession) {
      console.log('🔄 Found active session for student:', {
        studentId,
        testId,
        sessionId: activeSession.sessionId,
        questionsCount: activeSession.shuffledQuestions?.length || 0,
        selectedAnswersCount: Object.keys(activeSession.selectedAnswers || {}).length,
        status: activeSession.status
      })
      
      // Cập nhật thời gian truy cập
      await db.collection('test_restore').updateOne(
        { _id: activeSession._id },
        { 
          $set: { 
            lastAccessTime: new Date(),
            // Cập nhật thông tin student nếu cần
            studentName: studentName || activeSession.studentName
          } 
        }
      )
      
      // Process selectedAnswers to ensure proper deserialization
      const processedAnswers: {[key: string]: any} = {}
      if (activeSession.selectedAnswers) {
        Object.entries(activeSession.selectedAnswers).forEach(([key, value]) => {
          if (typeof value === 'string') {
            try {
              // Try to parse if it's a JSON string
              processedAnswers[key] = JSON.parse(value)
            } catch {
              // If parsing fails, keep as string
              processedAnswers[key] = value
            }
          } else {
            // If already an object/array, keep as is
            processedAnswers[key] = value
          }
        })
      }

      // Log safely without potentially large base64 content
      const safelog = (obj: any) => {
        if (!obj) return obj
        const safe: any = {}
        for (const [key, value] of Object.entries(obj)) {
          if (typeof value === 'string' && value.includes('data:image/')) {
            safe[key] = `[BASE64_IMAGE:${value.length}chars]`
          } else if (typeof value === 'string' && value.length > 100) {
            safe[key] = `[LONG_STRING:${value.length}chars]`
          } else {
            safe[key] = value
          }
        }
        return safe
      }

      console.log('🔄 Processed selected answers for restore:', {
        original: safelog(activeSession.selectedAnswers),
        processed: safelog(processedAnswers),
        keys: Object.keys(processedAnswers)
      })

      // 🔄 KHÔI PHỤC: Trả về dữ liệu từ database (test_restore collection)
      // Client sẽ nhận toàn bộ session data đã lưu, bao gồm shuffledQuestions với correctAnswers
      return NextResponse.json({
        success: true,
        action: 'RESTORE',
        session: {
          ...activeSession,
          shuffledQuestions: activeSession.shuffledQuestions || [], // Có correctAnswers đầy đủ
          selectedAnswers: processedAnswers,
          answerOrders: activeSession.answerOrders || [],
          questionImages: activeSession.questionImages || [],
          lastAccessTime: new Date()
        },
        message: `Khôi phục bài làm của "${studentName}" - Đã làm ${Object.keys(processedAnswers).length}/${activeSession.totalQuestions || 0} câu`
      })
    }

    // 2.1 Kiểm tra số lần đã làm và maxAttempts
    const existingAttempt = await db.collection('testAttempt').findOne({
      studentId: new ObjectId(studentId), // Dùng ObjectId thay vì string
      testId: new ObjectId(testId)
    })

    const maxAttempts = testConfig.maxAttempts || -1 // -1 = unlimited
    const currentAttemptCount = existingAttempt?.attemptCount || 0

    console.log('🔍 Attempt validation:', {
      studentId,
      testId,
      maxAttempts,
      currentAttemptCount,
      hasExistingAttempt: !!existingAttempt,
      canRetake: maxAttempts === -1 || currentAttemptCount < maxAttempts
    })

    // Kiểm tra nếu đã hết số lần làm
    if (maxAttempts !== -1 && currentAttemptCount >= maxAttempts) {
      return NextResponse.json({
        error: 'Max attempts reached',
        message: `Bạn đã hết số lần làm bài. Tối đa: ${maxAttempts} lần`,
        maxAttempts,
        currentAttemptCount,
        canRetake: false
      }, { status: 403 })
    }

    // *** ONLY create new session if no active session exists ***
    if (!activeSession) {
      console.log('🆕 No active session found, creating new session...')
      
      // Nếu đã làm rồi và còn lượt làm -> tạo session mới với câu hỏi random mới
      if (existingAttempt && existingAttempt.isSubmitted) {
        console.log('🔄 Found previous completed attempt, will create NEW session with fresh random questions:', {
          studentId,
          testId,
          currentAttemptCount,
          maxAttempts,
          remainingAttempts: maxAttempts === -1 ? 'unlimited' : maxAttempts - currentAttemptCount,
          latestScore: existingAttempt.score || 0,
          reason: 'User is retaking test - generate new random questions'
        })
        
        // *** IMPORTANT: Xóa hết session cũ để đảm bảo tạo session hoàn toàn mới ***
        const deleteAllOldSessions = await db.collection('test_restore').deleteMany({
          studentId: new ObjectId(studentId),
          testId: testId // Use string as stored
        })
        
        console.log('🧹 Deleted all old sessions for retake:', {
          deletedCount: deleteAllOldSessions.deletedCount,
          reason: 'Ensuring fresh start for retake'
        })
      } else {
        console.log('🔥 First time taking this test')
      }

      // 3. Tạo session mới - Lấy ngẫu nhiên số lượng câu hỏi theo cấu hình
    console.log('🎲 Creating new session - selecting random questions')
    
    // Basic validation
    if (!Array.isArray(testConfig.questions)) {
      return NextResponse.json({ 
        error: 'Invalid test configuration',
        message: 'Cấu hình bài kiểm tra không hợp lệ'
      }, { status: 400 })
    }
    
    // Convert [IMG:id] markers back to img tags for display
    const rawQuestions = testConfig.questions || []
    const allQuestions = rawQuestions.map((q: any) => {
      if (!q.imageMap || Object.keys(q.imageMap).length === 0) {
        return q // No images to convert
      }
      
      const convertedAnswers = Array.isArray(q.answer)
        ? q.answer.map((ans: string) =>
            typeof ans === 'string' && ans.includes('[IMG:')
              ? convertIdFormatToImgTag(ans, q.imageMap)
              : ans
          )
        : q.answer
      
      let convertedCorrectAnswer = q.correctAnswer
      if (Array.isArray(q.correctAnswer)) {
        convertedCorrectAnswer = q.correctAnswer.map((ans: string) =>
          typeof ans === 'string' && ans.includes('[IMG:')
            ? convertIdFormatToImgTag(ans, q.imageMap)
            : ans
        )
      } else if (typeof q.correctAnswer === 'string' && q.correctAnswer.includes('[IMG:')) {
        convertedCorrectAnswer = convertIdFormatToImgTag(q.correctAnswer, q.imageMap)
      }
      
      return {
        ...q,
        answer: convertedAnswers,
        correctAnswer: convertedCorrectAnswer
      }
    })
    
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
    
    // Generate truly random seeds for each test attempt
    const attemptNumber = currentAttemptCount + 1
    const entropy1 = Math.random().toString(36).substring(2, 15)
    const entropy2 = Math.random().toString(36).substring(2, 15)
    const timestamp = Date.now()
    const randomOffset = Math.floor(Math.random() * 10000)
    
    // Create unique seeds with maximum entropy
    const questionSeed = `${timestamp}_${randomOffset}_${entropy1}_${attemptNumber}`
    const shuffleSeed = `${timestamp + randomOffset}_${entropy2}_${Math.random()}_${attemptNumber}`
    
    console.log('🎲 True randomization enabled:', {
      attemptNumber,
      entropy: 'Max entropy applied',
      timestamp,
      note: 'Each attempt will have completely different question order'
    })
    
    // Lấy ngẫu nhiên câu hỏi từ pool
    const originalIndices = allQuestions.map((_: any, idx: number) => idx)
    
    console.log('🎯 Before shuffle - Original indices:', originalIndices)
    console.log('🎯 All questions preview:', allQuestions.map((q: any, idx: number) => ({
      index: idx,
      id: q._id,
      question: q.question?.substring(0, 30) + '...'
    })))
    
    // Use true randomness instead of seed-based randomization
    const shuffledIndices = shuffleArrayRandom(originalIndices)
    
    console.log('🎯 After TRUE RANDOM shuffle - Shuffled indices:', shuffledIndices)
    
    // Chọn số lượng câu hỏi theo cấu hình
    const selectedIndices = shuffledIndices.slice(0, totalQuestionsInTest)
    
    console.log('🎯 Selected indices for test:', selectedIndices)
    
    const selectedQuestions = selectedIndices
      .map((idx: any) => {
        const question = allQuestions[idx as number]
        console.log(`🎯 Mapping index ${idx} to question:`, {
          index: idx,
          id: question?._id,
          question: question?.question?.substring(0, 40) + '...'
        })
        return question
      })
      .filter(question => question != null) // Loại bỏ undefined/null
    
    console.log(`🔍 Selected questions final check:`, {
      selectedIndicesLength: selectedIndices.length,
      selectedQuestionsLength: selectedQuestions.length,
      allQuestionsLength: allQuestions.length,
      selectedQuestionIds: selectedQuestions.map(q => q._id),
      selectedQuestionTitles: selectedQuestions.map(q => q.question?.substring(0, 30) + '...')
    })
    
    // Kiểm tra nếu không đủ câu hỏi hợp lệ
    if (selectedQuestions.length < totalQuestionsInTest) {
      console.log('⚠️ Some questions are invalid, using available valid questions')
    }
    
    // Trộn thứ tự câu hỏi cho học sinh (với true randomness)
    const shuffledQuestions = testConfig.randomizeQuestions 
      ? shuffleArrayRandom(selectedQuestions)
      : selectedQuestions
    
    console.log('🔄 After shuffling:', {
      shuffledQuestionsLength: shuffledQuestions.length,
      randomizeQuestions: testConfig.randomizeQuestions,
      shuffledQuestionsPreview: shuffledQuestions.slice(0, 2).map((q: any) => ({
        id: q._id,
        question: q.question?.substring(0, 30)
      }))
    })
    
    // �️ Process images first - extract base64 images and store in GridFS
    console.log('🖼️ Processing images in questions and answers...')
    const imageProcessingResult = await processTestImages(shuffledQuestions, testId)
    const questionsWithGridFSImages = imageProcessingResult.processedQuestions
    
    console.log('📊 Image processing complete:', imageProcessingResult.imageStats)

    // 🔄 Xử lý từng câu hỏi với TRUE RANDOM answer shuffling
    const processedQuestions = questionsWithGridFSImages
      .filter(question => question != null) // Đảm bảo question không null/undefined
      .map((question: any, index: number) => {
        // 🎲 SHUFFLE ANSWERS: Tạo thứ tự đáp án random cho mỗi câu
        const originalAnswers = Array.isArray(question.answer) ? question.answer : []
        const shuffledAnswers = testConfig.randomizeQuestions 
          ? shuffleArrayRandom([...originalAnswers]) // True random cho mỗi attempt
          : originalAnswers
        
        //  Track answer mapping để chấm điểm đúng
        const answerMapping = shuffledAnswers.map((shuffledAnswer: string) => 
          originalAnswers.indexOf(shuffledAnswer)
        )
        
        console.log(`🔄 Question ${index + 1} answer shuffle:`, {
          original: originalAnswers,
          shuffled: shuffledAnswers,
          mapping: answerMapping,
          correctAnswer: question.correctAnswer
        })

        return {
          _id: question._id || `temp_${index}`,
          question: question.questionText || question.question || 'Câu hỏi không xác định',
          type: question.type || '1A',
          answers: shuffledAnswers, // 🎲 Shuffled answers with GridFS images
          correctAnswer: question.correctAnswer, // *** QUAN TRỌNG: Giữ nguyên correct answer ***
          originalAnswers: originalAnswers, // Backup for grading
          answerMapping: answerMapping, // Map shuffled → original index
          image: question.image, // GridFS processed image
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
      studentId: new ObjectId(studentId), // Lưu như ObjectId thay vì string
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
      
      // *** GridFS Image Information ***
      imageIds: imageProcessingResult.totalImageIds,
      imageStats: imageProcessingResult.imageStats,
      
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

    // Tạo version clean cho client (không có correctAnswer)
    const clientQuestions = processedQuestions.map(q => {
      const { correctAnswer, ...cleanQuestion } = q
      return cleanQuestion
    })

    return NextResponse.json({
      success: true,
      action: 'NEW',
      session: {
        ...sessionData,
        _id: insertResult.insertedId,
        shuffledQuestions: clientQuestions // Version clean cho client
      },
      message: `Bài kiểm tra "${testConfig?.title || 'Không xác định'}" với ${processedQuestions.length} câu đã sẵn sàng`
    })
    
    } // End of if (!activeSession) block

  } catch (error) {
    console.error('❌ Start test error:', error)
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : null,
      testId: (await params).testId,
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
function shuffleArrayRandom<T>(array: T[]): T[] {
  const shuffled = [...array]
  
  // TRUE Random shuffle using Math.random() - different every time
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    if (j >= 0 && j < shuffled.length && i >= 0 && i < shuffled.length) {
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
  }
  
  console.log('🎲 TRUE RANDOM shuffle applied:', {
    originalLength: array.length,
    shuffledLength: shuffled.length,
    entropy: 'Max randomness - different every attempt'
  })
  
  return shuffled
}

function shuffleArray<T>(array: T[], seed: string): T[] {
  const shuffled = [...array]
  
  // Enhanced seed generation with better distribution
  let seedNumber = 0
  for (let i = 0; i < seed.length; i++) {
    seedNumber = (seedNumber * 33 + seed.charCodeAt(i)) % 2147483647
  }
  
  // Add extra entropy from seed length and character distribution
  const seedLength = seed.length
  const seedSum = seed.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)
  seedNumber = (seedNumber + seedLength * 1009 + seedSum * 1013) % 2147483647
  
  // Multiple RNG passes for better distribution
  let rng1 = Math.abs(seedNumber) % 2147483647
  let rng2 = Math.abs(seedNumber * 48271) % 2147483647
  
  const random = () => {
    rng1 = (rng1 * 16807) % 2147483647
    rng2 = (rng2 * 48271) % 2147483647
    return ((rng1 / 2147483647) + (rng2 / 2147483647)) / 2
  }
  
  // Enhanced Fisher-Yates shuffle with multiple passes for small arrays
  const passes = Math.max(1, Math.ceil(4 / shuffled.length)) // More passes for smaller arrays
  
  for (let pass = 0; pass < passes; pass++) {
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      if (j >= 0 && j < shuffled.length && i >= 0 && i < shuffled.length) {
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }
    }
  }
  
  console.log('🔄 Shuffle details:', {
    originalLength: array.length,
    passes: passes,
    seedHash: seedNumber.toString(16).substring(0, 8),
    firstElement: shuffled[0] ? (typeof shuffled[0] === 'object' && '_id' in shuffled[0] ? shuffled[0]._id : 'non-object') : 'empty'
  })
  
  return shuffled
}

function isCorrectAnswer(answer: any, correctAnswer: any): boolean {
  const answerText = typeof answer === 'string' ? answer : answer.text
  
  if (Array.isArray(correctAnswer)) {
    return correctAnswer.includes(answerText)
  }
  
  return answerText === correctAnswer
}
