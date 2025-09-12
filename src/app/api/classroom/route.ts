import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Fetch all classrooms for a teacher
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const teacherId = searchParams.get('teacherId')

    if (!teacherId) {
      return NextResponse.json(
        { message: 'Teacher ID is required' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const classroomsCollection = db.collection('classrooms')

    const classrooms = await classroomsCollection
      .find({ teacherId })
      .sort({ createdAt: -1 })
      .toArray()

    return NextResponse.json({
      classrooms: classrooms.map(classroom => ({
        ...classroom,
        _id: classroom._id.toString(),
        students: classroom.students || [] // Ensure students array exists
      }))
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
    const body = await request.json()
    const { name, subject, description, teacherId, teacherName, academicYear, semester } = body

    if (!name || !subject || !teacherId) {
      return NextResponse.json(
        { message: 'Name, subject, and teacher ID are required' },
        { status: 400 }
      )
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
