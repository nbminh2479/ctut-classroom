import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Lấy lịch sử làm bài của học sinh đã đăng ký
export async function GET(request: NextRequest) {
  try {
    // Lấy user ID từ query params (tạm thời cho development)
    // Trong production nên lấy từ JWT token hoặc session
    const userId = request.nextUrl.searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { message: 'Bạn cần đăng nhập để xem lịch sử làm bài' },
        { status: 401 }
      )
    }

    console.log('Fetching test history for user:', userId)

    const db = await connectDB()
    const attemptsCollection = db.collection('testAttempt')
    const testsCollection = db.collection('test')

    // Lấy danh sách các lần làm bài của học sinh đã đăng ký
    const attempts = await attemptsCollection.find(
      { 
        registeredUserId: userId, // Chỉ lấy bài làm của user đã đăng ký
        isRegistered: true, // Phải là tài khoản đã đăng ký
        $or: [
          { status: 'completed' },
          { status: 'time-up' },
          { status: 'terminated-cheating' }
        ]
      },
      {
        projection: {
          testId: 1,
          studentName: 1,
          score: 1,
          answers: 1,
          startTime: 1,
          endTime: 1,
          status: 1,
          attemptNumber: 1,
          warningCount: 1,
          violations: 1,
          createdAt: 1,
          updatedAt: 1
        }
      }
    ).sort({ createdAt: -1 }).toArray()

    console.log('Found attempts:', attempts.length)

    if (attempts.length === 0) {
      return NextResponse.json({
        attempts: [],
        count: 0
      }, { status: 200 })
    }

    // Lấy thông tin chi tiết của các bài kiểm tra
    const testIds = attempts.map(attempt => new ObjectId(attempt.testId))
    const tests = await testsCollection.find(
      { _id: { $in: testIds } },
      { 
        projection: { 
          title: 1, 
          description: 1,
          duration: 1,
          totalQuestions: 1,
          allowReview: 1, // Kiểm tra có cho phép xem lại không
          questions: 1
        } 
      }
    ).toArray()

    console.log('Found tests:', tests.length)

    // Tạo map để tra cứu thông tin bài kiểm tra
    const testMap = tests.reduce((map, test) => {
      map[test._id.toString()] = test
      return map
    }, {} as Record<string, any>)
    // Thêm thông tin bài kiểm tra vào kết quả và chỉ trả về những bài cho phép xem lại
    const attemptsWithTestInfo = attempts
      .map(attempt => {
        const test = testMap[attempt.testId]
        if (!test) return null // Bài kiểm tra không tồn tại
        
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

        return {
          _id: attempt._id,
          testId: attempt.testId,
          testTitle: test.title,
          studentName: attempt.studentName,
          score: attempt.score || 0,
          totalQuestions: test.totalQuestions || attempt.answers?.length || 0,
          correctAnswers: correctAnswers,
          duration: test.duration || 0,
          timeTaken: timeTaken,
          status: attempt.status,
          startTime: attempt.startTime,
          endTime: attempt.endTime,
          createdAt: attempt.createdAt,
          attemptNumber: attempt.attemptNumber,
          warningCount: attempt.warningCount || 0,
          violations: attempt.violations || [],
          allowReview: test.allowReview || false, // Trạng thái cho phép xem lại
          canViewDetails: test.allowReview === true // Chỉ cho phép xem chi tiết nếu allowReview = true
        }
      })
      .filter(attempt => attempt !== null) // Loại bỏ những bài không tồn tại

    console.log('Processed attempts with review permission:', attemptsWithTestInfo.length)

    return NextResponse.json({
      attempts: attemptsWithTestInfo,
      count: attemptsWithTestInfo.length
    }, { status: 200 })

  } catch (error) {
    console.error('Error fetching test history:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy lịch sử làm bài' },
      { status: 500 }
    )
  }
}
