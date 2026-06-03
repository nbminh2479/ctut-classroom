import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function GET(request: NextRequest) {
  try {
    // 1. Authenticate user and verify student role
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

    if (currentUser.role !== 'student') {
      return NextResponse.json({ message: 'Forbidden - Student access only' }, { status: 403 })
    }

    const studentId = currentUser.id
    const db = await connectDB()

    // 2. Fetch all classrooms student has joined
    const classrooms = await db.collection('classrooms')
      .find({ students: studentId, isActive: true })
      .toArray()

    if (classrooms.length === 0) {
      return NextResponse.json({ tests: [] })
    }

    const classroomIds = classrooms.map(c => c._id)
    const classroomIdsStr = classrooms.map(c => c._id.toString())
    const allClassroomIds = [...classroomIds, ...classroomIdsStr]

    const classroomMap = new Map<string, { name: string; subject: string }>()
    classrooms.forEach(c => {
      classroomMap.set(c._id.toString(), { name: c.name, subject: c.subject })
    })

    // 3. Find tests belonging to those classrooms
    const tests = await db.collection('test')
      .find({
        $or: [
          { assignedClassId: { $in: allClassroomIds } },
          { classroomId: { $in: allClassroomIds } }
        ]
      })
      .project({ questions: 0 }) // Exclude questions payload
      .toArray()

    // 4. Format tests and attach classroom details
    const formattedTests = tests
      .filter((test: any) => {
        // Exclude tests with no assigned classroom explicitly
        const classId = test.assignedClassId || test.classroomId
        return classId && classId.toString().trim() !== ''
      })
      .map((test: any) => {
        const classIdStr = test.assignedClassId ? test.assignedClassId.toString() : (test.classroomId ? test.classroomId.toString() : '')
        const classDetails = classroomMap.get(classIdStr)
        return {
          id: test._id.toString(),
          title: test.title,
          description: test.description || '',
          duration: test.duration,
          totalQuestions: test.totalQuestions,
          maxAttempts: test.maxAttempts || 1,
          startDate: test.startDate,
          endDate: test.endDate,
          classroomName: classDetails?.name || 'Lớp học không xác định',
          classroomSubject: classDetails?.subject || '',
          assignedClassId: classIdStr
        }
      })

    // Sort by start date ascending (earliest first)
    formattedTests.sort((a, b) => {
      if (!a.startDate) return 1
      if (!b.startDate) return -1
      return new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    })

    return NextResponse.json({ tests: formattedTests })
  } catch (error) {
    console.error('Error fetching student exam schedule:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy lịch thi' },
      { status: 500 }
    )
  }
}
