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
    const attemptDocuments = await attemptsCollection.find(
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
          testTitle: 1,
          attempts: 1, // *** LẤY FIELD ATTEMPTS ***
          scoresPublished: 1,
          createdAt: 1,
          updatedAt: 1
        }
      }
    ).sort({ createdAt: -1 }).toArray()

    console.log('Found attempt documents:', attemptDocuments.length)

    // *** CHỈ LẤY ATTEMPT MỚI NHẤT CHO MỖI TEST ***
    const latestAttempts: any[] = []
    for (const doc of attemptDocuments) {
      // Nếu có field attempts (object với keys là index)
      if (doc.attempts && typeof doc.attempts === 'object') {
        const attemptEntries = Object.entries(doc.attempts)
        
        // Lấy attempt có attemptCount cao nhất (lần làm mới nhất)
        let latestAttempt: any = null
        let latestAttemptNumber = 0
        
        for (const [index, attemptData] of attemptEntries) {
          const attemptCount = (attemptData as any).attemptCount || parseInt(index) + 1
          if (attemptCount > latestAttemptNumber) {
            latestAttemptNumber = attemptCount
            latestAttempt = attemptData
          }
        }
        
        if (latestAttempt) {
          latestAttempts.push({
            _id: doc._id, // Dùng ID document gốc
            documentId: doc._id, // ID của document gốc
            testId: doc.testId,
            testTitle: doc.testTitle,
            studentName: doc.studentName,
            scoresPublished: doc.scoresPublished,
            ...(latestAttempt as any), // Spread attempt data mới nhất
            attemptNumber: latestAttemptNumber // Ghi đè attemptNumber
          })
        }
      } else {
        // Backward compatibility: document cũ không có field attempts
        latestAttempts.push({
          _id: doc._id,
          documentId: doc._id,
          testId: doc.testId,
          testTitle: doc.testTitle,
          studentName: doc.studentName,
          score: (doc as any).score,
          totalQuestions: (doc as any).totalQuestions,
          correctAnswers: (doc as any).correctAnswers,
          startTime: (doc as any).startTime,
          submitTime: (doc as any).submitTime,
          timeSpent: (doc as any).timeSpent,
          submissionType: (doc as any).submissionType,
          violations: (doc as any).violations,
          attemptNumber: 1,
          createdAt: doc.createdAt,
          scoresPublished: doc.scoresPublished
        })
      }
    }

    console.log('Latest attempts for each test:', latestAttempts.length)

    if (latestAttempts.length === 0) {
      return NextResponse.json({
        attempts: [],
        count: 0
      }, { status: 200 })
    }

    // Lấy thông tin chi tiết của các bài kiểm tra
    const testIds = latestAttempts.map(attempt => {
      // attempt.testId có thể là ObjectId hoặc string
      return attempt.testId instanceof ObjectId 
        ? attempt.testId 
        : new ObjectId(attempt.testId)
    })
    const tests = await testsCollection.find(
      { _id: { $in: testIds } },
      { 
        projection: { 
          title: 1,
          testName: 1, // Thêm field này cho backward compatibility
          description: 1,
          duration: 1,
          totalQuestions: 1,
          allowReview: 1,
          questions: 1,
          maxAttempts: 1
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
    const attemptsWithTestInfo = latestAttempts
      .map(attempt => {
        const testIdStr = attempt.testId instanceof ObjectId 
          ? attempt.testId.toString() 
          : attempt.testId
        const test = testMap[testIdStr]
        if (!test) {
          console.warn('Test not found for attempt:', attempt._id, 'testId:', testIdStr)
          return null // Bài kiểm tra không tồn tại
        }
        
        // Tính thời gian làm bài (đã có sẵn trong timeSpent)
        const timeTaken = attempt.timeSpent || 0
        
        // Số câu đúng (đã có sẵn trong correctAnswers)
        const correctAnswers = attempt.correctAnswers || 0
        
        // Xác định status
        let status = 'completed'
        if (attempt.submissionType === 'timeout' || attempt.submissionType === 'AUTO_TIMEOUT') {
          status = 'terminated-time'
        } else if (attempt.violations && attempt.violations.length >= 3) {
          status = 'terminated-cheating'
        }

        // Kiểm tra xem có câu tự luận không
        const hasEssayQuestions = test.questions?.some((q: any) => {
          const type = (q.questionType || q.type || '1A').toUpperCase()
          return type === 'WRITING' || type === 'FORM'
        }) || false

        // Xác định có được xem điểm không:
        // - Bài chỉ có trắc nghiệm: luôn xem được
        // - Bài có câu tự luận: chỉ xem được khi scoresPublished = true
        const canViewScore = !hasEssayQuestions || attempt.scoresPublished === true
        
        console.log(`Attempt ${attempt._id}:`, {
          hasEssayQuestions,
          scoresPublished: attempt.scoresPublished,
          canViewScore,
          score: attempt.score
        })

        return {
          _id: attempt._id,
          documentId: attempt.documentId, // ID của document gốc để navigate
          testId: attempt.testId,
          testTitle: test.title || test.testName || 'Bài kiểm tra',
          studentName: attempt.studentName,
          score: canViewScore ? (attempt.score || 0) : null, // Ẩn điểm nếu chưa công bố
          totalQuestions: attempt.totalQuestions || test.totalQuestions || 0,
          correctAnswers: canViewScore ? correctAnswers : null, // Ẩn số câu đúng nếu chưa công bố
          duration: test.duration || 0,
          timeTaken: timeTaken, // Giữ nguyên đơn vị giây, frontend sẽ format
          status: status,
          startTime: attempt.startTime,
          endTime: attempt.submitTime,
          createdAt: attempt.createdAt,
          attemptNumber: attempt.attemptCount || 1,
          warningCount: attempt.violations?.length || 0,
          violations: attempt.violations || [],
          allowReview: test.allowReview !== undefined ? test.allowReview : true,
          canViewDetails: canViewScore && test.allowReview !== false,
          hasEssayQuestions: hasEssayQuestions,
          scoresPublished: attempt.scoresPublished || false,
          maxAttempts: test.maxAttempts || -1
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
