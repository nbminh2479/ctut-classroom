import { NextRequest, NextResponse } from 'next/server'
import { uploadFileToGridFS } from '@/lib/gridfs'

export async function POST(request: NextRequest) {
  try {
    console.log('📤 File upload API called')

    const formData = await request.formData()
    const file = formData.get('file') as File
    const studentId = formData.get('studentId') as string
    const testId = formData.get('testId') as string
    const questionIndex = formData.get('questionIndex') as string
    const sessionId = formData.get('sessionId') as string

    if (!file) {
      return NextResponse.json({
        error: 'No file provided',
        message: 'Vui lòng chọn file để tải lên'
      }, { status: 400 })
    }

    if (!studentId || !testId || questionIndex === null || !sessionId) {
      return NextResponse.json({
        error: 'Missing metadata',
        message: 'Thiếu thông tin cần thiết để tải lên file'
      }, { status: 400 })
    }

    // Validate file size (5MB limit)
    const maxSize = 5 * 1024 * 1024 // 5MB
    if (file.size > maxSize) {
      return NextResponse.json({
        error: 'File too large',
        message: `File quá lớn. Kích thước tối đa là ${Math.round(maxSize / 1024 / 1024)}MB`
      }, { status: 400 })
    }

    // Validate file type
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
      'application/msword', // .doc
      'image/jpeg',
      'image/png',
      'image/gif',
      'application/pdf'
    ]

    const allowedExtensions = ['.docx', '.doc', '.jpg', '.jpeg', '.png', '.gif', '.pdf']
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase()

    if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(fileExtension)) {
      return NextResponse.json({
        error: 'Invalid file type',
        message: 'Chỉ hỗ trợ file: .docx, .doc, .jpg, .png, .gif, .pdf'
      }, { status: 400 })
    }

    console.log('📋 File upload details:', {
      filename: file.name,
      size: file.size,
      type: file.type,
      studentId,
      testId,
      questionIndex: parseInt(questionIndex),
      sessionId
    })

    // Convert file to buffer
    const buffer = Buffer.from(await file.arrayBuffer())

    // Upload to GridFS
    const uploadResult = await uploadFileToGridFS(buffer, file.name, file.type, {
      studentId,
      testId,
      questionIndex: parseInt(questionIndex),
      sessionId
    })

    console.log('✅ File uploaded successfully:', {
      fileId: uploadResult.fileId,
      filename: uploadResult.filename,
      size: uploadResult.size,
      hasExtractedText: !!uploadResult.extractedText
    })

    return NextResponse.json({
      success: true,
      message: 'File đã được tải lên thành công',
      data: {
        fileId: uploadResult.fileId,
        filename: uploadResult.filename,
        size: uploadResult.size,
        mimeType: uploadResult.mimeType,
        extractedText: uploadResult.extractedText, // For Word documents
        uploadedAt: uploadResult.uploadedAt
      }
    })

  } catch (error) {
    console.error('❌ Error uploading file:', error)
    
    return NextResponse.json({
      error: 'Upload failed',
      message: error instanceof Error ? error.message : 'Lỗi không xác định khi tải file'
    }, { status: 500 })
  }
}

// For file downloads
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const fileId = searchParams.get('fileId')

    if (!fileId) {
      return NextResponse.json({
        error: 'Missing file ID',
        message: 'Thiếu ID file để tải xuống'
      }, { status: 400 })
    }

    // Import here to avoid module loading issues
    const { downloadFileFromGridFS } = await import('@/lib/gridfs')
    const fileData = await downloadFileFromGridFS(fileId)

    // Create response with file stream
    return new NextResponse(fileData.stream as any, {
      headers: {
        'Content-Type': fileData.mimeType,
        'Content-Disposition': `attachment; filename="${fileData.filename}"`,
        'Content-Length': fileData.size.toString()
      }
    })

  } catch (error) {
    console.error('❌ Error downloading file:', error)
    
    return NextResponse.json({
      error: 'Download failed',
      message: error instanceof Error ? error.message : 'Lỗi không xác định khi tải file'
    }, { status: 500 })
  }
}