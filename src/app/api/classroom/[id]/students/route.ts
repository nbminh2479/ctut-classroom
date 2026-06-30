import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    const db = await connectDB()
    const classrooms = db.collection('classrooms')
    const users = db.collection('user')

    const classroom = await classrooms.findOne({ _id: new ObjectId(resolvedParams.id) })
    if (!classroom) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy lớp học' },
        { status: 404 }
      )
    }

    // Get student details
    const studentIds = classroom.students || []
    const students = await users
      .find({ _id: { $in: studentIds.map((id: string) => new ObjectId(id)) } })
      .project({ password: 0 }) // Exclude password
      .toArray()

    const studentsWithInfo = students.map((student: any) => ({
      _id: student._id,
      userId: student._id,
      username: student.username,
      fullName: student.fullName || student.username,
      email: student.email,
      joinedAt: student.joinedAt || new Date().toISOString(),
      status: student.isActive ? 'active' : 'inactive'
    }))

    return NextResponse.json({
      success: true,
      students: studentsWithInfo
    })
  } catch (error) {
    console.error('Error fetching students:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi tải danh sách sinh viên' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const { email, userId } = body

    if (!email && !userId) {
      return NextResponse.json(
        { success: false, message: 'Email hoặc User ID là bắt buộc' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const users = db.collection('user')
    const classrooms = db.collection('classrooms')

    // Find user by email or userId
    let user

    if (userId) {
      try {
        // Check if userId is valid ObjectId format
        if (ObjectId.isValid(userId)) {
          user = await users.findOne({ _id: new ObjectId(userId) })
        } else {
          // Try to find by string ID
          user = await users.findOne({ _id: userId })
        }
      } catch (error) {
        console.error('Error searching by userId:', error)
      }
    }

    // If not found by userId, try email
    if (!user && email) {
      user = await users.findOne({ email })
    }

    // If still not found, try username
    if (!user && email) {
      user = await users.findOne({ username: email })
    }

    if (!user) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy người dùng' },
        { status: 404 }
      )
    }

    // Check if user is already in classroom
    const classroom = await classrooms.findOne({ _id: new ObjectId(id) })
    if (!classroom) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy lớp học' },
        { status: 404 }
      )
    }

    if (classroom.students && classroom.students.includes(user._id.toString())) {
      return NextResponse.json(
        { success: false, message: 'Sinh viên đã có trong lớp học' },
        { status: 400 }
      )
    }

    // Add student to classroom
    await classrooms.updateOne(
      { _id: new ObjectId(id) },
      {
        $addToSet: { students: user._id.toString() },
        $set: { updatedAt: new Date().toISOString() }
      }
    )

    // Gửi email thông báo (chạy ngầm)
    if (user.email) {
      import('@/lib/enrollmentNotification').then(({ sendEnrollmentNotification }) => {
        sendEnrollmentNotification({
          classroomName: classroom.name || classroom.className || 'Lớp học',
          classroomId: id,
          existingUserEmails: [user.email],
          newUserEmails: []
        })
      }).catch(err => console.error('Failed to send enrollment email:', err))
    }

    return NextResponse.json({
      success: true,
      message: 'Thêm sinh viên thành công'
    })
  } catch (error) {
    console.error('Error adding student:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi thêm sinh viên' },
      { status: 500 }
    )
  }
}
