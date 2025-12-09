import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import clientPromise from '@/lib/mongodb'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params
    const url = new URL(request.url)
    const sortBy = url.searchParams.get('sortBy') || 'time'
    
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
      const timeSpent = attempt.timeSpent || 0
      const minutes = Math.floor(timeSpent / 60)
      const seconds = timeSpent % 60
      
      return {
        'STT': index + 1,
        'Tên học sinh': studentName,
        'Thời gian': `${minutes}:${String(seconds).padStart(2, '0')}`,
        'Email': user?.email || '',
        'Điểm tổng': attempt.totalScore?.toFixed(2) || '0.00',
        'Ngày nộp': new Date(attempt.submitTime || attempt.createdAt).toLocaleString('vi-VN'),
        _sortName: studentName,
        _sortScore: parseFloat(attempt.totalScore?.toFixed(2) || '0'),
        _sortTime: new Date(attempt.submitTime || attempt.createdAt).getTime()
      }
    })

    // Sort based on sortBy parameter
    excelData.sort((a, b) => {
      switch (sortBy) {
        case 'name-asc':
          return a._sortName.localeCompare(b._sortName, 'vi')
        case 'name-desc':
          return b._sortName.localeCompare(a._sortName, 'vi')
        case 'score-high':
          return b._sortScore - a._sortScore
        case 'score-low':
          return a._sortScore - b._sortScore
        case 'time':
        default:
          return b._sortTime - a._sortTime
      }
    })

    // Re-index STT after sorting
    excelData.forEach((row, index) => {
      row['STT'] = index + 1
    })

    // Create simple CSV format (Excel can open CSV files)
    const headers = ['STT', 'Tên học sinh', 'Thời gian', 'Email', 'Điểm tổng', 'Ngày nộp']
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
