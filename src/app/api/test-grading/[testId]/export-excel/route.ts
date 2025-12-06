import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import clientPromise from '@/lib/mongodb'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params
    const client = await clientPromise
    const db = client.db('CTUT-TEST')

    // Fetch test info
    const test = await db.collection('test').findOne({
      _id: new ObjectId(testId)
    })

    if (!test) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài kiểm tra' },
        { status: 404 }
      )
    }

    // Fetch all graded attempts
    const attempts = await db.collection('testAttempt')
      .find({ 
        testId: new ObjectId(testId),
        isGraded: true
      })
      .toArray()

    // Fetch user info
    const userIds = attempts.map(attempt => attempt.studentId)
    const users = await db.collection('users')
      .find({ _id: { $in: userIds } })
      .toArray()

    const userMap = new Map(users.map(user => [user._id.toString(), user]))

    // Build Excel data
    const excelData = attempts.map((attempt, index) => {
      const user = userMap.get(attempt.studentId.toString())
      const studentName = user?.name || attempt.studentName || 'Học sinh không rõ'
      
      return {
        'STT': index + 1,
        'Tên học sinh': studentName,
        'Email': user?.email || '',
        'Điểm tổng': attempt.totalScore?.toFixed(2) || '0.00',
        'Ngày nộp': new Date(attempt.submitTime || attempt.createdAt).toLocaleString('vi-VN')
      }
    })

    // Create simple CSV format (Excel can open CSV files)
    const headers = ['STT', 'Tên học sinh', 'Email', 'Điểm tổng', 'Ngày nộp']
    const csvContent = [
      headers.join(','),
      ...excelData.map(row => 
        headers.map(header => {
          const value = row[header as keyof typeof row]
          // Escape quotes and wrap in quotes if contains comma
          return typeof value === 'string' && value.includes(',') 
            ? `"${value.replace(/"/g, '""')}"` 
            : value
        }).join(',')
      )
    ].join('\n')

    // Add BOM for UTF-8
    const bom = '\uFEFF'
    const blob = bom + csvContent

    return new NextResponse(blob, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="diem-${test.title || 'bai-kiem-tra'}.csv"`
      }
    })

  } catch (error) {
    console.error('Error exporting excel:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi xuất file Excel' },
      { status: 500 }
    )
  }
}
