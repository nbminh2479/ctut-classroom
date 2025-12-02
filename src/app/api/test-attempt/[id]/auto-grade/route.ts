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

// Thuật toán chấm điểm tự động
function calculateAutoGrade(questionType: string, selectedAnswer: any, correctAnswer: any): boolean {
  switch (questionType) {
    case '1A': {
      // Câu hỏi 1 đáp án đúng
      // selectedAnswer là string, correctAnswer là string
      const selected = typeof selectedAnswer === 'string' ? selectedAnswer.trim() : String(selectedAnswer).trim()
      const correct = typeof correctAnswer === 'string' ? correctAnswer.trim() : String(correctAnswer).trim()
      
      console.log(`🔍 1A Question - Selected: "${selected}", Correct: "${correct}"`)
      return selected === correct
    }
    
    case '2A': {
      // Câu hỏi nhiều đáp án đúng
      // selectedAnswer là array, correctAnswer là array
      if (!Array.isArray(selectedAnswer) || !Array.isArray(correctAnswer)) {
        console.log(`❌ 2A Question - Invalid format. Selected: ${typeof selectedAnswer}, Correct: ${typeof correctAnswer}`)
        return false
      }
      
      // Chuẩn hóa các giá trị trong mảng
      const selectedSet = new Set(selectedAnswer.map(item => String(item).trim()))
      const correctSet = new Set(correctAnswer.map(item => String(item).trim()))
      
      console.log(`🔍 2A Question - Selected Set:`, [...selectedSet], `Correct Set:`, [...correctSet])
      
      // Sử dụng thuật toán Set như yêu cầu
      const combinedSet = new Set([...selectedAnswer.map(item => String(item).trim()), ...correctAnswer.map(item => String(item).trim())])
      const isEqual = selectedSet.size === combinedSet.size && selectedSet.size === correctSet.size
      
      console.log(`🔍 2A Question - Selected size: ${selectedSet.size}, Combined size: ${combinedSet.size}, Correct size: ${correctSet.size}, Equal: ${isEqual}`)
      return isEqual
    }
    
    case 'FORM': {
      // Câu hỏi điền khuyết - tạm thời trả về false để chấm thủ công
      console.log(`🔍 FORM Question - Needs manual grading`)
      return false
    }
    
    case 'WRITING': {
      // Câu hỏi tự luận - cần chấm thủ công
      console.log(`🔍 WRITING Question - Needs manual grading`)
      return false
    }
    
    default: {
      console.log(`❌ Unknown question type: ${questionType}`)
      return false
    }
  }
}

// POST - Chấm điểm tự động cho một bài làm
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: attemptId } = await params

    if (!attemptId || !ObjectId.isValid(attemptId)) {
      return NextResponse.json(
        { error: 'Invalid attempt ID' },
        { status: 400 }
      )
    }

    const mongoClient = await getMongoClient()
    const db = mongoClient.db('CTUT-TEST')

    // Lấy thông tin bài làm
    const attempt = await db.collection('testAttempt').findOne({
      _id: new ObjectId(attemptId)
    })

    if (!attempt) {
      return NextResponse.json(
        { error: 'Test attempt not found' },
        { status: 404 }
      )
    }

    // Lấy thông tin bài kiểm tra để có câu hỏi và đáp án đúng
    const test = await db.collection('test').findOne({
      _id: new ObjectId(attempt.testId)
    })

    if (!test) {
      return NextResponse.json(
        { error: 'Test not found' },
        { status: 404 }
      )
    }

    console.log(`🎯 Starting auto-grading for attempt ${attemptId}`)
    console.log(`📝 Test has ${test.questions?.length || 0} questions`)
    console.log(`📋 Attempt has ${attempt.answers?.length || 0} answers`)

    // Tạo map câu hỏi để tra cứu nhanh
    const questionMap = new Map()
    if (test.questions) {
      test.questions.forEach((question: any, index: number) => {
        questionMap.set(question.id || String(index), question)
      })
    }

    let totalScore = 0
    let correctAnswers = 0
    const updatedAnswers = []

    // Chấm từng câu trả lời
    if (attempt.answers && Array.isArray(attempt.answers)) {
      for (const answer of attempt.answers) {
        const question = questionMap.get(answer.questionId)
        
        if (!question) {
          console.log(`❌ Question not found for ID: ${answer.questionId}`)
          updatedAnswers.push({
            ...answer,
            isCorrect: false,
            needsManualGrading: true
          })
          continue
        }

        const questionType = question.type || '1A'
        console.log(`\n🔍 Grading question ${answer.questionId} (Type: ${questionType})`)

        // Chấm điểm tự động cho các loại câu hỏi
        if (questionType === '1A' || questionType === '2A') {
          const isCorrect = calculateAutoGrade(questionType, answer.selectedAnswer, question.correctAnswer)
          
          if (isCorrect) {
            totalScore += 1
            correctAnswers += 1
          }

          updatedAnswers.push({
            ...answer,
            isCorrect,
            questionType,
            needsManualGrading: false,
            question: question.question
          })

          console.log(`✅ Question ${answer.questionId} - ${isCorrect ? 'CORRECT' : 'INCORRECT'}`)
        } else {
          // Câu hỏi cần chấm thủ công (FORM, WRITING)
          updatedAnswers.push({
            ...answer,
            isCorrect: false,
            questionType,
            needsManualGrading: true,
            question: question.question
          })

          console.log(`⏳ Question ${answer.questionId} - NEEDS MANUAL GRADING`)
        }
      }
    }

    // Tính điểm cuối cùng (thang điểm 10)
    const totalQuestions = test.questions?.length || 1
    const finalScore = Math.round((totalScore / totalQuestions) * 10 * 100) / 100

    console.log(`\n📊 Grading Summary:`)
    console.log(`- Correct: ${correctAnswers}/${totalQuestions}`)
    console.log(`- Raw Score: ${totalScore}`)
    console.log(`- Final Score: ${finalScore}/10`)

    // Cập nhật kết quả vào database
    const updateResult = await db.collection('testAttempt').updateOne(
      { _id: new ObjectId(attemptId) },
      {
        $set: {
          answers: updatedAnswers,
          score: finalScore,
          correctAnswers: correctAnswers,
          totalQuestions: totalQuestions,
          autoGradedAt: new Date(),
          status: 'completed'
        }
      }
    )

    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { error: 'Failed to update attempt' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      score: finalScore,
      correctAnswers,
      totalQuestions,
      needsManualGrading: updatedAnswers.some(a => a.needsManualGrading),
      message: 'Auto-grading completed successfully'
    })

  } catch (error) {
    console.error('Error in auto-grading:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}