import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

// Use singleton pattern for MongoDB connection
let client: MongoClient | null = null

async function getMongoClient() {
  if (!client) {
    client = new MongoClient(process.env.MONGODB_URI as string)
    await client.connect()
  }
  return client
}

// PUT - Toggle test active status
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { isActive } = await request.json()
    const testId = (await params).testId

    if (!testId || !ObjectId.isValid(testId)) {
      return NextResponse.json({
        error: 'Invalid test ID',
        message: 'ID bài kiểm tra không hợp lệ'
      }, { status: 400 })
    }

    const mongoClient = await getMongoClient()
    const db = mongoClient.db('CTUT-TEST')

    const result = await db.collection('test').updateOne(
      { _id: new ObjectId(testId) },
      { 
        $set: { 
          isActive: isActive,
          updatedAt: new Date()
        }
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({
        error: 'Test not found',
        message: 'Không tìm thấy bài kiểm tra'
      }, { status: 404 })
    }

    console.log('✅ Toggled test status:', {
      testId,
      isActive,
      modifiedCount: result.modifiedCount
    })

    return NextResponse.json({
      success: true,
      message: `${isActive ? 'Mở' : 'Đóng'} bài kiểm tra thành công`
    })

  } catch (error) {
    console.error('❌ Error toggling test status:', error)
    return NextResponse.json({
      error: 'Failed to toggle test status',
      message: 'Lỗi khi cập nhật trạng thái bài kiểm tra',
      details: error instanceof Error ? error.message : 'Lỗi không xác định'
    }, { status: 500 })
  }
}