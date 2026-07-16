import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

// API để save/restore test session
// POST /api/test-session/save - Lưu session
// GET /api/test-session/restore?studentId=xxx&testId=xxx - Khôi phục session  
// DELETE /api/test-session/cleanup?sessionId=xxx - Xóa session sau khi hoàn thành

const MONGODB_URI = process.env.MONGODB_URI!
const DB_NAME = 'CTUT-TEST'

let cachedClient: MongoClient | null = null

async function connectToDatabase() {
  if (cachedClient) {
    return cachedClient.db(DB_NAME)
  }

  const client = new MongoClient(MONGODB_URI)
  await client.connect()
  cachedClient = client
  return client.db(DB_NAME)
}

import { getUserFromCookie } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const sessionData = await request.json()
    const db = await connectToDatabase()

    // Validate studentId nếu có
    if (sessionData.studentId && !ObjectId.isValid(sessionData.studentId)) {
      return NextResponse.json({
        error: 'Invalid student ID',
        message: 'ID sinh viên không hợp lệ'
      }, { status: 400 })
    }

    // Bảo mật: Xác thực user
    const currentUser = getUserFromCookie(request)
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (sessionData.studentId && currentUser.id !== sessionData.studentId && currentUser.role !== 'admin' && currentUser.role !== 'teacher') {
      return NextResponse.json({ error: 'Forbidden', message: 'Bạn không có quyền lưu session cho sinh viên này' }, { status: 403 })
    }

    // Upsert session (update if exists, create if not)
    const result = await db.collection('test_restore').updateOne(
      {
        studentId: sessionData.studentId ? new ObjectId(sessionData.studentId) : sessionData.studentId,
        testId: sessionData.testId,
        status: { $in: ['ACTIVE', 'PAUSED'] }
      },
      {
        $set: {
          ...sessionData,
          updatedAt: new Date(),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h TTL
        }
      },
      { upsert: true }
    )

    return NextResponse.json({
      success: true,
      sessionId: result.upsertedId || sessionData.sessionId
    })

  } catch (error) {
    console.error('Save session error:', error)
    return NextResponse.json(
      { error: 'Failed to save session' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')
    const testId = searchParams.get('testId')

    if (!studentId || !testId) {
      return NextResponse.json(
        { error: 'Missing studentId or testId' },
        { status: 400 }
      )
    }

    // Bảo mật: Xác thực user
    const currentUser = getUserFromCookie(request)
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (currentUser.id !== studentId && currentUser.role !== 'admin' && currentUser.role !== 'teacher') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const db = await connectToDatabase()

    // Tìm session active/paused gần nhất
    const session = await db.collection('test_restore').findOne({
      studentId,
      testId,
      status: { $in: ['ACTIVE', 'PAUSED'] }
    }, {
      sort: { updatedAt: -1 }
    })

    if (session) {
      return NextResponse.json({
        success: true,
        session,
        hasBackup: true
      })
    } else {
      return NextResponse.json({
        success: true,
        session: null,
        hasBackup: false
      })
    }

  } catch (error) {
    console.error('Restore session error:', error)
    return NextResponse.json(
      { error: 'Failed to restore session' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get('sessionId')
    const studentId = searchParams.get('studentId')
    const testId = searchParams.get('testId')

    const db = await connectToDatabase()

    let deleteQuery: any = {}

    if (sessionId) {
      deleteQuery._id = new ObjectId(sessionId)
    } else if (studentId && testId) {
      deleteQuery = { studentId, testId }
    } else {
      return NextResponse.json(
        { error: 'Missing sessionId or (studentId + testId)' },
        { status: 400 }
      )
    }

    // Xóa session sau khi hoàn thành
    const result = await db.collection('test_restore').deleteMany(deleteQuery)

    return NextResponse.json({
      success: true,
      deletedCount: result.deletedCount
    })

  } catch (error) {
    console.error('Cleanup session error:', error)
    return NextResponse.json(
      { error: 'Failed to cleanup session' },
      { status: 500 }
    )
  }
}
