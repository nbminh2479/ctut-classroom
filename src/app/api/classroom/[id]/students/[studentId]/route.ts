import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; studentId: string }> }
) {
  try {
    const { id: classroomId, studentId } = await params

    if (!classroomId || !studentId) {
      return NextResponse.json(
        { success: false, message: 'Thiếu thông tin lớp học hoặc sinh viên' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const classrooms = db.collection('classrooms')
    const users = db.collection('user')

    // Verify student exists
    let user
    if (ObjectId.isValid(studentId)) {
      user = await users.findOne({ _id: new ObjectId(studentId) })
    } else {
      // Try other search methods if not ObjectId
      user = await users.findOne({ email: studentId }) || await users.findOne({ username: studentId })
    }

    if (!user) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy sinh viên' },
        { status: 404 }
      )
    }

    // Verify classroom exists
    const classroom = await classrooms.findOne({ _id: new ObjectId(classroomId) })
    if (!classroom) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy lớp học' },
        { status: 404 }
      )
    }

    // Remove student from classroom
    await classrooms.updateOne(
      { _id: new ObjectId(classroomId) },
      {
        $pull: { students: user._id.toString() } as any,
        $set: { updatedAt: new Date().toISOString() }
      }
    )

    return NextResponse.json({
      success: true,
      message: 'Sinh viên đã rời khỏi lớp học thành công'
    })
  } catch (error) {
    console.error('Error removing student from classroom:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi rời khỏi lớp học' },
      { status: 500 }
    )
  }
}
