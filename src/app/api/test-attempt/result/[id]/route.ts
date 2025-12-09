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
    const attemptNumber = request.nextUrl.searchParams.get('attemptNumber')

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

    const attemptDoc = await attemptsCollection.findOne(attemptQuery)

    if (!attemptDoc) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài làm hoặc bạn không có quyền xem' },
        { status: 404 }
      )
    }

    // *** XỬ LÝ: Lấy attempt data từ field attempts ***
    let attempt: any
    
    if (attemptDoc.attempts && typeof attemptDoc.attempts === 'object') {
      // Document có field attempts
      const attemptEntries = Object.entries(attemptDoc.attempts)
      
      if (attemptNumber) {
        // Lấy attempt cụ thể theo attemptNumber
        const attemptKey = (parseInt(attemptNumber) - 1).toString() // attempts indexed from 0
        attempt = attemptDoc.attempts[attemptKey]
        
        if (!attempt) {
          return NextResponse.json(
            { message: `Không tìm thấy lần làm bài thứ ${attemptNumber}` },
            { status: 404 }
          )
        }
      } else {
        // Không có attemptNumber - lấy attempt mới nhất (attemptCount cao nhất)
        let latestAttempt: any = null
        let latestAttemptNumber = 0
        
        for (const [index, attemptData] of attemptEntries) {
          const attemptCount = (attemptData as any).attemptCount || parseInt(index) + 1
          if (attemptCount > latestAttemptNumber) {
            latestAttemptNumber = attemptCount
            latestAttempt = attemptData
          }
        }
        
        attempt = latestAttempt
      }
      
      // Merge với thông tin document gốc
      attempt = {
        ...attempt,
        _id: attemptDoc._id,
        testId: attemptDoc.testId,
        testTitle: attemptDoc.testTitle,
        studentName: attemptDoc.studentName,
        studentId: attemptDoc.studentId,
        registeredUserId: attemptDoc.registeredUserId,
        // Giữ nguyên warningCount và violations từ attempt được chọn
        warningCount: attempt.warningCount || 0,
        violations: attempt.violations || []
      }
    } else {
      // Backward compatibility: document cũ không có field attempts
      attempt = attemptDoc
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
      status: attempt.status || 'completed',
      startTime: attempt.startTime,
      endTime: attempt.submitTime || attempt.endTime,
      attemptNumber: attemptNumber ? parseInt(attemptNumber) : (attempt.attemptNumber || 1),
      attemptCount: attempt.attemptCount || 1, // Số lần đã làm
      maxAttempts: test.maxAttempts ?? -1, // Giới hạn số lần làm (-1 = không giới hạn)
      warningCount: attempt.warningCount || 0,
      violations: attempt.violations || [],
      answers: answersArray,
      answerFiles: attempt.answerFiles || {}, // Files đính kèm theo question index
      detailedResults: attempt.detailedResults || [], // Chi tiết kết quả từng câu
      manualGrades: attempt.manualGrades || [], // Điểm chấm thủ công
      questions: questionsToShow, // Sử dụng câu hỏi đã random từ attempt
      allowReview: test.allowReview
    }

    // *** LẤY TẤT CẢ ATTEMPTS CỦA SINH VIÊN CHO BÀI TEST NÀY ***
    let attemptHistory: any[] = []
    
    if (attemptDoc.attempts && typeof attemptDoc.attempts === 'object') {
      // Document có field attempts - expand tất cả attempts
      const attemptEntries = Object.entries(attemptDoc.attempts)
      attemptHistory = attemptEntries.map(([index, attData]: [string, any], arrayIndex: number) => ({
        attemptNumber: parseInt(index) + 1, // Dùng index thật từ object key, không phải arrayIndex
        score: attData.score || 0,
        correctAnswers: attData.correctAnswers || 0,
        totalQuestions: attData.totalQuestions || test.totalQuestions,
        timeSpent: attData.timeSpent || 0,
        startTime: attData.startTime,
        submitTime: attData.submitTime || attData.endTime,
        status: attData.status,
        isCurrentAttempt: attemptNumber ? (parseInt(index) + 1) === parseInt(attemptNumber) : (arrayIndex === attemptEntries.length - 1) // Lần cuối là current nếu không có attemptNumber
      })).sort((a, b) => b.attemptNumber - a.attemptNumber) // Sắp xếp giảm dần (lần gần nhất lên đầu)
    } else {
      // Backward compatibility: document cũ không có field attempts
      // Tìm tất cả documents của student cho test này
      const allAttemptsForTest = await attemptsCollection.find({
        studentId: attemptDoc.studentId,
        testId: attemptDoc.testId
      }).sort({ startTime: 1 }).toArray()

      attemptHistory = allAttemptsForTest.map((att: any, index: number) => ({
        attemptNumber: index + 1,
        score: att.score || 0,
        correctAnswers: att.correctAnswers || 0,
        totalQuestions: att.totalQuestions || test.totalQuestions,
        timeSpent: att.timeSpent || 0,
        startTime: att.startTime,
        submitTime: att.submitTime || att.endTime,
        status: att.status,
        isCurrentAttempt: att._id.toString() === attemptId
      })).sort((a, b) => b.attemptNumber - a.attemptNumber) // Sắp xếp giảm dần (lần gần nhất lên đầu)
    }

    return NextResponse.json({
      result: result,
      attemptHistory: attemptHistory // Lịch sử tất cả các lần làm
    }, { status: 200 })

  } catch (error) {
    console.error('Error fetching test result:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy kết quả bài kiểm tra' },
      { status: 500 }
    )
  }
}
