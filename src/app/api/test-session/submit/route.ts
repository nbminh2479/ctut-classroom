import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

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

    console.log('📤 Submitting test:', {
      sessionId,
      studentId,
      testId,
      submissionType,
      answersCount: Object.keys(finalAnswers || {}).length
    })

    if (!sessionId || !studentId || !testId) {
      return NextResponse.json({
        error: 'Missing required fields',
        message: 'Thiếu thông tin cần thiết để nộp bài'
      }, { status: 400 })
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // 1. Tìm session hiện tại
    const session = await db.collection('test_restore').findOne({
      sessionId,
      studentId,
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

    // 4. Tính điểm dựa trên đáp án đúng
    let correctCount = 0
    let totalQuestions = session.shuffledQuestions.length
    const detailedResults: any[] = []

    session.shuffledQuestions.forEach((question: any, index: number) => {
      const studentAnswer = finalAnswers[index] || session.selectedAnswers[index]
      const correctAnswer = question.correctAnswer
      const isCorrect = studentAnswer === correctAnswer
      
      if (isCorrect) {
        correctCount++
      }

      detailedResults.push({
        questionIndex: index,
        question: question.question,
        studentAnswer: studentAnswer || null,
        correctAnswer: correctAnswer,
        isCorrect: isCorrect,
        questionType: question.type || '1A'
      })
    })

    const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 10 * 100) / 100 : 0
    const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100 * 100) / 100 : 0

    // 5. Tính thời gian làm bài
    const currentTime = new Date()
    const startTime = new Date(session.startTime)
    const actualDuration = Math.floor((currentTime.getTime() - startTime.getTime()) / 1000) // seconds
    const timeSpent = Math.min(actualDuration, session.testDuration * 60) // không vượt quá thời gian qui định

    // 6. Tạo record trong testAttempt
    const testAttemptData = {
      _id: new ObjectId(),
      studentId,
      testId: new ObjectId(testId),
      sessionId,
      
      // *** Thông tin bài làm ***
      testTitle: session.testTitle,
      studentName: session.studentName,
      
      // *** Kết quả ***
      isSubmitted: true,
      score: score,
      percentage: percentage,
      correctAnswers: correctCount,
      totalQuestions: totalQuestions,
      
      // *** Chi tiết đáp án ***
      answers: finalAnswers || session.selectedAnswers,
      detailedResults: detailedResults,
      
      // *** Thông tin thời gian ***
      startTime: startTime,
      submitTime: currentTime,
      timeSpent: timeSpent, // seconds
      remainingTime: session.remainingTime || 0,
      
      // *** Thông tin nộp bài ***
      submissionType: submissionType,
      
      // *** Metadata ***
      deviceFingerprint: session.deviceFingerprint,
      violations: session.violations || [],
      
      createdAt: currentTime,
      updatedAt: currentTime
    }

    // 7. Lưu vào collection testAttempt
    const attemptResult = await db.collection('testAttempt').insertOne(testAttemptData)

    console.log('✅ Test attempt saved:', {
      attemptId: attemptResult.insertedId,
      score: score,
      correctCount: correctCount,
      totalQuestions: totalQuestions
    })

    // 8. *** CLEANUP: Xóa backup trong test_restore ***
    const deleteResult = await db.collection('test_restore').deleteMany({
      studentId: studentId,
      testId: testId
    })

    console.log('🗑️ Cleanup completed:', {
      deletedSessions: deleteResult.deletedCount,
      studentId: studentId,
      testId: testId
    })

    // 9. Trả về kết quả
    return NextResponse.json({
      success: true,
      message: 'Nộp bài thành công',
      result: {
        attemptId: attemptResult.insertedId,
        score: score,
        percentage: percentage,
        correctAnswers: correctCount,
        totalQuestions: totalQuestions,
        timeSpent: timeSpent,
        submissionType: submissionType,
        canViewResults: testConfig.showResults || false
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