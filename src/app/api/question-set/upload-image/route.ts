import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get('image') as File
    const questionSetId = formData.get('questionSetId') as string
    const questionId = formData.get('questionId') as string

    console.log('Upload image request:', { questionSetId, questionId, fileName: file?.name })

    if (!file || !questionSetId || !questionId) {
      return NextResponse.json(
        { message: 'Thiếu thông tin cần thiết' },
        { status: 400 }
      )
    }

    // Kiểm tra định dạng file
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { message: 'Định dạng file không được hỗ trợ' },
        { status: 400 }
      )
    }

    // Kiểm tra kích thước file (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { message: 'Kích thước file không được vượt quá 5MB' },
        { status: 400 }
      )
    }

    // Tạo thư mục lưu trữ nếu chưa có
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'questions')
    try {
      await mkdir(uploadDir, { recursive: true })
    } catch (error) {
      // Thư mục đã tồn tại
    }

    // Tạo tên file unique
    const fileExtension = path.extname(file.name)
    const fileName = `${questionSetId}_${questionId}_${Date.now()}${fileExtension}`
    const filePath = path.join(uploadDir, fileName)

    // Lưu file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // URL để truy cập file
    const imageUrl = `/uploads/questions/${fileName}`

    // Cập nhật database
    const db = await connectDB()
    
    // Tìm và cập nhật question set
    const result = await db.collection('questionSet').updateOne(
      { 
        _id: new ObjectId(questionSetId),
        $or: [
          { 'questions._id': new ObjectId(questionId) },
          { 'questions.id': questionId }
        ]
      },
      {
        $set: {
          'questions.$.image': imageUrl
        }
      }
    )

    console.log('Database update result:', { matchedCount: result.matchedCount, modifiedCount: result.modifiedCount })

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy câu hỏi để cập nhật' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Upload ảnh thành công',
      imageUrl
    })

  } catch (error) {
    console.error('Error uploading image:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi upload ảnh' },
      { status: 500 }
    )
  }
}
