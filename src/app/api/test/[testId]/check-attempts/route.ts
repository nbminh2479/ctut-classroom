import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// GET Kiểm tra số lần đã làm bài
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params
    const { searchParams } = new URL(request.url)
    
    if (!ObjectId.isValid(testId)) {
      return NextResponse.json(
        { message: 'ID bài kiểm tra không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testsCollection = db.collection('test')
    const attemptsCollection = db.collection('testAttempt') // Sửa tên collection cho đúng

    // Lấy thông tin bài kiểm tra
    const test = await testsCollection.findOne({ _id: new ObjectId(testId) })

    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    // *** GIẢI PHÁP HYBRID: MULTI-LAYER DEVICE IDENTIFICATION ***
    // Lấy device fingerprint từ client (browser fingerprint)
    const clientFingerprint = searchParams.get('deviceId') || ''
    const sessionId = searchParams.get('sessionId') || '' // Thêm session ID
    const userAgent = request.headers.get('User-Agent') || ''
    const ip = request.headers.get('X-Forwarded-For') || 
               request.headers.get('X-Real-IP') || 
               'unknown'
    
    // STRATEGY 1: Ưu tiên Browser Fingerprint (độc lập IP)
    let deviceFingerprint = clientFingerprint
    
    // STRATEGY 2: Nếu không có browser fingerprint → Fallback IP+UserAgent  
    if (!deviceFingerprint) {
      deviceFingerprint = `${ip}_${userAgent.substring(0, 100)}`
    }
    
    // STRATEGY 3: Nếu có session ID → Kết hợp để tăng tính unique
    if (sessionId && clientFingerprint) {
      deviceFingerprint = `${clientFingerprint}_${sessionId.substring(0, 10)}`
    }

    console.log('🔍 Advanced Device identification:')
    console.log('- Client fingerprint:', clientFingerprint ? clientFingerprint.substring(0, 20) + '...' : 'none')
    console.log('- Session ID:', sessionId ? sessionId.substring(0, 10) + '...' : 'none')
    console.log('- IP:', ip)
    console.log('- User Agent:', userAgent.substring(0, 50) + '...')
    console.log('- Final fingerprint:', deviceFingerprint.substring(0, 30) + '...')
    console.log('- Strategy used:', clientFingerprint ? (sessionId ? 'BROWSER+SESSION' : 'BROWSER_ONLY') : 'IP_FALLBACK')

    // *** KIỂM TRA COLLISION DETECTION ***
    // Đếm số lần đã làm bài của device này
    const baseQuery = {
      testId: new ObjectId(testId),
      deviceFingerprint: deviceFingerprint,
      $or: [
        { status: 'completed' },
        { status: 'time-up' },
        { status: 'terminated-cheating' },
        { isCompleted: true }
      ]
    }

    const attemptCount = await attemptsCollection.countDocuments(baseQuery)

    // COLLISION DETECTION: Kiểm tra nếu có nhiều attempts cùng fingerprint trong thời gian ngắn
    const recentAttempts = await attemptsCollection.find({
      testId: new ObjectId(testId),
      deviceFingerprint: deviceFingerprint,
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // 24h qua
    }).toArray()

    // Phát hiện potential collision nếu có >1 attempt gần đây với fingerprint giống nhau
    const potentialCollision = recentAttempts.length > 1
    
    if (potentialCollision) {
      console.log('⚠️ POTENTIAL FINGERPRINT COLLISION DETECTED!')
      console.log('- Same fingerprint attempts in 24h:', recentAttempts.length)
      console.log('- Attempt times:', recentAttempts.map(a => ({
        id: a._id,
        studentName: a.studentName,
        createdAt: a.createdAt,
        status: a.status
      })))
    }

    // Debug: Lấy chi tiết các attempts để debug
    const attempts = await attemptsCollection.find({
      testId: new ObjectId(testId),
      deviceFingerprint: deviceFingerprint
    }).toArray()

    const maxAttempts = test.maxAttempts // Giữ nguyên null/undefined nếu không giới hạn
    const canTake = !maxAttempts || maxAttempts === -1 || attemptCount < maxAttempts
    const currentAttemptNumber = attemptCount + 1 // Lần làm hiện tại (đã hoàn thành + 1)

    console.log(`📊 Check attempts for test ${testId}:`)
    console.log(`- Device: ${deviceFingerprint.substring(0, 50)}...`)
    console.log(`- Total attempts found: ${attempts.length}`)
    console.log(`- Completed attempts: ${attemptCount}`)
    console.log(`- Current attempt number: ${currentAttemptNumber}`)
    console.log(`- Max attempts: ${maxAttempts}`)
    console.log(`- Can take: ${canTake}`)
    console.log(`- Attempt details:`, attempts.map(a => ({
      id: a._id,
      status: a.status,
      isCompleted: a.isCompleted,
      endTime: a.endTime,
      createdAt: a.createdAt
    })))

    return NextResponse.json({
      attemptCount,
      currentAttemptNumber, // Thêm field mới
      maxAttempts,
      canTake,
      testTitle: test.title
    })

  } catch (error) {
    console.error('Error checking attempt count:', error)
    return NextResponse.json(
      { message: 'Có lỗi xảy ra khi kiểm tra số lần làm bài' },
      { status: 500 }
    )
  }
}
