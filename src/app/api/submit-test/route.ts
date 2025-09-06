// src/app/api/submit-test/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'
import { scoringUtils } from '@/app/utils/testUtils'

const client = new MongoClient(process.env.MONGODB_URI as string)

// 🎯 Tính điểm partial - chấm số câu đã làm
const calculatePartialScore = (
  answers: Record<string, any>, 
  shuffledQuestions: any[]
): { score: number, correct: number, answered: number, total: number } => {
  let correct = 0
  let answered = 0
  const total = shuffledQuestions.length

  // Convert answers object to array format
  const answersArray: any[] = []
  
  Object.entries(answers).forEach(([questionIndex, selectedAnswer]) => {
    if (selectedAnswer) { // Chỉ tính những câu đã trả lời
      answered++
      const questionData = shuffledQuestions[parseInt(questionIndex)]
      
      if (questionData) {
        answersArray.push({
          questionId: questionData.originalId,
          selectedAnswer: selectedAnswer,
          questionIndex: parseInt(questionIndex)
        })
      }
    }
  })

  // Sử dụng existing scoring logic
  if (answersArray.length > 0) {
    // Convert shuffledQuestions to format expected by scoringUtils
    const questionsForScoring = shuffledQuestions.map(q => ({
      _id: q.originalId,
      questionType: q.questionType,
      correctAnswer: Array.isArray(q.correctAnswerText) ? q.correctAnswerText[0] : q.correctAnswerText,
      correctAnswer2: Array.isArray(q.correctAnswerText) && q.correctAnswerText.length > 1 ? q.correctAnswerText[1] : null
    }))
    
    const result = scoringUtils.calculateScore(answersArray, questionsForScoring)
    correct = result.correct
  }

  // Tính điểm dựa trên tổng số câu (không chỉ câu đã làm)
  const score = Math.round((correct / total) * 10 * 10) / 10
  
  return { score, correct, answered, total }
}

export async function POST(request: NextRequest) {
  try {
    const { testId, studentId, answers, violations, completedAt, submissionType = 'MANUAL' } = await request.json()

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // 📊 Lấy session data để tính điểm partial
    let score = 0
    let correct = 0
    let answered = 0
    let total = 0
    let partialScoring = false

    const session = await db.collection('test-restore').findOne({
      studentId,
      testId
    })

    if (session && session.shuffledQuestions) {
      // Tính điểm cho số câu đã làm (partial scoring)
      const scoring = calculatePartialScore(answers || {}, session.shuffledQuestions)
      score = scoring.score
      correct = scoring.correct
      answered = scoring.answered
      total = scoring.total
      partialScoring = true

      console.log(`📊 Partial Scoring for ${studentId}/${testId}:`)
      console.log(`   - Answered: ${answered}/${total} questions`)
      console.log(`   - Correct: ${correct}/${answered} answered questions`)
      console.log(`   - Final Score: ${score}/10 (based on ${correct}/${total} total questions)`)
    }
    
    // Lưu kết quả làm bài với điểm đã tính
    const result = await db.collection('test-results').insertOne({
      testId,
      studentId,
      answers: answers || {},
      violations: violations || [],
      completedAt: new Date(completedAt || new Date()),
      submittedAt: new Date(),
      
      // 🎯 Scoring information
      score: score,
      correctAnswers: correct,
      answeredQuestions: answered,
      totalQuestions: total,
      partialScoring: partialScoring,
      submissionType: submissionType, // MANUAL, AUTO_TIMEOUT, ACCESS_EXPIRED
      
      status: 'SUBMITTED'
    })

    console.log(`✅ Test submitted with ${partialScoring ? 'partial' : 'no'} scoring:`)
    console.log(`   - Score: ${score}/10`)
    console.log(`   - Type: ${submissionType}`)
    console.log(`   - Partial: ${partialScoring ? 'Yes' : 'No'}`)

    // Cleanup session sau khi submit thành công
    const cleanupResponse = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/test-session/cleanup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId,
        testId,
        reason: submissionType === 'MANUAL' ? 'MANUAL_SUBMIT' : 'AUTO_SUBMIT',
        timestamp: new Date().toISOString()
      })
    })

    const cleanupResult = await cleanupResponse.json()
    console.log(`🗑️ Session cleanup after submit:`, cleanupResult)

    return NextResponse.json({ 
      success: true, 
      resultId: result.insertedId,
      scoring: {
        score,
        correct,
        answered,
        total,
        partialScoring,
        submissionType
      }
    })

  } catch (error) {
    console.error('Submit test error:', error)
    return NextResponse.json({ 
      error: 'Failed to submit test',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  } finally {
    await client.close()
  }
}
