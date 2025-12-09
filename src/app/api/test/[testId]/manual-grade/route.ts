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

// POST - Chấm điểm thủ công cho câu tự luận
export async function POST(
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
    const { attemptId, questionId, manualScore, teacherComment } = await request.json()

    if (!testId || !attemptId || !questionId || manualScore === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    if (!ObjectId.isValid(attemptId)) {
      return NextResponse.json(
        { error: 'Invalid attempt ID' },
        { status: 400 }
      )
    }

    const mongoClient = await getMongoClient()
    const db = mongoClient.db('CTUT-TEST')

    // Kiểm tra test có phải của giáo viên này không
    const test = await db.collection('test').findOne({ _id: new ObjectId(testId) })
    if (!test) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 })
    }
    if (test.createdBy !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - You can only grade your own tests' }, { status: 403 })
    }

    // Find the test attempt
    const attempt = await db.collection('testAttempt').findOne({
      _id: new ObjectId(attemptId)
    })

    if (!attempt) {
      return NextResponse.json(
        { error: 'Test attempt not found' },
        { status: 404 }
      )
    }

    // Update the specific answer with manual score and comment
    const updatedAnswers = attempt.answers.map((answer: any) => {
      if (answer.questionId === questionId) {
        return {
          ...answer,
          manualScore: parseFloat(manualScore),
          teacherComment: teacherComment || '',
          needsManualGrading: false,
          gradedAt: new Date(),
          gradedBy: 'teacher' // You might want to pass the teacher's ID from the request
        }
      }
      return answer
    })

    // Update detailedResults as well
    const questionIndex = attempt.answers.findIndex((a: any) => a.questionId === questionId)
    const updatedDetailedResults = attempt.detailedResults ? [...attempt.detailedResults] : []
    
    if (questionIndex !== -1 && updatedDetailedResults[questionIndex]) {
      // Update the partialScore in detailedResults
      // Convert manualScore (0-10) to partialScore (0-1 or based on question points)
      const question = attempt.shuffledQuestions?.[questionIndex]
      const maxPoints = question?.points || (10 / (attempt.shuffledQuestions?.length || 1))
      const partialScore = parseFloat(manualScore) / maxPoints
      
      updatedDetailedResults[questionIndex] = {
        ...updatedDetailedResults[questionIndex],
        partialScore: partialScore,
        isCorrect: partialScore > 0.5, // Consider correct if > 50%
        questionType: 'WRITING'
      }
    }

    // Recalculate total score including manual scores
    let totalScore = 0
    updatedAnswers.forEach((answer: any, index: number) => {
      if (answer.questionType === 'WRITING') {
        // Use manual score for writing questions
        totalScore += answer.manualScore || 0
      } else {
        // Use partialScore from detailedResults for accurate calculation
        const detailedResult = updatedDetailedResults[index]
        if (detailedResult) {
          const question = attempt.shuffledQuestions?.[index]
          const maxPoints = question?.points || (10 / (attempt.shuffledQuestions?.length || 1))
          totalScore += detailedResult.partialScore * maxPoints
        } else {
          // Fallback to isCorrect
          totalScore += answer.isCorrect ? (10 / (attempt.shuffledQuestions?.length || 1)) : 0
        }
      }
    })

    // Kiểm tra xem tất cả câu tự luận đã được chấm chưa
    const allEssayGraded = updatedAnswers
      .filter((answer: any) => answer.questionType === 'WRITING')
      .every((answer: any) => answer.manualScore !== undefined && answer.manualScore !== null)

    // Nếu tất cả câu tự luận đã được chấm, tự động publish điểm
    const shouldPublishScores = allEssayGraded && updatedAnswers.some((answer: any) => answer.questionType === 'WRITING')

    // Update the attempt in database
    const updateResult = await db.collection('testAttempt').updateOne(
      { _id: new ObjectId(attemptId) },
      {
        $set: {
          answers: updatedAnswers,
          detailedResults: updatedDetailedResults,
          score: totalScore,
          scoresPublished: shouldPublishScores || attempt.scoresPublished || false, // Auto publish khi chấm xong hoặc giữ nguyên nếu đã publish
          publishedAt: shouldPublishScores && !attempt.scoresPublished ? new Date() : attempt.publishedAt,
          updatedAt: new Date()
        }
      }
    )

    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { error: 'Failed to update test attempt' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Manual grading saved successfully',
      newTotalScore: totalScore,
      scoresPublished: shouldPublishScores || attempt.scoresPublished || false,
      allEssayGraded: allEssayGraded
    })

  } catch (error) {
    console.error('Error saving manual grade:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}