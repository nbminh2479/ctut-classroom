// src/app/api/test-session/cleanup/route.ts
// API để xóa session ngay lập tức khi submit hoặc hết hạn

import { NextRequest, NextResponse } from 'next/server'
import { MongoClient } from 'mongodb'
import { getUserFromCookie } from '@/lib/auth'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function POST(request: NextRequest) {
  try {
    const { studentId, testId, reason, timestamp } = await request.json()

    if (!studentId || !testId) {
      return NextResponse.json({
        error: 'Missing studentId or testId'
      }, { status: 400 })
    }

    // Bảo mật: Xác thực user
    const currentUser = getUserFromCookie(request)
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (currentUser.id !== studentId && currentUser.role !== 'admin' && currentUser.role !== 'teacher') {
      return NextResponse.json({ error: 'Forbidden', message: 'Bạn không có quyền xóa session này' }, { status: 403 })
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    const collection = db.collection('test_restore')

    // Log cleanup activity trước khi xóa (optional)
    const sessionToDelete = await collection.findOne({ studentId, testId })

    if (sessionToDelete) {
      console.log(`🗑️ Cleaning up session for student ${studentId}, test ${testId}`)
      console.log(`   - Reason: ${reason}`)
      console.log(`   - Session duration: ${new Date(timestamp).getTime() - new Date(sessionToDelete.startTime).getTime()}ms`)
      console.log(`   - Progress: ${sessionToDelete.currentQuestionIndex}/${sessionToDelete.shuffledQuestions?.length || 0} questions`)

      // Log vào cleanup history (optional - để tracking)
      await db.collection('session-cleanup-log').insertOne({
        studentId,
        testId,
        sessionId: sessionToDelete.sessionId,
        reason,
        cleanupAt: new Date(timestamp),
        sessionStartTime: sessionToDelete.startTime,
        questionsCompleted: sessionToDelete.currentQuestionIndex,
        totalQuestions: sessionToDelete.shuffledQuestions?.length || 0,
        violations: sessionToDelete.violations?.length || 0
      })
    }

    // Xóa session ngay lập tức
    const deleteResult = await collection.deleteMany({
      studentId,
      testId
    })

    console.log(` Cleaned up ${deleteResult.deletedCount} session(s) for ${studentId}/${testId}`)

    return NextResponse.json({
      success: true,
      deletedCount: deleteResult.deletedCount,
      reason,
      timestamp
    })

  } catch (error) {
    console.error('Cleanup session error:', error)
    return NextResponse.json({
      error: 'Failed to cleanup session',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  } finally {
    await client.close()
  }
}

// GET method để kiểm tra sessions cần cleanup
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')
    const testId = searchParams.get('testId')
    const status = searchParams.get('status') || 'ACTIVE'

    // Bảo mật: Xác thực user
    const currentUser = getUserFromCookie(request)
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (studentId && currentUser.id !== studentId && currentUser.role !== 'admin' && currentUser.role !== 'teacher') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    const collection = db.collection('test_restore')

    let query: any = { status }

    if (studentId) query.studentId = studentId
    if (testId) query.testId = testId

    // Tìm sessions có thể cần cleanup
    const sessions = await collection.find(query).toArray()

    // Phân loại sessions cần cleanup
    const now = new Date()
    const sessionsToCleanup = sessions.filter(session => {
      const sessionTime = new Date(session.startTime)
      const timeDiff = now.getTime() - sessionTime.getTime()

      // Cleanup nếu session > 2 giờ và vẫn ACTIVE
      return timeDiff > (2 * 60 * 60 * 1000) && session.status === 'ACTIVE'
    })

    return NextResponse.json({
      success: true,
      totalSessions: sessions.length,
      sessionsToCleanup: sessionsToCleanup.length,
      sessions: sessionsToCleanup.map(s => ({
        studentId: s.studentId,
        testId: s.testId,
        sessionId: s.sessionId,
        startTime: s.startTime,
        status: s.status,
        questionsCompleted: s.currentQuestionIndex,
        totalQuestions: s.shuffledQuestions?.length || 0
      }))
    })

  } catch (error) {
    console.error('Get cleanup candidates error:', error)
    return NextResponse.json({
      error: 'Failed to get cleanup candidates'
    }, { status: 500 })
  } finally {
    await client.close()
  }
}
