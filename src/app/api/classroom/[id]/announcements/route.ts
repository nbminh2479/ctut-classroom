import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const uri = process.env.MONGODB_URI!
const client = new MongoClient(uri)

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    await client.connect()
    const db = client.db('CTUT-TEST')
    const announcements = db.collection('announcements')

    const classroomId = resolvedParams.id
    const result = await announcements
      .find({ classroomId })
      .sort({ createdAt: -1 })
      .toArray()

    return NextResponse.json({
      success: true,
      announcements: result
    })
  } catch (error) {
    console.error('Error fetching announcements:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi tải thông báo' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    const body = await request.json()
    const { title, content, priority, createdBy } = body

    if (!title || !content || !createdBy) {
      return NextResponse.json(
        { success: false, message: 'Thiếu thông tin bắt buộc' },
        { status: 400 }
      )
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    const announcements = db.collection('announcements')

    const newAnnouncement = {
      classroomId: resolvedParams.id,
      title,
      content,
      priority: priority || 'medium',
      createdBy,
      createdAt: new Date().toISOString(),
      isPublished: true
    }

    const result = await announcements.insertOne(newAnnouncement)

    return NextResponse.json({
      success: true,
      announcement: { ...newAnnouncement, _id: result.insertedId }
    })
  } catch (error) {
    console.error('Error creating announcement:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi tạo thông báo' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}
