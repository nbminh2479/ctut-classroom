import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

let client: MongoClient | null = null

async function getMongoClient() {
  if (!client) {
    client = new MongoClient(process.env.MONGODB_URI as string)
    await client.connect()
  }
  return client
}

// GET - Lấy kết quả bài kiểm tra
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params

    if (!testId || !ObjectId.isValid(testId)) {
      return NextResponse.json(
        { error: 'Invalid test ID' },
        { status: 400 }
      )
    }

    const mongoClient = await getMongoClient()
    const db = mongoClient.db('CTUT-TEST')

    // Get test information
    const test = await db.collection('test').findOne({
      _id: new ObjectId(testId)
    })

    if (!test) {
      return NextResponse.json(
        { error: 'Test not found' },
        { status: 404 }
      )
    }

    // Get all test attempts for this test
    const attempts = await db.collection('testAttempt').find({
      testId: testId
    }).toArray()

    // Get active/paused sessions from test_restore to include violation info for in-progress tests
    const activeSessions = await db.collection('test_restore').find({
      testId: testId,
      status: { $in: ['ACTIVE', 'PAUSED'] }
    }).toArray()

    // Create a map of active sessions by studentId
    const sessionMap = new Map()
    activeSessions.forEach(session => {
      const studentId = session.studentId?.toString()
      if (studentId) {
        sessionMap.set(studentId, {
          violations: session.violations || [],
          violationCount: session.violationCount || 0,
          status: 'in-progress',
          sessionId: session.sessionId
        })
      }
    })

    // Create a map of questions from the test with their correct answers
    const questionsMap = new Map()
    if (test.questions) {
      test.questions.forEach((question: any) => {
        questionsMap.set(question._id?.toString() || question.id?.toString(), {
          question: question.question,
          correctAnswer: question.correctAnswer,
          type: question.type,
          options: question.options
        })
      })
    }

    // Process attempts to include additional information
    const processedAttempts = attempts.map((attempt: any) => {
      // Check if the test has writing questions that need manual grading
      const hasWritingQuestions = attempt.answers?.some((answer: any) => 
        answer.questionType === 'WRITING'
      )

      // Check if any writing questions still need grading
      const needsGrading = attempt.answers?.some((answer: any) => 
        answer.questionType === 'WRITING' && answer.needsManualGrading !== false
      )

      // Calculate actual time taken
      let timeTaken = null
      if (attempt.startTime && attempt.endTime) {
        const start = new Date(attempt.startTime)
        const end = new Date(attempt.endTime)
        timeTaken = Math.round((end.getTime() - start.getTime()) / (1000 * 60)) // minutes
      }

      // Enrich answers with correct answers from original questions
      const enrichedAnswers = attempt.answers?.map((answer: any) => {
        const questionInfo = questionsMap.get(answer.questionId?.toString())
        return {
          ...answer,
          correctAnswer: questionInfo?.correctAnswer || null,
          originalQuestion: questionInfo?.question || answer.question,
          options: questionInfo?.options || null
        }
      }) || []

      return {
        ...attempt,
        answers: enrichedAnswers,
        hasWritingQuestions,
        needsGrading,
        timeTaken,
        // Ensure score is a number
        score: typeof attempt.score === 'number' ? attempt.score : 0,
        // Add student email if available (you might need to join with users collection)
        studentEmail: attempt.studentEmail || null,
        // Add violation info
        violations: attempt.violations || [],
        violationCount: attempt.violationCount || 0,
        warningCount: attempt.violationCount || 0 // For backward compatibility
      }
    })

    // Get student information for attempts (join with users collection)
    const studentIds = [...new Set(processedAttempts.map((attempt: any) => attempt.studentId))]
    const students = await db.collection('users').find({
      _id: { $in: studentIds.map(id => typeof id === 'string' ? new ObjectId(id) : id) }
    }).toArray()

    // Create a map of student info
    const studentMap = new Map()
    students.forEach(student => {
      studentMap.set(student._id.toString(), {
        email: student.email,
        fullName: student.fullName || student.username
      })
    })

    // Add student info to attempts
    const enrichedAttempts = processedAttempts.map((attempt: any) => {
      const studentInfo = studentMap.get(attempt.studentId?.toString())
      const sessionInfo = sessionMap.get(attempt.studentId?.toString())
      
      // Determine status: if there's an active session, use session status, otherwise use attempt status
      const status = sessionInfo ? sessionInfo.status : (attempt.isSubmitted ? 'completed' : 'in-progress')
      
      // Get violations from session (for in-progress) or attempt (for completed)
      const violations = sessionInfo?.violations || attempt.violations || []
      const violationCount = sessionInfo?.violationCount || attempt.violationCount || 0
      
      return {
        ...attempt,
        id: sessionInfo?.sessionId || attempt._id?.toString() || attempt.sessionId,
        studentEmail: studentInfo?.email || null,
        studentName: attempt.studentName || studentInfo?.fullName || 'Unknown Student',
        status: status,
        violations: violations,
        violationCount: violationCount,
        warningCount: violationCount // For backward compatibility
      }
    })

    const testInfo = {
      _id: test._id,
      title: test.title,
      description: test.description,
      duration: test.duration,
      totalQuestions: test.totalQuestions,
      passingScore: test.passingScore,
      maxAttempts: test.maxAttempts,
      createdAt: test.createdAt,
      hasWritingQuestions: test.questions?.some((q: any) => q.type === 'WRITING') || false
    }

    return NextResponse.json({
      testInfo,
      attempts: enrichedAttempts
    })

  } catch (error) {
    console.error('Error fetching test results:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}