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

// GET - Lấy danh sách tests của classroom
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { searchParams } = new URL(request.url)
    const teacherId = searchParams.get('teacherId')
    const classroomId = (await params).id

    const mongoClient = await getMongoClient()
    const db = mongoClient.db('CTUT-TEST')

    // Verify classroom exists and user has access
    const classroom = await db.collection('classrooms').findOne({
      _id: new ObjectId(classroomId)
    })

    if (!classroom) {
      return NextResponse.json({
        error: 'Classroom not found',
        message: 'Không tìm thấy lớp học'
      }, { status: 404 })
    }

    // Build optimized query - ưu tiên performance
    let query: any
    
    if (teacherId) {
      // Query đơn giản hơn: lấy tests của classroom này HOẶC tests của teacher chưa assign classroom
      query = {
        $or: [
          { classroomId: classroomId }, // String format
          { classroomId: new ObjectId(classroomId) }, // ObjectId format
          { 
            createdBy: teacherId, // String format (most common)
            $or: [
              { classroomId: { $exists: false } },
              { classroomId: null }
            ]
          }
        ],
        isDeleted: { $ne: true }
      }
    } else {
      // Fallback query đơn giản
      query = {
        $or: [
          { classroomId: classroomId },
          { classroomId: new ObjectId(classroomId) }
        ],
        isDeleted: { $ne: true }
      }
    }

    console.log('🔍 Fetching tests for classroom:', {
      classroomId,
      teacherId,
      query
    })

    // Get tests for this classroom (removed expensive debug query)
    const tests = await db.collection('test').find(query)
      .sort({ createdAt: -1 })
      .toArray()

    console.log('📋 Found tests:', tests.length)

    return NextResponse.json(tests)

  } catch (error) {
    console.error('❌ Error fetching classroom tests:', error)
    return NextResponse.json({
      error: 'Failed to fetch tests',
      message: 'Lỗi khi tải danh sách bài kiểm tra'
    }, { status: 500 })
  }
}

// POST - Tạo test mới cho classroom
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const classroomId = (await params).id
    const body = await request.json()
    
    const mongoClient = await getMongoClient()
    const db = mongoClient.db('CTUT-TEST')

    // Verify classroom exists
    const classroom = await db.collection('classrooms').findOne({
      _id: new ObjectId(classroomId)
    })

    if (!classroom) {
      return NextResponse.json({
        error: 'Classroom not found',
        message: 'Không tìm thấy lớp học'
      }, { status: 404 })
    }

    // Create test with classroom reference
    const testData = {
      ...body,
      classroomId: new ObjectId(classroomId),
      createdBy: new ObjectId(body.createdBy),
      createdAt: new Date(),
      updatedAt: new Date()
    }

    const result = await db.collection('test').insertOne(testData)

    console.log('✅ Created test for classroom:', {
      testId: result.insertedId,
      classroomId,
      title: body.title
    })

    return NextResponse.json({
      success: true,
      testId: result.insertedId,
      message: 'Tạo bài kiểm tra thành công'
    })

  } catch (error) {
    console.error('❌ Error creating classroom test:', error)
    return NextResponse.json({
      error: 'Failed to create test',
      message: 'Lỗi khi tạo bài kiểm tra'
    }, { status: 500 })
  }
}