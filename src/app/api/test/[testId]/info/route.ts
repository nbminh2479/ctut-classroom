import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { connectDB } from '@/lib/mongodb'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params
    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get('studentId')

    if (!testId || !ObjectId.isValid(testId)) {
      return NextResponse.json(
        { error: 'Invalid test ID' },
        { status: 400 }
      )
    }

    const db = await connectDB()

    const testConfig = await db.collection('test').findOne(
      { _id: new ObjectId(testId) },
      {
        projection: {
          title: 1,
          duration: 1,
          startDate: 1,
          endDate: 1,
          totalQuestions: 1,
          questions: 1,
          maxAttempts: 1,
          classroomId: 1
        }
      }
    )

    if (!testConfig) {
      return NextResponse.json(
        { error: 'Test not found' },
        { status: 404 }
      )
    }

    // Tính số câu hỏi thực tế
    const actualQuestionCount = testConfig.questions?.length || testConfig.totalQuestions || 0

    // Get current attempt count for student if studentId provided
    let currentAttemptCount = 0
    if (studentId && ObjectId.isValid(studentId)) {
      const attempt = await db.collection('testAttempt').findOne({
        studentId: new ObjectId(studentId),
        testId: new ObjectId(testId)
      })
      currentAttemptCount = attempt?.attemptCount || 0
    }

    return NextResponse.json({
      title: testConfig.title || 'Bài kiểm tra',
      duration: testConfig.duration || 30,
      startDate: testConfig.startDate || null,
      endDate: testConfig.endDate || null,
      totalQuestions: actualQuestionCount,
      maxAttempts: testConfig.maxAttempts ?? -1,
      currentAttemptCount: currentAttemptCount,
      classroomId: testConfig.classroomId || null
    })

  } catch (error) {
    console.error('Error fetching test info:', error)
    return NextResponse.json(
      { error: 'Failed to fetch test info' },
      { status: 500 }
    )
  }
}
