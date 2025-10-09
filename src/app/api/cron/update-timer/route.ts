// src/app/api/cron/update-timer/route.ts
// Vercel Cron Job - chạy mỗi phút để update remainingTime

import { NextRequest, NextResponse } from 'next/server'
import { MongoClient } from 'mongodb'

const MONGODB_URI = process.env.MONGODB_URI!
const DB_NAME = 'CTUT-TEST'

// Vercel Cron authentication
const CRON_SECRET = process.env.CRON_SECRET || 'your-secret-key'

export async function GET(request: NextRequest) {
  try {
    // Disable cron jobs on Vercel Hobby plan
    if (process.env.VERCEL && !process.env.VERCEL_PRO) {
      return NextResponse.json({ 
        message: 'Cron jobs disabled on Vercel Hobby plan',
        disabled: true 
      }, { status: 200 })
    }

    // Verify cron secret để đảm bảo chỉ Vercel có thể call
    const authHeader = request.headers.get('authorization')
    if (authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('🕐 Vercel Cron: Updating timer for all active sessions...')

    const client = new MongoClient(MONGODB_URI)
    await client.connect()
    const db = client.db(DB_NAME)
    
    // Lấy tất cả active sessions
    const activeSessions = await db.collection('test_restore').find({
      status: 'ACTIVE'
    }).toArray()

    const now = new Date()
    let updatedCount = 0
    let expiredCount = 0
    const expiredSessions = []

    console.log(`⏰ Processing ${activeSessions.length} active sessions...`)

    for (const session of activeSessions) {
      try {
        // Lấy test config
        const testConfig = await db.collection('question-sets').findOne({ 
          id: session.testId 
        })

        if (!testConfig) continue

        const originalDuration = (testConfig.duration || 30) * 60 // minutes to seconds
        const startTime = new Date(session.startTime)
        const elapsedTime = Math.floor((now.getTime() - startTime.getTime()) / 1000)
        const actualRemainingTime = Math.max(0, originalDuration - elapsedTime)

        // Update remainingTime
        await db.collection('test_restore').updateOne(
          { _id: session._id },
          { 
            $set: { 
              remainingTime: actualRemainingTime,
              lastSync: now
            } 
          }
        )

        updatedCount++

        // Check if expired
        if (actualRemainingTime <= 0 && session.remainingTime > 0) {
          expiredSessions.push(session.studentId)
          expiredCount++
        }

      } catch (sessionError) {
        console.error(`Error updating session ${session.sessionId}:`, sessionError)
      }
    }

    await client.close()

    console.log(`✅ Vercel Cron completed: Updated ${updatedCount} sessions, found ${expiredCount} expired`)

    return NextResponse.json({
      success: true,
      timestamp: now.toISOString(),
      updated: updatedCount,
      expired: expiredCount,
      expiredSessions
    })

  } catch (error) {
    console.error('update-timer failed:', error)
    return NextResponse.json({ 
      error: 'Cron job failed', 
      details: String(error)
    }, { status: 500 })
  }
}

// Allow POST as well for manual trigger
export async function POST(request: NextRequest) {
  return GET(request)
}
