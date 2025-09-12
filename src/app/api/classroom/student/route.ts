import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Fetch all classrooms that a student has joined
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')

    if (!studentId) {
      return NextResponse.json(
        { message: 'Student ID is required' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const classroomsCollection = db.collection('classrooms')

    // Find all classrooms where the student is in the students array
    const classrooms = await classroomsCollection
      .find({ 
        students: studentId,
        isActive: true
      })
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
    console.error('Error fetching student classrooms:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
