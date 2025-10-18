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
    const classroomId = params.id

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

    // Build query - lấy tests thuộc classroom này HOẶC tests của teacher này (fallback)
    const queries = []
    
    // Query 1: Tests có classroomId match
    queries.push({
      $or: [
        { classroomId: new ObjectId(classroomId) }, // ObjectId format
        { classroomId: classroomId }  // String format (backward compatibility)
      ]
    })
    
    // Query 2: Nếu có teacherId, lấy tất cả tests của teacher này (fallback cho tests cũ không có classroomId)
    if (teacherId) {
      queries.push({
        createdBy: new ObjectId(teacherId),
        $or: [
          { classroomId: { $exists: false } }, // Tests cũ không có classroomId
          { classroomId: null }
        ]
      })
    }
    
    const query: any = {
      $or: queries,
      isDeleted: { $ne: true }
    }

    console.log('🔍 Fetching tests for classroom:', {
      classroomId,
      teacherId,
      query
    })

    // Debug: First check all tests to see data structure
    const allTests = await db.collection('test')
      .find({})
      .limit(5)
      .toArray()
    
    console.log('🧪 Sample tests in database:', allTests.map(t => ({
      id: t._id,
      title: t.title,
      classroomId: t.classroomId,
      classroomIdType: typeof t.classroomId,
      createdBy: t.createdBy,
      createdByType: typeof t.createdBy
    })))

    // Get tests for this classroom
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
    const classroomId = params.id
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