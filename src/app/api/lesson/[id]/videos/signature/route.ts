import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import cloudinary from '@/lib/cloudinary'

interface RouteParams {
  params: Promise<{ id: string }>
}

// POST - Generate signature for direct Cloudinary upload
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
    const { fileName } = body

    if (!fileName) {
      return NextResponse.json(
        { error: 'Vui lòng cung cấp tên file' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const lessonsCollection = db.collection('lessons')

    // Find lesson to get classroomId
    const lesson = await lessonsCollection.findOne({ _id: new ObjectId(id) })
    if (!lesson) {
      return NextResponse.json(
        { error: 'Không tìm thấy bài học' },
        { status: 404 }
      )
    }

    const classroomId = lesson.classroomId

    // Generate folder and publicId
    const folder = `ctut-classroom/videos/${classroomId}/${id}`
    const timestamp = Math.round(new Date().getTime() / 1000)
    
    // Sanitize filename to only allow safe characters for publicId
    const cleanFileName = fileName
      .replace(/\.[^/.]+$/, '') // remove extension
      .replace(/[^a-zA-Z0-9-_]/g, '_') // replace unsafe chars with underscore
    
    const publicId = `${Date.now()}_${cleanFileName}`

    // Parameters that must be signed
    const paramsToSign = {
      timestamp,
      folder,
      public_id: publicId
    }

    // Generate signature using Cloudinary API Secret
    const apiSecret = process.env.CLOUDINARY_API_SECRET
    if (!apiSecret) {
      return NextResponse.json(
        { error: 'Thiếu cấu hình CLOUDINARY_API_SECRET trên server' },
        { status: 500 }
      )
    }

    const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret)

    return NextResponse.json({
      signature,
      timestamp,
      folder,
      publicId,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY
    })

  } catch (error) {
    console.error('Error generating upload signature:', error)
    return NextResponse.json(
      { error: 'Lỗi server khi tạo chữ ký upload' },
      { status: 500 }
    )
  }
}
