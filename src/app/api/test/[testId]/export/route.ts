import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'
import * as XLSX from 'xlsx'

let client: MongoClient | null = null

async function getMongoClient() {
  if (!client) {
    client = new MongoClient(process.env.MONGODB_URI as string)
    await client.connect()
  }
  return client
}

// GET - Xuất kết quả bài kiểm tra ra Excel
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params

    if (!testId || !ObjectId.isValid(testId)) {
      return NextResponse.json(
        { error: 'Invalid test ID' },
        { status: 400 }
      )
    }

    const mongoClient = await getMongoClient()
    const db = mongoClient.db('CTUT-TEST')

    // Get test information
    const test = await db.collection('test').findOne({
      _id: new ObjectId(testId)
    })

    if (!test) {
      return NextResponse.json(
        { error: 'Test not found' },
        { status: 404 }
      )
    }

    // Get all test attempts
    const attempts = await db.collection('testAttempt').find({
      testId: testId
    }).toArray()

    // Get student information
    const studentIds = [...new Set(attempts.map((attempt: any) => attempt.studentId))]
    const students = await db.collection('users').find({
      _id: { $in: studentIds.map(id => typeof id === 'string' ? new ObjectId(id) : id) }
    }).toArray()

    const studentMap = new Map()
    students.forEach(student => {
      studentMap.set(student._id.toString(), {
        email: student.email,
        fullName: student.fullName || student.username,
        studentCode: student.studentCode || ''
      })
    })

    // Prepare data for Excel export
    const exportData = attempts.map((attempt: any, index: number) => {
      const studentInfo = studentMap.get(attempt.studentId?.toString())
      
      // Calculate time taken
      let timeTaken = ''
      if (attempt.startTime && attempt.endTime) {
        const start = new Date(attempt.startTime)
        const end = new Date(attempt.endTime)
        const minutes = Math.round((end.getTime() - start.getTime()) / (1000 * 60))
        timeTaken = `${minutes} phút`
      }

      // Calculate percentage
      const percentage = attempt.totalQuestions > 0 
        ? ((attempt.score / attempt.totalQuestions) * 100).toFixed(1) 
        : '0'

      return {
        'STT': index + 1,
        'Họ và tên': attempt.studentName || studentInfo?.fullName || 'Unknown',
        'Email': studentInfo?.email || '',
        'Mã sinh viên': studentInfo?.studentCode || '',
        'Lần thử': attempt.attemptNumber || 1,
        'Điểm': attempt.score || 0,
        'Tổng số câu': attempt.totalQuestions || test.totalQuestions,
        'Số câu đúng': attempt.correctAnswers || 0,
        'Phần trăm': `${percentage}%`,
        'Trạng thái': attempt.status === 'completed' ? 'Hoàn thành' : 
                     attempt.status === 'in-progress' ? 'Đang làm' : 'Bị chấm dứt',
        'Thời gian bắt đầu': attempt.startTime ? new Date(attempt.startTime).toLocaleString('vi-VN') : '',
        'Thời gian kết thúc': attempt.endTime ? new Date(attempt.endTime).toLocaleString('vi-VN') : '',
        'Thời gian làm bài': timeTaken,
        'Số cảnh báo': attempt.warningCount || 0,
        'Vi phạm': attempt.violations?.join(', ') || '',
        'Có câu tự luận': attempt.answers?.some((a: any) => a.questionType === 'WRITING') ? 'Có' : 'Không',
        'Cần chấm tay': attempt.answers?.some((a: any) => a.needsManualGrading) ? 'Có' : 'Không'
      }
    })

    // Create workbook and worksheet
    const workbook = XLSX.utils.book_new()
    
    // Main results sheet
    const worksheet = XLSX.utils.json_to_sheet(exportData)
    
    // Set column widths
    const columnWidths = [
      { wch: 5 },  // STT
      { wch: 25 }, // Họ và tên
      { wch: 30 }, // Email
      { wch: 15 }, // Mã sinh viên
      { wch: 8 },  // Lần thử
      { wch: 8 },  // Điểm
      { wch: 12 }, // Tổng số câu
      { wch: 12 }, // Số câu đúng
      { wch: 10 }, // Phần trăm
      { wch: 12 }, // Trạng thái
      { wch: 20 }, // Thời gian bắt đầu
      { wch: 20 }, // Thời gian kết thúc
      { wch: 15 }, // Thời gian làm bài
      { wch: 12 }, // Số cảnh báo
      { wch: 30 }, // Vi phạm
      { wch: 15 }, // Có câu tự luận
      { wch: 12 }  // Cần chấm tay
    ]
    
    worksheet['!cols'] = columnWidths
    
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Kết quả tổng quan')

    // Test info sheet
    const testInfoData = [
      { 'Thông tin': 'Tên bài kiểm tra', 'Giá trị': test.title },
      { 'Thông tin': 'Mô tả', 'Giá trị': test.description || '' },
      { 'Thông tin': 'Thời gian làm bài', 'Giá trị': `${test.duration} phút` },
      { 'Thông tin': 'Tổng số câu hỏi', 'Giá trị': test.totalQuestions },
      { 'Thông tin': 'Điểm đậu', 'Giá trị': test.passingScore || 'Không thiết lập' },
      { 'Thông tin': 'Số lần làm tối đa', 'Giá trị': test.maxAttempts || 'Không giới hạn' },
      { 'Thông tin': 'Ngày tạo', 'Giá trị': test.createdAt ? new Date(test.createdAt).toLocaleString('vi-VN') : '' },
      { 'Thông tin': 'Tổng số lượt làm bài', 'Giá trị': attempts.length },
      { 'Thông tin': 'Số học sinh đã làm', 'Giá trị': studentIds.length }
    ]
    
    const testInfoSheet = XLSX.utils.json_to_sheet(testInfoData)
    testInfoSheet['!cols'] = [{ wch: 25 }, { wch: 40 }]
    
    XLSX.utils.book_append_sheet(workbook, testInfoSheet, 'Thông tin bài kiểm tra')

    // Statistics sheet
    const completedAttempts = attempts.filter((a: any) => a.status === 'completed')
    const totalScore = completedAttempts.reduce((sum: number, a: any) => sum + (a.score || 0), 0)
    const averageScore = completedAttempts.length > 0 ? (totalScore / completedAttempts.length).toFixed(2) : 0
    const highestScore = completedAttempts.length > 0 ? Math.max(...completedAttempts.map((a: any) => a.score || 0)) : 0
    const lowestScore = completedAttempts.length > 0 ? Math.min(...completedAttempts.map((a: any) => a.score || 0)) : 0
    const passedStudents = completedAttempts.filter((a: any) => 
      test.passingScore ? (a.score || 0) >= test.passingScore : false
    ).length

    const statsData = [
      { 'Thống kê': 'Tổng số lượt làm bài', 'Giá trị': attempts.length },
      { 'Thống kê': 'Đã hoàn thành', 'Giá trị': completedAttempts.length },
      { 'Thống kê': 'Đang làm bài', 'Giá trị': attempts.filter((a: any) => a.status === 'in-progress').length },
      { 'Thống kê': 'Bị chấm dứt', 'Giá trị': attempts.filter((a: any) => a.status === 'terminated').length },
      { 'Thống kê': 'Điểm trung bình', 'Giá trị': averageScore },
      { 'Thống kê': 'Điểm cao nhất', 'Giá trị': highestScore },
      { 'Thống kê': 'Điểm thấp nhất', 'Giá trị': lowestScore },
      { 'Thống kê': 'Số học sinh đậu', 'Giá trị': test.passingScore ? passedStudents : 'Không thiết lập điểm đậu' },
      { 'Thống kê': 'Tỷ lệ đậu', 'Giá trị': test.passingScore && completedAttempts.length > 0 ? 
          `${((passedStudents / completedAttempts.length) * 100).toFixed(1)}%` : 'N/A' }
    ]
    
    const statsSheet = XLSX.utils.json_to_sheet(statsData)
    statsSheet['!cols'] = [{ wch: 25 }, { wch: 30 }]
    
    XLSX.utils.book_append_sheet(workbook, statsSheet, 'Thống kê')

    // *** NEW: Sheet tổng hợp điểm theo sinh viên (với điểm từng lần làm) ***
    const studentScoresMap = new Map()
    
    attempts.forEach((attempt: any) => {
      const studentId = attempt.studentId?.toString()
      if (!studentScoresMap.has(studentId)) {
        const studentInfo = studentMap.get(studentId)
        studentScoresMap.set(studentId, {
          studentName: attempt.studentName || studentInfo?.fullName || 'Unknown',
          email: studentInfo?.email || '',
          studentCode: studentInfo?.studentCode || '',
          attempts: []
        })
      }
      
      studentScoresMap.get(studentId).attempts.push({
        attemptNumber: attempt.attemptNumber || 1,
        score: attempt.score || 0,
        correctAnswers: attempt.correctAnswers || 0,
        timeSpent: attempt.timeSpent || 0,
        startTime: attempt.startTime,
        status: attempt.status
      })
    })

    // Tạo data cho sheet tổng hợp
    const studentSummaryData: any[] = []
    let sttCounter = 1
    
    studentScoresMap.forEach((studentData, studentId) => {
      // Sort attempts by attemptNumber
      studentData.attempts.sort((a: any, b: any) => a.attemptNumber - b.attemptNumber)
      
      // Tính điểm cao nhất
      const scores = studentData.attempts.map((a: any) => a.score || 0)
      const highestScore = Math.max(...scores)
      const averageScore = scores.reduce((a: number, b: number) => a + b, 0) / scores.length
      
      // Thêm row tổng hợp cho sinh viên
      const summaryRow: any = {
        'STT': sttCounter++,
        'Họ và tên': studentData.studentName,
        'Email': studentData.email,
        'Mã sinh viên': studentData.studentCode,
        'Số lần làm': studentData.attempts.length,
        'Điểm cao nhất': highestScore.toFixed(2),
        'Điểm trung bình': averageScore.toFixed(2)
      }
      
      // Thêm điểm từng lần làm (tối đa 10 lần)
      studentData.attempts.slice(0, 10).forEach((attempt: any, index: number) => {
        summaryRow[`Lần ${index + 1}`] = attempt.score.toFixed(2)
        summaryRow[`Thời gian L${index + 1}`] = attempt.timeSpent ? 
          `${Math.floor(attempt.timeSpent / 60)}:${(attempt.timeSpent % 60).toString().padStart(2, '0')}` : ''
      })
      
      studentSummaryData.push(summaryRow)
    })

    const studentSummarySheet = XLSX.utils.json_to_sheet(studentSummaryData)
    
    // Tính column widths động
    const summaryColumnWidths = [
      { wch: 5 },  // STT
      { wch: 25 }, // Họ và tên
      { wch: 30 }, // Email
      { wch: 15 }, // Mã sinh viên
      { wch: 12 }, // Số lần làm
      { wch: 12 }, // Điểm cao nhất
      { wch: 15 }  // Điểm trung bình
    ]
    
    // Add widths for attempt columns (max 10 attempts shown)
    for (let i = 0; i < 10; i++) {
      summaryColumnWidths.push({ wch: 10 }) // Lần X
      summaryColumnWidths.push({ wch: 12 }) // Thời gian LX
    }
    
    studentSummarySheet['!cols'] = summaryColumnWidths
    XLSX.utils.book_append_sheet(workbook, studentSummarySheet, 'Tổng hợp theo sinh viên')

    // Convert workbook to buffer
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' })

    // Return Excel file
    return new NextResponse(excelBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${test.title || 'test'}-results.xlsx"`
      }
    })

  } catch (error) {
    console.error('Error exporting test results:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}