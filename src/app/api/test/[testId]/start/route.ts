// src/app/api/test/[testId]/start/route.ts
// API để bắt đầu bài test với shuffled questions

import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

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
    
    // 1. Lấy thông tin bài test từ collection "test"
    const testConfig = await db.collection('test').findOne({ _id: new ObjectId(testId) })
    if (!testConfig) {
      return NextResponse.json({ 
        error: 'Test not found',
        message: 'Không tìm thấy bài kiểm tra'
      }, { status: 404 })
    }

    console.log('📋 Found test config:', {
      title: testConfig.title,
      totalQuestions: testConfig.totalQuestions,
      duration: testConfig.duration,
      questionsCount: testConfig.questions?.length
    })

    // 2. Kiểm tra có session backup không
    const existingSession = await db.collection('test_restore').findOne({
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

    // 3. Tạo session mới - Lấy ngẫu nhiên số lượng câu hỏi theo cấu hình
    console.log('🎲 Creating new session - selecting random questions')
    
    const allQuestions = testConfig.questions || []
    const totalQuestionsInTest = testConfig.totalQuestions || allQuestions.length
    
    // Kiểm tra số lượng câu hỏi khả dụng
    if (allQuestions.length === 0) {
      return NextResponse.json({ 
        error: 'No questions available',
        message: 'Bài kiểm tra không có câu hỏi nào'
      }, { status: 400 })
    }

    if (totalQuestionsInTest > allQuestions.length) {
      console.log('⚠️ Requested questions exceed available questions')
      return NextResponse.json({ 
        error: 'Not enough questions',
        message: `Bài kiểm tra yêu cầu ${totalQuestionsInTest} câu nhưng chỉ có ${allQuestions.length} câu khả dụng`
      }, { status: 400 })
    }
    
    // Generate seeds for randomization
    const questionSeed = `${studentId}_${testId}_${Date.now()}`
    const shuffleSeed = `${studentId}_${testId}_shuffle_${Date.now()}`
    
    // Lấy ngẫu nhiên câu hỏi từ pool
    const shuffledIndices = shuffleArray(
      allQuestions.map((_: any, idx: number) => idx), 
      questionSeed
    )
    
    // Chọn số lượng câu hỏi theo cấu hình
    const selectedIndices = shuffledIndices.slice(0, totalQuestionsInTest)
    const selectedQuestions = selectedIndices.map((idx: any) => allQuestions[idx as number])
    
    // Trộn thứ tự câu hỏi cho học sinh
    const shuffledQuestions = testConfig.randomizeQuestions 
      ? shuffleArray(selectedQuestions, shuffleSeed)
      : selectedQuestions
    
    // Xử lý từng câu hỏi để chuẩn bị cho học sinh
    const processedQuestions = shuffledQuestions.map((question: any, index: number) => {
      // Convert image từ chuỗi base64 về format hiển thị
      const processedImage = question.image 
        ? (question.image.startsWith('data:') ? question.image : question.image)
        : null

      return {
        _id: question._id,
        question: question.question,
        type: question.type || '1A',
        answer: Array.isArray(question.answer) ? question.answer : [],
        image: processedImage,
        // Không trả về correctAnswer cho học sinh
        index: index,
        // Metadata để tracking
        originalId: question._id,
        difficulty: question.difficulty
      }
    })
    
    console.log(`✅ Selected ${processedQuestions.length} questions from ${allQuestions.length} available`)

    // 4. Lưu session vào test_restore để có thể khôi phục
    const sessionData = {
      studentId,
      testId,
      sessionId: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      
      // Thông tin test
      testTitle: testConfig?.title || 'Bài kiểm tra',
      testDuration: testConfig?.duration || 30,
      testMaxAttempts: testConfig?.maxAttempts || 1,
      
      // Câu hỏi đã được chọn và xử lý cho học sinh
      shuffledQuestions: processedQuestions,
      totalQuestions: processedQuestions.length,
      
      // Seeds để tái tạo lại nếu cần
      questionSeed,
      shuffleSeed,
      
      // Session state
      currentQuestionIndex: 0,
      remainingTime: (testConfig?.duration || 30) * 60, // minutes to seconds
      startTime: new Date(),
      selectedAnswers: {},
      violations: [],
      status: 'ACTIVE',
      deviceFingerprint: request.headers.get('user-agent') || '',
      
      // TTL
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    }

    await db.collection('test_restore').insertOne(sessionData)

    console.log(`✅ Created new session with ${processedQuestions.length} questions`)

    return NextResponse.json({
      success: true,
      action: 'NEW',
      session: {
        ...sessionData,
        questions: processedQuestions
      },
      message: `Bài kiểm tra "${testConfig?.title || 'Không xác định'}" với ${processedQuestions.length} câu đã sẵn sàng`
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
