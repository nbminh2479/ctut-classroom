import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import clientPromise from '@/lib/mongodb'
import { compare2AAnswers, compareAnswersWithImageMap } from '@/lib/answerImageId'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string; attemptId: string }> }
) {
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

    const { testId, attemptId } = await params
    const client = await clientPromise
    const db = client.db('CTUT-TEST')

    // Fetch test attempt
    const attempt = await db.collection('testAttempt').findOne({
      _id: new ObjectId(attemptId)
    })

    if (!attempt) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài làm' },
        { status: 404 }
      )
    }

    // Fetch test configuration
    const test = await db.collection('test').findOne({
      _id: new ObjectId(testId)
    })

    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    // Kiểm tra test có phải của giáo viên này không
    if (test.createdBy !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - You can only grade your own tests' }, { status: 403 })
    }

    // Fetch user info
    const user = await db.collection('users').findOne({
      _id: new ObjectId(attempt.studentId)
    })

    const studentName = user?.name || attempt.studentName || 'Học sinh không rõ'

    // Process questions and answers
    // Use shuffledQuestions from the attempt (this is what submit API saves)
    const questionsList = attempt.shuffledQuestions || attempt.questions || []
    
    // Calculate default points per question if not specified
    const totalQuestionsCount = questionsList.length
    const defaultPointsPerQuestion = totalQuestionsCount > 0 ? 10 / totalQuestionsCount : 0
    
    const questions = questionsList.map((question: any, index: number) => {
      const studentAnswer = attempt.answers?.[index]
      const questionType = (question.type || question.questionType || '1A').toUpperCase()
      // Use question.points if available, otherwise use default points
      const questionPoints = question.points || defaultPointsPerQuestion
      
      let isCorrect = false
      let autoScore = 0

      // Auto-grade multiple choice questions (1A and 2A)
      if (questionType === 'MULTIPLE_CHOICE' || questionType === '1A' || questionType === '2A') {
        // Handle 2A with partial scoring
        if (questionType === '2A' && Array.isArray(question.correctAnswer) && question.correctAnswer.length > 1) {
          const result = compare2AAnswers(studentAnswer, question.correctAnswer)
          isCorrect = result.isCorrect
          autoScore = result.score * questionPoints // Partial score
        }
        // Handle 1A and other multiple choice
        else if (Array.isArray(question.correctAnswer) && Array.isArray(studentAnswer)) {
          // Multiple correct answers
          const sortedCorrect = [...question.correctAnswer].sort()
          const sortedStudent = [...studentAnswer].sort()
          isCorrect = JSON.stringify(sortedCorrect) === JSON.stringify(sortedStudent)
          autoScore = isCorrect ? questionPoints : 0
        } else {
          // Single correct answer - use compareAnswersWithImageMap for image support
          isCorrect = compareAnswersWithImageMap(
            String(studentAnswer || ''),
            String(question.correctAnswer || ''),
            question.imageMap // Use imageMap from question
          )
          autoScore = isCorrect ? questionPoints : 0
        }
      }

      // Get answer files if any
      const answerFiles = attempt.answerFiles?.[index] || []

      // Get existing manual scores and comments
      const existingGrade = attempt.manualGrades?.find(
        (g: any) => g.questionIndex === index
      )

      return {
        questionIndex: index,
        questionText: question.questionText || question.question,
        questionType: questionType,
        questionPoints: questionPoints, // Use calculated questionPoints with fallback
        correctAnswer: question.correctAnswer,
        answers: question.answers || [], // All possible answers for the question
        studentAnswer: studentAnswer || null,
        isCorrect,
        autoScore,
        manualScore: existingGrade?.manualScore || 0,
        teacherComment: existingGrade?.teacherComment || '',
        answerFiles
      }
    })

    // Calculate scores
    const autoGradedScore = questions
      .filter((q: any) => {
        const type = q.questionType.toUpperCase()
        return type === 'MULTIPLE_CHOICE' || type === '1A' || type === '2A'
      })
      .reduce((sum: number, q: any) => sum + q.autoScore, 0)

    const manualGradedScore = questions
      .filter((q: any) => {
        const type = q.questionType.toUpperCase()
        return type === 'WRITING' || type === 'FORM'
      })
      .reduce((sum: number, q: any) => sum + q.manualScore, 0)

    // Calculate maxRawScore
    let maxRawScore = 0
    questions.forEach((q: any) => {
      maxRawScore += q.questionPoints
    })

    const totalRawScore = autoGradedScore + manualGradedScore
    const rawPercentage = maxRawScore > 0 ? totalRawScore / maxRawScore : 0
    const totalScore = Math.round(rawPercentage * 10 * 100) / 100

    return NextResponse.json({
      studentName,
      testTitle: test.testName || 'Bài kiểm tra',
      totalQuestions: questions.length,
      autoGradedScore, // RAW
      manualGradedScore, // RAW
      totalRawScore, // RAW
      maxRawScore, // RAW
      totalScore, // SCALED to 10
      timeSpent: attempt.timeSpent || 0,
      questions,
      violations: Array.isArray(attempt.violations) ? attempt.violations : (attempt.violations ? [attempt.violations] : []),
      warningCount: attempt.warningCount || 0
    })

  } catch (error) {
    console.error('Error fetching student submission:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi tải bài làm' },
      { status: 500 }
    )
  }
}
