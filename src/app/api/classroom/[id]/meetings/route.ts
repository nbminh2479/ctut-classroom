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
    const meetings = db.collection('meetings')

    const classroomId = resolvedParams.id
    const result = await meetings
      .find({ classroomId })
      .sort({ scheduledAt: -1 })
      .toArray()

    return NextResponse.json({
      success: true,
      meetings: result
    })
  } catch (error) {
    console.error('Error fetching meetings:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi tải phòng họp' },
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
    const { title, description, meetingType = 'google-meet', meetLink, createdBy } = body

    if (!title || !meetLink || !createdBy) {
      return NextResponse.json(
        { success: false, message: 'Thiếu thông tin bắt buộc' },
        { status: 400 }
      )
    }

    // Validate based on meeting type
    if (meetingType === 'google-meet') {
      if (!meetLink.includes('meet.google.com')) {
        return NextResponse.json(
          { success: false, message: 'Link Google Meet không hợp lệ' },
          { status: 400 }
        )
      }
    } else if (meetingType === 'jitsi') {
      // Validate Jitsi room name (alphanumeric, hyphens, underscores)
      const roomNameRegex = /^[a-zA-Z0-9_-]+$/
      if (!roomNameRegex.test(meetLink)) {
        return NextResponse.json(
          { success: false, message: 'Tên phòng Jitsi không hợp lệ. Chỉ sử dụng chữ, số, gạch ngang và gạch dưới.' },
          { status: 400 }
        )
      }
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    const meetings = db.collection('meetings')

    const newMeeting = {
      classroomId: resolvedParams.id,
      title,
      description: description || '',
      meetingType,
      meetLink,
      isActive: true,
      createdBy,
      createdAt: new Date().toISOString()
    }

    const result = await meetings.insertOne(newMeeting)

    return NextResponse.json({
      success: true,
      meeting: { ...newMeeting, _id: result.insertedId }
    })
  } catch (error) {
    console.error('Error creating meeting:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi tạo phòng họp' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}
