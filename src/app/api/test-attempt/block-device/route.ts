import { NextRequest, NextResponse } from 'next/server'
import clientPromise from '../../../../../lib/mongodb'

export async function POST(request: NextRequest) {
  try {
    const { testId, deviceFingerprint, attemptId, violationType, violationCount, blockedAt, userAgent, reason } = await request.json()

    if (!testId || !deviceFingerprint) {
      return NextResponse.json({ 
        error: 'Missing required fields',
        required: ['testId', 'deviceFingerprint']
      }, { status: 400 })
    }

    const client = await clientPromise
    const db = client.db('ctut-exam')
    
    // Kiểm tra xem thiết bị đã bị chặn chưa
    const existingBlock = await db.collection('device_blocks').findOne({
      testId,
      deviceFingerprint
    })

    if (existingBlock) {
      return NextResponse.json({ 
        message: 'Device already blocked',
        blockRecord: existingBlock
      }, { status: 200 })
    }

    // Tạo record chặn thiết bị mới
    const blockRecord = {
      testId,
      deviceFingerprint,
      attemptId,
      violationType,
      violationCount,
      blockedAt: new Date(blockedAt),
      userAgent,
      reason,
      createdAt: new Date(),
      isActive: true
    }

    const result = await db.collection('device_blocks').insertOne(blockRecord)

    console.log(`🚫 Device blocked permanently: ${deviceFingerprint} for test ${testId}`)

    return NextResponse.json({ 
      success: true,
      blockId: result.insertedId,
      message: 'Device blocked successfully'
    }, { status: 200 })

  } catch (error) {
    console.error('Error blocking device:', error)
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}

// API để kiểm tra trạng thái chặn của thiết bị
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const testId = url.searchParams.get('testId')
    const deviceFingerprint = url.searchParams.get('deviceFingerprint')

    if (!testId || !deviceFingerprint) {
      return NextResponse.json({ 
        error: 'Missing required parameters',
        required: ['testId', 'deviceFingerprint']
      }, { status: 400 })
    }

    const client = await clientPromise
    const db = client.db('ctut-exam')
    
    const blockRecord = await db.collection('device_blocks').findOne({
      testId,
      deviceFingerprint,
      isActive: true
    })

    return NextResponse.json({ 
      isBlocked: !!blockRecord,
      blockRecord: blockRecord || null
    }, { status: 200 })

  } catch (error) {
    console.error('Error checking device block status:', error)
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}
