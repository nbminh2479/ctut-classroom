import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

interface TestAttempt {
  _id?: string
  testId: string
  studentName?: string
  studentId?: string
  score?: number
  correctAnswers?: number
  totalQuestions?: number
  startTime?: string
  endTime?: string
  warningCount?: number
  violations?: string[]
  status: string
}

interface ExportDataItem {
  stt: number
  studentName: string
  studentId: string
  attemptNumber: number
  score: number
  startTime: string
  endTime?: string
  status: string
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Kiểm tra authentication và role
    const authCookie = request.cookies.get('auth_user')
    if (!authCookie) {
      return NextResponse.json({ message: 'Unauthorized - No authentication' }, { status: 401 })
    }

    let currentUser
    try {
      currentUser = JSON.parse(authCookie.value)
    } catch (error) {
      return NextResponse.json({ message: 'Unauthorized - Invalid authentication' }, { status: 401 })
    }

    // Kiểm tra role phải là teacher
    if (currentUser.role !== 'teacher') {
      return NextResponse.json({ message: 'Forbidden - Teacher access only' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const { id } = await params
    const testId = id
    const teacherId = searchParams.get('teacherId')

    console.log('Export API called with:', { testId, teacherId })

    if (!testId || !teacherId) {
      return NextResponse.json(
        { error: 'testId and teacherId are required' },
        { status: 400 }
      )
    }

    // Kiểm tra teacherId phải khớp với user đang đăng nhập
    if (currentUser.id !== teacherId) {
      return NextResponse.json({ message: 'Forbidden - Cannot export other teacher data' }, { status: 403 })
    }

    const db = await connectDB()
    console.log('Database connected successfully')
    console.log('Teacher ID (test creator):', teacherId)

    // Verify test belongs to teacher
    const test = await db.collection('test').findOne({
      _id: new ObjectId(testId),
      createdBy: teacherId
    })

    console.log('Test found:', test ? 'Yes' : 'No')

    if (!test) {
      return NextResponse.json(
        { error: 'Test not found or access denied' },
        { status: 404 }
      )
    }

    // Get all attempts for this test, excluding attempts by the test creator
    const attempts = await db.collection('testAttempt').find({
      testId: testId,
      status: 'completed',
      studentId: { $ne: teacherId }  // Exclude attempts by the teacher who created the test
    }).toArray()

    // Nhóm attempts theo studentId và sắp xếp theo thời gian
    const groupedAttempts: Record<string, any[]> = {}
    
    attempts.forEach((attempt: any) => {
      if (!groupedAttempts[attempt.studentId]) {
        groupedAttempts[attempt.studentId] = []
      }
      groupedAttempts[attempt.studentId].push(attempt)
    })

    // Sắp xếp attempts của mỗi học sinh theo thời gian
    Object.keys(groupedAttempts).forEach(studentId => {
      groupedAttempts[studentId].sort((a: any, b: any) => 
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      )
    })

    // Tạo export data với tất cả attempts
    const exportData: ExportDataItem[] = []
    let sttCounter = 1

    Object.entries(groupedAttempts).forEach(([studentId, studentAttempts]) => {
      studentAttempts.forEach((attempt: any, attemptIndex: number) => {
        exportData.push({
          stt: sttCounter++,
          studentName: attempt.studentName || 'N/A',
          studentId: attempt.studentId,
          attemptNumber: attemptIndex + 1,
          score: attempt.score || 0,
          startTime: attempt.startTime,
          endTime: attempt.endTime,
          status: attempt.status
        })
      })
    })

    console.log('Export data prepared:', exportData.length, 'attempts from', Object.keys(groupedAttempts).length, 'students')

    return NextResponse.json({
      test: {
        title: test.title,
        description: test.description,
        totalQuestions: test.totalQuestions,
        duration: test.duration,
        createdAt: test.createdAt
      },
      students: exportData
    })

  } catch (error) {
    console.error('Error in export API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
