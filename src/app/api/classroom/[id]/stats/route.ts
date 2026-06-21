import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: classroomId } = await params
    const db = await connectDB()
    
    let classroomObjectId
    try {
      classroomObjectId = new ObjectId(classroomId)
    } catch (e) {
      return NextResponse.json({ success: false, message: 'Invalid classroom ID' }, { status: 400 })
    }

    const [
      classroom,
      lessonsCount,
      testsCount,
      announcementsCount,
      materialsCount,
      meetingsCount
    ] = await Promise.all([
      db.collection('classrooms').findOne({ _id: classroomObjectId }, { projection: { students: 1 } }),
      db.collection('lessons').countDocuments({ classroomId }),
      db.collection('test').countDocuments({
        $or: [{ classroomId: classroomObjectId }, { classroomId }],
        isDeleted: { $ne: true },
        isHidden: { $ne: true }
      }),
      db.collection('announcements').countDocuments({ classroomId }),
      db.collection('classroom_materials').countDocuments({ classroomId, isActive: true }),
      db.collection('meetings').countDocuments({ classroomId })
    ])

    const studentsCount = classroom?.students?.length || 0

    return NextResponse.json({
      success: true,
      stats: {
        lessons: lessonsCount,
        tests: testsCount,
        students: studentsCount,
        announcements: announcementsCount,
        materials: materialsCount,
        meetings: meetingsCount
      }
    })
  } catch (error) {
    console.error('Error fetching classroom stats:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi lấy thông kê lớp học' },
      { status: 500 }
    )
  }
}
