import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET - Get material processing status
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    const materialId = resolvedParams.id

    if (!ObjectId.isValid(materialId)) {
      return NextResponse.json(
        { message: 'Invalid material ID' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const materialsCollection = db.collection('lesson_materials')

    const material = await materialsCollection.findOne({
      _id: new ObjectId(materialId)
    })

    if (!material) {
      return NextResponse.json(
        { message: 'Material not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      materialId: material._id.toString(),
      processingStatus: material.processingStatus || 'pending',
      isProcessed: material.isProcessed || false,
      metadata: material.metadata || {},
      processingError: material.processingError,
      updatedAt: material.updatedAt || material.uploadedAt
    })
  } catch (error) {
    console.error('Error fetching material status:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
