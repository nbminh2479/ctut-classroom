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

    // Get all attempt documents for this test
    // First, let's check what attempts exist
    const allAttempts = await db.collection('testAttempt').find({
      $or: [
        { testId: new ObjectId(testId) },
        { testId: testId }
      ]
    }).toArray()

    console.log('All attempts for this test (no filter):', allAttempts.length)
    if (allAttempts.length > 0) {
      console.log('Sample attempt fields:', Object.keys(allAttempts[0]))
      console.log('Sample attempt:', {
        testId: allAttempts[0].testId,
        studentId: allAttempts[0].studentId,
        isSubmitted: allAttempts[0].isSubmitted,
        hasAttempts: !!allAttempts[0].attempts,
        attemptsKeys: allAttempts[0].attempts ? Object.keys(allAttempts[0].attempts) : []
      })
    }

    // Use the attempts we found (don't filter by isSubmitted if not needed)
    const attemptDocuments = allAttempts

    console.log('Found attempt documents:', attemptDocuments.length)
    if (attemptDocuments.length > 0) {
      console.log('Sample document structure:', {
        hasAttempts: !!attemptDocuments[0].attempts,
        attemptsType: typeof attemptDocuments[0].attempts,
        studentId: attemptDocuments[0].studentId,
        keys: attemptDocuments[0].attempts ? Object.keys(attemptDocuments[0].attempts) : []
      })
    }

    // Tạo export data với tất cả attempts
    const exportData: ExportDataItem[] = []
    let sttCounter = 1

    // Xử lý mỗi document
    for (const doc of attemptDocuments) {
      // Bỏ qua attempts của giáo viên tạo bài test
      const studentIdStr = doc.studentId ? doc.studentId.toString() : null
      if (studentIdStr === teacherId) {
        console.log('Skipping teacher attempt:', studentIdStr)
        continue
      }

      // Kiểm tra xem document có field attempts không (cấu trúc mới)
      if (doc.attempts && typeof doc.attempts === 'object') {
        // Cấu trúc mới: attempts là object với keys là index
        const attemptEntries = Object.entries(doc.attempts)
        
        console.log(`Processing student ${doc.studentName}: ${attemptEntries.length} attempts`)
        
        // Sắp xếp theo attemptCount
        attemptEntries.sort((a: any, b: any) => {
          const attemptA = a[1] as any
          const attemptB = b[1] as any
          return (attemptA.attemptCount || 0) - (attemptB.attemptCount || 0)
        })

        // Thêm từng attempt vào export data
        attemptEntries.forEach(([index, attemptData]: [string, any]) => {
          const attempt = attemptData as any
          
          console.log(`  Attempt ${attempt.attemptCount}: score=${attempt.score}`)
          
          exportData.push({
            stt: sttCounter++,
            studentName: doc.studentName || 'N/A',
            studentId: studentIdStr || 'N/A',
            attemptNumber: attempt.attemptCount || parseInt(index) + 1,
            score: attempt.score || 0,
            startTime: attempt.startTime || doc.createdAt,
            endTime: attempt.submitTime,
            status: (attempt.submissionType === 'timeout' || attempt.submissionType === 'AUTO_TIMEOUT') ? 'time-up' : (attempt.violations && attempt.violations.length >= 3 ? 'terminated-cheating' : 'completed')
          })
        })
      } else {
        // Cấu trúc cũ: backward compatibility
        console.log('Old structure document:', doc.studentName)
        exportData.push({
          stt: sttCounter++,
          studentName: doc.studentName || 'N/A',
          studentId: studentIdStr || 'N/A',
          attemptNumber: 1,
          score: doc.score || 0,
          startTime: doc.startTime || doc.createdAt,
          endTime: doc.endTime || doc.submitTime,
          status: doc.status || 'completed'
        })
      }
    }

    // Sắp xếp theo studentId và attemptNumber
    exportData.sort((a, b) => {
      if (a.studentId !== b.studentId) {
        return a.studentId.localeCompare(b.studentId)
      }
      return a.attemptNumber - b.attemptNumber
    })

    // Đánh số lại STT sau khi sắp xếp
    exportData.forEach((item, index) => {
      item.stt = index + 1
    })

    console.log('Export data prepared:', exportData.length, 'attempts from', new Set(exportData.map(e => e.studentId)).size, 'students')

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
