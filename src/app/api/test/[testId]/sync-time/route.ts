import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Đồng bộ thời gian bài kiểm tra mới nhất
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params

    if (!testId || !ObjectId.isValid(testId)) {
      return NextResponse.json(
        { message: 'ID bài kiểm tra không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testsCollection = db.collection('test')

    // Lấy thông tin thời gian mới nhất từ database
    const test = await testsCollection.findOne(
      { _id: new ObjectId(testId) },
      { 
        projection: { 
          duration: 1,
          startDate: 1,
          endDate: 1,
          updatedAt: 1,
          title: 1
        } 
      }
    )

    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      duration: test.duration,
      startDate: test.startDate,
      endDate: test.endDate,
      updatedAt: test.updatedAt,
      title: test.title
    }, { status: 200 })

  } catch (error) {
    console.error('Error syncing test time:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi đồng bộ thời gian' },
      { status: 500 }
    )
  }
}
