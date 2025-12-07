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

    const db = await connectDB()
    const attemptsCollection = db.collection('testAttempt')
    const testsCollection = db.collection('test')
    
    // Lấy thông tin user để kiểm tra role
    const usersCollection = db.collection('users')
    const currentUser = await usersCollection.findOne({ _id: new ObjectId(userId) })
    
    // Lấy thông tin bài làm
    let attemptQuery: any = {
      _id: new ObjectId(attemptId)
    }
    
    // Chỉ học sinh mới bị giới hạn xem kết quả của chính mình
    if (currentUser?.role === 'student') {
      attemptQuery.$or = [
        { registeredUserId: userId },
        { studentId: new ObjectId(userId) }
      ]
    }

    const attempt = await attemptsCollection.findOne(attemptQuery)

    if (!attempt) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài làm hoặc bạn không có quyền xem' },
        { status: 404 }
      )
    }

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

    // Tính thời gian làm bài
    const timeTaken = attempt.submitTime && attempt.startTime 
      ? Math.floor((new Date(attempt.submitTime).getTime() - new Date(attempt.startTime).getTime()) / 1000)
      : 0

    // Chuyển đổi answers từ object sang array format nếu cần
    let answersArray = []
    
    // *** QUAN TRỌNG: Sử dụng shuffledQuestions để map đúng questionId ***
    const questionsSource = attempt.shuffledQuestions || test.questions || []
    
    if (attempt.answers) {
      if (Array.isArray(attempt.answers)) {
        answersArray = attempt.answers
      } else if (typeof attempt.answers === 'object') {
        // Convert object {0: "answer1", 1: "answer2"} to array format
        // Sử dụng shuffledQuestions để lấy đúng questionId theo thứ tự đã random
        answersArray = Object.entries(attempt.answers).map(([questionIndex, selectedAnswer]) => {
          const question = questionsSource[parseInt(questionIndex)]
          return {
            questionId: question?._id?.toString() || question?._id,
            selectedAnswer: selectedAnswer
          }
        }).filter(answer => answer.questionId)
      }
    }

    // *** SỬ DỤNG SHUFFLED QUESTIONS TỪ ATTEMPT (nếu có) ***
    let questionsToShow = []
    
    if (attempt.shuffledQuestions && Array.isArray(attempt.shuffledQuestions)) {
      // Có shuffledQuestions - dùng câu hỏi đã random
      questionsToShow = attempt.shuffledQuestions
    } else {
      // Không có shuffledQuestions - fallback về cách cũ
      const answeredQuestionIds = answersArray.length > 0 ? answersArray.map((answer: any) => answer.questionId) : []
      questionsToShow = test.questions ? test.questions.filter((question: any) => 
        answeredQuestionIds.includes(question._id.toString())
      ) : []
    }

    // Chuẩn bị kết quả
    const result = {
      _id: attempt._id,
      testId: attempt.testId,
      testTitle: test.title,
      studentName: attempt.studentName,
      score: attempt.score || 0,
      totalQuestions: test.totalQuestions || test.questions?.length || 0,
      correctAnswers: attempt.correctAnswers || 0, // Lấy từ database (đã được submit API tính sẵn)
      duration: test.duration || 0,
      timeTaken: timeTaken,
      timeSpent: attempt.timeSpent || timeTaken, // Thời gian thực tế đã làm bài
      status: attempt.status,
      startTime: attempt.startTime,
      endTime: attempt.endTime,
      attemptNumber: attempt.attemptNumber || 1,
      attemptCount: attempt.attemptCount || 1, // Số lần đã làm
      maxAttempts: test.maxAttempts ?? -1, // Giới hạn số lần làm (-1 = không giới hạn)
      warningCount: attempt.warningCount || 0,
      violations: attempt.violations || [],
      answers: answersArray,
      answerFiles: attempt.answerFiles || {}, // Files đính kèm theo question index
      detailedResults: attempt.detailedResults || [], // Chi tiết kết quả từng câu
      questions: questionsToShow, // Sử dụng câu hỏi đã random từ attempt
      allowReview: test.allowReview
    }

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
