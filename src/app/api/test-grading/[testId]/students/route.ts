import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import clientPromise from '@/lib/mongodb'
import { compare2AAnswers } from '@/lib/answerImageId'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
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

    const { testId } = await params
    const client = await clientPromise
    const db = client.db('CTUT-TEST')

    console.log('🔍 Fetching grading data for test:', testId)

    // Fetch test info
    const test = await db.collection('test').findOne({
      _id: new ObjectId(testId)
    })

    console.log('📝 Test found:', !!test)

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

    // Check if test has writing questions
    const hasWritingQuestions = test.questions?.some((q: any) => {
      const type = q.questionType?.toUpperCase()
      return type === 'WRITING' || type === 'FORM'
    }) || false

    // Fetch all attempts for this test
    // Try both ObjectId and string format for backward compatibility
    const attempts = await db.collection('testAttempt')
      .find({ 
        $or: [
          { testId: new ObjectId(testId) },
          { testId: testId }
        ]
      })
      .toArray()

    console.log('📊 Attempts found:', attempts.length)
    
    if (attempts.length > 0) {
      console.log('Sample attempt:', {
        _id: attempts[0]._id,
        testId: attempts[0].testId,
        studentId: attempts[0].studentId,
        hasShuffledQuestions: !!attempts[0].shuffledQuestions,
        hasQuestions: !!attempts[0].questions
      })
    }

    if (attempts.length === 0) {
      return NextResponse.json({
        testInfo: {
          title: test.title || test.testName || 'Bài kiểm tra',
          totalQuestions: test.questions?.length || 0,
          hasWritingQuestions
        },
        attempts: [],
        stats: {
          total: 0,
          graded: 0,
          pending: 0
        }
      })
    }

    // Fetch user info for all students
    const userIds = attempts.map(attempt => attempt.studentId)
    const users = await db.collection('users')
      .find({ _id: { $in: userIds } })
      .toArray()

    const userMap = new Map(users.map(user => [user._id.toString(), user]))

    // Process each attempt
    const students = attempts.map(attempt => {
      const user = userMap.get(attempt.studentId.toString())
      const studentName = user?.name || attempt.studentName || 'Học sinh không rõ'

      // Calculate scores
      let autoScore = 0
      let hasEssayQuestions = false

      // Use shuffledQuestions (from submit API) or questions (fallback)
      const questionsList = attempt.shuffledQuestions || attempt.questions || []
      
      // Calculate default points per question if not specified
      const totalQuestionsCount = questionsList.length
      const defaultPointsPerQuestion = totalQuestionsCount > 0 ? 10 / totalQuestionsCount : 0
      
      questionsList.forEach((question: any, index: number) => {
        const questionType = (question.type || question.questionType || '1A').toUpperCase()
        // Use question.points if available, otherwise use default points
        const questionPoints = question.points || defaultPointsPerQuestion
        
        if (questionType === 'WRITING' || questionType === 'FORM') {
          hasEssayQuestions = true
        } else if (questionType === 'MULTIPLE_CHOICE' || questionType === '1A' || questionType === '2A') {
          const studentAnswer = attempt.answers?.[index]
          
          // Handle 2A with partial scoring
          if (questionType === '2A' && Array.isArray(question.correctAnswer) && question.correctAnswer.length > 1) {
            const result = compare2AAnswers(studentAnswer, question.correctAnswer)
            autoScore += result.score * questionPoints
          }
          // Handle 1A and other multiple choice
          else {
            let isCorrect = false
            if (Array.isArray(question.correctAnswer) && Array.isArray(studentAnswer)) {
              const sortedCorrect = [...question.correctAnswer].sort()
              const sortedStudent = [...studentAnswer].sort()
              isCorrect = JSON.stringify(sortedCorrect) === JSON.stringify(sortedStudent)
            } else {
              isCorrect = String(studentAnswer) === String(question.correctAnswer)
            }

            if (isCorrect) {
              autoScore += questionPoints
            }
          }
        }
      })

      const totalAnswered = Object.keys(attempt.answers || {}).length
      const totalScore = attempt.totalScore || attempt.score || autoScore
      const isGraded = attempt.isGraded || false

      return {
        attemptId: attempt._id.toString(),
        studentName,
        totalAnswered,
        totalQuestions: questionsList.length,
        autoScore: autoScore.toFixed(2),
        totalScore: totalScore.toFixed(2),
        timeSpent: attempt.timeSpent || 0,
        isGraded,
        hasEssayQuestions,
        needsManualGrading: hasEssayQuestions && !isGraded,
        submittedAt: attempt.submitTime || attempt.submittedAt || attempt.createdAt,
        violations: Array.isArray(attempt.violations) ? attempt.violations : (attempt.violations ? [attempt.violations] : []),
        warningCount: attempt.warningCount || 0
      }
    })

    // Sort by submission time (newest first)
    students.sort((a, b) => {
      const timeA = new Date(a.submittedAt).getTime()
      const timeB = new Date(b.submittedAt).getTime()
      return timeB - timeA
    })

    // Calculate statistics
    const stats = {
      total: students.length,
      graded: students.filter(s => s.isGraded).length,
      pending: students.filter(s => !s.isGraded && s.hasEssayQuestions).length
    }

    // Check if any attempt has scoresPublished = true
    const scoresPublished = attempts.some(a => a.scoresPublished === true)

    return NextResponse.json({
      testInfo: {
        title: test.title || test.testName || 'Bài kiểm tra',
        totalQuestions: test.questions?.length || 0,
        hasWritingQuestions,
        scoresPublished: scoresPublished
      },
      attempts: students,
      stats
    })

  } catch (error) {
    console.error('❌ Error fetching students:', error)
    console.error('Error details:', {
      name: (error as Error).name,
      message: (error as Error).message,
      stack: (error as Error).stack
    })
    return NextResponse.json(
      { 
        message: 'Lỗi server khi tải danh sách học sinh',
        error: (error as Error).message 
      },
      { status: 500 }
    )
  }
}
