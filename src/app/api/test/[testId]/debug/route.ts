import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const client = new MongoClient(process.env.MONGODB_URI as string)

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params
    
    console.log('🔍 Debug test API called for testId:', testId)
    
    await client.connect()
    const db = client.db('CTUT-TEST')
    
    // Kiểm tra test có tồn tại không
    const testConfig = await db.collection('test').findOne({ _id: new ObjectId(testId) })
    
    return NextResponse.json({
      success: true,
      testId: testId,
      testFound: !!testConfig,
      testData: testConfig ? {
        title: testConfig.title,
        password: testConfig.password,
        duration: testConfig.duration,
        totalQuestions: testConfig.totalQuestions,
        questionsCount: testConfig.questions?.length
      } : null,
      dbConnection: 'OK',
      timestamp: new Date().toISOString()
    })
    
  } catch (error) {
    console.error('Debug API error:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      testId: await params.then(p => p.testId),
      timestamp: new Date().toISOString()
    }, { status: 500 })
  } finally {
    await client.close()
  }
}