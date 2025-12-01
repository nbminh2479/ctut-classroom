import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { downloadMaterialFromGridFS } from '../../../../../../../lib/gridfs'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; materialId: string }> }
) {
  try {
    const { materialId } = await params

    const db = await connectDB()
    const materialsCollection = db.collection('classroom_materials')

    // Get material
    const material = await materialsCollection.findOne({ _id: new ObjectId(materialId) })

    if (!material) {
      return NextResponse.json(
        { message: 'Material not found' },
        { status: 404 }
      )
    }

    // Download from GridFS
    const fileData = await downloadMaterialFromGridFS(material.gridfsFileId)

    // Convert stream to buffer
    const chunks: Buffer[] = []
    for await (const chunk of fileData.stream) {
      chunks.push(Buffer.from(chunk))
    }
    const fileBuffer = Buffer.concat(chunks)

    // Increment download count
    await materialsCollection.updateOne(
      { _id: new ObjectId(materialId) },
      { $inc: { downloadCount: 1 } }
    )

    // Return file
    return new NextResponse(fileBuffer, {
      headers: {
        'Content-Type': fileData.mimeType,
        'Content-Disposition': `attachment; filename="${encodeURIComponent(fileData.filename)}"`,
        'Content-Length': fileBuffer.length.toString()
      }
    })
  } catch (error) {
    console.error('Error downloading classroom material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
