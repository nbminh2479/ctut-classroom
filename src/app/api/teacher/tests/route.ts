import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { connectDB } from '@/lib/mongodb'

export async function GET(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    const { searchParams } = new URL(request.url)
    const teacherId = searchParams.get('teacherId')
    const includeHidden = searchParams.get('includeHidden') === 'true'
    
    if (!teacherId) {
      return NextResponse.json({ message: 'Teacher ID is required' }, { status: 400 })
    }

    // Kiểm tra authentication và role từ cookie
    const authCookie = request.cookies.get('auth_user')
    if (!authCookie) {
      return NextResponse.json({ message: 'Unauthorized - No authentication' }, { status: 401 })
    }

    let user
    try {
      user = JSON.parse(authCookie.value)
    } catch (error) {
      return NextResponse.json({ message: 'Unauthorized - Invalid authentication' }, { status: 401 })
    }

    // Kiểm tra role phải là teacher
    if (user.role !== 'teacher') {
      return NextResponse.json({ message: 'Forbidden - Teacher access only' }, { status: 403 })
    }

    // Kiểm tra teacherId trong request phải khớp với user đang đăng nhập
    if (user.id !== teacherId) {
      return NextResponse.json({ message: 'Forbidden - Cannot access other teacher data' }, { status: 403 })
    }

    const dbStartTime = Date.now()
    const db = await connectDB()
    const dbConnectTime = Date.now() - dbStartTime
    
    // Tạo query filter
    const filter: any = { createdBy: teacherId }
    
    if (!includeHidden) {
      // Chỉ lấy tests không bị ẩn
      filter.$or = [
        { isHidden: { $exists: false } },
        { isHidden: false }
      ]
    }
    
    const queryStartTime = Date.now()
    // Lấy danh sách bài kiểm tra của giáo viên với projection để tối ưu performance
    const tests = await db.collection('test')
      .find(filter, {
        projection: {
          // Chỉ lấy fields cần thiết cho test management
          title: 1,
          description: 1,
          duration: 1,
          totalQuestions: 1,
          passingScore: 1,
          allowReview: 1,
          showResults: 1,
          isPublic: 1,
          maxAttempts: 1,
          startDate: 1,
          endDate: 1,
          createdBy: 1,
          createdAt: 1,
          updatedAt: 1,
          isHidden: 1,
          hiddenAt: 1,
          assignedClassId: 1,
          classroomId: 1
          // Không load questions, correctAnswers hay data lớn khác
        }
      })
      .sort({ createdAt: -1 })
      .limit(100) // Limit để tránh load quá nhiều tests
      .toArray()
    
    const queryTime = Date.now() - queryStartTime

    console.log('🔍 Teacher tests API performance:', {
      teacherId,
      includeHidden,
      dbConnectTime: `${dbConnectTime}ms`,
      queryTime: `${queryTime}ms`,
      foundTests: tests.length,
      totalTime: `${Date.now() - startTime}ms`
    })

    // console.log('Teacher ID:', teacherId)
    // console.log('Include hidden:', includeHidden)
    // console.log('Found tests:', tests.length)

    // Chuyển đổi _id thành id và format dữ liệu
    const formattedTests = tests.map(test => ({
      id: test._id.toString(),
      title: test.title,
      description: test.description,
      duration: test.duration,
      totalQuestions: test.totalQuestions,
      passingScore: test.passingScore,
      allowReview: test.allowReview,
      showResults: test.showResults,
      isPublic: test.isPublic,
      maxAttempts: test.maxAttempts || -1,
      startDate: test.startDate,
      endDate: test.endDate,
      createdBy: test.createdBy,
      createdAt: test.createdAt,
      updatedAt: test.updatedAt,
      isHidden: test.isHidden || false,
      hiddenAt: test.hiddenAt,
      assignedClassId: test.assignedClassId ? test.assignedClassId.toString() : null,
      classroomId: test.classroomId ? test.classroomId.toString() : null
    }))

    return NextResponse.json(formattedTests)
  } catch (error) {
    console.error('Error fetching teacher tests:', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}
