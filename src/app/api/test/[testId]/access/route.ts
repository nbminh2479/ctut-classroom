// src/app/api/test/[testId]/access/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { studentId } = await request.json()
    const { testId } = await params

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // Kiểm tra bài test tồn tại (giả sử dùng string id)
    const test = await db.collection('question-sets').findOne({ id: testId })
    if (!test) {
      return NextResponse.json({ 
        message: 'Bài kiểm tra không tồn tại' 
      }, { status: 404 })
    }

    // Kiểm tra thời gian làm bài
    const now = new Date()
    if (test.startTime && new Date(test.startTime) > now) {
      return NextResponse.json({ 
        message: 'Bài kiểm tra chưa bắt đầu' 
      }, { status: 403 })
    }

    if (test.endTime && new Date(test.endTime) < now) {
      return NextResponse.json({ 
        message: 'Bài kiểm tra đã kết thúc' 
      }, { status: 403 })
    }

    // Kiểm tra đã làm bài chưa
    const existingResult = await db.collection('test-results').findOne({
      testId,
      studentId,
      status: 'SUBMITTED'
    })

    if (existingResult && !test.allowRetake) {
      return NextResponse.json({ 
        message: 'Bạn đã hoàn thành bài kiểm tra này' 
      }, { status: 403 })
    }

    // Kiểm tra số lần làm bài
    if (test.maxAttempts) {
      const attemptCount = await db.collection('test-results').countDocuments({
        testId,
        studentId
      })

      if (attemptCount >= test.maxAttempts) {
        return NextResponse.json({ 
          message: `Bạn đã vượt quá số lần làm bài cho phép (${test.maxAttempts})` 
        }, { status: 403 })
      }
    }

    return NextResponse.json({ 
      success: true,
      message: 'Có thể làm bài' 
    })

  } catch (error) {
    console.error('Access check error:', error)
    return NextResponse.json({ 
      message: 'Lỗi kiểm tra quyền truy cập' 
    }, { status: 500 })
  } finally {
    await client.close()
  }
}
