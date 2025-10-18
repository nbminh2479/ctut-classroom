// src/app/api/submit-test/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

// � Helper function để map shuffled answer về original answer
function mapShuffledAnswerToOriginal(selectedAnswer: any, questionData: any): any {
  console.log('🔄 Starting answer mapping:', {
    selectedAnswer,
    hasMapping: !!questionData.answerMapping,
    hasOriginalAnswers: !!questionData.originalAnswers,
    shuffledAnswers: questionData.answers,
    answerMapping: questionData.answerMapping
  })
  
  if (!questionData.answerMapping || !questionData.originalAnswers) {
    // Nếu không có mapping (câu hỏi không shuffle), trả về as-is
    console.log('⚠️ No mapping data, returning as-is')
    return selectedAnswer
  }
  
  if (Array.isArray(selectedAnswer)) {
    // For 2A questions (multiple answers)
    return selectedAnswer.map(answer => {
      const shuffledIndex = questionData.answers.indexOf(answer)
      console.log(`🔄 Mapping 2A answer "${answer}": shuffledIndex=${shuffledIndex}`)
      if (shuffledIndex !== -1 && questionData.originalAnswers[questionData.answerMapping[shuffledIndex]]) {
        const mapped = questionData.originalAnswers[questionData.answerMapping[shuffledIndex]]
        console.log(`✅ Mapped "${answer}" → "${mapped}"`)
        return mapped
      }
      console.log(`⚠️ No mapping found for "${answer}", keeping as-is`)
      return answer
    })
  } else {
    // For 1A questions (single answer)
    const shuffledIndex = questionData.answers.indexOf(selectedAnswer)
    console.log(`🔄 Mapping 1A answer "${selectedAnswer}": shuffledIndex=${shuffledIndex}`)
    
    if (shuffledIndex !== -1 && questionData.originalAnswers[questionData.answerMapping[shuffledIndex]]) {
      const mapped = questionData.originalAnswers[questionData.answerMapping[shuffledIndex]]
      console.log(`✅ Mapped "${selectedAnswer}" → "${mapped}"`)
      return mapped
    }
    console.log(`⚠️ No mapping found for "${selectedAnswer}", keeping as-is`)
    return selectedAnswer
  }
}

// �🎯 Thuật toán chấm điểm tự động theo yêu cầu mới
function calculateAutoGrade(questionType: string, selectedAnswer: any, correctAnswer: any): boolean {
  switch (questionType) {
    case '1A': {
      // Câu hỏi 1 đáp án đúng
      const selected = typeof selectedAnswer === 'string' ? selectedAnswer.trim() : String(selectedAnswer).trim()
      const correct = typeof correctAnswer === 'string' ? correctAnswer.trim() : String(correctAnswer).trim()
      
      console.log(`🔍 1A Question - Selected: "${selected}", Correct: "${correct}"`)
      return selected === correct
    }
    
    case '2A': {
      // Câu hỏi nhiều đáp án đúng - CHO PHÉP ĐIỂM TỪNG PHẦN
      if (!Array.isArray(selectedAnswer) || !Array.isArray(correctAnswer)) {
        console.log(`❌ 2A Question - Invalid format. Selected: ${typeof selectedAnswer}, Correct: ${typeof correctAnswer}`)
        return false
      }
      
      // Chuẩn hóa các giá trị trong mảng (normalize whitespace)
      const normalizeText = (text: string) => String(text).replace(/\s+/g, ' ').trim()
      const selectedSet = new Set(selectedAnswer.map(item => normalizeText(item)))
      const correctSet = new Set(correctAnswer.map(item => normalizeText(item)))
      
      console.log(`🔍 2A Question - Selected Set:`, [...selectedSet], `Correct Set:`, [...correctSet])
      
      // Tính số đáp án đúng và sai
      let correctCount = 0
      let wrongCount = 0
      
      // Đếm số đáp án chọn đúng
      selectedSet.forEach(selected => {
        if (correctSet.has(selected)) {
          correctCount++
        } else {
          wrongCount++
        }
      })
      
      console.log(`🔍 2A Question - Correct: ${correctCount}, Wrong: ${wrongCount}, Total correct answers: ${correctSet.size}`)
      
      // Logic: có ít nhất 1 đáp án đúng thì được điểm
      return correctCount > 0
    }
    
    case 'FORM': {
      // Câu hỏi điền khuyết - cần chấm thủ công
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

// 🔄 Helper function để lấy correct answers từ database nếu cần
async function enrichQuestionsWithCorrectAnswers(db: any, testId: string, shuffledQuestions: any[]) {
  try {
    // Kiểm tra xem các questions đã có correctAnswer chưa
    const missingCorrectAnswers = shuffledQuestions.some(q => 
      !q.correctAnswer || q.correctAnswer === undefined
    )
    
    if (!missingCorrectAnswers) {
      console.log('✅ All questions already have correct answers')
      return shuffledQuestions
    }
    
    console.log('🔍 Some questions missing correct answers, fetching from original test...')
    
    // Lấy original test để có correct answers
    const originalTest = await db.collection('test').findOne({ 
      _id: new ObjectId(testId) 
    })
    
    if (!originalTest?.questions) {
      console.log('⚠️ Original test not found, using existing data')
      return shuffledQuestions
    }
    
    // Enrich questions với correct answers từ original test
    const enrichedQuestions = shuffledQuestions.map(shuffledQ => {
      const originalQ = originalTest.questions.find((origQ: any) => 
        origQ._id?.toString() === shuffledQ._id?.toString() ||
        origQ.id === shuffledQ._id
      )
      
      return {
        ...shuffledQ,
        correctAnswer: shuffledQ.correctAnswer || originalQ?.correctAnswer || originalQ?.answer?.[0],
        // Backup: nếu không có correctAnswer, dùng đáp án đầu tiên
      }
    })
    
    console.log('✅ Enriched questions with correct answers from database')
    return enrichedQuestions
    
  } catch (error) {
    console.error('❌ Error enriching questions:', error)
    return shuffledQuestions // Fallback to original data
  }
}

// 🎯 Tính điểm dựa trên logic mới
const calculateTestScore = (
  answers: Record<string, any>, 
  shuffledQuestions: any[]
): { score: number, correct: number, answered: number, total: number, answersArray: any[] } => {
  let correct = 0
  let answered = 0
  const total = shuffledQuestions.length
  const answersArray: any[] = []

  console.log(`🎯 Starting grade calculation for ${total} questions`)
  console.log(`📝 Input answers:`, answers)
  console.log(`📋 Questions available:`, shuffledQuestions.length)

  Object.entries(answers).forEach(([questionIndex, selectedAnswer]) => {
    console.log(`\n🔍 Processing question ${questionIndex}:`, {
      selectedAnswer,
      hasAnswer: selectedAnswer !== null && selectedAnswer !== undefined && selectedAnswer !== ''
    })
    
    if (selectedAnswer !== null && selectedAnswer !== undefined && selectedAnswer !== '') {
      answered++
      const questionData = shuffledQuestions[parseInt(questionIndex)]
      
      if (questionData) {
        const questionType = questionData.type || '1A'
        console.log(`\n🔍 Grading question ${questionIndex} (Type: ${questionType})`)
        
        // 🎲 Map shuffled answer về original answer để so sánh
        const originalSelectedAnswer = mapShuffledAnswerToOriginal(selectedAnswer, questionData)
        
        console.log(`🔄 Answer mapping:`, {
          shuffled: selectedAnswer,
          mapped: originalSelectedAnswer,
          correctAnswer: questionData.correctAnswer,
          hasMapping: !!questionData.answerMapping
        })
        
        // Chấm điểm tự động cho các loại câu hỏi
        let isCorrect = false
        let needsManualGrading = false
        
        if (questionType === '1A' || questionType === '2A') {
          // Sử dụng mapped answer để so sánh với correctAnswer
          isCorrect = calculateAutoGrade(questionType, originalSelectedAnswer, questionData.correctAnswer)
          if (isCorrect) correct++
        } else {
          // FORM và WRITING cần chấm thủ công
          needsManualGrading = true
        }

        answersArray.push({
          questionId: questionData.originalId || questionData.id || String(questionIndex),
          selectedAnswer: selectedAnswer, // Giữ shuffled answer trong record
          originalAnswer: originalSelectedAnswer, // Thêm mapped answer
          questionType: questionType,
          isCorrect: isCorrect,
          needsManualGrading: needsManualGrading,
          question: questionData.question
        })

        console.log(`✅ Question ${questionIndex} - ${isCorrect ? 'CORRECT' : needsManualGrading ? 'NEEDS MANUAL GRADING' : 'INCORRECT'}`)
      }
    }
  })

  // Tính điểm cuối cùng (thang điểm 10)
  const score = Math.round((correct / total) * 10 * 100) / 100
  
  console.log(`\n📊 Grading Summary:`)
  console.log(`- Answered: ${answered}/${total}`)
  console.log(`- Correct: ${correct}/${total}`)
  console.log(`- Final Score: ${score}/10`)
  
  return { score, correct, answered, total, answersArray }
}

export async function POST(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    const { testId, studentId, answers, violations, completedAt, submissionType = 'MANUAL' } = await request.json()
    
    console.log('⏱️ Submit API - Request received:', {
      testId,
      studentId,
      answersCount: Object.keys(answers || {}).length,
      timestamp: new Date().toISOString(),
      submissionType
    })

    await client.connect()
    const connectTime = Date.now()
    console.log(`⏱️ DB Connection time: ${connectTime - startTime}ms`)
    
    const db = client.db('CTUT-TEST')
    
    // 📊 Lấy session data để tính điểm partial
    let score = 0
    let correct = 0
    let answered = 0
    let total = 0
    let partialScoring = false

    // 🔄 Lấy dữ liệu bài làm từ database thay vì session
    const restoreTime = Date.now()
    const restoreData = await db.collection('test_restore').findOne({
      studentId,
      testId
    })
    console.log(`⏱️ Test restore query time: ${Date.now() - restoreTime}ms`)

    if (restoreData && restoreData.shuffledQuestions) {
      console.log('🔍 Debug restore data from database:', {
        hasShuffledQuestions: !!restoreData.shuffledQuestions,
        questionsCount: restoreData.shuffledQuestions?.length,
        firstQuestionPreview: restoreData.shuffledQuestions?.[0] ? {
          id: restoreData.shuffledQuestions[0]._id,
          question: restoreData.shuffledQuestions[0].question?.substring(0, 50),
          type: restoreData.shuffledQuestions[0].type,
          hasCorrectAnswer: !!restoreData.shuffledQuestions[0].correctAnswer,
          correctAnswer: restoreData.shuffledQuestions[0].correctAnswer
        } : null
      })
      
      // 🔍 Kiểm tra và lấy correct answers từ database nếu cần
      const questionsForGrading = await enrichQuestionsWithCorrectAnswers(
        db, 
        testId, 
        restoreData.shuffledQuestions
      )
      
      // Tính điểm với logic chấm điểm mới từ database restore
      const gradingTime = Date.now()
      const scoring = calculateTestScore(answers || {}, questionsForGrading)
      console.log(`⏱️ Grading calculation time: ${Date.now() - gradingTime}ms`)
      
      score = scoring.score
      correct = scoring.correct
      answered = scoring.answered
      total = scoring.total
      partialScoring = true

      console.log(`📊 Auto Grading for ${studentId}/${testId}:`)
      console.log(`   - Answered: ${answered}/${total} questions`)
      console.log(`   - Correct: ${correct}/${total} questions`)
      console.log(`   - Final Score: ${score}/10`)
      
      // Lưu kết quả vào testAttempt collection với answers đã được chấm điểm
      const insertTime = Date.now()
      const attemptResult = await db.collection('testAttempt').insertOne({
        testId: testId,
        studentId: new ObjectId(studentId),
        studentName: restoreData.studentName || 'Unknown Student',
        answers: scoring.answersArray, // Answers đã có thông tin chấm điểm
        score: score,
        correctAnswers: correct,
        totalQuestions: total,
        answeredQuestions: answered,
        startTime: restoreData.startTime || new Date(),
        endTime: new Date(),
        status: 'completed',
        submissionType: submissionType,
        violations: violations || [],
        autoGradedAt: new Date(), // Đánh dấu đã chấm tự động
        createdAt: new Date()
      })
      console.log(`⏱️ TestAttempt insert time: ${Date.now() - insertTime}ms`)
      
      console.log(`✅ Test attempt saved with ID: ${attemptResult.insertedId}`)
    }
    
    // Lưu kết quả làm bài với điểm đã tính
    const resultInsertTime = Date.now()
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
    console.log(`⏱️ TestResult insert time: ${Date.now() - resultInsertTime}ms`)

    console.log(`✅ Test submitted with ${partialScoring ? 'partial' : 'no'} scoring:`)
    console.log(`   - Score: ${score}/10`)
    console.log(`   - Type: ${submissionType}`)
    console.log(`   - Partial: ${partialScoring ? 'Yes' : 'No'}`)

    // Cleanup session sau khi submit thành công (skip for performance)
    // const cleanupResponse = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/test-session/cleanup`, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({
    //     studentId,
    //     testId,
    //     reason: submissionType === 'MANUAL' ? 'MANUAL_SUBMIT' : 'AUTO_SUBMIT',
    //     timestamp: new Date().toISOString()
    //   })
    // })

    // const cleanupResult = await cleanupResponse.json()
    // console.log(`🗑️ Session cleanup after submit:`, cleanupResult)
    
    console.log(`⏱️ Total submit time: ${Date.now() - startTime}ms`)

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
      },
      performance: {
        totalTime: Date.now() - startTime,
        message: 'Submit optimized for speed'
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
