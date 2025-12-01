import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { downloadMaterialFromGridFS } from '@/lib/gridfs'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Download material file from GridFS
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'Invalid material ID' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const materialsCollection = db.collection('lesson_materials')

    const material = await materialsCollection.findOne({
      _id: new ObjectId(id)
    })

    if (!material) {
      return NextResponse.json(
        { message: 'Material not found' },
        { status: 404 }
      )
    }

    if (!material.gridfsFileId) {
      return NextResponse.json(
        { message: 'File not available' },
        { status: 404 }
      )
    }

    // Download from GridFS
    const { stream, filename, mimeType } = await downloadMaterialFromGridFS(material.gridfsFileId)

    // Convert stream to buffer
    const chunks: Buffer[] = []
    for await (const chunk of stream) {
      chunks.push(chunk)
    }
    const buffer = Buffer.concat(chunks)

    // Return file with proper headers
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': mimeType,
        'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
        'Content-Length': buffer.length.toString()
      }
    })

  } catch (error) {
    console.error('Error downloading material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
