// src/app/api/test/[testId]/start/route.ts
// API để bắt đầu bài test với shuffled questions

import { NextRequest, NextResponse } from 'next/server'
import { MongoClient } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { studentId } = await request.json()
    const { testId } = await params

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // 1. Lấy thông tin bài test và question bank
    const testConfig = await db.collection('question-sets').findOne({ id: testId })
    if (!testConfig) {
      return NextResponse.json({ 
        error: 'Test not found' 
      }, { status: 404 })
    }

    // 2. Kiểm tra có session backup không
    const existingSession = await db.collection('test-restore').findOne({
      studentId,
      testId,
      status: { $in: ['ACTIVE', 'PAUSED'] }
    })

    if (existingSession) {
      console.log('🔄 Found existing session, returning shuffled questions')
      return NextResponse.json({
        success: true,
        action: 'RESTORE',
        session: {
          ...existingSession,
          shuffledQuestions: existingSession.shuffledQuestions || [],
          questionSeed: existingSession.questionSeed,
          answerShuffleSeed: existingSession.answerShuffleSeed
        }
      })
    }

    // 3. Tạo session mới với shuffled questions
    console.log('🎲 Creating new session with shuffled questions')
    
    const questionBank = testConfig.questions || []
    const questionsPerTest = testConfig.questionsPerTest || questionBank.length
    
    // Generate seeds cho shuffle
    const questionSeed = `${studentId}_${testId}_questions_${Date.now()}`
    const answerShuffleSeed = `${studentId}_${testId}_answers_${Date.now()}`
    
    // Shuffle questions
    const shuffledQuestionIds = shuffleArray(
      questionBank.map((q: any, idx: number) => idx), 
      questionSeed
    ).slice(0, questionsPerTest)
    
    const selectedQuestions = shuffledQuestionIds.map((idx: any) => questionBank[idx as number])
    
    // Shuffle question order
    const shuffledQuestionOrder = shuffleArray(
      selectedQuestions.map((q: any, idx: number) => ({ ...q, originalIndex: idx })),
      questionSeed + '_order'
    )
    
    // Shuffle answers for each question
    const shuffledQuestions = shuffledQuestionOrder.map((question: any, order: number) => {
      const answers = Array.isArray(question.answer) ? question.answer : [question.answer]
      const answersWithIndex = answers.map((ans: any, idx: number) => ({
        originalIndex: idx,
        text: typeof ans === 'string' ? ans : ans.text,
        image: typeof ans === 'object' ? ans.image : undefined,
        isCorrect: isCorrectAnswer(ans, question.correctAnswer)
      }))
      
      // Shuffle answers
      const shuffledAnswers = shuffleArray(
        answersWithIndex, 
        answerShuffleSeed + '_q' + question.originalIndex
      )
      
      // Find correct answer text after shuffle
      const correctAnswerText = shuffledAnswers
        .filter((ans: any) => ans.isCorrect)
        .map((ans: any) => ans.text)
      
      return {
        originalId: question.id || `q_${question.originalIndex}`,
        questionText: question.question || question.questionText,
        questionType: question.type || '1A',
        questionImage: question.image,
        shuffledAnswers,
        correctAnswerText: correctAnswerText.length === 1 ? correctAnswerText[0] : correctAnswerText,
        questionOrder: order
      }
    })

    // 4. Save initial session
    const sessionData = {
      studentId,
      testId,
      sessionId: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      
      // Lưu đầy đủ để khôi phục y nguyên
      originalQuestionPool: questionBank,
      selectedQuestionIds: shuffledQuestionIds,
      shuffledQuestions,
      questionSeed,
      answerShuffleSeed,
      
      // Test metadata
      totalQuestionsInBank: questionBank.length,
      questionsPerTest,
      
      // Session state
      currentQuestionIndex: 0,
      remainingTime: (testConfig.duration || 30) * 60, // minutes to seconds
      startTime: new Date(),
      selectedAnswers: {},
      violations: [],
      status: 'ACTIVE',
      deviceFingerprint: request.headers.get('user-agent') || '',
      
      // TTL
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    }

    await db.collection('test-restore').insertOne(sessionData)

    console.log(`✅ Created new session with ${shuffledQuestions.length} shuffled questions`)

    return NextResponse.json({
      success: true,
      action: 'NEW',
      session: sessionData,
      message: `Bài test gồm ${questionsPerTest} câu đã được tạo với thứ tự ngẫu nhiên`
    })

  } catch (error) {
    console.error('Start test error:', error)
    return NextResponse.json({ 
      error: 'Failed to start test' 
    }, { status: 500 })
  } finally {
    await client.close()
  }
}

// Utility functions
function shuffleArray<T>(array: T[], seed: string): T[] {
  const shuffled = [...array]
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  
  const random = () => {
    hash = ((hash * 9301) + 49297) % 233280
    return hash / 233280
  }
  
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  
  return shuffled
}

function isCorrectAnswer(answer: any, correctAnswer: any): boolean {
  const answerText = typeof answer === 'string' ? answer : answer.text
  
  if (Array.isArray(correctAnswer)) {
    return correctAnswer.includes(answerText)
  }
  
  return answerText === correctAnswer
}
