import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { connectDB } from '@/lib/mongodb'
import { validateAuthenticatedAccess } from '@/lib/auth'

/**
 * Device Session Management API
 * - POST: Tạo/update session khi user đăng nhập
 * - GET: Lấy thông tin session hiện tại
 * - PUT: Update lastActivity
 * - DELETE: Xóa session khi logout
 */

export async function POST(request: NextRequest) {
  try {
    const authResult = validateAuthenticatedAccess(request)
    if (!authResult.valid || !authResult.user) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status || 401 })
    }

    const { userId, deviceId, testId } = await request.json()

    if (!userId || !deviceId) {
      return NextResponse.json(
        { error: 'Missing userId or deviceId' },
        { status: 400 }
      )
    }

    if (authResult.user.id !== userId) {
      return NextResponse.json({ error: 'Forbidden - Cannot manage another user session' }, { status: 403 })
    }

    const db = await connectDB()
    const sessionsCollection = db.collection('deviceSessions')

    // Kiểm tra xem user có session nào khác chưa
    const existingSessions = await sessionsCollection
      .find({
        userId: new ObjectId(userId),
        status: 'ACTIVE'
      })
      .toArray()

    // Nếu có session khác, mark chúng là FORCE_LOGOUT (sẽ notify device kia)
    // Đồng thời thu thập thông tin bài làm đang dở để trả về cho thiết bị mới
    let pausedTest: { testId: string; sessionId: string } | null = null

    if (existingSessions.length > 0) {
      const otherDevices = existingSessions.filter(s => s.deviceId !== deviceId)

      if (otherDevices.length > 0) {
        // Tìm session đang làm bài (có testId và sessionId)
        const activeTestSession = otherDevices.find(s => s.testId && s.sessionId)
        if (activeTestSession) {
          pausedTest = {
            testId: activeTestSession.testId,
            sessionId: activeTestSession.sessionId
          }
        }

        await sessionsCollection.updateMany(
          {
            _id: { $in: otherDevices.map(s => s._id) }
          },
          {
            $set: {
              status: 'FORCE_LOGOUT',
              forceLogoutAt: new Date(),
              forceLogoutReason: 'LOGIN_FROM_ANOTHER_DEVICE'
            }
          }
        )
      }
    }

    // Tạo/update session mới cho device hiện tại
    const result = await sessionsCollection.updateOne(
      { userId: new ObjectId(userId), deviceId },
      {
        $set: {
          userId: new ObjectId(userId),
          deviceId,
          testId: testId || null,
          sessionId: null,
          status: 'ACTIVE',
          loginAt: new Date(),
          lastActivity: new Date(),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h TTL
        }
      },
      { upsert: true }
    )

    return NextResponse.json({
      success: true,
      sessionId: result.upsertedId || 'updated',
      message: 'Device session created/updated',
      // Trả về thông tin bài làm dở của device khác (nếu có) để thiết bị mới có thể khôi phục
      pausedTest
    })
  } catch (error) {
    console.error('Device session creation error:', error)
    return NextResponse.json(
      { error: 'Failed to create device session' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const authResult = validateAuthenticatedAccess(request)
    if (!authResult.valid || !authResult.user) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status || 401 })
    }

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const deviceId = searchParams.get('deviceId')

    if (!userId || !deviceId) {
      return NextResponse.json(
        { error: 'Missing userId or deviceId' },
        { status: 400 }
      )
    }

    if (authResult.user.id !== userId) {
      return NextResponse.json({ error: 'Forbidden - Cannot access another user session' }, { status: 403 })
    }

    const db = await connectDB()
    const sessionsCollection = db.collection('deviceSessions')

    // Lấy session hiện tại
    const session = await sessionsCollection.findOne({
      userId: new ObjectId(userId),
      deviceId,
      $or: [
        { status: 'ACTIVE' },
        { status: 'FORCE_LOGOUT' }
      ]
    })

    if (!session) {
      return NextResponse.json({
        success: true,
        session: null,
        sessionStatus: 'NOT_FOUND'
      })
    }

    // Check if session is marked for logout
    if (session.status === 'FORCE_LOGOUT') {
      return NextResponse.json({
        success: true,
        session,
        sessionStatus: 'FORCE_LOGOUT',
        message: 'Device bị logout từ thiết bị khác',
        testId: session.testId // Gửi testId để save data trước logout
      })
    }

    // Update lastActivity
    await sessionsCollection.updateOne(
      { _id: session._id },
      { $set: { lastActivity: new Date() } }
    )

    return NextResponse.json({
      success: true,
      session,
      sessionStatus: 'ACTIVE',
      testId: session.testId
    })
  } catch (error) {
    console.error('Device session retrieval error:', error)
    return NextResponse.json(
      { error: 'Failed to retrieve device session' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authResult = validateAuthenticatedAccess(request)
    if (!authResult.valid || !authResult.user) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status || 401 })
    }

    const { userId, deviceId, testId, sessionId } = await request.json()

    if (!userId || !deviceId) {
      return NextResponse.json(
        { error: 'Missing userId or deviceId' },
        { status: 400 }
      )
    }

    if (authResult.user.id !== userId) {
      return NextResponse.json({ error: 'Forbidden - Cannot manage another user session' }, { status: 403 })
    }

    const db = await connectDB()
    const sessionsCollection = db.collection('deviceSessions')

    // Update lastActivity, testId và sessionId nếu có
    const updateData: any = {
      lastActivity: new Date()
    }

    if (testId) {
      updateData.testId = testId
    }

    // Lưu sessionId để thiết bị khác có thể khôi phục bài làm
    if (sessionId) {
      updateData.sessionId = sessionId
    }

    const result = await sessionsCollection.updateOne(
      { userId: new ObjectId(userId), deviceId },
      { $set: updateData }
    )

    return NextResponse.json({
      success: true,
      modifiedCount: result.modifiedCount
    })
  } catch (error) {
    console.error('Device session update error:', error)
    return NextResponse.json(
      { error: 'Failed to update device session' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authResult = validateAuthenticatedAccess(request)
    if (!authResult.valid || !authResult.user) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status || 401 })
    }

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const deviceId = searchParams.get('deviceId')

    if (!userId || !deviceId) {
      return NextResponse.json(
        { error: 'Missing userId or deviceId' },
        { status: 400 }
      )
    }

    if (authResult.user.id !== userId) {
      return NextResponse.json({ error: 'Forbidden - Cannot delete another user session' }, { status: 403 })
    }

    const db = await connectDB()
    const sessionsCollection = db.collection('deviceSessions')

    const result = await sessionsCollection.deleteOne({
      userId: new ObjectId(userId),
      deviceId
    })

    return NextResponse.json({
      success: true,
      deletedCount: result.deletedCount
    })
  } catch (error) {
    console.error('Device session deletion error:', error)
    return NextResponse.json(
      { error: 'Failed to delete device session' },
      { status: 500 }
    )
  }
}
