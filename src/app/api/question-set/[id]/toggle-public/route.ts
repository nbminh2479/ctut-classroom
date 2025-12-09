import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// PATCH - Toggle public/private status
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params
    const body = await request.json()
    const { teacherId } = body

    if (!teacherId) {
      return NextResponse.json(
        { message: 'Thiếu thông tin giáo viên' },
        { status: 400 }
      )
    }

    // Kiểm tra teacherId phải khớp với user đang đăng nhập
    if (currentUser.id !== teacherId) {
      return NextResponse.json({ message: 'Forbidden - Cannot modify other teacher data' }, { status: 403 })
    }

    const db = await connectDB()
    const questionSetsCollection = db.collection('questionSet')

    // Get current state
    const questionSet = await questionSetsCollection.findOne({
      _id: new ObjectId(id),
      teacherId: teacherId
    })

    if (!questionSet) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi hoặc bạn không có quyền chỉnh sửa' },
        { status: 404 }
      )
    }

    // Toggle isPublic
    const result = await questionSetsCollection.updateOne(
      { _id: new ObjectId(id), teacherId: teacherId },
      { 
        $set: { 
          isPublic: !questionSet.isPublic,
          updatedAt: new Date()
        } 
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không thể cập nhật trạng thái' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      message: 'Cập nhật trạng thái thành công',
      isPublic: !questionSet.isPublic
    }, { status: 200 })

  } catch (error) {
    console.error('Error toggling public status:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi cập nhật trạng thái' },
      { status: 500 }
    )
  }
}
