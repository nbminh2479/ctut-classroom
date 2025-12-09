import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import clientPromise from '@/lib/mongodb'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  try {
    // Kiểm tra authentication và role
    const authCookie = request.cookies.get('auth_user')
    if (!authCookie) {
      return NextResponse.json({ message: 'Unauthorized - No authentication' }, { status: 401 })
    }

    let currentUser
    try {
      currentUser = JSON.parse(authCookie.value)
    } catch (error) {
      return NextResponse.json({ message: 'Unauthorized - Invalid authentication' }, { status: 401 })
    }

    // Kiểm tra role phải là teacher
    if (currentUser.role !== 'teacher') {
      return NextResponse.json({ message: 'Forbidden - Teacher access only' }, { status: 403 })
    }

    const { testId } = await params
    const { publish } = await request.json() // true = hiển thị, false = ẩn
    
    const client = await clientPromise
    const db = client.db('CTUT-TEST')

    // Kiểm tra test có phải của giáo viên này không
    const test = await db.collection('test').findOne({ _id: new ObjectId(testId) })
    if (!test) {
      return NextResponse.json({ message: 'Test not found' }, { status: 404 })
    }
    if (test.createdBy !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - You can only publish scores for your own tests' }, { status: 403 })
    }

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
