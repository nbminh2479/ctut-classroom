import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { connectDB } from '@/lib/mongodb'

/**
 * Device Status Check Endpoint
 * Client sẽ gọi API này mỗi 5 giây để kiểm tra xem session hiện tại còn valid không
 * Trả về:
 * - ACTIVE: Session vẫn bình thường
 * - FORCE_LOGOUT: User đã đăng nhập từ device khác, cần logout ngay
 * - EXPIRED: Session hết hạn
 */

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const deviceId = searchParams.get('deviceId')

    if (!userId || !deviceId) {
      return NextResponse.json(
        { error: 'Missing userId or deviceId' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const sessionsCollection = db.collection('deviceSessions')

    // Tạo TTL index cho MongoDB (chạy 1 lần duy nhất):
    // db.deviceSessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
    // db.deviceSessions.createIndex({ userId: 1, deviceId: 1 })

    // Định dạng lại userId một cách an toàn
    let queryUserId: any = userId;
    if (ObjectId.isValid(userId)) {
      queryUserId = new ObjectId(userId);
    }

    // Lấy session hiện tại
    const session = await sessionsCollection.findOne({
      $or: [
        { userId: queryUserId },
        { userId: userId }
      ],
      deviceId
    })

    if (!session) {
      return NextResponse.json({
        success: true,
        status: 'NOT_FOUND',
        message: 'Session không tìm thấy'
      })
    }

    // Kiểm tra xem tài khoản có bị khóa không (isActive = false)
    const user = await db.collection('user').findOne({ _id: queryUserId })
    if (user && user.isActive === false) {
      return NextResponse.json({
        success: true,
        status: 'FORCE_LOGOUT',
        message: 'Tài khoản của bạn đã bị vô hiệu hóa',
        reason: 'ACCOUNT_SUSPENDED'
      })
    }

    // Check if data nước ngoài định hạn
    if (session.expiresAt && new Date(session.expiresAt) < new Date()) {
      return NextResponse.json({
        success: true,
        status: 'EXPIRED',
        message: 'Session đã hết hạn',
        expiredAt: session.expiresAt
      })
    }

    // Check if marked for logout
    if (session.status === 'FORCE_LOGOUT') {
      return NextResponse.json({
        success: true,
        status: 'FORCE_LOGOUT',
        message: 'User đã đăng nhập từ thiết bị khác',
        reason: session.forceLogoutReason,
        testId: session.testId, // Return testId để client có thể save test data trước logout
        forceLogoutAt: session.forceLogoutAt
      })
    }

    // Session vẫn ổn định, update lastActivity
    await sessionsCollection.updateOne(
      { _id: session._id },
      { $set: { lastActivity: new Date() } }
    )

    return NextResponse.json({
      success: true,
      status: 'ACTIVE',
      message: 'Session vẫn hoạt động bình thường',
      testId: session.testId
    })
  } catch (error) {
    console.error('Device status check error:', error)
    return NextResponse.json(
      { error: 'Failed to check device status' },
      { status: 500 }
    )
  }
}
