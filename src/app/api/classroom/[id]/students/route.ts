import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const uri = process.env.MONGODB_URI!
const client = new MongoClient(uri)

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await client.connect()
    const db = client.db('ctut_test')
    const classrooms = db.collection('classrooms')
    const users = db.collection('users')

    const classroom = await classrooms.findOne({ _id: new ObjectId(params.id) })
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

    const studentsWithInfo = students.map(student => ({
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
      { success: false, message: 'Lỗi khi tải danh sách học sinh' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    const { email } = body

    if (!email) {
      return NextResponse.json(
        { success: false, message: 'Email là bắt buộc' },
        { status: 400 }
      )
    }

    await client.connect()
    const db = client.db('ctut_test')
    const users = db.collection('users')
    const classrooms = db.collection('classrooms')

    // Find user by email
    const user = await users.findOne({ email })
    if (!user) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy người dùng với email này' },
        { status: 404 }
      )
    }

    // Check if user is already in classroom
    const classroom = await classrooms.findOne({ _id: new ObjectId(params.id) })
    if (!classroom) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy lớp học' },
        { status: 404 }
      )
    }

    if (classroom.students && classroom.students.includes(user._id.toString())) {
      return NextResponse.json(
        { success: false, message: 'Học sinh đã có trong lớp học' },
        { status: 400 }
      )
    }

    // Add student to classroom
    await classrooms.updateOne(
      { _id: new ObjectId(params.id) },
      { 
        $addToSet: { students: user._id.toString() },
        $set: { updatedAt: new Date().toISOString() }
      }
    )

    return NextResponse.json({
      success: true,
      message: 'Thêm học sinh thành công'
    })
  } catch (error) {
    console.error('Error adding student:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi thêm học sinh' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}
