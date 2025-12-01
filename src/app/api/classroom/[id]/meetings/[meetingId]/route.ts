import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const uri = process.env.MONGODB_URI!
const client = new MongoClient(uri)

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; meetingId: string }> }
) {
  try {
    const { id, meetingId } = await params
    const body = await request.json()
    const { title, description, meetingType = 'google-meet', meetLink } = body

    if (!title || !meetLink) {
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

    const result = await meetings.updateOne(
      { _id: new ObjectId(meetingId), classroomId: id },
      {
        $set: {
          title,
          description: description || '',
          meetingType,
          meetLink,
          isActive: true,
          updatedAt: new Date().toISOString()
        }
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy phòng họp' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Cập nhật phòng họp thành công'
    })
  } catch (error) {
    console.error('Error updating meeting:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi cập nhật phòng họp' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; meetingId: string }> }
) {
  try {
    const { id, meetingId } = await params
    await client.connect()
    const db = client.db('CTUT-TEST')
    const meetings = db.collection('meetings')

    const result = await meetings.deleteOne({
      _id: new ObjectId(meetingId),
      classroomId: id
    })

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy phòng họp' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Xóa phòng họp thành công'
    })
  } catch (error) {
    console.error('Error deleting meeting:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi xóa phòng họp' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}
