// API endpoint to record test violations
import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function POST(request: NextRequest) {
  try {
    const { sessionId, studentId, testId, violationType, violationCount, timestamp } = await request.json()

    if (!sessionId || !studentId || !testId || !violationType) {
      return NextResponse.json({
        error: 'Missing required fields',
        message: 'Thiếu thông tin cần thiết'
      }, { status: 400 })
    }

    await client.connect()
    const db = client.db('CTUT-TEST')

    // Find the session
    const session = await db.collection('test_restore').findOne({
      sessionId,
      studentId: new ObjectId(studentId),
      testId,
      status: { $in: ['ACTIVE', 'PAUSED'] }
    })

    if (!session) {
      return NextResponse.json({
        error: 'Session not found',
        message: 'Không tìm thấy phiên làm bài'
      }, { status: 404 })
    }

    // Update session with violation info
    const violation = {
      type: violationType,
      timestamp: new Date(timestamp),
      count: violationCount
    }

    // Lấy violations hiện tại và thêm violation mới
    const currentViolations = session.violations || []
    const updatedViolations = [...currentViolations, violation]

    const updateResult = await db.collection('test_restore').updateOne(
      { _id: session._id },
      { 
        $set: { 
          violations: updatedViolations,
          violationCount: violationCount,
          lastViolationTime: new Date(timestamp)
        }
      }
    )

    console.log('📝 Violation recorded:', {
      sessionId,
      type: violationType,
      count: violationCount,
      updated: updateResult.modifiedCount
    })

    // If 3 or more violations, mark for auto-submit
    if (violationCount >= 3) {
      await db.collection('test_restore').updateOne(
        { _id: session._id },
        { 
          $set: { 
            shouldAutoSubmit: true,
            autoSubmitReason: 'MAX_VIOLATIONS_REACHED'
          }
        }
      )
      console.log('🚨 Auto-submit flag set for session:', sessionId)
    }

    return NextResponse.json({
      success: true,
      violation,
      totalViolations: violationCount,
      shouldAutoSubmit: violationCount >= 3
    })
  } catch (error) {
    console.error('Error recording violation:', error)
    return NextResponse.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Lỗi hệ thống'
    }, { status: 500 })
  }
}
