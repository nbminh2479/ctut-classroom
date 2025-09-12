import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'

// POST - Verify classroom code
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { classCode } = body

    if (!classCode) {
      return NextResponse.json(
        { message: 'Mã lớp học là bắt buộc' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const classroomsCollection = db.collection('classrooms')

    // Find classroom by class code
    const classroom = await classroomsCollection.findOne({ 
      classCode: classCode.toUpperCase(),
      isActive: true
    })

    if (!classroom) {
      return NextResponse.json(
        { message: 'Không tìm thấy lớp học với mã này' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Mã lớp học hợp lệ',
      classroom: {
        ...classroom,
        _id: classroom._id.toString()
      }
    })
  } catch (error) {
    console.error('Error verifying classroom code:', error)
    return NextResponse.json(
      { message: 'Lỗi hệ thống' },
      { status: 500 }
    )
  }
}
