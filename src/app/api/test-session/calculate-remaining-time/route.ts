// src/app/api/test-session/calculate-remaining-time/route.ts
// API để tính toán remainingTime server-side - không phụ thuộc client

import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

// 🕐 Tính toán remainingTime chính xác từ server
const calculateServerSideRemainingTime = (
  startTime: Date, 
  originalDuration: number, // seconds
  currentTime: Date = new Date()
): number => {
  const elapsedTime = Math.floor((currentTime.getTime() - startTime.getTime()) / 1000)
  const remainingTime = Math.max(0, originalDuration - elapsedTime)
  
  return remainingTime
}

export async function POST(request: NextRequest) {
  try {
    const { studentId, testId } = await request.json()

    if (!studentId || !testId) {
      return NextResponse.json({ 
        error: 'Missing studentId or testId' 
      }, { status: 400 })
    }

    // Validate studentId là ObjectId hợp lệ
    if (!ObjectId.isValid(studentId)) {
      console.error('❌ Invalid studentId:', { studentId, type: typeof studentId })
      return NextResponse.json({
        error: 'Invalid student ID',
        message: 'ID học sinh không hợp lệ'
      }, { status: 400 })
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // Lấy session hiện tại
    const session = await db.collection('test_restore').findOne({
      studentId: new ObjectId(studentId), // *** FIX: Use ObjectId for consistency ***
      testId, // Keep string as stored
      status: 'ACTIVE'
    })

    if (!session) {
      return NextResponse.json({ 
        error: 'No active session found' 
      }, { status: 404 })
    }

    // Lấy thông tin test để biết duration gốc
    const testConfig = await db.collection('question-sets').findOne({ 
      id: testId 
    })

    if (!testConfig) {
      return NextResponse.json({ 
        error: 'Test configuration not found' 
      }, { status: 404 })
    }

    const originalDuration = (testConfig.duration || 30) * 60 // minutes to seconds
    const now = new Date()
    const startTime = new Date(session.startTime)
    
    // 🎯 Tính toán remainingTime chính xác từ server
    const actualRemainingTime = calculateServerSideRemainingTime(
      startTime, 
      originalDuration, 
      now
    )

    // Cập nhật session với remainingTime mới
    const updateResult = await db.collection('test_restore').updateOne(
      { 
        studentId: new ObjectId(studentId), // *** FIX: Use ObjectId for consistency ***
        testId, 
        status: 'ACTIVE' 
      },
      { 
        $set: { 
          remainingTime: actualRemainingTime,
          lastSync: now
        } 
      }
    )

    console.log(`⏰ Server-side time calculation for ${studentId}/${testId}:`)
    console.log(`   - Start Time: ${startTime.toLocaleString()}`)
    console.log(`   - Current Time: ${now.toLocaleString()}`)
    console.log(`   - Original Duration: ${originalDuration}s (${Math.floor(originalDuration/60)}m)`)
    console.log(`   - Elapsed Time: ${Math.floor((now.getTime() - startTime.getTime()) / 1000)}s`)
    console.log(`   - Remaining Time: ${actualRemainingTime}s (${Math.floor(actualRemainingTime/60)}m)`)
    console.log(`   - Status: ${actualRemainingTime <= 0 ? 'EXPIRED' : 'ACTIVE'}`)

    // Check nếu hết giờ thì trigger auto-submit
    if (actualRemainingTime <= 0) {
      console.log(`🤖 Time expired - triggering auto-submit...`)
      
      // Trigger auto-submit
      try {
        const autoSubmitResponse = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/auto-submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId,
            testId,
            reason: 'TIME_EXPIRED'
          })
        })
        
        const autoSubmitResult = await autoSubmitResponse.json()
        
        return NextResponse.json({
          success: true,
          remainingTime: 0,
          status: 'TIME_EXPIRED',
          autoSubmitted: autoSubmitResult.success,
          scoring: autoSubmitResult.scoring,
          message: 'Test time expired - automatically submitted'
        })
      } catch (autoSubmitError) {
        console.error('Auto-submit failed:', autoSubmitError)
        return NextResponse.json({
          success: true,
          remainingTime: 0,
          status: 'TIME_EXPIRED',
          autoSubmitted: false,
          message: 'Test time expired but auto-submit failed'
        })
      }
    }

    return NextResponse.json({
      success: true,
      remainingTime: actualRemainingTime,
      status: 'ACTIVE',
      elapsedTime: Math.floor((now.getTime() - startTime.getTime()) / 1000),
      originalDuration,
      startTime: session.startTime,
      lastSync: now,
      updated: updateResult.modifiedCount > 0
    })

  } catch (error) {
    console.error('Calculate remaining time error:', error)
    return NextResponse.json({ 
      error: 'Failed to calculate remaining time',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  } finally {
    await client.close()
  }
}

// GET method để check multiple sessions cần update time
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const updateAll = searchParams.get('updateAll') === 'true'

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // Tìm tất cả active sessions
    const activeSessions = await db.collection('test_restore').find({
      status: 'ACTIVE'
    }).toArray()

    const now = new Date()
    const sessionUpdates = []

    for (const session of activeSessions) {
      try {
        // Lấy test config
        const testConfig = await db.collection('question-sets').findOne({ 
          id: session.testId 
        })

        if (testConfig) {
          const originalDuration = (testConfig.duration || 30) * 60
          const startTime = new Date(session.startTime)
          const actualRemainingTime = calculateServerSideRemainingTime(
            startTime, 
            originalDuration, 
            now
          )

          sessionUpdates.push({
            studentId: session.studentId,
            testId: session.testId,
            originalRemainingTime: session.remainingTime,
            actualRemainingTime,
            needsUpdate: Math.abs(session.remainingTime - actualRemainingTime) > 5, // >5s difference
            expired: actualRemainingTime <= 0
          })

          // Update session nếu requested
          if (updateAll) {
            await db.collection('test_restore').updateOne(
              { _id: session._id },
              { 
                $set: { 
                  remainingTime: actualRemainingTime,
                  lastSync: now
                } 
              }
            )
          }
        }
      } catch (error) {
        console.error(`Error processing session ${session.sessionId}:`, error)
      }
    }

    const expiredSessions = sessionUpdates.filter(s => s.expired)
    const needsUpdateSessions = sessionUpdates.filter(s => s.needsUpdate)

    return NextResponse.json({
      success: true,
      totalSessions: activeSessions.length,
      expiredSessions: expiredSessions.length,
      needsUpdateSessions: needsUpdateSessions.length,
      updated: updateAll,
      sessions: sessionUpdates,
      expiredList: expiredSessions.map(s => ({
        studentId: s.studentId,
        testId: s.testId,
        actualRemainingTime: s.actualRemainingTime
      }))
    })

  } catch (error) {
    console.error('Get session time status error:', error)
    return NextResponse.json({ 
      error: 'Failed to get session time status' 
    }, { status: 500 })
  } finally {
    await client.close()
  }
}
