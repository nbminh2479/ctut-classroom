import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    await connectDB()
    
    const { attemptId, violationType, timestamp, warningCount, userAgent, screenInfo } = await request.json()
    
    // Kết nối MongoDB trực tiếp
    const db = await connectDB()
    
    // Tìm test attempt bằng attemptId
    const testAttempt = await db.collection('test-attempts').findOne({
      _id: new ObjectId(attemptId)
    })
    
    if (!testAttempt) {
      return NextResponse.json(
        { message: 'Không tìm thấy bài làm' },
        { status: 404 }
      )
    }
    
    // Tạo violation record
    const violation = {
      type: violationType,
      timestamp: new Date(timestamp),
      warningCount,
      userAgent,
      screenInfo,
      severity: warningCount >= 3 ? 'critical' : 'warning'
    }
    
    // Cập nhật test attempt với violation
    const updateData: any = {
      $push: { violations: violation }
    }
    
    // Nếu vi phạm >= 3 lần, đánh dấu là bị chặn
    if (warningCount >= 3) {
      updateData.$set = {
        status: 'terminated-cheating',
        isCheatingBlocked: true,
        endTime: new Date(timestamp)
      }
    }
    
    await db.collection('test-attempts').updateOne(
      { _id: new ObjectId(attemptId) },
      updateData
    )
    
    console.log(`🚨 LOGGED VIOLATION - Student: ${testAttempt.studentName}, Type: ${violationType}, Warning: ${warningCount}/3`)
    
    return NextResponse.json({
      success: true,
      message: 'Vi phạm đã được ghi nhận',
      warningCount,
      isBlocked: warningCount >= 3
    })
    
  } catch (error) {
    console.error('Error logging violation:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi ghi nhận vi phạm' },
      { status: 500 }
    )
  }
}
