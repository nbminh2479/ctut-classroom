import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { connectDB } from '@/lib/mongodb'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; announcementId: string }> }
) {
  try {
    const { id, announcementId } = await params
    const body = await request.json()
    const { title, content, priority } = body

    if (!title || !content) {
      return NextResponse.json(
        { success: false, message: 'Thiếu thông tin bắt buộc' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    
    const result = await db.collection('announcements').updateOne(
      { 
        _id: new ObjectId(announcementId),
        classroomId: id
      },
      {
        $set: {
          title,
          content,
          priority: priority || 'medium',
          updatedAt: new Date()
        }
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy thông báo' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Cập nhật thông báo thành công'
    })
  } catch (error) {
    console.error('Error updating announcement:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi cập nhật thông báo' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; announcementId: string }> }
) {
  try {
    const { id, announcementId } = await params
    const db = await connectDB()
    const announcements = db.collection('announcements')

    const result = await announcements.deleteOne({
      _id: new ObjectId(announcementId),
      classroomId: id
    })

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy thông báo' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Xóa thông báo thành công'
    })
  } catch (error) {
    console.error('Error deleting announcement:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi xóa thông báo' },
      { status: 500 }
    )
  }
}
