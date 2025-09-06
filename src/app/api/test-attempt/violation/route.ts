import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function POST(request: NextRequest) {
  try {
    await connectDB()
    
    // *** KIỂM TRA CONTENT-TYPE VÀ BODY TRƯỚC KHI PARSE ***
    const contentType = request.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      console.log('❌ VIOLATION API - Invalid content-type:', contentType)
      return NextResponse.json({ 
        success: false, 
        message: 'Content-Type must be application/json' 
      }, { status: 400 })
    }

    // Clone request để đọc body text trước
    const clonedRequest = request.clone()
    const bodyText = await clonedRequest.text()
    
    if (!bodyText || bodyText.trim() === '') {
      console.log('❌ VIOLATION API - Empty request body')
      return NextResponse.json({ 
        success: false, 
        message: 'Request body is empty' 
      }, { status: 400 })
    }

    console.log('📤 VIOLATION API Raw body:', bodyText.substring(0, 200))
    
    let requestData
    try {
      requestData = JSON.parse(bodyText)
    } catch (parseError) {
      console.error('❌ JSON Parse Error in violation API:', parseError)
      return NextResponse.json({ 
        success: false, 
        message: 'Invalid JSON format' 
      }, { status: 400 })
    }

    const { attemptId, violationType, timestamp, warningCount, userAgent, screenInfo } = requestData
    
    console.log('🔍 DEBUG VIOLATION API - Received data:', { 
      attemptId, 
      violationType, 
      warningCount 
    })

    if (!attemptId) {
      console.error('❌ Missing attemptId')
      return NextResponse.json(
        { message: 'Thiếu attemptId' },
        { status: 400 }
      )
    }

    // Validate ObjectId format
    if (!ObjectId.isValid(attemptId)) {
      console.error('❌ Invalid attemptId format:', attemptId)
      return NextResponse.json(
        { message: 'attemptId không hợp lệ' },
        { status: 400 }
      )
    }
    
    // Kết nối MongoDB trực tiếp
    const db = await connectDB()
    
    // Tìm test attempt bằng attemptId
    console.log('🔍 Searching for test attempt with attemptId:', attemptId)
    const testAttempt = await db.collection('testAttempt').findOne({
      _id: new ObjectId(attemptId)
    })

    console.log('🔍 Found test attempt:', testAttempt ? 'YES' : 'NO')

    if (!testAttempt) {
      // Log all test attempts to debug
      const allAttempts = await db.collection('testAttempt').find({}).limit(5).toArray()
      console.log('🔍 Recent test attempts:', allAttempts.map(a => ({ 
        _id: a._id.toString(), 
        studentName: a.studentName,
        testId: a.testId?.toString()
      })))
      
      return NextResponse.json(
        { message: 'Không tìm thấy bài làm' },
        { status: 404 }
      )
    }    // Tạo violation record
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
      $push: { violations: violation },
      $set: { warningCount } // Cập nhật warningCount hiện tại
    }
    
    // Nếu vi phạm >= 3 lần, đánh dấu là bị chặn
    if (warningCount >= 3) {
      updateData.$set = {
        ...updateData.$set,
        status: 'terminated-cheating',
        isCheatingBlocked: true,
        endTime: new Date(timestamp)
      }
    }
    
    const updateResult = await db.collection('testAttempt').updateOne(
      { _id: new ObjectId(attemptId) },
      updateData
    )
    
    console.log(`🚨 LOGGED VIOLATION - Student: ${testAttempt.studentName}, Type: ${violationType}, Warning: ${warningCount}/3`)
    console.log('📝 Update result:', updateResult.modifiedCount > 0 ? 'SUCCESS' : 'FAILED')
    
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
