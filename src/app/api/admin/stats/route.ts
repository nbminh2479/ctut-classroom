import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { validateAdminAccess } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const authResult = validateAdminAccess(request)
    if (!authResult.valid) {
      return NextResponse.json(
        { message: authResult.error },
        { status: authResult.status || 401 }
      )
    }

    const db = await connectDB()
    const now = new Date()
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

    const [
      teacherCount,
      studentCount,
      inactiveUsers,
      testCount,
      questionSetCount,
      classroomCount,
      activeClassroomCount,
      lessonCount,
      publishedLessonCount,
      materialCount,
      videoCount,
      announcementCount,
      attemptCount,
      recentAttemptCount,
      activeSessionCount,
      testsNeedReview,
      activeTests
    ] = await Promise.all([
      db.collection('user').countDocuments({ role: 'teacher' }),
      db.collection('user').countDocuments({ role: 'student' }),
      db.collection('user').countDocuments({
        role: { $ne: 'admin' },
        $or: [{ isActive: false }, { isActive: { $exists: false } }, { isActive: null }]
      }),
      db.collection('test').countDocuments(),
      db.collection('questionSet').countDocuments(),
      db.collection('classrooms').countDocuments(),
      db.collection('classrooms').countDocuments({ isActive: true }),
      db.collection('lessons').countDocuments(),
      db.collection('lessons').countDocuments({ isPublished: true }),
      db.collection('lesson_materials').countDocuments(),
      db.collection('lesson_videos').countDocuments(),
      db.collection('announcements').countDocuments(),
      db.collection('testAttempt').countDocuments({
        $or: [{ status: 'completed' }, { isSubmitted: true }, { score: { $exists: true } }]
      }),
      db.collection('testAttempt').countDocuments({
        $or: [{ submitTime: { $gte: sevenDaysAgo } }, { updatedAt: { $gte: sevenDaysAgo } }, { createdAt: { $gte: sevenDaysAgo } }]
      }),
      db.collection('test_restore').countDocuments({ status: { $in: ['ACTIVE', 'PAUSED'] } }),
      db.collection('testAttempt').countDocuments({ needsManualGrading: true }),
      db.collection('test').countDocuments({
        $or: [
          { endDate: { $exists: false } },
          { endDate: null },
          { endDate: { $gt: now } }
        ]
      })
    ])

    const stats = {
      users: {
        teachers: teacherCount,
        students: studentCount,
        total: teacherCount + studentCount,
        inactive: inactiveUsers
      },
      content: {
        tests: testCount,
        questionSets: questionSetCount,
        lessons: lessonCount,
        publishedLessons: publishedLessonCount,
        materials: materialCount,
        videos: videoCount,
        announcements: announcementCount
      },
      classrooms: {
        total: classroomCount,
        active: activeClassroomCount
      },
      activity: {
        totalAttempts: attemptCount,
        recentAttempts: recentAttemptCount,
        activeSessions: activeSessionCount,
        activeTests,
        testsNeedReview
      }
    }
    
    return NextResponse.json(stats, { status: 200 })
    
  } catch (error) {
    console.error('Error fetching admin stats:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy thống kê' },
      { status: 500 }
    )
  }
}
