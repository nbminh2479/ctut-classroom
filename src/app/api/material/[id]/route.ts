import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { deleteFromCloudinary } from '@/lib/cloudinary'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Fetch specific material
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

    return NextResponse.json({
      material: {
        ...material,
        _id: material._id.toString()
      }
    })
  } catch (error) {
    console.error('Error fetching material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT - Update material
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params
    const body = await request.json()

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'Invalid material ID' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const materialsCollection = db.collection('lesson_materials')

    const updateData = {
      ...body,
      updatedAt: new Date().toISOString()
    }

    // Don't allow updating certain fields
    delete updateData._id
    delete updateData.cloudinaryUrl
    delete updateData.cloudinaryPublicId
    delete updateData.uploadedAt
    delete updateData.uploadedBy

    const result = await materialsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Material not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Material updated successfully'
    })
  } catch (error) {
    console.error('Error updating material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE - Delete material
export async function DELETE(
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
    const chunksCollection = db.collection('text_chunks')

    // Find the material first to get file path
    const material = await materialsCollection.findOne({
      _id: new ObjectId(id)
    })

    if (!material) {
      return NextResponse.json(
        { message: 'Material not found' },
        { status: 404 }
      )
    }

    // Delete associated text chunks
    await chunksCollection.deleteMany({
      materialId: id
    })

    // Delete the material record
    await materialsCollection.deleteOne({
      _id: new ObjectId(id)
    })

    // Delete from Cloudinary
    try {
      if (material.cloudinaryPublicId) {
        const resourceType = material.cloudinaryResourceType || 'raw'
        await deleteFromCloudinary(material.cloudinaryPublicId, resourceType as any)
        console.log(`Deleted from Cloudinary: ${material.cloudinaryPublicId}`)
      }
    } catch (cloudinaryError) {
      console.error('Error deleting from Cloudinary:', cloudinaryError)
      // Continue even if Cloudinary deletion fails
    }

    return NextResponse.json({
      message: 'Material deleted successfully'
    })
  } catch (error) {
    console.error('Error deleting material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PATCH - Reprocess material
export async function PATCH(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params
    const body = await request.json()
    const { action } = body

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'Invalid material ID' },
        { status: 400 }
      )
    }

    if (action !== 'reprocess') {
      return NextResponse.json(
        { message: 'Invalid action. Only "reprocess" is supported' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const materialsCollection = db.collection('lesson_materials')
    const chunksCollection = db.collection('text_chunks')

    // Find the material
    const material = await materialsCollection.findOne({
      _id: new ObjectId(id)
    })

    if (!material) {
      return NextResponse.json(
        { message: 'Material not found' },
        { status: 404 }
      )
    }

    // Delete existing chunks
    await chunksCollection.deleteMany({
      materialId: id
    })

    // Reset processing status
    await materialsCollection.updateOne(
      { _id: new ObjectId(id) },
      { 
        $set: { 
          isProcessed: false,
          processingStatus: 'pending',
          extractedText: '',
          chunks: [],
          updatedAt: new Date().toISOString()
        } 
      }
    )

    // Start reprocessing in background
    // Note: You would import and call your processing function here
    // processFileInBackground(id, material.filePath, material.fileType)

    return NextResponse.json({
      message: 'Material reprocessing started'
    })
  } catch (error) {
    console.error('Error reprocessing material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
