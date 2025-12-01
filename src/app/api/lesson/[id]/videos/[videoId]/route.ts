import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { deleteFromCloudinary } from '@/lib/cloudinary'

interface RouteParams {
  params: Promise<{ id: string; videoId: string }>
}

// DELETE - Delete a video
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id, videoId } = await params

    if (!ObjectId.isValid(id) || !ObjectId.isValid(videoId)) {
      return NextResponse.json(
        { error: 'ID không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const videosCollection = db.collection('lesson_videos')

    // Get video info before deleting
    const video = await videosCollection.findOne({ _id: new ObjectId(videoId), lessonId: id })
    
    if (!video) {
      return NextResponse.json(
        { error: 'Không tìm thấy video' },
        { status: 404 }
      )
    }

    try {
      // Delete from Cloudinary
      if (video.cloudinaryPublicId) {
        await deleteFromCloudinary(video.cloudinaryPublicId, 'video')
      }

      // Delete from database
      const result = await videosCollection.deleteOne({ _id: new ObjectId(videoId) })

      if (result.deletedCount === 0) {
        return NextResponse.json(
          { error: 'Không thể xóa video' },
          { status: 500 }
        )
      }

      return NextResponse.json({
        message: 'Xóa video thành công'
      })

    } catch (deleteError) {
      console.error('Error deleting video:', deleteError)
      return NextResponse.json(
        { error: 'Lỗi khi xóa video từ Cloudinary', message: deleteError instanceof Error ? deleteError.message : 'Unknown error' },
        { status: 500 }
      )
    }

  } catch (error) {
    console.error('Error in video deletion:', error)
    return NextResponse.json(
      { error: 'Lỗi server khi xóa video' },
      { status: 500 }
    )
  }
}