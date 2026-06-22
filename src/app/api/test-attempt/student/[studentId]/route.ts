import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> }
) {
  try {
    const { studentId } = await params
    const db = await connectDB()

    if (!studentId) {
      return NextResponse.json({ error: 'Student ID is required' }, { status: 400 })
    }

    console.log('Searching for attempts with studentId:', studentId) // Debug log

    // Lấy tất cả attempts của sinh viên này - tìm theo registeredUserId như API history
    const attempts = await db.collection('testAttempt') // Sử dụng tên collection đúng như trong history API
      .find({
        registeredUserId: studentId,
        isRegistered: true, // Phải là tài khoản đã đăng ký
        $or: [
          { status: 'completed' },
          { status: 'time-up' },
          { status: 'terminated-cheating' }
        ]
      })
      .sort({ createdAt: -1 })
      .toArray()

    console.log('Found attempts:', attempts.length) // Debug log
    console.log('Attempts data:', attempts) // Debug log

    // Transform dữ liệu để trả về
    const transformedAttempts = attempts.map((attempt: any) => ({
      _id: attempt._id,
      testId: attempt.testId,
      testTitle: attempt.testTitle,
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      correctAnswers: attempt.correctAnswers,
      status: attempt.status,
      startTime: attempt.startTime,
      endTime: attempt.endTime,
      createdAt: attempt.createdAt
    }))

    return NextResponse.json(transformedAttempts)
  } catch (error) {
    console.error('Error fetching student attempts:', error)
    return NextResponse.json(
      { error: 'Failed to fetch student attempts' },
      { status: 500 }
    )
  }
}
