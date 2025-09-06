// src/app/api/auto-submit/route.ts
// Auto submit khi hết giờ hoặc hết hạn access với partial scoring

import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function POST(request: NextRequest) {
  try {
    const { studentId, testId, reason = 'TIME_EXPIRED' } = await request.json()

    if (!studentId || !testId) {
      return NextResponse.json({ 
        error: 'Missing studentId or testId' 
      }, { status: 400 })
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // 🔍 Lấy session data để auto-submit
    const session = await db.collection('test-restore').findOne({
      studentId,
      testId,
      status: 'ACTIVE'
    })

    if (!session) {
      return NextResponse.json({ 
        error: 'No active session found',
        code: 'NO_SESSION'
      }, { status: 404 })
    }

    console.log(`🤖 Auto-submitting test for ${studentId}/${testId}`)
    console.log(`   - Reason: ${reason}`)
    console.log(`   - Progress: ${session.currentQuestionIndex}/${session.shuffledQuestions?.length || 0}`)
    console.log(`   - Answers: ${Object.keys(session.selectedAnswers || {}).length} questions answered`)

    // 📝 Auto-submit sử dụng data từ session
    const submitResponse = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/submit-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        testId,
        studentId,
        answers: session.selectedAnswers || {},
        violations: session.violations || [],
        completedAt: new Date().toISOString(),
        submissionType: reason === 'TIME_EXPIRED' ? 'AUTO_TIMEOUT' : 'ACCESS_EXPIRED'
      })
    })

    const submitResult = await submitResponse.json()
    
    if (submitResult.success) {
      console.log(`✅ Auto-submit successful:`)
      console.log(`   - Score: ${submitResult.scoring?.score || 0}/10`)
      console.log(`   - Answered: ${submitResult.scoring?.answered || 0}/${submitResult.scoring?.total || 0}`)
      console.log(`   - Correct: ${submitResult.scoring?.correct || 0}`)
      
      return NextResponse.json({
        success: true,
        autoSubmitted: true,
        reason,
        scoring: submitResult.scoring,
        resultId: submitResult.resultId
      })
    } else {
      throw new Error('Submit API failed: ' + submitResult.error)
    }

  } catch (error) {
    console.error('Auto-submit error:', error)
    return NextResponse.json({ 
      error: 'Failed to auto-submit test',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  } finally {
    await client.close()
  }
}

// GET method để kiểm tra sessions cần auto-submit
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const checkAll = searchParams.get('checkAll') === 'true'

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // Tìm sessions có thể cần auto-submit
    const now = new Date()
    
    //Dựa trên deadline thực của bài thi thay vì 4 giờ cố định
    const sessions = await db.collection('test-restore').find({
      status: 'ACTIVE'
    }).toArray()
    
    // Lọc sessions cần auto-submit dựa trên deadline thực
    const sessionsToAutoSubmit = []
    
    for (const session of sessions) {
      let shouldAutoSubmit = false
      let reason = ''
      
      // 1. Kiểm tra hết giờ làm bài (remainingTime = 0)
      if (session.remainingTime <= 0) {
        shouldAutoSubmit = true
        reason = 'TIME_EXPIRED'
      } else {
        // 2. Kiểm tra deadline của bài thi (nếu có)
        try {
          // Lấy thông tin bài thi để check deadline
          const test = await db.collection('question-sets').findOne({
            _id: new ObjectId(session.testId)
          })
          
          if (test && test.deadline) {
            const testDeadline = new Date(test.deadline)
            if (now > testDeadline) {
              shouldAutoSubmit = true
              reason = 'TEST_DEADLINE_EXPIRED'
            }
          } else if (test && test.accessEndTime) {
            // Fallback: Kiểm tra accessEndTime
            const accessEnd = new Date(test.accessEndTime)
            if (now > accessEnd) {
              shouldAutoSubmit = true
              reason = 'ACCESS_PERIOD_EXPIRED'
            }
          }
        } catch (error) {
          console.warn(`Could not check test deadline for ${session.testId}:`, error instanceof Error ? error.message : 'Unknown error')
        }
      }
      
      if (shouldAutoSubmit) {
        sessionsToAutoSubmit.push({
          ...session,
          autoSubmitReason: reason
        })
      }
    }

    const candidates = sessionsToAutoSubmit.map((session: any) => ({
      studentId: session.studentId,
      testId: session.testId,
      sessionId: session.sessionId,
      startTime: session.startTime,
      remainingTime: session.remainingTime,
      questionsAnswered: Object.keys(session.selectedAnswers || {}).length,
      totalQuestions: session.shuffledQuestions?.length || 0,
      violations: session.violations?.length || 0,
      reason: session.autoSubmitReason
    }))

    // Auto-submit tất cả nếu requested
    if (checkAll && candidates.length > 0) {
      console.log(`🤖 Auto-submitting ${candidates.length} expired sessions...`)
      
      const results = await Promise.all(
        candidates.map(async (candidate) => {
          try {
            const autoSubmitResponse = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/auto-submit`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                studentId: candidate.studentId,
                testId: candidate.testId,
                reason: candidate.reason
              })
            })
            
            const result = await autoSubmitResponse.json()
            return {
              ...candidate,
              autoSubmitted: result.success,
              scoring: result.scoring,
              error: result.error
            }
          } catch (error) {
            return {
              ...candidate,
              autoSubmitted: false,
              error: error instanceof Error ? error.message : 'Unknown error'
            }
          }
        })
      )
      
      return NextResponse.json({
        success: true,
        totalCandidates: candidates.length,
        autoSubmitted: results.filter(r => r.autoSubmitted).length,
        failed: results.filter(r => !r.autoSubmitted).length,
        results
      })
    }

    return NextResponse.json({ 
      success: true,
      candidatesFound: candidates.length,
      candidates
    })

  } catch (error) {
    console.error('Get auto-submit candidates error:', error)
    return NextResponse.json({ 
      error: 'Failed to get candidates' 
    }, { status: 500 })
  } finally {
    await client.close()
  }
}
