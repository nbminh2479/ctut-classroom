import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Fetch specific classroom with lessons and materials
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'Invalid classroom ID' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const classroomsCollection = db.collection('classrooms')
    const lessonsCollection = db.collection('lessons')

    // Fetch classroom
    const classroom = await classroomsCollection.findOne({
      _id: new ObjectId(id)
    })

    if (!classroom) {
      return NextResponse.json(
        { message: 'Classroom not found' },
        { status: 404 }
      )
    }

    // Fetch lessons for this classroom
    const lessons = await lessonsCollection
      .find({ classroomId: id })
      .sort({ order: 1 })
      .toArray()

    return NextResponse.json({
      classroom: {
        ...classroom,
        _id: classroom._id.toString(),
        students: classroom.students || [] // Ensure students array exists
      },
      lessons: lessons.map(lesson => ({
        ...lesson,
        _id: lesson._id.toString(),
        materials: lesson.materials || [] // Ensure materials array exists
      }))
    })
  } catch (error) {
    console.error('Error fetching classroom:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT - Update classroom
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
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

    const { id } = await params
    const body = await request.json()

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'Invalid classroom ID' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const classroomsCollection = db.collection('classrooms')

    // Kiểm tra classroom có phải của giảng viên này không
    const existingClassroom = await classroomsCollection.findOne({ _id: new ObjectId(id) })
    if (!existingClassroom) {
      return NextResponse.json({ message: 'Classroom not found' }, { status: 404 })
    }
    if (existingClassroom.teacherId !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - You can only update your own classrooms' }, { status: 403 })
    }

    const updateData = {
      ...body,
      updatedAt: new Date().toISOString()
    }

    const result = await classroomsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Classroom not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Classroom updated successfully'
    })
  } catch (error) {
    console.error('Error updating classroom:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE - Delete classroom
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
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

    // Kiểm tra role phải là teacher hoặc admin
    if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') {
      return NextResponse.json({ message: 'Forbidden - Access denied' }, { status: 403 })
    }

    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'Invalid classroom ID' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const classroomsCollection = db.collection('classrooms')
    const lessonsCollection = db.collection('lessons')
    const materialsCollection = db.collection('lesson_materials')

    // Kiểm tra classroom có phải của giảng viên này không
    const existingClassroom = await classroomsCollection.findOne({ _id: new ObjectId(id) })
    if (!existingClassroom) {
      return NextResponse.json({ message: 'Classroom not found' }, { status: 404 })
    }
    if (currentUser.role !== 'admin' && existingClassroom.teacherId !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - You can only delete your own classrooms' }, { status: 403 })
    }

    // Delete associated lessons and materials
    await lessonsCollection.deleteMany({ classroomId: id })
    await materialsCollection.deleteMany({ classroomId: id })

    // Delete classroom
    const result = await classroomsCollection.deleteOne({
      _id: new ObjectId(id)
    })

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { message: 'Classroom not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Classroom deleted successfully'
    })
  } catch (error) {
    console.error('Error deleting classroom:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
