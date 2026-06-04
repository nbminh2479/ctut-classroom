import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Fetch videos for a lesson
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'ID bài học không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const videosCollection = db.collection('lesson_videos')

    const videos = await videosCollection
      .find({ lessonId: id })
      .sort({ uploadedAt: -1 })
      .toArray()

    return NextResponse.json({
      videos: videos.map(video => ({
        ...video,
        _id: video._id.toString()
      }))
    })
  } catch (error) {
    console.error('Error fetching lesson videos:', error)
    return NextResponse.json(
      { error: 'Lỗi server khi tải video' },
      { status: 500 }
    )
  }
}

// POST - Save video info for a lesson (metadata uploaded directly from client)
export async function POST(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'ID bài học không hợp lệ' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const {
      title,
      description,
      uploadedBy,
      cloudinaryUrl,
      cloudinaryPublicId,
      fileName,
      fileSize,
      fileType,
      duration,
      width,
      height
    } = body

    if (!title) {
      return NextResponse.json(
        { error: 'Vui lòng nhập tiêu đề video' },
        { status: 400 }
      )
    }

    if (!cloudinaryUrl || !cloudinaryPublicId) {
      return NextResponse.json(
        { error: 'Thiếu thông tin URL hoặc Public ID của video từ Cloudinary' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const lessonsCollection = db.collection('lessons')
    const videosCollection = db.collection('lesson_videos')

    // Get lesson info
    const lesson = await lessonsCollection.findOne({ _id: new ObjectId(id) })
    if (!lesson) {
      return NextResponse.json(
        { error: 'Không tìm thấy bài học' },
        { status: 404 }
      )
    }

    // Save video info to database
    const videoData = {
      lessonId: id,
      classroomId: lesson.classroomId,
      title: title.trim(),
      description: description?.trim() || '',
      fileName: fileName || 'video.mp4',
      originalFileName: fileName || 'video.mp4',
      fileSize: fileSize || 0,
      fileType: fileType || 'video/mp4',
      cloudinaryUrl,
      cloudinaryPublicId,
      uploadedBy,
      uploadedAt: new Date().toISOString(),
      isProcessed: true,
      metadata: {
        duration: duration || null,
        resolution: null,
        format: fileType ? fileType.split('/')[1] : 'mp4',
        width: width || null,
        height: height || null
      }
    }

    const result = await videosCollection.insertOne(videoData)

    return NextResponse.json({
      message: 'Lưu thông tin video thành công',
      video: {
        ...videoData,
        _id: result.insertedId.toString()
      }
    }, { status: 201 })

  } catch (error) {
    console.error('Error in saving video info:', error)
    return NextResponse.json(
      { error: 'Lỗi server khi lưu thông tin video' },
      { status: 500 }
    )
  }
}