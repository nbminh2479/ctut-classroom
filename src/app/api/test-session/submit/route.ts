import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { getDb } from '@/lib/mongoClient'
import { processAnswerImages } from '@/lib/answerImageProcessor'
import { compareAnswers, compare2AAnswers, compareAnswersWithImageMap, convertAnswerToIdFormat } from '@/lib/answerImageId'
import testConfigCache from '@/lib/testConfigCache'
import { getUserFromCookie } from '@/lib/auth'

// POST - Nộp bài kiểm tra và cleanup
export async function POST(request: NextRequest) {
  const startTime = Date.now()

  try {
    // Bảo mật: Xác thực user từ cookie để chống giả mạo API qua F12
    const currentUser = getUserFromCookie(request)
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized', message: 'Bạn chưa đăng nhập' }, { status: 401 })
    }

    const {
      sessionId,
      studentId,
      testId,
      finalAnswers, // Object chứa tất cả đáp án cuối cùng
      submissionType = 'manual' // 'manual' hoặc 'auto'
    } = await request.json()

    console.log('📥 Received submit request:', {
      sessionId,
      studentId,
      testId,
      submissionType,
      answerCount: finalAnswers ? Object.keys(finalAnswers).length : 0
    })

    if (!sessionId || !studentId || !testId) {
      return NextResponse.json({
        error: 'Missing required fields',
        message: 'Thiếu thông tin cần thiết để nộp bài'
      }, { status: 400 })
    }

    // Bảo mật: Ngăn chặn sửa đổi payload để nộp bài thay người khác
    if (currentUser.id !== studentId && currentUser.role !== 'admin' && currentUser.role !== 'teacher') {
      return NextResponse.json({
        error: 'Forbidden',
        message: 'Bạn không có quyền nộp bài cho sinh viên này'
      }, { status: 403 })
    }

    // Validate studentId là ObjectId hợp lệ
    if (!ObjectId.isValid(studentId)) {
      return NextResponse.json({
        error: 'Invalid student ID',
        message: 'ID sinh viên không hợp lệ'
      }, { status: 400 })
    }

    const db = await getDb('CTUT-TEST')
    const dbConnectTime = Date.now()
    console.log(`⏱️ DB connection time: ${dbConnectTime - startTime}ms`)

    // 🚀 OPTIMIZATION: Parallel database queries + Cache
    const parallelStartTime = Date.now()

    // Check cache for test config first
    let testConfig = testConfigCache.get(testId)
    const testConfigPromise = testConfig
      ? Promise.resolve(testConfig)
      : db.collection('test').findOne({ _id: new ObjectId(testId) })

    const [session, existingSubmission, testConfigFromDb, existingAttempt] = await Promise.all([
      // 1. Tìm session hiện tại
      db.collection('test_restore').findOne({
        sessionId,
        studentId: new ObjectId(studentId),
        testId,
        status: { $in: ['ACTIVE', 'PAUSED'] }
      }),
      // 2. Kiểm tra xem SESSION NÀY đã nộp bài chưa (check sessionId to allow retakes)
      db.collection('testAttempt').findOne({
        studentId: new ObjectId(studentId),
        testId: new ObjectId(testId),
        sessionId: sessionId, // Check for this specific session
        isSubmitted: true
      }),
      // 3. Lấy thông tin bài test để tính điểm (with cache)
      testConfigPromise,
      // 4. Lấy attempt hiện tại (nếu có)
      db.collection('testAttempt').findOne({
        studentId: new ObjectId(studentId),
        testId: new ObjectId(testId)
      })
    ])

    // Update cache if fetched from DB
    if (!testConfig && testConfigFromDb) {
      testConfigCache.set(testId, testConfigFromDb)
      testConfig = testConfigFromDb
    } else if (!testConfig) {
      testConfig = testConfigFromDb
    }

    console.log(`⏱️ Parallel queries time: ${Date.now() - parallelStartTime}ms`)

    console.log('🔍 Query results:', {
      hasSession: !!session,
      sessionId: session?.sessionId,
      hasExistingSubmission: !!existingSubmission,
      existingSubmissionSessionId: existingSubmission?.sessionId,
      hasTestConfig: !!testConfig,
      hasExistingAttempt: !!existingAttempt
    })

    if (!session) {
      console.log('❌ Session not found')
      return NextResponse.json({
        error: 'Session not found',
        message: 'Không tìm thấy phiên làm bài'
      }, { status: 404 })
    }

    if (existingSubmission) {
      console.log('❌ Already submitted:', {
        sessionId: existingSubmission.sessionId,
        submittedAt: existingSubmission.submitTime,
        currentSessionId: sessionId
      })
      return NextResponse.json({
        error: 'Already submitted',
        message: 'Bài kiểm tra này đã được nộp rồi'
      }, { status: 400 })
    }

    if (!testConfig) {
      return NextResponse.json({
        error: 'Test not found',
        message: 'Không tìm thấy thông tin bài kiểm tra'
      }, { status: 404 })
    }

    // 3.5. 🖼️ Process all answers to convert images to UUID format for comparison
    // *** OPTIMIZATION: Ultra-fast regex check for images ***
    const imageProcessStartTime = Date.now()
    let processedFinalAnswers: any = {}

    // Ultra-fast check: Convert to JSON string once and check with regex
    const answersJSON = JSON.stringify(finalAnswers || {})
    const hasImages = /data:image\/|<img[^>]+src=/i.test(answersJSON)

    console.log(`⏱️ Image detection time: ${Date.now() - imageProcessStartTime}ms, hasImages: ${hasImages}`)

    if (hasImages) {
      console.log(`🖼️ Images detected - processing answers...`)

      for (const [questionIndex, answer] of Object.entries(finalAnswers || {})) {
        try {
          let processedAnswer = answer

          // Handle WRITING/FORM answers (objects with text/files)
          if (answer && typeof answer === 'object' && !Array.isArray(answer)) {
            const answerObj = answer as any
            // Process text field if it has images
            if (answerObj.text && typeof answerObj.text === 'string') {
              let processedText = answerObj.text

              if (processedText.includes('data:image/')) {
                processedText = await processAnswerImages(processedText, {
                  studentId,
                  testId,
                  questionIndex: parseInt(questionIndex),
                  sessionId
                })
              }

              if (processedText.includes('<img')) {
                const { formatted } = convertAnswerToIdFormat(processedText)
                processedText = formatted
              }

              processedAnswer = { ...answerObj, text: processedText }
            } else {
              processedAnswer = answer
            }
          }
          // Handle string answers (1A, some FORM)
          else if (typeof answer === 'string') {
            if (answer.includes('data:image/')) {
              processedAnswer = await processAnswerImages(answer, {
                studentId,
                testId,
                questionIndex: parseInt(questionIndex),
                sessionId
              })
            }

            if (typeof processedAnswer === 'string' && processedAnswer.includes('<img')) {
              const { formatted } = convertAnswerToIdFormat(processedAnswer)
              processedAnswer = formatted
            }
          }
          // Handle arrays (for 2A questions)
          else if (Array.isArray(answer)) {
            processedAnswer = await Promise.all(answer.map(async (ans: any) => {
              if (typeof ans === 'string') {
                let processedAns = ans
                if (processedAns.includes('data:image/')) {
                  processedAns = await processAnswerImages(processedAns, {
                    studentId,
                    testId,
                    questionIndex: parseInt(questionIndex),
                    sessionId
                  })
                }
                if (processedAns.includes('<img')) {
                  const { formatted } = convertAnswerToIdFormat(processedAns)
                  return formatted
                }
                return processedAns
              }
              return ans
            }))
          }

          processedFinalAnswers[parseInt(questionIndex)] = processedAnswer
        } catch (error) {
          console.error(`❌ Failed to process images for question ${questionIndex}:`, error)
          processedFinalAnswers[parseInt(questionIndex)] = answer // Fallback to original
        }
      }
      console.log(' Image processing complete')
    } else {
      // Convert string keys to number keys
      processedFinalAnswers = {}
      Object.entries(finalAnswers || {}).forEach(([key, value]) => {
        processedFinalAnswers[parseInt(key)] = value
      })
    }

    // Extract answer files for grading view
    const answerFiles: { [key: number]: Array<{ filename: string; fileId?: string; data?: string; type: string }> } = {}

    for (const [questionIndex, answer] of Object.entries(processedFinalAnswers || {})) {
      const files: Array<{ filename: string; fileId?: string; data?: string; type: string }> = []

      // Check if answer is object with files
      if (answer && typeof answer === 'object' && !Array.isArray(answer)) {
        const answerObj = answer as any

        // Extract GridFS files array if exists (NEW FORMAT)
        if (answerObj.files && Array.isArray(answerObj.files)) {
          answerObj.files.forEach((file: any) => {
            // Check if it's GridFS file (has fileId) or Base64 file (has data)
            if (file.fileId) {
              // GridFS file - store fileId for later retrieval
              files.push({
                filename: file.filename || 'file',
                fileId: file.fileId,
                type: file.mimeType || 'application/octet-stream'
              })
            } else if (file.data || file.content) {
              // Base64 file - store data directly
              files.push({
                filename: file.filename || file.name || 'file',
                data: file.data || file.content || '',
                type: file.type || 'application/octet-stream'
              })
            }
          })
        }

        // Extract images from text
        if (answerObj.text && typeof answerObj.text === 'string') {
          const imgRegex = /<img[^>]+src="([^"]+)"[^>]*>/g
          let match
          let imgIndex = 1
          while ((match = imgRegex.exec(answerObj.text)) !== null) {
            const imgSrc = match[1]
            // Detect image type from data URL or default to png
            let imgType = 'image/png'
            if (imgSrc.startsWith('data:')) {
              const typeMatch = imgSrc.match(/data:([^;]+);/)
              if (typeMatch) imgType = typeMatch[1]
            }
            files.push({
              filename: `image-${imgIndex}.png`,
              data: imgSrc,
              type: imgType
            })
            imgIndex++
          }
        }
      }

      if (files.length > 0) {
        answerFiles[parseInt(questionIndex)] = files
      }
    }

    // 4. Tính điểm dựa trên đáp án đúng
    let correctCount = 0
    let totalQuestions = session.shuffledQuestions.length
    const detailedResults: any[] = []

    // *** DYNAMIC SCALING: Tính tổng điểm gốc ***
    let maxRawScore = 0
    let achievedRawScore = 0

    // Tính default points trong trường hợp câu hỏi không có cấu hình điểm
    const defaultPointsPerQuestion = totalQuestions > 0 ? 10 / totalQuestions : 0

    console.log('📊 Starting grading process:')
    console.log('  - Total questions:', totalQuestions)
    console.log('  - Processed answers count:', Object.keys(processedFinalAnswers).length)
    console.log('  - Session answers count:', Object.keys(session.selectedAnswers || {}).length)

    session.shuffledQuestions.forEach((question: any, index: number) => {
      const studentAnswer = processedFinalAnswers[index] || session.selectedAnswers[index]
      const correctAnswer = question.correctAnswer
      const questionType = (question.type || '1A').toUpperCase()

      // Lấy điểm gốc của câu hỏi
      let rawPoints = question.points;
      if (typeof rawPoints === 'string' && rawPoints.trim() === '') rawPoints = undefined;
      const parsedPoints = Number(rawPoints !== undefined && rawPoints !== null ? rawPoints : defaultPointsPerQuestion);
      const questionPoints = isNaN(parsedPoints) ? defaultPointsPerQuestion : parsedPoints;
      maxRawScore += questionPoints

      console.log(`\n📝 Question ${index} (Type: ${questionType}, Points: ${questionPoints}):`)
      console.log('  - Student answer:', studentAnswer)
      console.log('  - Correct answer:', correctAnswer)

      let isCorrect = false
      let partialScore = 0

      // Handle 2A questions with partial scoring
      if (questionType === '2A') {
        const result = compare2AAnswers(studentAnswer, correctAnswer)
        isCorrect = result.isCorrect
        partialScore = result.score

        console.log('  - 2A Result:', { isCorrect, partialScore })

        correctCount += partialScore
        achievedRawScore += partialScore * questionPoints
      }
      // Handle WRITING questions (object with text and files)
      else if (questionType === 'WRITING') {
        // WRITING questions need manual grading by teacher
        if (studentAnswer && typeof studentAnswer === 'object') {
          isCorrect = false
          partialScore = 0
        } else if (typeof studentAnswer === 'string' && studentAnswer.trim().length > 0) {
          isCorrect = false
          partialScore = 0
        }
      }
      // Handle FORM questions (can be object or string)
      else if (questionType === 'FORM') {
        let studentAnswerText = studentAnswer
        if (studentAnswer && typeof studentAnswer === 'object' && !Array.isArray(studentAnswer)) {
          studentAnswerText = Object.values(studentAnswer).join(' ').trim()
        }

        if (typeof studentAnswerText === 'string' && typeof correctAnswer === 'string') {
          isCorrect = compareAnswers(studentAnswerText, correctAnswer)
        } else {
          isCorrect = false
        }

        partialScore = isCorrect ? 1 : 0
        if (isCorrect) {
          correctCount++
          achievedRawScore += questionPoints
        }
      }
      // Handle 1A (single choice) - standard string comparison
      else {
        if (typeof studentAnswer === 'string' && typeof correctAnswer === 'string') {
          isCorrect = compareAnswersWithImageMap(
            studentAnswer,
            correctAnswer,
            question.imageMap
          )
        } else {
          isCorrect = false
        }

        console.log('  - 1A Result:', { isCorrect, studentType: typeof studentAnswer, correctType: typeof correctAnswer })

        partialScore = isCorrect ? 1 : 0
        if (isCorrect) {
          correctCount++
          achievedRawScore += questionPoints
        }
      }

      detailedResults.push({
        questionIndex: index,
        isCorrect: isCorrect,
        partialScore: partialScore,
        questionType: questionType,
        points: questionPoints // Save raw points for reference
      })
    })

    console.log('\n Grading completed:')
    console.log('  - Correct count:', correctCount)
    console.log('  - Total questions:', totalQuestions)
    console.log(`  - Raw Score: ${achievedRawScore}/${maxRawScore}`)

    // Tính điểm theo tỷ lệ % dựa trên điểm gốc và quy đổi về thang 10
    const rawPercentage = maxRawScore > 0 ? achievedRawScore / maxRawScore : 0
    const score = Math.round(rawPercentage * 10 * 100) / 100
    const percentage = Math.round(rawPercentage * 100 * 100) / 100

    // 🔍 Check if test has essay questions
    const hasEssayQuestions = session.shuffledQuestions.some((q: any) => {
      const type = (q.type || '1A').toUpperCase()
      return type === 'WRITING' || type === 'FORM'
    })

    // 5. Tính thời gian làm bài
    // *** FIX: Tính dựa trên thời gian thực tế từ startTime đến currentTime ***
    // Điều này đảm bảo thời gian luôn được tính chính xác, ngay cả khi không chọn đáp án nào
    const currentTime = new Date()
    const sessionStartTime = new Date(session.startTime)
    const actualTimeSpentMs = currentTime.getTime() - sessionStartTime.getTime() // milliseconds
    const actualTimeSpentSeconds = Math.floor(actualTimeSpentMs / 1000) // seconds

    // Tính thời gian từ remainingTime (để so sánh)
    const testDurationSeconds = session.testDuration * 60 // Tổng thời gian qui định (giây)
    const remainingTimeSeconds = session.remainingTime || 0 // Thời gian còn lại (giây)
    const timeSpentFromRemaining = testDurationSeconds - remainingTimeSeconds

    // Sử dụng thời gian thực tế (actual) để đảm bảo chính xác
    // Giới hạn tối đa bằng testDuration để tránh trường hợp vượt quá
    const timeSpent = Math.min(actualTimeSpentSeconds, testDurationSeconds)

    console.log('⏱️ Time calculation:', {
      testDurationSeconds,
      remainingTimeSeconds,
      actualTimeSpentSeconds,
      timeSpentFromRemaining,
      timeSpentFinal: timeSpent,
      timeSpentMinutes: Math.floor(timeSpent / 60),
      startTime: sessionStartTime.toISOString(),
      currentTime: currentTime.toISOString()
    })

    // 6. Cập nhật hoặc tạo record trong testAttempt
    // Note: existingAttempt already fetched in parallel queries above

    const newAttemptCount = existingAttempt ? (existingAttempt.attemptCount || 1) + 1 : 1

    // *** TỐI ƯU: Chỉ lưu thông tin tối thiểu của shuffledQuestions để giảm kích thước ***
    const optimizedShuffledQuestions = (session.shuffledQuestions || []).map((q: any) => ({
      _id: q._id,
      questionText: q.questionText || q.question,
      type: q.type,
      answers: q.answers, // Danh sách đáp án (đã shuffle)
      correctAnswer: q.correctAnswer,
      imageMap: q.imageMap, // THÊM IMAGEMAP ĐỂ CHẤM ĐIỂM ĐÚNG
      points: q.points || 0, // THÊM ĐIỂM SỐ
      image: q.image
    }))

    // Tạo thông tin attempt mới nhất
    const latestAttemptData = {
      score: score,
      percentage: percentage,
      correctAnswers: correctCount,
      totalQuestions: totalQuestions,
      answers: processedFinalAnswers || session.selectedAnswers,
      answerFiles: answerFiles, // *** LƯU FILES ĐÍNH KÈM ***
      detailedResults: detailedResults,
      shuffledQuestions: optimizedShuffledQuestions, // *** LƯU DANH SÁCH CÂU HỎI TỐI ƯU ***
      startTime: sessionStartTime,
      submitTime: currentTime,
      timeSpent: timeSpent,
      remainingTime: session.remainingTime || 0,
      submissionType: submissionType,
      sessionId: sessionId,
      warningCount: session.violationCount || 0, // *** LƯU SỐ LẦN VI PHẠM ***
      violations: session.violations || [] // *** LƯU CHI TIẾT VI PHẠM ***
    }

    const testAttemptData = existingAttempt ? {
      // Update existing document
      $set: {
        // *** Cập nhật thông tin attempt mới nhất ***
        // Spread latestAttemptData but exclude violations to avoid conflict with $setOnInsert
        score: latestAttemptData.score,
        percentage: latestAttemptData.percentage,
        correctAnswers: latestAttemptData.correctAnswers,
        totalQuestions: latestAttemptData.totalQuestions,
        answers: latestAttemptData.answers,
        answerFiles: latestAttemptData.answerFiles,
        detailedResults: latestAttemptData.detailedResults,
        shuffledQuestions: latestAttemptData.shuffledQuestions,
        startTime: latestAttemptData.startTime,
        submitTime: latestAttemptData.submitTime,
        timeSpent: latestAttemptData.timeSpent,
        remainingTime: latestAttemptData.remainingTime,
        submissionType: latestAttemptData.submissionType,
        sessionId: latestAttemptData.sessionId,
        warningCount: latestAttemptData.warningCount,
        violations: latestAttemptData.violations,
        studentName: session.studentName,
        isSubmitted: true,
        attemptCount: newAttemptCount,
        updatedAt: currentTime,

        // *** Lưu lịch sử các lần làm ***
        [`attempts.${newAttemptCount - 1}`]: {
          ...latestAttemptData,
          attemptNumber: newAttemptCount,
          createdAt: currentTime
        }
      }
    } : {
      // Create new document
      _id: new ObjectId(),
      studentId: new ObjectId(studentId), // Dùng ObjectId
      testId: new ObjectId(testId),
      testTitle: session.testTitle,
      studentName: session.studentName,

      // *** Kết quả attempt hiện tại ***
      ...latestAttemptData,
      isSubmitted: true,
      attemptCount: 1,

      // *** Lịch sử các lần làm ***
      attempts: {
        0: {
          ...latestAttemptData,
          attemptNumber: 1,
          createdAt: currentTime
        }
      },

      // *** Metadata ***
      deviceFingerprint: session.deviceFingerprint,
      violations: session.violations || [],
      createdAt: currentTime,
      updatedAt: currentTime
    }

    // 7. Upsert vào collection testAttempt
    const upsertStartTime = Date.now()
    const attemptResult = existingAttempt
      ? await db.collection('testAttempt').updateOne(
        { studentId: new ObjectId(studentId), testId: new ObjectId(testId) },
        testAttemptData
      )
      : await db.collection('testAttempt').insertOne(testAttemptData)
    console.log(`⏱️ Attempt upsert time: ${Date.now() - upsertStartTime}ms`)

    // 8. *** DEFERRED CLEANUP: Xóa backup trong background ***
    // Don't wait for cleanup to complete - do it asynchronously
    db.collection('test_restore').deleteMany({
      studentId: new ObjectId(studentId),
      testId: testId
    }).then(result => {
      console.log(` Background cleanup completed: ${result.deletedCount} sessions deleted`)
    }).catch(error => {
      console.error('❌ Background cleanup failed:', error)
    })

    db.collection('deviceSessions').updateMany(
      { userId: new ObjectId(studentId), testId },
      { $set: { testId: null, sessionId: null } }
    ).catch(e => console.error('Failed to update device sessions:', e));

    const totalTime = Date.now() - startTime

    // Performance summary với format đẹp
    console.log('\n' + '='.repeat(60))
    console.log('🚀 SUBMIT PERFORMANCE REPORT')
    console.log('='.repeat(60))
    console.log(`⏱️  Total Submit Time:      ${totalTime}ms`)
    console.log(`🔌 DB Connection:          ${dbConnectTime - startTime}ms`)
    console.log(`⚡ Parallel Queries:       ${Date.now() - parallelStartTime}ms`)
    console.log(`🖼️  Image Detection:        ${hasImages ? (Date.now() - imageProcessStartTime) : 0}ms`)
    console.log(`💾 Attempt Upsert:         ${Date.now() - upsertStartTime}ms`)
    console.log('='.repeat(60))

    // Performance rating
    let rating = ' SLOW'
    if (totalTime < 200) rating = '🔥 EXCELLENT'
    else if (totalTime < 500) rating = ' GOOD'
    else if (totalTime < 1000) rating = '⚡ ACCEPTABLE'

    console.log(`📊 Performance Rating:     ${rating} (${totalTime}ms)`)
    console.log('='.repeat(60) + '\n')

    // 9. Trả về kết quả ngay lập tức (không chờ cleanup)
    return NextResponse.json({
      success: true,
      message: 'Nộp bài thành công',
      result: {
        attemptId: existingAttempt ? existingAttempt._id : (attemptResult as any).insertedId,
        score: score,
        percentage: percentage,
        correctAnswers: correctCount,
        totalQuestions: totalQuestions,
        timeSpent: timeSpent,
        submissionType: submissionType,
        canViewResults: testConfig.showResults || false,
        attemptCount: newAttemptCount,
        hasEssayQuestions: hasEssayQuestions
      },
      performance: {
        totalTime: totalTime,
        dbConnectionTime: dbConnectTime - startTime,
        parallelQueriesTime: Date.now() - parallelStartTime,
        imageProcessTime: hasImages ? (Date.now() - imageProcessStartTime) : 0,
        upsertTime: Date.now() - upsertStartTime,
        rating: rating
      }
    })

  } catch (error) {
    console.error('❌ Error submitting test:', error)
    console.error('Error details:', {
      name: error instanceof Error ? error.name : 'Unknown',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })

    return NextResponse.json({
      error: 'Failed to submit test',
      message: error instanceof Error ? error.message : 'Lỗi khi nộp bài kiểm tra',
      details: process.env.NODE_ENV === 'development' ? String(error) : undefined
    }, { status: 500 })
  }
  // Note: No finally block needed - connection pool handles cleanup
}

// GET - Kiểm tra trạng thái nộp bài
export async function GET(request: NextRequest) {
  try {
    const currentUser = getUserFromCookie(request)
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized', message: 'Bạn chưa đăng nhập' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')
    const testId = searchParams.get('testId')

    if (!studentId || !testId) {
      return NextResponse.json({
        error: 'Missing parameters'
      }, { status: 400 })
    }

    if (currentUser.id !== studentId && currentUser.role !== 'admin' && currentUser.role !== 'teacher') {
      return NextResponse.json({ error: 'Forbidden', message: 'Không có quyền truy cập' }, { status: 403 })
    }

    const db = await getDb('CTUT-TEST')

    // Kiểm tra xem đã nộp bài chưa
    const submission = await db.collection('testAttempt').findOne({
      studentId: new ObjectId(studentId),
      testId: new ObjectId(testId),
      isSubmitted: true
    })

    return NextResponse.json({
      isSubmitted: !!submission,
      submission: submission || null
    })

  } catch (error) {
    console.error('Error checking submission status:', error)
    return NextResponse.json({
      error: 'Failed to check submission status'
    }, { status: 500 })
  }
  // Note: No finally block needed - connection pool handles cleanup
}