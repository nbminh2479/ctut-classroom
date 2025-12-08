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
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { searchParams } = new URL(request.url)
    const teacherId = searchParams.get('teacherId')
    const showAllTests = searchParams.get('showAllTests') === 'true'
    const { id: classroomId } = await params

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

    let query: any = {
      isDeleted: { $ne: true },
      isHidden: { $ne: true }
    }

    // Nếu showAllTests = true, lấy TẤT CẢ test của giáo viên
    // Nếu không, chỉ lấy test thuộc classroom này
    if (showAllTests && teacherId) {
      query.createdBy = teacherId
      console.log('🔍 Query for ALL teacher tests:', { teacherId })
    } else {
      // Tạo ObjectId từ classroomId string để so sánh chính xác
      const classroomObjectId = new ObjectId(classroomId)
      
      // Tìm test có classroomId khớp (bao gồm cả ObjectId và string format)
      query.$or = [
        { classroomId: classroomObjectId }, // ObjectId format
        { classroomId: classroomId }, // String format (để đảm bảo)
      ]
      
      console.log('🔍 Query for classroom tests:', { 
        classroomId, 
        classroomObjectId: classroomObjectId.toString(),
        query: query.$or
      })
    }

    console.log('🔍 Fetching tests for classroom:', {
      classroomId,
      teacherId,
      showAllTests,
      query
    })

    // Get tests based on query
    const tests = await db.collection('test').find(query)
      .sort({ createdAt: -1 })
      .toArray()

    console.log('📋 Found tests:', tests.length)
    
    // Debug: Log first few tests with their classroomId types
    if (tests.length > 0) {
      console.log('📋 Sample tests classroomId:', tests.slice(0, 3).map(t => ({
        title: t.title,
        classroomId: t.classroomId,
        classroomIdType: typeof t.classroomId,
        isObjectId: t.classroomId instanceof ObjectId
      })))
    }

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
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: classroomId } = await params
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