import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { deleteMaterialFromGridFS } from '@/lib/gridfs'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Fetch all sections for a lesson
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id: lessonId } = await params

    const db = await connectDB()
    const sectionsCollection = db.collection('material_sections')

    const sections = await sectionsCollection
      .find({ lessonId })
      .sort({ order: 1, createdAt: 1 })
      .toArray()

    return NextResponse.json({
      sections: sections.map((s: any) => ({
        ...s,
        _id: s._id.toString()
      }))
    })
  } catch (error) {
    console.error('Error fetching material sections:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create a new section
export async function POST(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id: lessonId } = await params
    const body = await request.json()
    const { title, createdBy } = body

    if (!title || !title.trim()) {
      return NextResponse.json(
        { message: 'Section title is required' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const sectionsCollection = db.collection('material_sections')

    // Get current max order
    const lastSection = await sectionsCollection
      .find({ lessonId })
      .sort({ order: -1 })
      .limit(1)
      .toArray()

    const nextOrder = lastSection.length > 0 ? (lastSection[0].order || 0) + 1 : 1

    const newSection = {
      lessonId,
      title: title.trim(),
      order: nextOrder,
      createdBy: createdBy || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    const result = await sectionsCollection.insertOne(newSection)

    return NextResponse.json({
      message: 'Section created successfully',
      section: {
        ...newSection,
        _id: result.insertedId.toString()
      }
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating material section:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT - Update a section title
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id: lessonId } = await params
    const body = await request.json()
    const { sectionId, title } = body

    if (!sectionId || !title || !title.trim()) {
      return NextResponse.json(
        { message: 'sectionId and title are required' },
        { status: 400 }
      )
    }

    if (!ObjectId.isValid(sectionId)) {
      return NextResponse.json(
        { message: 'Invalid section ID' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const sectionsCollection = db.collection('material_sections')

    const result = await sectionsCollection.updateOne(
      { _id: new ObjectId(sectionId), lessonId },
      { $set: { title: title.trim(), updatedAt: new Date().toISOString() } }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Section not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ message: 'Section updated successfully' })
  } catch (error) {
    console.error('Error updating material section:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE - Delete a section (and optionally move its materials to unsectioned)
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id: lessonId } = await params
    const { searchParams } = new URL(request.url)
    const sectionId = searchParams.get('sectionId')

    if (!sectionId) {
      return NextResponse.json(
        { message: 'sectionId is required' },
        { status: 400 }
      )
    }

    if (!ObjectId.isValid(sectionId)) {
      return NextResponse.json(
        { message: 'Invalid section ID' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const sectionsCollection = db.collection('material_sections')
    const materialsCollection = db.collection('lesson_materials')

    // Find all materials in this section to delete them from GridFS and chunks
    const materialsToDelete = await materialsCollection.find({ lessonId, sectionId }).toArray()
    const chunksCollection = db.collection('text_chunks')
    for (const material of materialsToDelete) {
      // Delete text chunks
      try {
        await chunksCollection.deleteMany({ materialId: material._id.toString() })
      } catch (chunkError) {
        console.error('Error deleting chunks for material:', chunkError)
      }

      // Delete from GridFS
      if (material.gridfsFileId) {
        try {
          await deleteMaterialFromGridFS(material.gridfsFileId)
        } catch (gridfsError) {
          console.error(`Error deleting file ${material.gridfsFileId} from GridFS:`, gridfsError)
        }
      }
    }

    // Delete the materials from database
    await materialsCollection.deleteMany({ lessonId, sectionId })

    // Delete the section
    const result = await sectionsCollection.deleteOne({
      _id: new ObjectId(sectionId),
      lessonId
    })

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { message: 'Section not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ message: 'Section deleted successfully' })
  } catch (error) {
    console.error('Error deleting material section:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
