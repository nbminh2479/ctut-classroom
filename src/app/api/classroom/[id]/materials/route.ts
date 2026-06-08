import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { uploadMaterialToGridFS, deleteMaterialFromGridFS } from '../../../../../lib/gridfs'

// GET - Fetch classroom general materials
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const classroomId = id

    const db = await connectDB()
    const materialsCollection = db.collection('classroom_materials')

    const materials = await materialsCollection
      .find({ classroomId, isActive: true })
      .sort({ uploadedAt: -1 })
      .toArray()

    return NextResponse.json({
      materials: materials.map((material: any) => ({
        ...material,
        _id: material._id.toString()
      }))
    })
  } catch (error) {
    console.error('Error fetching classroom materials:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Upload classroom general material (no OCR, just storage)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const classroomId = id
    
    const formData = await request.formData()
    const file = formData.get('file') as File
    const title = formData.get('title') as string
    const description = formData.get('description') as string
    const uploadedBy = formData.get('uploadedBy') as string
    const sectionId = formData.get('sectionId') as string

    if (!file || !uploadedBy) {
      return NextResponse.json(
        { message: 'File and uploadedBy are required' },
        { status: 400 }
      )
    }

    // Validate file type - Accept PDF, DOC, DOCX, images
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png',
      'image/gif'
    ]

    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { message: 'Chỉ chấp nhận file PDF, DOC, DOCX, JPG, PNG, GIF' },
        { status: 400 }
      )
    }

    // Validate file size - 50MB limit (no OCR needed, so can be larger)
    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json(
        { message: 'File quá lớn. Kích thước tối đa là 50MB' },
        { status: 400 }
      )
    }

    // Get file buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Upload to GridFS
    const gridfsResult = await uploadMaterialToGridFS(
      buffer,
      file.name,
      file.type,
      {
        lessonId: 'general', // Mark as general classroom material
        classroomId,
        uploadedBy
      }
    )

    // Create material record
    const db = await connectDB()
    const materialsCollection = db.collection('classroom_materials')

    const newMaterial = {
      classroomId,
      title: title || file.name,
      description: description || '',
      fileName: file.name,
      originalFileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      gridfsFileId: gridfsResult.fileId,
      uploadedBy,
      uploadedAt: new Date().toISOString(),
      isActive: true,
      downloadCount: 0,
      sectionId: sectionId || undefined
    }

    const result = await materialsCollection.insertOne(newMaterial)

    return NextResponse.json({
      message: 'Material uploaded successfully',
      material: {
        ...newMaterial,
        _id: result.insertedId.toString()
      }
    }, { status: 201 })
  } catch (error) {
    console.error('Error uploading classroom material:', error)
    return NextResponse.json(
      { message: 'Internal server error', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// DELETE - Delete classroom material
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const materialId = searchParams.get('materialId')

    if (!materialId) {
      return NextResponse.json(
        { message: 'Material ID is required' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const materialsCollection = db.collection('classroom_materials')

    // Get material to get gridfsFileId
    const material = await materialsCollection.findOne({ _id: new ObjectId(materialId) })

    if (!material) {
      return NextResponse.json(
        { message: 'Material not found' },
        { status: 404 }
      )
    }

    // Delete from GridFS
    if (material.gridfsFileId) {
      try {
        await deleteMaterialFromGridFS(material.gridfsFileId)
      } catch (error) {
        console.error('Error deleting file from GridFS:', error)
      }
    }

    // Delete material record
    await materialsCollection.deleteOne({ _id: new ObjectId(materialId) })

    return NextResponse.json({
      message: 'Material deleted successfully'
    })
  } catch (error) {
    console.error('Error deleting classroom material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT - Update classroom material (e.g. rename title)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { searchParams } = new URL(request.url)
    const materialId = searchParams.get('materialId')

    if (!materialId) {
      return NextResponse.json(
        { message: 'Material ID is required' },
        { status: 400 }
      )
    }

    if (!ObjectId.isValid(materialId)) {
      return NextResponse.json(
        { message: 'Invalid material ID' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const db = await connectDB()
    const materialsCollection = db.collection('classroom_materials')

    const updateData = {
      ...body,
      updatedAt: new Date().toISOString()
    }

    // Don't allow updating certain fields
    delete updateData._id
    delete updateData.gridfsFileId
    delete updateData.uploadedAt
    delete updateData.uploadedBy
    delete updateData.classroomId

    const result = await materialsCollection.updateOne(
      { _id: new ObjectId(materialId) },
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
    console.error('Error updating classroom material:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
