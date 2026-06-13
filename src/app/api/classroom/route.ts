import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Fetch classrooms (all for students, filtered by teacherId for teachers)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const teacherId = searchParams.get('teacherId')

    const db = await connectDB()
    const classroomsCollection = db.collection('classrooms')

    let query = {}
    if (teacherId) {
      query = { teacherId }
    }

    const includeStats = searchParams.get('includeStats') === 'true'

    const classrooms = await classroomsCollection
      .find(query)
      .sort({ createdAt: -1 })
      .toArray()

    let resultClassrooms = classrooms.map(classroom => ({
      ...classroom,
      _id: classroom._id.toString(),
      students: classroom.students || [] // Ensure students array exists
    }))

    if (includeStats) {
      const lessonsCollection = db.collection('lessons')
      const testsCollection = db.collection('tests')

      resultClassrooms = await Promise.all(resultClassrooms.map(async (classroom) => {
        try {
          // Both string and ObjectId formats are checked just in case
          const lessonCount = await lessonsCollection.countDocuments({
            $or: [{ classroomId: classroom._id }, { classroomId: new ObjectId(classroom._id) }]
          })
          const testCount = await testsCollection.countDocuments({
            $or: [{ classroomId: classroom._id }, { classroomId: new ObjectId(classroom._id) }]
          })
          return {
            ...classroom,
            lessonCount,
            testCount,
            studentCount: classroom.students?.length || 0
          }
        } catch (err) {
          return {
            ...classroom,
            lessonCount: 0,
            testCount: 0,
            studentCount: classroom.students?.length || 0
          }
        }
      }))
    }

    return NextResponse.json({
      classrooms: resultClassrooms
    })
  } catch (error) {
    console.error('Error fetching classrooms:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create new classroom
export async function POST(request: NextRequest) {
  try {
    // Kiểm tra authentication và role
    const authCookie = request.cookies.get('auth_user')
    if (!authCookie) {
      return NextResponse.json({ message: 'Unauthorized - No authentication' }, { status: 401 })
    }

    let currentUser
    try {
      currentUser = JSON.parse(authCookie.value)
    } catch (error) {
      return NextResponse.json({ message: 'Unauthorized - Invalid authentication' }, { status: 401 })
    }

    // Kiểm tra role phải là teacher
    if (currentUser.role !== 'teacher') {
      return NextResponse.json({ message: 'Forbidden - Teacher access only' }, { status: 403 })
    }

    const body = await request.json()
    const { name, subject, description, teacherId, teacherName, academicYear, semester } = body

    if (!name || !subject || !teacherId) {
      return NextResponse.json(
        { message: 'Name, subject, and teacher ID are required' },
        { status: 400 }
      )
    }

    // Kiểm tra teacherId phải khớp với user đang đăng nhập
    if (currentUser.id !== teacherId) {
      return NextResponse.json({ message: 'Forbidden - Cannot create classroom for other teachers' }, { status: 403 })
    }

    if (!academicYear || !semester) {
      return NextResponse.json(
        { message: 'Academic year and semester are required' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const classroomsCollection = db.collection('classrooms')

    // Generate unique class code
    const classCode = Math.random().toString(36).substring(2, 8).toUpperCase()

    const newClassroom = {
      name: name.trim(),
      subject: subject.trim(),
      description: description?.trim() || '',
      teacherId,
      teacherName,
      classCode,
      academicYear,
      semester,
      students: [],
      isActive: true,
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      settings: {
        allowStudentChat: true,
        allowFileUpload: false,
        autoApproveJoin: true,
        enableAIAssistant: true,
        aiAssistantName: 'AI Assistant',
        enableLiveSession: false
      }
    }

    const result = await classroomsCollection.insertOne(newClassroom)

    return NextResponse.json({
      message: 'Classroom created successfully',
      classroom: {
        ...newClassroom,
        _id: result.insertedId.toString()
      }
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating classroom:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
