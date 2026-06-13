import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import clientPromise from '@/lib/mongodb'
import { compare2AAnswers, compareAnswersWithImageMap } from '@/lib/answerImageId'

export async function POST(
  request: NextRequest,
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
          // Use compareAnswersWithImageMap for image-based answers
          isCorrect = compareAnswersWithImageMap(
            String(studentAnswer || ''),
            String(question.correctAnswer || ''),
            question.imageMap // Pass imageMap from question
          )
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

    // *** DYNAMIC SCALING ***
    let maxRawScore = 0
    questionsList.forEach((question: any) => {
      const defaultPointsPerQuestion = questionsList.length > 0 ? 10 / questionsList.length : 0
      maxRawScore += question.points !== undefined ? question.points : defaultPointsPerQuestion
    })

    const totalRawScore = autoGradedScore + manualGradedScore
    const rawPercentage = maxRawScore > 0 ? totalRawScore / maxRawScore : 0
    const totalScore = Math.round(rawPercentage * 10 * 100) / 100

    // Check if all essay questions have been graded
    const essayQuestions = questionsList.filter((q: any) => {
      const type = (q.type || q.questionType || '').toUpperCase()
      return type === 'WRITING' || type === 'FORM'
    })
    
    // All essay questions are graded if each has a grade entry
    const allEssayGraded = essayQuestions.every((q: any, idx: number) => {
      // Find the actual question index in the full questions list
      const questionIndex = questionsList.indexOf(q)
      return grades.some((g: any) => g.questionIndex === questionIndex)
    })

    // Auto-publish scores if all essay questions are graded
    const shouldPublish = essayQuestions.length > 0 ? allEssayGraded : true

    // Determine the attempt index in the attempts object
    const attemptNumber = attempt.attemptCount || attempt.attemptNumber || 1
    const attemptIndex = attemptNumber - 1 // 0-indexed

    // Prepare update operations
    const updateFields: any = {
      manualGrades: grades,
      detailedResults: detailedResults,
      autoGradedScore, // Note: This is now the RAW auto score
      manualGradedScore, // Note: This is now the RAW manual score
      maxRawScore,
      totalRawScore,
      totalScore, // This is the scaled score on 10-point scale
      score: totalScore,
      isGraded: true,
      gradedAt: new Date(),
      scoresPublished: shouldPublish,
      publishedAt: shouldPublish ? new Date() : null
    }

    // Also update the corresponding attempt in the attempts object
    const attemptsUpdateFields: any = {}
    attemptsUpdateFields[`attempts.${attemptIndex}.manualGrades`] = grades
    attemptsUpdateFields[`attempts.${attemptIndex}.detailedResults`] = detailedResults
    attemptsUpdateFields[`attempts.${attemptIndex}.autoGradedScore`] = autoGradedScore
    attemptsUpdateFields[`attempts.${attemptIndex}.manualGradedScore`] = manualGradedScore
    attemptsUpdateFields[`attempts.${attemptIndex}.maxRawScore`] = maxRawScore
    attemptsUpdateFields[`attempts.${attemptIndex}.totalRawScore`] = totalRawScore
    attemptsUpdateFields[`attempts.${attemptIndex}.totalScore`] = totalScore
    attemptsUpdateFields[`attempts.${attemptIndex}.score`] = totalScore
    attemptsUpdateFields[`attempts.${attemptIndex}.isGraded`] = true
    attemptsUpdateFields[`attempts.${attemptIndex}.gradedAt`] = new Date()

    // Merge both updates
    Object.assign(updateFields, attemptsUpdateFields)

    // Update the attempt with manual grades and detailedResults
    const updateResult = await db.collection('testAttempt').updateOne(
      { _id: new ObjectId(attemptId) },
      {
        $set: updateFields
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
