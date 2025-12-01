import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Download material file from Cloudinary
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

    if (!material.cloudinaryUrl) {
      return NextResponse.json(
        { message: 'File URL not available' },
        { status: 404 }
      )
    }

    // Redirect to Cloudinary URL for download
    // Cloudinary URLs automatically handle file downloads
    return NextResponse.redirect(material.cloudinaryUrl)

  } catch (error) {
    console.error('Error downloading material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
