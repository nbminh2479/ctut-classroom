// src/app/api/cron/auto-submit/route.ts
// Vercel Cron Job - auto-submit expired sessions

import { NextRequest, NextResponse } from 'next/server'
import { MongoClient } from 'mongodb'

const MONGODB_URI = process.env.MONGODB_URI!
const DB_NAME = 'CTUT-TEST'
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

    // Verify cron secret
    const authHeader = request.headers.get('authorization')
    if (authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }


    const client = new MongoClient(MONGODB_URI)
    await client.connect()
    const db = client.db(DB_NAME)

    // Tìm sessions đã hết giờ
    const expiredSessions = await db.collection('test_restore').find({
      status: 'ACTIVE',
      remainingTime: { $lte: 0 }
    }).toArray()

    let submittedCount = 0
    const results = []

    console.log(`🕐 Found ${expiredSessions.length} expired sessions to auto-submit`)

    for (const session of expiredSessions) {
      try {
        console.log(`🤖 Auto-submitting: ${session.studentId}/${session.testId}`)

        // Calculate partial score
        const answeredCount = Object.keys(session.selectedAnswers || {}).length
        const totalQuestions = session.shuffledQuestions?.length || 0
        const score = totalQuestions > 0 ? (answeredCount / totalQuestions) * 10 : 0

        // Save result
        const testResult = {
          studentId: session.studentId,
          testId: session.testId,
          answers: session.selectedAnswers || {},
          score: Math.round(score * 100) / 100,
          submittedAt: new Date(),
          submissionType: 'AUTO_SUBMIT_EXPIRED',
          answeredQuestions: answeredCount,
          totalQuestions: totalQuestions,
          violations: session.violations || [],
          timeSpent: session.startTime ? Math.floor((Date.now() - new Date(session.startTime).getTime()) / 1000) : 0
        }

        await db.collection('test-results').insertOne(testResult)

        // Update session status
        await db.collection('test_restore').updateOne(
          { _id: session._id },
          {
            $set: {
              status: 'AUTO_SUBMITTED',
              completedAt: new Date()
            }
          }
        )

        // Clear testId and sessionId from deviceSessions
        await db.collection('deviceSessions').updateMany(
          { userId: session.studentId, testId: session.testId },
          { $set: { testId: null, sessionId: null } }
        ).catch((e: Error) => console.error('Failed to update device sessions:', e));

        submittedCount++
        results.push({
          studentId: session.studentId,
          testId: session.testId,
          score: testResult.score,
          answered: answeredCount,
          total: totalQuestions
        })

        console.log(` Auto-submitted: ${session.studentId} - Score: ${testResult.score}/10 (${answeredCount}/${totalQuestions})`)

      } catch (submitError) {
        console.error(`Auto-submit failed for ${session.studentId}:`, submitError)
      }
    }

    await client.close()


    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      found: expiredSessions.length,
      submitted: submittedCount,
      results
    })

  } catch (error) {
    console.error('auto-submit failed:', error)
    return NextResponse.json({
      error: 'Auto-submit cron failed',
      details: String(error)
    }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  return GET(request)
}
