import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Fetch specific lesson
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'ID bài học không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()

    // Fetch lesson
    const lesson = await db.collection('lessons').findOne({
      _id: new ObjectId(id)
    })

    if (!lesson) {
      return NextResponse.json(
        { error: 'Không tìm thấy bài học' },
        { status: 404 }
      )
    }

    return NextResponse.json(lesson)
  } catch (error) {
    console.error('Error fetching lesson:', error)
    return NextResponse.json(
      { error: 'Lỗi server' },
      { status: 500 }
    )
  }
}

// PUT - Update lesson
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params
    const body = await request.json()

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'ID bài học không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()

    const updateData = {
      ...body,
      updatedAt: new Date().toISOString()
    }

    const result = await db.collection('lessons').updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { error: 'Không tìm thấy bài học' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Cập nhật bài học thành công'
    })
  } catch (error) {
    console.error('Error updating lesson:', error)
    return NextResponse.json(
      { error: 'Lỗi server' },
      { status: 500 }
    )
  }
}

// DELETE - Delete lesson
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'ID bài học không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()

    // Get lesson info first
    const lesson = await db.collection('lessons').findOne({
      _id: new ObjectId(id)
    })

    if (!lesson) {
      return NextResponse.json(
        { error: 'Không tìm thấy bài học' },
        { status: 404 }
      )
    }

    console.log(`Starting deletion process for lesson: ${id}`)

    // 1. Delete associated materials and chunks
    const materials = await db.collection('lesson_materials')
      .find({ lessonId: id })
      .toArray()

    console.log(`Found ${materials.length} materials to delete`)

    for (const material of materials) {
      // Delete text chunks for each material
      const chunksDeleted = await db.collection('text_chunks').deleteMany({ 
        materialId: material._id.toString() 
      })
      console.log(`Deleted ${chunksDeleted.deletedCount} text chunks for material ${material._id}`)
    }

    // Delete all lesson materials
    const materialsDeleted = await db.collection('lesson_materials').deleteMany({ lessonId: id })
    console.log(`Deleted ${materialsDeleted.deletedCount} materials`)

    // 2. Delete chat messages related to this lesson
    const chatMessagesDeleted = await db.collection('chat_messages').deleteMany({
      lessonId: id
    })
    console.log(`Deleted ${chatMessagesDeleted.deletedCount} chat messages`)

    // 3. Delete conversation sessions/memories related to this lesson
    const conversationSessionsDeleted = await db.collection('conversation_sessions').deleteMany({
      lessonId: id
    })
    console.log(`Deleted ${conversationSessionsDeleted.deletedCount} conversation sessions`)

    // 4. Delete conversation memories related to this lesson (if separate collection)
    const conversationMemoriesDeleted = await db.collection('conversationMemories').deleteMany({
      lessonId: id
    })
    console.log(`Deleted ${conversationMemoriesDeleted.deletedCount} conversation memories`)

    // 5. Delete any smart contents related to this lesson
    const smartContentsDeleted = await db.collection('smartContents').deleteMany({
      lessonId: id
    })
    console.log(`Deleted ${smartContentsDeleted.deletedCount} smart contents`)

    // 6. Delete material sections for this lesson
    const sectionsDeleted = await db.collection('material_sections').deleteMany({
      lessonId: id
    })
    console.log(`Deleted ${sectionsDeleted.deletedCount} material sections`)

    // 7. Finally delete the lesson itself
    const result = await db.collection('lessons').deleteOne({
      _id: new ObjectId(id)
    })

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { error: 'Không thể xóa bài học' },
        { status: 500 }
      )
    }

    console.log(`Successfully deleted lesson ${id} and all related data`)

    return NextResponse.json({
      message: 'Xóa bài học và tất cả dữ liệu liên quan thành công',
      deletedItems: {
        lesson: 1,
        materials: materialsDeleted.deletedCount,
        textChunks: materials.length, // Approximation
        chatMessages: chatMessagesDeleted.deletedCount,
        conversationSessions: conversationSessionsDeleted.deletedCount,
        conversationMemories: conversationMemoriesDeleted.deletedCount,
        smartContents: smartContentsDeleted.deletedCount
      }
    })
  } catch (error) {
    console.error('Error deleting lesson:', error)
    return NextResponse.json(
      { error: 'Lỗi server khi xóa bài học' },
      { status: 500 }
    )
  }
}
