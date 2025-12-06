// API to get test information for the login page
import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params

    if (!testId || !ObjectId.isValid(testId)) {
      return NextResponse.json(
        { error: 'Invalid test ID' },
        { status: 400 }
      )
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
    
    const testConfig = await db.collection('test').findOne(
      { _id: new ObjectId(testId) },
      {
        projection: {
          title: 1,
          duration: 1,
          startDate: 1,
          endDate: 1,
          totalQuestions: 1,
          questions: 1
        }
      }
    )

    if (!testConfig) {
      return NextResponse.json(
        { error: 'Test not found' },
        { status: 404 }
      )
    }

    // Tính số câu hỏi thực tế
    const actualQuestionCount = testConfig.questions?.length || testConfig.totalQuestions || 0

    return NextResponse.json({
      title: testConfig.title || 'Bài kiểm tra',
      duration: testConfig.duration || 30,
      startDate: testConfig.startDate || null,
      endDate: testConfig.endDate || null,
      totalQuestions: actualQuestionCount
    })

  } catch (error) {
    console.error('Error fetching test info:', error)
    return NextResponse.json(
      { error: 'Failed to fetch test info' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}
