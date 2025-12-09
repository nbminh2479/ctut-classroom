import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import clientPromise from '@/lib/mongodb'
import { compare2AAnswers } from '@/lib/answerImageId'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ testId: string; attemptId: string }> }
) {
  try {
    const { testId, attemptId } = await params
    const { grades } = await request.json()

    if (!grades || !Array.isArray(grades)) {
      return NextResponse.json(
        { message: 'Dữ liệu điểm không hợp lệ' },
        { status: 400 }
      )
    }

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

    // Calculate auto-graded score
    let autoGradedScore = 0
    const questionsList = attempt.shuffledQuestions || attempt.questions || []
    
    // Calculate default points per question if not specified
    const totalQuestions = questionsList.length
    const defaultPointsPerQuestion = totalQuestions > 0 ? 10 / totalQuestions : 0
    
    // Build detailedResults array for proper score tracking
    const detailedResults = questionsList.map((question: any, index: number) => {
      const questionType = (question.type || question.questionType || '1A').toUpperCase()
      // Use question.points if available, otherwise use default points
      const questionPoints = question.points || defaultPointsPerQuestion
      
      // Auto-grade multiple choice questions
      if (questionType === 'MULTIPLE_CHOICE' || questionType === '1A' || questionType === '2A') {
        const studentAnswer = attempt.answers?.[index]
        let isCorrect = false
        let partialScore = 0

        // Handle 2A with partial scoring
        if (questionType === '2A' && Array.isArray(question.correctAnswer) && question.correctAnswer.length > 1) {
          const result = compare2AAnswers(studentAnswer, question.correctAnswer)
          isCorrect = result.isCorrect
          partialScore = result.score // 0, 0.5, or 1
          const score = partialScore * questionPoints
          autoGradedScore += score
        }
        // Handle 1A and other multiple choice
        else if (Array.isArray(question.correctAnswer) && Array.isArray(studentAnswer)) {
          const sortedCorrect = [...question.correctAnswer].sort()
          const sortedStudent = [...studentAnswer].sort()
          isCorrect = JSON.stringify(sortedCorrect) === JSON.stringify(sortedStudent)
          partialScore = isCorrect ? 1 : 0
          const score = partialScore * questionPoints
          autoGradedScore += score
        } else {
          isCorrect = String(studentAnswer) === String(question.correctAnswer)
          partialScore = isCorrect ? 1 : 0
          const score = partialScore * questionPoints
          autoGradedScore += score
        }

        return {
          questionIndex: index,
          isCorrect,
          partialScore,
          points: questionPoints
        }
      }
      // Handle manual grading for WRITING and FORM
      else if (questionType === 'WRITING' || questionType === 'FORM') {
        const manualGrade = grades.find((g: any) => g.questionIndex === index)
        const manualScore = manualGrade?.manualScore || 0
        
        return {
          questionIndex: index,
          isCorrect: manualScore > 0,
          partialScore: questionPoints > 0 ? manualScore / questionPoints : 0,
          points: questionPoints
        }
      }
      
      return {
        questionIndex: index,
        isCorrect: false,
        partialScore: 0,
        points: questionPoints
      }
    })

    // Calculate manual score
    const manualGradedScore = grades.reduce((sum: number, grade: any) => {
      return sum + (grade.manualScore || 0)
    }, 0)

    // Total score
    const totalScore = autoGradedScore + manualGradedScore

    // Update the attempt with manual grades and detailedResults
    const updateResult = await db.collection('testAttempt').updateOne(
      { _id: new ObjectId(attemptId) },
      {
        $set: {
          manualGrades: grades,
          detailedResults: detailedResults, // Update detailedResults for score tracking
          autoGradedScore,
          manualGradedScore,
          totalScore,
          score: totalScore, // Update main score field
          isGraded: true,
          gradedAt: new Date()
        }
      }
    )

    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không thể cập nhật điểm' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      autoGradedScore,
      manualGradedScore,
      totalScore
    })

  } catch (error) {
    console.error('Error saving grades:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lưu điểm' },
      { status: 500 }
    )
  }
}
