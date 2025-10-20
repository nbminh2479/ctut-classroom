import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'
import { processAnswerImages } from '@/lib/answerImageProcessor'

// Use singleton pattern for MongoDB connection
let client: MongoClient | null = null

async function getMongoClient() {
  if (!client) {
    client = new MongoClient(process.env.MONGODB_URI as string)
    await client.connect()
  }
  return client
}

// POST - Lưu đáp án học sinh chọn real-time
export async function POST(request: NextRequest) {
  try {
    const { 
      sessionId, 
      studentId, 
      testId, 
      questionIndex, 
      selectedAnswer,
      currentQuestionIndex 
    } = await request.json()

    // 🖼️ Process images in answer content first - convert base64 to GridFS
    console.log('🖼️ Processing answer for images:', {
      selectedAnswer: typeof selectedAnswer === 'string' ? selectedAnswer.substring(0, 100) + '...' : selectedAnswer,
      hasBase64: typeof selectedAnswer === 'string' && selectedAnswer.includes('data:image/')
    })

    const processedAnswer = await processAnswerImages(selectedAnswer, {
      studentId,
      testId,
      questionIndex,
      sessionId
    })

    // Serialize processed answer for storage - handle strings, objects, and arrays
    let serializedAnswer
    
    if (typeof processedAnswer === 'string') {
      serializedAnswer = processedAnswer
    } else if (processedAnswer && typeof processedAnswer === 'object') {
      // Handle special case for file data with GridFS references
      if (processedAnswer.files && Array.isArray(processedAnswer.files)) {
        // Ensure we preserve GridFS file references
        serializedAnswer = JSON.stringify({
          ...processedAnswer,
          files: processedAnswer.files.map((file: any) => ({
            fileId: file.fileId,
            filename: file.filename,
            mimetype: file.mimetype,
            size: file.size,
            uploadDate: file.uploadDate,
            extractedText: file.extractedText || null
          }))
        })
      } else {
        serializedAnswer = JSON.stringify(processedAnswer)
      }
    } else {
      serializedAnswer = processedAnswer
    }

    // Safe logging without large base64 content
    const safeLog = (data: any) => {
      if (typeof data === 'string') {
        if (data.includes('data:image/')) return `[BASE64_IMAGE:${data.length}chars]`
        if (data.length > 200) return `[LONG_STRING:${data.length}chars]`
        return data.substring(0, 100) + (data.length > 100 ? '...' : '')
      }
      return data
    }

    console.log('💾 Saving answer real-time:', {
      sessionId,
      studentId,
      testId,
      questionIndex,
      selectedAnswer: safeLog(serializedAnswer),
      originalAnswer: safeLog(selectedAnswer),
      currentQuestionIndex,
      hasFiles: selectedAnswer?.files?.length > 0,
      isArray: Array.isArray(selectedAnswer),
      arrayLength: Array.isArray(selectedAnswer) ? selectedAnswer.length : 'N/A'
    })

    if (!sessionId || !studentId || !testId || questionIndex === undefined) {
      return NextResponse.json({
        error: 'Missing required fields',
        message: 'Thiếu thông tin cần thiết để lưu đáp án'
      }, { status: 400 })
    }

    // Validate studentId là ObjectId hợp lệ
    if (!ObjectId.isValid(studentId)) {
      console.error('❌ Invalid studentId:', { studentId, type: typeof studentId })
      return NextResponse.json({
        error: 'Invalid student ID',
        message: 'ID học sinh không hợp lệ'
      }, { status: 400 })
    }

    const mongoClient = await getMongoClient()
    const db = mongoClient.db('CTUT-TEST')
    
    // Tìm session hiện tại
    const session = await db.collection('test_restore').findOne({
      sessionId,
      studentId: new ObjectId(studentId), // *** FIX: Use ObjectId for consistency ***
      testId, // Keep string as stored
      status: { $in: ['ACTIVE', 'PAUSED'] }
    })

    if (!session) {
      return NextResponse.json({
        error: 'Session not found',
        message: 'Không tìm thấy phiên làm bài'
      }, { status: 404 })
    }

    // Tính toán thời gian đã trôi qua và cập nhật remainingTime
    const currentTime = new Date()
    const lastAccessTime = new Date(session.lastAccessTime || session.startTime)
    const timeElapsed = Math.floor((currentTime.getTime() - lastAccessTime.getTime()) / 1000) // seconds
    const newRemainingTime = Math.max(0, (session.remainingTime || 0) - timeElapsed)

    // Cập nhật đáp án và thông tin session
    const updateData: any = {
      lastAccessTime: currentTime,
      remainingTime: newRemainingTime,
      [`selectedAnswers.${questionIndex}`]: serializedAnswer // Use serialized version
    }

    // Cập nhật current question index nếu có
    if (currentQuestionIndex !== undefined) {
      updateData.currentQuestionIndex = currentQuestionIndex
    }

    const result = await db.collection('test_restore').updateOne(
      { 
        sessionId, 
        studentId: new ObjectId(studentId), // *** FIX: Use ObjectId for consistency ***
        testId 
      },
      { 
        $set: updateData,
        $currentDate: { updatedAt: true }
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({
        error: 'Session not found',
        message: 'Không tìm thấy phiên làm bài để cập nhật'
      }, { status: 404 })
    }

    console.log('✅ Answer saved successfully:', {
      sessionId,
      questionIndex,
      selectedAnswer: safeLog(serializedAnswer),
      remainingTime: newRemainingTime
    })

    // Return safe response without large base64 content
    const safeResponse = typeof serializedAnswer === 'string' && serializedAnswer.includes('data:image/') 
      ? '[GridFS_IMAGE_PROCESSED]' 
      : serializedAnswer

    return NextResponse.json({
      success: true,
      message: 'Đáp án đã được lưu',
      remainingTime: newRemainingTime,
      questionIndex,
      selectedAnswer: safeResponse
    })

  } catch (error) {
    console.error('❌ Error saving answer:', error)
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : null
    })
    
    return NextResponse.json({
      error: 'Failed to save answer',
      message: 'Lỗi khi lưu đáp án',
      details: error instanceof Error ? error.message : 'Lỗi không xác định'
    }, { status: 500 })
  } finally {
    // Don't close connection - keep it open for reuse
  }
}

// GET - Lấy thông tin session hiện tại (để sync thời gian)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get('sessionId')
    const studentId = searchParams.get('studentId')
    const testId = searchParams.get('testId')

    if (!sessionId || !studentId || !testId) {
      return NextResponse.json({
        error: 'Missing parameters',
        message: 'Thiếu thông tin để lấy session'
      }, { status: 400 })
    }

    // Validate studentId là ObjectId hợp lệ
    if (!ObjectId.isValid(studentId)) {
      console.error('❌ Invalid studentId in GET:', { studentId, type: typeof studentId })
      return NextResponse.json({
        error: 'Invalid student ID',
        message: 'ID học sinh không hợp lệ'
      }, { status: 400 })
    }

    const mongoClient = await getMongoClient()
    const db = mongoClient.db('CTUT-TEST')
    
    const session = await db.collection('test_restore').findOne({
      sessionId,
      studentId: new ObjectId(studentId), // *** FIX: Use ObjectId for consistency ***
      testId, // Keep string as stored
      status: { $in: ['ACTIVE', 'PAUSED'] }
    })

    if (!session) {
      return NextResponse.json({
        error: 'Session not found',
        message: 'Không tìm thấy phiên làm bài'
      }, { status: 404 })
    }

    // Tính toán thời gian đã trôi qua
    const currentTime = new Date()
    const lastAccessTime = new Date(session.lastAccessTime || session.startTime)
    const timeElapsed = Math.floor((currentTime.getTime() - lastAccessTime.getTime()) / 1000)
    const newRemainingTime = Math.max(0, (session.remainingTime || 0) - timeElapsed)

    // Cập nhật lại remainingTime và lastAccessTime
    await db.collection('test_restore').updateOne(
      { sessionId, studentId, testId },
      { 
        $set: { 
          lastAccessTime: currentTime,
          remainingTime: newRemainingTime
        }
      }
    )

    return NextResponse.json({
      success: true,
      session: {
        ...session,
        remainingTime: newRemainingTime,
        currentTime: currentTime
      }
    })

  } catch (error) {
    console.error('Error getting session:', error)
    return NextResponse.json({
      error: 'Failed to get session',
      message: 'Lỗi khi lấy thông tin session'
    }, { status: 500 })
  } finally {
    // Don't close connection - keep it open for reuse
  }
}