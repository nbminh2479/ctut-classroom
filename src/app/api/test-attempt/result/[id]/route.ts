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

    // Lấy thông tin bài làm
    const attempt = await attemptsCollection.findOne({
      _id: new ObjectId(attemptId),
      registeredUserId: userId, // Chỉ cho phép xem kết quả của chính mình
      isRegistered: true
    })

    if (!attempt) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài làm hoặc bạn không có quyền xem' },
        { status: 404 }
      )
    }

    console.log('Found attempt:', attempt._id)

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

    // Tính thời gian làm bài
    const timeTaken = attempt.endTime && attempt.startTime 
      ? Math.floor((new Date(attempt.endTime).getTime() - new Date(attempt.startTime).getTime()) / 1000)
      : 0

    // Tính số câu đúng
    const correctAnswers = attempt.answers ? attempt.answers.filter((answer: any) => {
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
    const answeredQuestionIds = attempt.answers ? attempt.answers.map((answer: any) => answer.questionId) : []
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
      answers: attempt.answers || [],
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
