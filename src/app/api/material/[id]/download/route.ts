import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import fs from 'fs'
import path from 'path'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Download material file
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

    // Construct file path
    const uploadsDir = path.join(process.cwd(), 'uploads', 'materials')
    const filePath = path.join(uploadsDir, material.fileName)

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { message: 'File not found on server' },
        { status: 404 }
      )
    }

    // Read file
    const fileBuffer = fs.readFileSync(filePath)
    
    // Get file stats for headers
    const stats = fs.statSync(filePath)
    
    // Set appropriate headers for file download
    const headers = new Headers()
    headers.set('Content-Type', material.fileType || 'application/octet-stream')
    headers.set('Content-Length', stats.size.toString())
    headers.set('Content-Disposition', `attachment; filename="${encodeURIComponent(material.originalFileName)}"`)
    headers.set('Cache-Control', 'no-cache')

    return new NextResponse(fileBuffer, {
      status: 200,
      headers
    })

  } catch (error) {
    console.error('Error downloading material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
