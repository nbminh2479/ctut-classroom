import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Lấy danh sách bài kiểm tra của lớp học và lịch sử làm bài của sinh viên
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: classroomId } = await params
    const userId = request.nextUrl.searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { message: 'Thiếu thông tin sinh viên' },
        { status: 401 }
      )
    }

    const db = await connectDB()
    const testsCollection = db.collection('test')
    const attemptsCollection = db.collection('testAttempt')

    // Lấy danh sách bài kiểm tra của lớp học
    const tests = await testsCollection
      .find({
        $or: [
          { classroomId: new ObjectId(classroomId) },
          { classroomId: classroomId }
        ],
        isDeleted: { $ne: true },
        isHidden: { $ne: true }
      })
      .sort({ createdAt: -1 })
      .toArray()

    // Lấy lịch sử làm bài của sinh viên cho từng bài test
    const testsWithHistory = await Promise.all(
      tests.map(async (test) => {
        const attempts = await attemptsCollection
          .find({
            testId: test._id,
            $or: [
              { studentId: new ObjectId(userId) },
              { registeredUserId: userId }
            ],
            isSubmitted: true
          })
          .sort({ createdAt: -1 })
          .toArray()

        // Kiểm tra xem bài kiểm tra có câu tự luận không
        const hasEssayQuestions = test.questions?.some((q: any) => {
          const type = (q.questionType || q.type || '1A').toUpperCase()
          return type === 'WRITING' || type === 'FORM'
        }) || false

        return {
          _id: test._id.toString(),
          title: test.title || test.testName || 'Bài kiểm tra',
          description: test.description || '',
          duration: test.duration || 0,
          totalQuestions: test.totalQuestions || test.questions?.length || 0,
          passScore: test.passScore || 0,
          allowReview: test.allowReview !== undefined ? test.allowReview : true,
          allowRetake: test.allowRetake !== undefined ? test.allowRetake : true,
          showResults: test.showResults !== undefined ? test.showResults : true,
          maxAttempts: test.maxAttempts || -1,
          isActive: test.isActive !== undefined ? test.isActive : true,
          startDate: test.startDate || null,
          endDate: test.endDate || null,
          createdAt: test.createdAt,
          attempts: attempts.map((attempt, index) => {
            const timeTaken = attempt.timeSpent || 0
            const correctAnswers = attempt.correctAnswers || 0

            let status = 'completed'
            if (attempt.submissionType === 'timeout' || attempt.submissionType === 'AUTO_TIMEOUT') {
              status = 'terminated-time'
            } else if (attempt.violations && attempt.violations.length >= 3) {
              status = 'terminated-cheating'
            }

            const canViewScore = !hasEssayQuestions || attempt.scoresPublished === true

            return {
              _id: attempt._id.toString(),
              attemptNumber: attempt.attemptCount || (index + 1),
              score: canViewScore ? (attempt.score || 0) : null,
              totalQuestions: attempt.totalQuestions || test.totalQuestions || 0,
              correctAnswers: canViewScore ? correctAnswers : null,
              status: status,
              timeTaken: timeTaken,
              createdAt: attempt.createdAt,
              hasEssayQuestions: hasEssayQuestions,
              scoresPublished: attempt.scoresPublished || false,
              canViewDetails: canViewScore && test.allowReview !== false
            }
          })
        }
      })
    )

    return NextResponse.json({
      tests: testsWithHistory
    })
  } catch (error) {
    console.error('Error fetching classroom tests:', error)
    return NextResponse.json(
      { message: 'Lỗi khi lấy danh sách bài kiểm tra' },
      { status: 500 }
    )
  }
}
