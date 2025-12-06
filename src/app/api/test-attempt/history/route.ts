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

    // Lấy danh sách các lần làm bài của học sinh
    // Tìm theo studentId (ObjectId) hoặc registeredUserId (string)
    const attempts = await attemptsCollection.find(
      { 
        $or: [
          { studentId: new ObjectId(userId) }, // Tìm theo studentId (ObjectId)
          { registeredUserId: userId }, // Tìm theo registeredUserId (string) - backward compatibility
        ],
        isSubmitted: true // Chỉ lấy bài đã submit
      },
      {
        projection: {
          testId: 1,
          studentName: 1,
          score: 1,
          answers: 1,
          startTime: 1,
          submitTime: 1,
          timeSpent: 1,
          submissionType: 1,
          attemptCount: 1,
          violations: 1,
          createdAt: 1,
          updatedAt: 1,
          totalQuestions: 1,
          correctAnswers: 1,
          percentage: 1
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
    // Thêm thông tin bài kiểm tra vào kết quả
    const attemptsWithTestInfo = attempts
      .map(attempt => {
        const test = testMap[attempt.testId]
        if (!test) return null // Bài kiểm tra không tồn tại
        
        // Tính thời gian làm bài (đã có sẵn trong timeSpent)
        const timeTaken = attempt.timeSpent || 0
        
        // Số câu đúng (đã có sẵn trong correctAnswers)
        const correctAnswers = attempt.correctAnswers || 0
        
        // Xác định status
        let status = 'completed'
        if (attempt.submissionType === 'timeout') {
          status = 'terminated-time'
        } else if (attempt.violations && attempt.violations.length > 0) {
          status = 'terminated-cheating'
        }

        return {
          _id: attempt._id,
          testId: attempt.testId,
          testTitle: test.title || test.testName || 'Bài kiểm tra',
          studentName: attempt.studentName,
          score: attempt.score || 0,
          totalQuestions: attempt.totalQuestions || test.totalQuestions || 0,
          correctAnswers: correctAnswers,
          duration: test.duration || 0,
          timeTaken: Math.floor(timeTaken / 60), // Convert seconds to minutes
          status: status,
          startTime: attempt.startTime,
          endTime: attempt.submitTime,
          createdAt: attempt.createdAt,
          attemptNumber: attempt.attemptCount || 1,
          warningCount: attempt.violations?.length || 0,
          violations: attempt.violations || [],
          allowReview: test.allowReview !== undefined ? test.allowReview : true,
          canViewDetails: test.allowReview !== false // Mặc định cho phép xem nếu không set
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
