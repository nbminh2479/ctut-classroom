import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'

export async function GET(request: NextRequest) {
  try {
    const db = await connectDB()
    
    // Đếm số lượng giáo viên
    const teacherCount = await db.collection('user').countDocuments({ role: 'teacher' })
    
    // Đếm số lượng học sinh
    const studentCount = await db.collection('user').countDocuments({ role: 'student' })
    
    // Đếm số lượng bài kiểm tra
    const testCount = await db.collection('test').countDocuments()
    
    // Đếm số lượng bộ câu hỏi
    const questionSetCount = await db.collection('questionSet').countDocuments()
    
    // Đếm số lượng lần làm bài (attempts)
    const attemptCount = await db.collection('testAttempt').countDocuments({ status: 'completed' })
    
    // Lấy thống kê chi tiết hơn
    const stats = {
      users: {
        teachers: teacherCount,
        students: studentCount,
        total: teacherCount + studentCount
      },
      content: {
        tests: testCount,
        questionSets: questionSetCount
      },
      activity: {
        totalAttempts: attemptCount,
        activeTests: await db.collection('test').countDocuments({ 
          $or: [
            { endDate: { $exists: false } },
            { endDate: null },
            { endDate: { $gt: new Date() } }
          ]
        })
      }
    }
    
    return NextResponse.json(stats, { status: 200 })
    
  } catch (error) {
    console.error('Error fetching admin stats:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy thống kê' },
      { status: 500 }
    )
  }
}
