import { connectDB } from '@/lib/mongodb'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const db = await connectDB()
    
    // Lấy tất cả tests
    const tests = await db.collection('test').find({}).limit(5).toArray()
    
    const debugInfo = tests.map((test: any) => ({
      id: test._id?.toString(),
      title: test.title,
      totalQuestions: test.totalQuestions,
      questionsArrayLength: test.questions?.length || 0,
      duration: test.duration,
      randomizeQuestions: test.randomizeQuestions,
      firstQuestionPreview: test.questions?.[0]?.question?.substring(0, 100),
      questionTypes: test.questions?.map((q: any) => q.type) || []
    }))
    
    return NextResponse.json({
      success: true,
      message: 'Debug info retrieved successfully',
      data: debugInfo
    })
    
  } catch (error: any) {
    console.error('Debug error:', error)
    return NextResponse.json({
      success: false,
      error: error.message
    }, { status: 500 })
  }
}