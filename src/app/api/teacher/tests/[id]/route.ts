import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { connectDB } from '@/lib/mongodb'
import { sendExamNotification } from '@/lib/examNotification'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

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

    // console.log('=== GET TEST DETAILS ===')
    // console.log('Fetching test details for ID:', id)
    // console.log('ID type:', typeof id)
    // console.log('ID length:', id.length)

    if (!ObjectId.isValid(id)) {
      console.log('Invalid test ID:', id)
      return NextResponse.json({ message: 'Invalid test ID' }, { status: 400 })
    }

    const db = await connectDB()

    // Lấy thông tin bài kiểm tra
    const test = await db.collection('test').findOne({ _id: new ObjectId(id) })
    // console.log('Found test:', test ? 'Yes' : 'No')
    // console.log('Test title:', test?.title)

    if (!test) {
      console.log('Test not found with ID:', id)
      return NextResponse.json({ message: 'Test not found' }, { status: 404 })
    }

    // Kiểm tra test có phải của giảng viên này không
    if (test.createdBy !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - You can only view your own tests' }, { status: 403 })
    }

    // Lấy danh sách attempt của bài kiểm tra này (chỉ lấy attempt có ý nghĩa)
    console.log('Looking for attempts with testId:', id)
    console.log('Test creator (to exclude):', test.createdBy)

    // Sử dụng collection testAttempt, chỉ lấy attempt đã hoàn thành hoặc có điểm
    const attemptDocuments = await db.collection('testAttempt').find({
      $and: [
        {
          $or: [
            { testId: id },
            { testId: new ObjectId(id) }
          ]
        },
        { studentId: { $ne: test.createdBy } },  // Loại bỏ attempt của giảng viên ra đề
        {
          $or: [
            { status: 'completed' },
            { status: 'time-up' },
            { status: 'terminated-cheating' },
            { isCompleted: true },
            { score: { $exists: true, $ne: null, $gt: 0 } } // Hoặc có điểm số
          ]
        }
      ]
    }).sort({ startTime: 1 }).toArray()  // Sắp xếp từ cũ đến mới
    console.log('Found meaningful attempt documents for this test:', attemptDocuments.length)

    // *** EXPAND: Chuyển đổi từ documents có field attempts thành array of attempts ***
    const allAttempts: any[] = []
    for (const doc of attemptDocuments) {
      // Nếu có field attempts (object với keys là index)
      if (doc.attempts && typeof doc.attempts === 'object') {
        const attemptEntries = Object.entries(doc.attempts)
        for (const [index, attemptData] of attemptEntries) {
          allAttempts.push({
            _id: new ObjectId(), // Generate unique ID cho mỗi attempt
            documentId: doc._id,
            studentId: doc.studentId,
            studentName: doc.studentName,
            ...(attemptData as any) // Spread attempt data
          })
        }
      } else {
        // Backward compatibility: document cũ không có field attempts
        allAttempts.push(doc)
      }
    }

    console.log('Expanded to total attempts:', allAttempts.length)



    const getAttemptAnswer = (attempt: any, index: number) => {
      const answers = attempt.answers || {}

      if (Array.isArray(answers)) {
        const answerEntry = answers[index]
        if (answerEntry && typeof answerEntry === 'object' && 'selectedAnswer' in answerEntry) {
          return answerEntry.originalAnswer ?? answerEntry.selectedAnswer
        }
        return answerEntry
      }

      return answers[index] ?? answers[String(index)]
    }

    const buildAnswerReview = (attempt: any) => {
      const questions = attempt.shuffledQuestions || attempt.questions || []
      const detailedResults = Array.isArray(attempt.detailedResults) ? attempt.detailedResults : []

      return questions.map((question: any, index: number) => {
        const result = detailedResults.find((item: any) => item.questionIndex === index)

        return {
          questionIndex: index,
          questionText: question.questionText || question.question || `Câu ${index + 1}`,
          questionType: question.type || question.questionType || '1A',
          options: question.answers || question.answer || [],
          studentAnswer: getAttemptAnswer(attempt, index) ?? null,
          correctAnswer: question.correctAnswer ?? null,
          isCorrect: typeof result?.isCorrect === 'boolean' ? result.isCorrect : undefined,
          partialScore: typeof result?.partialScore === 'number' ? result.partialScore : undefined
        }
      })
    }

    // Lấy TẤT CẢ attempts (không nhóm theo student)
    console.log('Returning all attempts for each student')

    // Chuyển đổi sang array và format dữ liệu - TẤT CẢ attempts
    const formattedAttempts = allAttempts.map((attempt: any) => ({
      id: attempt._id.toString(),
      studentId: attempt.studentId,
      studentName: attempt.studentName,
      startTime: attempt.startTime,
      endTime: attempt.endTime,
      status: (attempt.submissionType === 'timeout' || attempt.submissionType === 'AUTO_TIMEOUT') ? 'time-up' : (attempt.violations && attempt.violations.length >= 3 ? 'terminated-cheating' : 'completed'),
      score: attempt.score,
      correctAnswers: attempt.correctAnswers,
      totalQuestions: attempt.totalQuestions,
      warningCount: attempt.warningCount || 0,
      violations: Array.isArray(attempt.violations) ? attempt.violations : (attempt.violations ? [attempt.violations] : []),
      ipAddress: attempt.ipAddress,
      userAgent: attempt.userAgent,
      hasEssayQuestions: attempt.hasEssayQuestions || false,
      scoresPublished: test.scoresPublished || false,
      answerReview: buildAnswerReview(attempt)
    }))

    // Đếm số sinh viên duy nhất (để thống kê chính xác)
    const uniqueStudents = new Set(formattedAttempts.map(a => a.studentId)).size

    // Debug violations data
    formattedAttempts.forEach(attempt => {
      if (attempt.violations && attempt.violations.length > 0) {
        console.log(` Student ${attempt.studentName} violations:`, {
          type: typeof attempt.violations,
          isArray: Array.isArray(attempt.violations),
          data: attempt.violations
        })
      }
    })

    // Thống kê
    const stats = {
      totalStudents: uniqueStudents, // Số sinh viên duy nhất
      inProgress: formattedAttempts.filter(a => a.status === 'in-progress').length,
      completed: formattedAttempts.filter(a => a.status === 'completed').length,
      timeUp: formattedAttempts.filter(a => a.status === 'time-up').length,
      averageScore: formattedAttempts.filter(a => a.score !== null)
        .reduce((sum, a) => sum + (a.score || 0), 0) /
        Math.max(formattedAttempts.filter(a => a.score !== null).length, 1),
      passRate: formattedAttempts.filter(a => a.score !== null && a.score >= (test.passingScore || 50) / 10).length /
        Math.max(formattedAttempts.filter(a => a.score !== null).length, 1) * 100
    }

    const response = {
      test: {
        id: test._id.toString(),
        title: test.title,
        description: test.description,
        password: test.password,
        duration: test.duration,
        totalQuestions: test.totalQuestions,
        passingScore: test.passingScore,
        allowReview: test.allowReview,
        showResults: test.showResults,
        maxAttempts: test.maxAttempts || -1,
        isPublic: test.isPublic,
        startDate: test.startDate,
        endDate: test.endDate,
        createdAt: test.createdAt,
        updatedAt: test.updatedAt,
        createdBy: test.createdBy,
        assignedClassId: test.assignedClassId ? test.assignedClassId.toString() : (test.classroomId ? test.classroomId.toString() : null)
      },
      attempts: formattedAttempts,
      stats
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error('Error fetching test details:', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(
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

    const { id } = await params
    // console.log('Updating test with ID:', id)

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ message: 'Invalid test ID' }, { status: 400 })
    }

    const updateData = await request.json()
    // console.log('Update data:', updateData)

    // Process date fields properly
    const processedUpdateData = { ...updateData }

    // Convert startDate and endDate strings to Date objects if they exist
    if (processedUpdateData.startDate) {
      processedUpdateData.startDate = new Date(processedUpdateData.startDate)
    }
    if (processedUpdateData.endDate) {
      processedUpdateData.endDate = new Date(processedUpdateData.endDate)
    }

    // Process assignedClassId and classroomId
    let processedAssignedClassId = undefined
    if (processedUpdateData.hasOwnProperty('assignedClassId')) {
      const cid = processedUpdateData.assignedClassId
      if (cid && typeof cid === 'string' && cid.trim() !== '') {
        try {
          processedAssignedClassId = new ObjectId(cid)
        } catch (e) {
          processedAssignedClassId = null
        }
      } else {
        processedAssignedClassId = null
      }
      processedUpdateData.assignedClassId = processedAssignedClassId
      processedUpdateData.classroomId = processedAssignedClassId // Keep in sync
    } else if (processedUpdateData.hasOwnProperty('classroomId')) {
      const cid = processedUpdateData.classroomId
      if (cid && typeof cid === 'string' && cid.trim() !== '') {
        try {
          processedAssignedClassId = new ObjectId(cid)
        } catch (e) {
          processedAssignedClassId = null
        }
      } else {
        processedAssignedClassId = null
      }
      processedUpdateData.assignedClassId = processedAssignedClassId
      processedUpdateData.classroomId = processedAssignedClassId
    }

    const db = await connectDB()

    // Kiểm tra test có phải của giảng viên này không
    const existingTest = await db.collection('test').findOne({ _id: new ObjectId(id) })

    if (!existingTest) {
      return NextResponse.json({ message: 'Test not found' }, { status: 404 })
    }

    if (existingTest.createdBy !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - You can only update your own tests' }, { status: 403 })
    }

    // Check if class assignment changed to a new class (not null) to send notifications
    let shouldSendNotification = false
    if (processedAssignedClassId) {
      const oldClassId = existingTest.assignedClassId || existingTest.classroomId
      if (!oldClassId || oldClassId.toString() !== processedAssignedClassId.toString()) {
        shouldSendNotification = true
      }
    }


    // Cập nhật test
    const result = await db.collection('test').updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          ...processedUpdateData,
          updatedAt: new Date()
        }
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({ message: 'Test not found' }, { status: 404 })
    }

    // Lấy test đã cập nhật
    const updatedTest = await db.collection('test').findOne({ _id: new ObjectId(id) })

    if (!updatedTest) {
      return NextResponse.json({ message: 'Test not found after update' }, { status: 404 })
    }

    console.log('Test updated successfully')

    // Gửi thông báo tự động nếu lớp học thay đổi hoặc được gán mới
    if (shouldSendNotification && processedAssignedClassId) {
      sendExamNotification({
        testId: id,
        title: updatedTest.title,
        duration: updatedTest.duration,
        password: updatedTest.password,
        startDate: updatedTest.startDate,
        endDate: updatedTest.endDate,
        assignedClassId: processedAssignedClassId,
        createdBy: updatedTest.createdBy
      }).catch(err => console.error('Failed to send exam notifications on update:', err))
    }

    return NextResponse.json({
      id: updatedTest._id.toString(),
      title: updatedTest.title,
      description: updatedTest.description,
      duration: updatedTest.duration,
      totalQuestions: updatedTest.totalQuestions,
      passingScore: updatedTest.passingScore,
      allowReview: updatedTest.allowReview,
      showResults: updatedTest.showResults,
      startDate: updatedTest.startDate,
      endDate: updatedTest.endDate,
      createdAt: updatedTest.createdAt,
      updatedAt: updatedTest.updatedAt,
      assignedClassId: updatedTest.assignedClassId ? updatedTest.assignedClassId.toString() : (updatedTest.classroomId ? updatedTest.classroomId.toString() : null)
    })
  } catch (error) {
    console.error('Error updating test:', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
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

    const { id } = await params
    console.log('Deleting test with ID:', id)

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ message: 'Invalid test ID' }, { status: 400 })
    }

    const db = await connectDB()

    // Lấy thông tin bài kiểm tra để biết ai là người tạo
    const test = await db.collection('test').findOne({ _id: new ObjectId(id) })

    if (!test) {
      return NextResponse.json({ message: 'Test not found' }, { status: 404 })
    }

    // Kiểm tra test có phải của giảng viên này không
    if (test.createdBy !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - You can only delete your own tests' }, { status: 403 })
    }

    // Kiểm tra xem có sinh viên nào (không phải giảng viên tạo bài) đã làm bài này chưa
    const attemptCount = await db.collection('testAttempt').countDocuments({
      $or: [
        { testId: id },
        { testId: new ObjectId(id) }
      ],
      studentId: { $ne: test.createdBy }  // Loại bỏ attempt của giảng viên ra đề
    })
    console.log('Found attempts count (excluding test creator):', attemptCount)

    if (attemptCount === 0) {
      // Không có sinh viên nào làm (chỉ có giảng viên hoặc không ai làm) -> xóa hoàn toàn
      const result = await db.collection('test').deleteOne({ _id: new ObjectId(id) })

      if (result.deletedCount === 0) {
        return NextResponse.json({ message: 'Test not found' }, { status: 404 })
      }

      console.log('Test deleted permanently (no student attempts)')
      return NextResponse.json({
        message: 'Test deleted permanently',
        type: 'deleted'
      })
    } else {
      // Có sinh viên đã làm -> chỉ ẩn đi
      const result = await db.collection('test').updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            isHidden: true,
            hiddenAt: new Date(),
            updatedAt: new Date()
          }
        }
      )

      if (result.matchedCount === 0) {
        return NextResponse.json({ message: 'Test not found' }, { status: 404 })
      }

      console.log('Test hidden from view (has student attempts)')
      return NextResponse.json({
        message: 'Test hidden from view',
        type: 'hidden',
        attemptCount
      })
    }
  } catch (error) {
    console.error('Error deleting/hiding test:', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}
