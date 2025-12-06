import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId, GridFSBucket } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

// GET - Lấy file từ GridFS bằng fileId
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> }
) {
  try {
    const { fileId } = await params
    
    if (!ObjectId.isValid(fileId)) {
      return NextResponse.json(
        { error: 'Invalid file ID' },
        { status: 400 }
      )
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    const bucket = new GridFSBucket(db, { bucketName: 'student_files' })

    // Tìm file metadata
    const fileDoc = await db.collection('student_files.files').findOne({
      _id: new ObjectId(fileId)
    })

    if (!fileDoc) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      )
    }

    // Đọc file từ GridFS thành Buffer
    const downloadStream = bucket.openDownloadStream(new ObjectId(fileId))
    const chunks: Uint8Array[] = []

    for await (const chunk of downloadStream) {
      chunks.push(chunk)
    }

    const buffer = Buffer.concat(chunks)
    
    // Chuyển buffer thành base64 data URL
    const base64 = buffer.toString('base64')
    const mimeType = fileDoc.metadata?.mimeType || fileDoc.contentType || 'application/octet-stream'
    const dataUrl = `data:${mimeType};base64,${base64}`

    return NextResponse.json({
      success: true,
      data: {
        fileId: fileId,
        filename: fileDoc.filename,
        mimeType: mimeType,
        size: fileDoc.length,
        dataUrl: dataUrl,
        uploadedAt: fileDoc.uploadDate
      }
    })

  } catch (error) {
    console.error('❌ Error retrieving file from GridFS:', error)
    return NextResponse.json(
      { 
        error: 'Failed to retrieve file',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}
