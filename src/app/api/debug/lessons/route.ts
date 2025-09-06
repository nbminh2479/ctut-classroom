import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'

export async function GET() {
  try {
    const db = await connectDB()
    
    // Get all lessons to debug
    const allLessons = await db.collection('lessons').find({}).sort({ createdAt: -1 }).toArray()
    
    const debugInfo: any = {
      totalLessons: allLessons.length,
      lessonsByStatus: {
        active: allLessons.filter((l: any) => l.isActive).length,
        deleted: allLessons.filter((l: any) => !l.isActive).length
      },
      lessonsByClassroom: {},
      duplicateIssues: []
    }
    
    // Group by classroom and find duplicates
    allLessons.forEach((lesson: any) => {
      const classroomId = lesson.classroomId
      if (!debugInfo.lessonsByClassroom[classroomId]) {
        debugInfo.lessonsByClassroom[classroomId] = []
      }
      debugInfo.lessonsByClassroom[classroomId].push({
        id: lesson._id.toString(),
        title: lesson.title,
        lessonNumber: lesson.lessonNumber,
        isActive: lesson.isActive,
        createdAt: lesson.createdAt,
        deletedAt: lesson.deletedAt || null
      })
    })
    
    // Check for duplicates
    Object.keys(debugInfo.lessonsByClassroom).forEach(classroomId => {
      const lessons = debugInfo.lessonsByClassroom[classroomId]
      const activeLessons = lessons.filter((l: any) => l.isActive)
      const lessonNumbers = activeLessons.map((l: any) => l.lessonNumber)
      
      lessonNumbers.forEach((num: any) => {
        const count = lessonNumbers.filter((n: any) => n === num).length
        if (count > 1) {
          debugInfo.duplicateIssues.push({
            classroomId,
            lessonNumber: num,
            count,
            lessons: activeLessons.filter((l: any) => l.lessonNumber === num)
          })
        }
      })
    })
    
    return NextResponse.json(debugInfo)
    
  } catch (error: any) {
    console.error('Debug error:', error)
    return NextResponse.json({ error: 'Debug failed', details: error.message }, { status: 500 })
  }
}
