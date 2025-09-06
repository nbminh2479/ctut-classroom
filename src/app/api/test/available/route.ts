import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'

// GET - Lấy danh sách bài kiểm tra khả dụng cho học sinh
export async function GET(request: NextRequest) {
  try {
    const db = await connectDB()
    const testsCollection = db.collection('test')

    // Lấy danh sách bài kiểm tra đang hoạt động và không yêu cầu password hoặc public
    const tests = await testsCollection.find(
      { 
        isActive: true,
        $or: [
          { requiresPassword: false },
          { requiresPassword: { $exists: false } },
          { isPublic: true }
        ]
      },
      {
        projection: {
          title: 1,
          description: 1,
          duration: 1,
          totalQuestions: 1,
          isActive: 1,
          requiresPassword: 1,
          maxAttempts: 1,
          createdAt: 1
        }
      }
    ).sort({ createdAt: -1 }).toArray()

    return NextResponse.json({
      tests: tests,
      count: tests.length
    }, { status: 200 })

  } catch (error) {
    console.error('Error fetching available tests:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy danh sách bài kiểm tra' },
      { status: 500 }
    )
  }
}
