import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'

export async function POST() {
  try {
    const db = await connectDB()
    
    console.log('🧹 Starting lesson cleanup...')
    
    // Get all lessons grouped by classroom and lesson number
    const allLessons = await db.collection('lessons').find({}).toArray()
    
    const cleanupResults: any = {
      duplicatesFound: 0,
      duplicatesRemoved: 0,
      inactiveLessonsFound: 0,
      hardDeletedLessons: 0,
      summary: []
    }
    
    // Group by classroom
    const lessonsByClassroom: any = {}
    allLessons.forEach((lesson: any) => {
      const key = lesson.classroomId
      if (!lessonsByClassroom[key]) {
        lessonsByClassroom[key] = []
      }
      lessonsByClassroom[key].push(lesson)
    })
    
    // Check each classroom for duplicates
    for (const classroomId of Object.keys(lessonsByClassroom)) {
      const lessons = lessonsByClassroom[classroomId]
      
      // Group by lesson number
      const byLessonNumber: any = {}
      lessons.forEach((lesson: any) => {
        const num = lesson.lessonNumber
        if (!byLessonNumber[num]) {
          byLessonNumber[num] = []
        }
        byLessonNumber[num].push(lesson)
      })
      
      // Check for duplicates
      for (const lessonNumber of Object.keys(byLessonNumber)) {
        const duplicates = byLessonNumber[lessonNumber]
        
        if (duplicates.length > 1) {
          cleanupResults.duplicatesFound += duplicates.length
          
          // Keep the newest active lesson, remove others
          const activeLessons = duplicates.filter((l: any) => l.isActive)
          const inactiveLessons = duplicates.filter((l: any) => !l.isActive)
          
          // If multiple active lessons exist, keep the newest one
          if (activeLessons.length > 1) {
            const sorted = activeLessons.sort((a: any, b: any) => 
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            )
            const toKeep = sorted[0]
            const toRemove = sorted.slice(1)
            
            console.log(`📍 Classroom ${classroomId}, Lesson ${lessonNumber}:`)
            console.log(`  - Keeping: ${toKeep.title} (${toKeep._id})`)
            console.log(`  - Removing ${toRemove.length} duplicates`)
            
            // Soft delete the duplicates
            for (const lesson of toRemove) {
              await db.collection('lessons').updateOne(
                { _id: lesson._id },
                { 
                  $set: { 
                    isActive: false, 
                    deletedAt: new Date().toISOString(),
                    deletedBy: 'system-cleanup',
                    duplicateOf: toKeep._id.toString()
                  } 
                }
              )
              cleanupResults.duplicatesRemoved++
            }
          }
          
          // Count inactive lessons for reporting
          cleanupResults.inactiveLessonsFound += inactiveLessons.length
          
          cleanupResults.summary.push({
            classroomId,
            lessonNumber: parseInt(lessonNumber),
            totalFound: duplicates.length,
            activeFound: activeLessons.length,
            inactiveFound: inactiveLessons.length,
            action: activeLessons.length > 1 ? 'removed_duplicates' : 'no_action_needed'
          })
        }
      }
    }
    
    console.log('✅ Cleanup completed:', cleanupResults)
    
    return NextResponse.json({
      success: true,
      message: 'Lesson cleanup completed',
      results: cleanupResults
    })
    
  } catch (error: any) {
    console.error('Cleanup error:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Cleanup failed', 
      details: error.message 
    }, { status: 500 })
  }
}
