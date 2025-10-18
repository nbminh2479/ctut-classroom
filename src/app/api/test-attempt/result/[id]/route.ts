import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Lấy chi tiết kết quả bài kiểm tra
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: attemptId } = await params
    const userId = request.nextUrl.searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { message: 'Bạn cần đăng nhập để xem kết quả' },
        { status: 401 }
      )
    }

    if (!ObjectId.isValid(attemptId)) {
      return NextResponse.json(
        { message: 'ID bài làm không hợp lệ' },
        { status: 400 }
      )
    }

    console.log('Fetching test result for attempt:', attemptId, 'user:', userId)

    const db = await connectDB()
    const attemptsCollection = db.collection('testAttempt')
    const testsCollection = db.collection('test')
    
    // Lấy thông tin user để kiểm tra role
    const usersCollection = db.collection('users')
    const currentUser = await usersCollection.findOne({ _id: new ObjectId(userId) })
    
    console.log('Current user info:', { 
      userId, 
      userRole: currentUser?.role, 
      userName: currentUser?.username 
    })
    
    // Lấy thông tin bài làm - sửa lại để phù hợp với structure mới
    let attemptQuery: any = {
      _id: new ObjectId(attemptId)
    }
    
    // Chỉ học sinh mới bị giới hạn xem kết quả của chính mình
    // Giáo viên và admin có thể xem tất cả kết quả
    if (currentUser?.role === 'student') {
      // Thử cả registeredUserId và studentId
      attemptQuery.$or = [
        { registeredUserId: userId },
        { studentId: new ObjectId(userId) }
      ]
    }

    console.log('Attempt query:', attemptQuery)
    console.log('Looking in collection: testAttempt')

    // Thử tìm bất kỳ document nào với attemptId này
    const anyAttempt = await attemptsCollection.findOne({ _id: new ObjectId(attemptId) })
    console.log('Any attempt found?', !!anyAttempt)
    if (anyAttempt) {
      console.log('Attempt details:', {
        _id: anyAttempt._id,
        registeredUserId: anyAttempt.registeredUserId,
        isRegistered: anyAttempt.isRegistered,
        testId: anyAttempt.testId,
        status: anyAttempt.status
      })
    }

    const attempt = await attemptsCollection.findOne(attemptQuery)

    if (!attempt) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài làm hoặc bạn không có quyền xem' },
        { status: 404 }
      )
    }    console.log('Found attempt:', attempt._id)

    // Lấy thông tin bài kiểm tra
    const test = await testsCollection.findOne({
      _id: new ObjectId(attempt.testId)
    })

    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    // Kiểm tra có cho phép xem lại không
    if (!test.allowReview) {
      return NextResponse.json(
        { message: 'Bài kiểm tra này không cho phép xem lại kết quả' },
        { status: 403 }
      )
    }

    console.log('Test allows review, preparing result...')
    console.log('Attempt structure:', {
      answers: attempt.answers,
      answersType: typeof attempt.answers,
      isArray: Array.isArray(attempt.answers),
      keys: attempt.answers ? Object.keys(attempt.answers) : 'no answers'
    })

    // Tính thời gian làm bài
    const timeTaken = attempt.submitTime && attempt.startTime 
      ? Math.floor((new Date(attempt.submitTime).getTime() - new Date(attempt.startTime).getTime()) / 1000)
      : 0

    // Chuyển đổi answers từ object sang array format nếu cần
    let answersArray = []
    if (attempt.answers) {
      if (Array.isArray(attempt.answers)) {
        answersArray = attempt.answers
      } else if (typeof attempt.answers === 'object') {
        // Convert object {0: "answer1", 1: "answer2"} to array format
        answersArray = Object.entries(attempt.answers).map(([questionIndex, selectedAnswer]) => ({
          questionId: test.questions?.[parseInt(questionIndex)]?._id?.toString(),
          selectedAnswer: selectedAnswer
        })).filter(answer => answer.questionId)
      }
    }

    console.log('Converted answers array:', answersArray)

    // Tính số câu đúng
    const correctAnswers = answersArray.length > 0 ? answersArray.filter((answer: any) => {
      const question = test.questions?.find((q: any) => q._id.toString() === answer.questionId)
      if (!question) return false
      
      // So sánh đáp án
      let correctAnswerContent = question.correctAnswer
      if (question.correctAnswer && question.answer) {
        if (["A", "B", "C", "D"].includes(question.correctAnswer)) {
          const letterIndex = question.correctAnswer.charCodeAt(0) - 65
          if (letterIndex >= 0 && letterIndex < question.answer.length) {
            correctAnswerContent = question.answer[letterIndex]
          }
        }
      }
      
      return answer.selectedAnswer && correctAnswerContent && 
             String(answer.selectedAnswer).trim() === String(correctAnswerContent).trim()
    }).length : 0

    // Lấy danh sách câu hỏi mà học sinh đã trả lời
    const answeredQuestionIds = answersArray.length > 0 ? answersArray.map((answer: any) => answer.questionId) : []
    const answeredQuestions = test.questions ? test.questions.filter((question: any) => 
      answeredQuestionIds.includes(question._id.toString())
    ) : []

    // Chuẩn bị kết quả
    const result = {
      _id: attempt._id,
      testId: attempt.testId,
      testTitle: test.title,
      studentName: attempt.studentName,
      score: attempt.score || 0,
      totalQuestions: test.totalQuestions || test.questions?.length || 0,
      correctAnswers: correctAnswers,
      duration: test.duration || 0,
      timeTaken: timeTaken,
      status: attempt.status,
      startTime: attempt.startTime,
      endTime: attempt.endTime,
      attemptNumber: attempt.attemptNumber || 1,
      warningCount: attempt.warningCount || 0,
      violations: attempt.violations || [],
      answers: answersArray,
      questions: answeredQuestions, // Chỉ trả về câu hỏi mà học sinh đã trả lời
      allowReview: test.allowReview
    }

    console.log('Returning result for', answeredQuestions.length, 'answered questions out of', result.totalQuestions, 'total questions')

    return NextResponse.json({
      result: result
    }, { status: 200 })

  } catch (error) {
    console.error('Error fetching test result:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy kết quả bài kiểm tra' },
      { status: 500 }
    )
  }
}
