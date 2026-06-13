import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Fetch lessons for a classroom
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const classroomId = searchParams.get('classroomId')

    if (!classroomId) {
      return NextResponse.json(
        { message: 'Classroom ID is required' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const lessonsCollection = db.collection('lessons')
    const materialsCollection = db.collection('lesson_materials')

    // Fetch lessons
    const lessons = await lessonsCollection
      .find({ classroomId })
      .sort({ order: 1, createdAt: 1 })
      .toArray()

    // Fetch materials for all lessons at once efficiently
    const lessonIds = lessons.map(l => l._id.toString())
    
    const allMaterials = await materialsCollection
      .find({ 
        lessonId: { $in: lessonIds },
        isProcessed: true 
      })
      .sort({ uploadedAt: -1 })
      .toArray()
      
    // Group materials by lessonId
    const materialsByLesson = allMaterials.reduce((acc: any, material) => {
      const lid = material.lessonId
      if (!acc[lid]) acc[lid] = []
      acc[lid].push({
        ...material,
        _id: material._id.toString()
      })
      return acc
    }, {})

    const lessonsWithMaterials = lessons.map((lesson) => {
      return {
        ...lesson,
        _id: lesson._id.toString(),
        materials: materialsByLesson[lesson._id.toString()] || []
      }
    })

    return NextResponse.json({
      lessons: lessonsWithMaterials
    })
  } catch (error) {
    console.error('Error fetching lessons:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create new lesson
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { classroomId, title, description, content, createdBy } = body

    if (!classroomId || !title || !createdBy) {
      return NextResponse.json(
        { message: 'Classroom ID, title, and creator are required' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const lessonsCollection = db.collection('lessons')

    // Get next order number
    const lastLesson = await lessonsCollection
      .findOne({ classroomId }, { sort: { order: -1 } })

    const nextOrder = lastLesson ? lastLesson.order + 1 : 1

    const newLesson = {
      classroomId,
      title: title.trim(),
      description: description?.trim() || '',
      content: content?.trim() || '',
      order: nextOrder,
      isPublished: false,
      createdBy,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      materials: []
    }

    const result = await lessonsCollection.insertOne(newLesson)

    return NextResponse.json({
      message: 'Lesson created successfully',
      lesson: {
        ...newLesson,
        _id: result.insertedId.toString()
      }
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating lesson:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
