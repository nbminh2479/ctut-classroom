import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// POST - Kiểm tra bài kiểm tra có tồn tại và password có đúng không
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: testId } = await params
    
    // Safely parse JSON body
    let password = null
    try {
      const body = await request.json()
      password = body?.password || null
    } catch (parseError) {
      // If JSON parsing fails, assume no password provided
      password = null
    }

    if (!ObjectId.isValid(testId)) {
      return NextResponse.json(
        { message: 'ID bài kiểm tra không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testsCollection = db.collection('test')

    // Tìm bài kiểm tra
    const test = await testsCollection.findOne({ _id: new ObjectId(testId) })

    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra với ID này' },
        { status: 404 }
      )
    }

    // Kiểm tra trạng thái bài kiểm tra
    const now = new Date()
    const startDate = test.startDate ? new Date(test.startDate) : null
    const endDate = test.endDate ? new Date(test.endDate) : null

    if (startDate && now < startDate) {
      return NextResponse.json(
        { message: 'Bài kiểm tra chưa bắt đầu' },
        { status: 403 }
      )
    }

    if (endDate && now > endDate) {
      return NextResponse.json(
        { message: 'Bài kiểm tra đã kết thúc' },
        { status: 403 }
      )
    }

    // Kiểm tra password nếu bài kiểm tra yêu cầu
    if (test.requiresPassword && test.password) {
      if (!password) {
        return NextResponse.json(
          { message: 'Bài kiểm tra này yêu cầu mật khẩu' },
          { status: 401 }
        )
      }

      if (password !== test.password) {
        return NextResponse.json(
          { message: 'Mật khẩu không chính xác' },
          { status: 401 }
        )
      }
    }

    // Trả về thông tin cơ bản của bài kiểm tra
    return NextResponse.json({
      message: 'Bài kiểm tra hợp lệ',
      test: {
        _id: test._id,
        title: test.title,
        description: test.description,
        duration: test.duration,
        totalQuestions: test.totalQuestions,
        maxAttempts: test.maxAttempts
      },
      createdBy: test.createdBy // Thêm để frontend có thể kiểm tra ownership
    }, { status: 200 })

  } catch (error) {
    console.error('Error checking test:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi kiểm tra bài kiểm tra' },
      { status: 500 }
    )
  }
}
