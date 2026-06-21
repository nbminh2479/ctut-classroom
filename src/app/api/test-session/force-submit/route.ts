// API endpoint for teacher to manually force submit a student's test
import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function POST(request: NextRequest) {
  try {
    // Kiểm tra authentication và role
    const authCookie = request.cookies.get('auth_user')
    if (!authCookie) {
      return NextResponse.json({ message: 'Unauthorized - No authentication' }, { status: 401 })
    }

    let currentUser
    try {
      currentUser = JSON.parse(authCookie.value)
    } catch (error) {
      return NextResponse.json({ message: 'Unauthorized - Invalid authentication' }, { status: 401 })
    }

    // Kiểm tra role phải là teacher
    if (currentUser.role !== 'teacher') {
      return NextResponse.json({ message: 'Forbidden - Teacher access only' }, { status: 403 })
    }

    const { sessionId, studentId, testId, teacherId, reason } = await request.json()

    if (!sessionId || !studentId || !testId || !teacherId) {
      return NextResponse.json({
        error: 'Missing required fields',
        message: 'Thiếu thông tin cần thiết'
      }, { status: 400 })
    }

    // Kiểm tra teacherId phải khớp với user đang đăng nhập
    if (currentUser.id !== teacherId) {
      return NextResponse.json({ message: 'Forbidden - Cannot force submit for other teachers' }, { status: 403 })
    }

    await client.connect()
    const db = client.db('CTUT-TEST')

    // Verify teacher has permission for this test
    const test = await db.collection('test').findOne({ _id: new ObjectId(testId) })
    if (!test) {
      return NextResponse.json({
        error: 'Test not found',
        message: 'Không tìm thấy bài kiểm tra'
      }, { status: 404 })
    }

    // Check if teacher is the creator (optional - you can add more permission checks)
    if (test.userId && test.userId !== teacherId && test.createdBy !== teacherId) {
      console.warn(' Teacher attempting to force submit - different creator:', {
        teacherId,
        testCreator: test.userId || test.createdBy
      })
      // Optionally block or allow - for now we'll allow
    }

    // Find the student's active session
    const session = await db.collection('test_restore').findOne({
      sessionId,
      studentId: new ObjectId(studentId),
      testId,
      status: { $in: ['ACTIVE', 'PAUSED'] }
    })

    if (!session) {
      return NextResponse.json({
        error: 'Session not found or already submitted',
        message: 'Không tìm thấy phiên làm bài hoặc đã nộp rồi'
      }, { status: 404 })
    }

    // Check if already submitted
    const existingAttempt = await db.collection('testAttempt').findOne({
      studentId: new ObjectId(studentId),
      testId: new ObjectId(testId),
      isSubmitted: true
    })

    if (existingAttempt) {
      return NextResponse.json({
        error: 'Already submitted',
        message: 'Học sinh này đã nộp bài rồi'
      }, { status: 400 })
    }

    // Calculate time spent
    const startTime = session.startTime ? new Date(session.startTime).getTime() : Date.now()
    const currentTime = Date.now()
    const timeSpent = Math.floor((currentTime - startTime) / 1000) // in seconds

    // Get answers from session
    const selectedAnswers = session.selectedAnswers || {}
    const shuffledQuestions = session.shuffledQuestions || []

    // Calculate score (only for auto-gradable questions)
    let correctCount = 0
    let maxRawScore = 0
    let achievedRawScore = 0
    let hasEssayQuestions = false
    let totalQuestions = shuffledQuestions.length

    const defaultPointsPerQuestion = totalQuestions > 0 ? 10 / totalQuestions : 0

    shuffledQuestions.forEach((question: any, index: number) => {
      const questionType = question.type?.toUpperCase() || '1A'
      const questionPoints = question.points !== undefined ? question.points : defaultPointsPerQuestion
      maxRawScore += questionPoints

      if (questionType === 'WRITING' || questionType === 'FORM') {
        hasEssayQuestions = true
      } else {
        const studentAnswer = selectedAnswers[index]
        const correctAnswer = question.correctAnswer
        
        let isCorrect = false

        if (questionType === '2A') {
          // Multiple choice - compare arrays
          if (Array.isArray(studentAnswer) && Array.isArray(correctAnswer)) {
            const sorted1 = [...studentAnswer].sort()
            const sorted2 = [...correctAnswer].sort()
            if (JSON.stringify(sorted1) === JSON.stringify(sorted2)) {
              isCorrect = true
            }
          }
        } else {
          // Single choice or fill-in
          if (studentAnswer === correctAnswer) {
            isCorrect = true
          }
        }
        
        if (isCorrect) {
          correctCount++
          achievedRawScore += questionPoints
        }
      }
    })

    const rawPercentage = maxRawScore > 0 ? achievedRawScore / maxRawScore : 0
    const autoScore = Math.round(rawPercentage * 10 * 100) / 100

    // Create test attempt record
    const attemptData = {
      studentId: new ObjectId(studentId),
      studentName: session.studentName || 'Unknown',
      testId: new ObjectId(testId),
      shuffledQuestions: shuffledQuestions,
      selectedAnswers: selectedAnswers,
      answerOrders: session.answerOrders || [],
      score: hasEssayQuestions ? null : autoScore,
      correctAnswers: correctCount,
      totalQuestions: shuffledQuestions.length,
      timeSpent: timeSpent,
      isSubmitted: true,
      submittedAt: new Date(),
      submitTime: new Date(),
      submissionType: 'teacher_forced',
      violationCount: session.violationCount || 0,
      violations: session.violations || [],
      forcedBy: teacherId,
      forceReason: reason || 'Teacher manually forced submission',
      attemptCount: 1,
      requiresManualGrading: hasEssayQuestions
    }

    // Check for existing attempt (in case of retake)
    const existingRecord = await db.collection('testAttempt').findOne({
      studentId: new ObjectId(studentId),
      testId: new ObjectId(testId)
    })

    if (existingRecord) {
      attemptData.attemptCount = (existingRecord.attemptCount || 0) + 1
    }

    const insertResult = await db.collection('testAttempt').insertOne(attemptData)

    // Update session status
    await db.collection('test_restore').updateOne(
      { _id: session._id },
      {
        $set: {
          status: 'SUBMITTED',
          isSubmitted: true,
          submittedAt: new Date(),
          forcedBy: teacherId,
          forceReason: reason || 'Teacher manually forced submission'
        }
      }
    )

    // Clear testId and sessionId from deviceSessions
    await db.collection('deviceSessions').updateMany(
      { userId: new ObjectId(studentId), testId },
      { $set: { testId: null, sessionId: null } }
    ).catch(e => console.error('Failed to update device sessions:', e));

    console.log(' Teacher forced submission:', {
      attemptId: insertResult.insertedId,
      studentId,
      testId,
      teacherId,
      score: autoScore,
      violationCount: session.violationCount || 0
    })

    return NextResponse.json({
      success: true,
      attemptId: insertResult.insertedId.toString(),
      score: hasEssayQuestions ? null : autoScore,
      correctAnswers: correctCount,
      totalQuestions: shuffledQuestions.length,
      timeSpent,
      hasEssayQuestions,
      violationCount: session.violationCount || 0,
      message: 'Đã thu bài thành công'
    })
  } catch (error) {
    console.error('Error forcing submission:', error)
    return NextResponse.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Lỗi hệ thống'
    }, { status: 500 })
  }
}
