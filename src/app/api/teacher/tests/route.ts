import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { connectDB } from '@/lib/mongodb'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const teacherId = searchParams.get('teacherId')
    const includeHidden = searchParams.get('includeHidden') === 'true'
    
    if (!teacherId) {
      return NextResponse.json({ message: 'Teacher ID is required' }, { status: 400 })
    }

    const db = await connectDB()
    
    // Tạo query filter
    const filter: any = { createdBy: teacherId }
    
    if (!includeHidden) {
      // Chỉ lấy tests không bị ẩn
      filter.$or = [
        { isHidden: { $exists: false } },
        { isHidden: false }
      ]
    }
    
    // Lấy danh sách bài kiểm tra của giáo viên
    const tests = await db.collection('test').find(filter).sort({ createdAt: -1 }).toArray()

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
      hiddenAt: test.hiddenAt
    }))

    return NextResponse.json(formattedTests)
  } catch (error) {
    console.error('Error fetching teacher tests:', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}
