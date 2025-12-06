import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import clientPromise from '@/lib/mongodb'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    const { testId } = await params
    const { publish } = await request.json() // true = hiển thị, false = ẩn
    
    const client = await clientPromise
    const db = client.db('CTUT-TEST')

    // Cập nhật tất cả attempts của test này
    const result = await db.collection('testAttempt').updateMany(
      { testId: new ObjectId(testId) },
      { 
        $set: { 
          scoresPublished: publish,
          publishedAt: publish ? new Date() : null
        } 
      }
    )

    return NextResponse.json({
      success: true,
      message: publish 
        ? `Đã hiển thị điểm cho ${result.modifiedCount} bài làm`
        : `Đã ẩn điểm cho ${result.modifiedCount} bài làm`,
      modifiedCount: result.modifiedCount,
      scoresPublished: publish
    })

  } catch (error) {
    console.error('Error publishing scores:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi cập nhật trạng thái điểm' },
      { status: 500 }
    )
  }
}
