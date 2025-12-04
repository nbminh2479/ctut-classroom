import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'
import { processAnswerImages } from '@/lib/answerImageProcessor'
import { compareAnswers, compare2AAnswers, convertAnswerToIdFormat } from '@/lib/answerImageId'

const client = new MongoClient(process.env.MONGODB_URI as string)

// POST - Nộp bài kiểm tra và cleanup
export async function POST(request: NextRequest) {
  try {
    const { 
      sessionId, 
      studentId, 
      testId,
      finalAnswers, // Object chứa tất cả đáp án cuối cùng
      submissionType = 'manual' // 'manual' hoặc 'auto' (hết thời gian)
    } = await request.json()



    if (!sessionId || !studentId || !testId) {
      return NextResponse.json({
        error: 'Missing required fields',
        message: 'Thiếu thông tin cần thiết để nộp bài'
      }, { status: 400 })
    }

    // Validate studentId là ObjectId hợp lệ
    if (!ObjectId.isValid(studentId)) {
      return NextResponse.json({
        error: 'Invalid student ID',
        message: 'ID học sinh không hợp lệ'
      }, { status: 400 })
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // 1. Tìm session hiện tại
    const session = await db.collection('test_restore').findOne({
      sessionId,
      studentId: new ObjectId(studentId), // Dùng ObjectId
      testId,
      status: { $in: ['ACTIVE', 'PAUSED'] }
    })

    if (!session) {
      return NextResponse.json({
        error: 'Session not found',
        message: 'Không tìm thấy phiên làm bài'
      }, { status: 404 })
    }

    // 2. Kiểm tra xem đã nộp bài chưa
    const existingSubmission = await db.collection('testAttempt').findOne({
      studentId,
      testId,
      isSubmitted: true
    })

    if (existingSubmission) {
      return NextResponse.json({
        error: 'Already submitted',
        message: 'Bài kiểm tra này đã được nộp rồi'
      }, { status: 400 })
    }

    // 3. Lấy thông tin bài test để tính điểm
    const testConfig = await db.collection('test').findOne({ 
      _id: new ObjectId(testId) 
    })

    if (!testConfig) {
      return NextResponse.json({
        error: 'Test not found',
        message: 'Không tìm thấy thông tin bài kiểm tra'
      }, { status: 404 })
    }

    // 3.5. 🖼️ Process all answers to convert images to UUID format for comparison
    // *** TỐI ƯU: Kiểm tra nhanh xem có image không mà không stringify toàn bộ ***
    let processedFinalAnswers: any = {}
    let hasImages = false
    
    // Quick check: just check first few answers
    for (const [key, answer] of Object.entries(finalAnswers || {}).slice(0, 10)) {
      if (typeof answer === 'string' && (answer.includes('data:image/') || answer.includes('<img'))) {
        hasImages = true
        break
      }
    }
    
    if (hasImages) {
      console.log(`🖼️ Images detected - processing answers...`)
      
      for (const [questionIndex, answer] of Object.entries(finalAnswers || {})) {
        try {
          let processedAnswer = answer
          
          // First, convert base64 to GridFS if needed
          if (typeof answer === 'string' && answer.includes('data:image/')) {
            processedAnswer = await processAnswerImages(answer, {
              studentId,
              testId,
              questionIndex: parseInt(questionIndex),
              sessionId
            })
          }
          
          // Then, convert <img> tags to [IMG:uuid] format for comparison
          if (typeof processedAnswer === 'string' && processedAnswer.includes('<img')) {
            const { formatted } = convertAnswerToIdFormat(processedAnswer)
            processedAnswer = formatted
          }
          
          // Handle arrays (for 2A questions)
          if (Array.isArray(processedAnswer)) {
            processedAnswer = processedAnswer.map((ans: any) => {
              if (typeof ans === 'string' && ans.includes('<img')) {
                const { formatted } = convertAnswerToIdFormat(ans)
                return formatted
              }
              return ans
            })
          }
          
          processedFinalAnswers[questionIndex] = processedAnswer
        } catch (error) {
          console.error(`❌ Failed to process images for question ${questionIndex}:`, error)
          processedFinalAnswers[questionIndex] = answer // Fallback to original
        }
      }
      console.log('✅ Image processing complete')
    } else {
      processedFinalAnswers = finalAnswers
    }

    // 4. Tính điểm dựa trên đáp án đúng
    let correctCount = 0
    let totalQuestions = session.shuffledQuestions.length
    const detailedResults: any[] = []

    session.shuffledQuestions.forEach((question: any, index: number) => {
      const studentAnswer = processedFinalAnswers[index] || session.selectedAnswers[index]
      const correctAnswer = question.correctAnswer
      const questionType = question.type || '1A'
      
      let isCorrect = false
      let partialScore = 0
      
      // Handle 2A questions with partial scoring
      if (questionType === '2A') {
        const result = compare2AAnswers(studentAnswer, correctAnswer)
        isCorrect = result.isCorrect
        partialScore = result.score
        
        // Add to total score (0, 0.5, or 1)
        correctCount += partialScore
      } else {
        // 1A, Form, Writing: binary scoring
        isCorrect = compareAnswers(studentAnswer, correctAnswer)
        partialScore = isCorrect ? 1 : 0
        
        if (isCorrect) {
          correctCount++
        }
      }

      // *** TỐI ƯU: Chỉ lưu thông tin cần thiết trong detailedResults ***
      detailedResults.push({
        questionIndex: index,
        isCorrect: isCorrect,
        partialScore: partialScore,
        questionType: questionType
      })
    })

    const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 10 * 100) / 100 : 0
    const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100 * 100) / 100 : 0

    // 5. Tính thời gian làm bài
    const currentTime = new Date()
    const startTime = new Date(session.startTime)
    const actualDuration = Math.floor((currentTime.getTime() - startTime.getTime()) / 1000) // seconds
    const timeSpent = Math.min(actualDuration, session.testDuration * 60) // không vượt quá thời gian qui định

    // 6. Cập nhật hoặc tạo record trong testAttempt
    const existingAttempt = await db.collection('testAttempt').findOne({
      studentId: new ObjectId(studentId), // Dùng ObjectId
      testId: new ObjectId(testId)
    })

    const newAttemptCount = existingAttempt ? (existingAttempt.attemptCount || 1) + 1 : 1
    
    // *** TỐI ƯU: Chỉ lưu thông tin tối thiểu của shuffledQuestions để giảm kích thước ***
    const optimizedShuffledQuestions = (session.shuffledQuestions || []).map((q: any) => ({
      _id: q._id,
      questionText: q.questionText || q.question,
      type: q.type,
      answers: q.answers, // Danh sách đáp án (đã shuffle)
      correctAnswer: q.correctAnswer,
      image: q.image
    }))
    
    // Tạo thông tin attempt mới nhất
    const latestAttemptData = {
      score: score,
      percentage: percentage,
      correctAnswers: correctCount,
      totalQuestions: totalQuestions,
      answers: processedFinalAnswers || session.selectedAnswers,
      detailedResults: detailedResults,
      shuffledQuestions: optimizedShuffledQuestions, // *** LƯU DANH SÁCH CÂU HỎI TỐI ƯU ***
      startTime: startTime,
      submitTime: currentTime,
      timeSpent: timeSpent,
      remainingTime: session.remainingTime || 0,
      submissionType: submissionType,
      sessionId: sessionId
    }

    const testAttemptData = existingAttempt ? {
      // Update existing document
      $set: {
        // *** Cập nhật thông tin attempt mới nhất ***
        ...latestAttemptData,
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
      },
      $setOnInsert: {
        _id: new ObjectId(),
        studentId: new ObjectId(studentId), // Dùng ObjectId
        testId: new ObjectId(testId),
        testTitle: session.testTitle,
        deviceFingerprint: session.deviceFingerprint,
        violations: session.violations || [],
        createdAt: existingAttempt?.createdAt || currentTime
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
    const attemptResult = existingAttempt 
      ? await db.collection('testAttempt').updateOne(
          { studentId: new ObjectId(studentId), testId: new ObjectId(testId) },
          testAttemptData
        )
      : await db.collection('testAttempt').insertOne(testAttemptData)

    // 8. *** CLEANUP: Xóa backup trong test_restore ***
    const deleteResult = await db.collection('test_restore').deleteMany({
      studentId: new ObjectId(studentId),
      testId: testId
    })

   

    // 9. Trả về kết quả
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
        attemptCount: newAttemptCount
      },
      cleanup: {
        deletedSessions: deleteResult.deletedCount
      }
    })

  } catch (error) {
    console.error('Error submitting test:', error)
    return NextResponse.json({
      error: 'Failed to submit test',
      message: 'Lỗi khi nộp bài kiểm tra'
    }, { status: 500 })
  } finally {
    await client.close()
  }
}

// GET - Kiểm tra trạng thái nộp bài
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')
    const testId = searchParams.get('testId')

    if (!studentId || !testId) {
      return NextResponse.json({
        error: 'Missing parameters'
      }, { status: 400 })
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // Kiểm tra xem đã nộp bài chưa
    const submission = await db.collection('testAttempt').findOne({
      studentId,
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
  } finally {
    await client.close()
  }
}