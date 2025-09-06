import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import bcrypt from 'bcryptjs'

export async function PUT(request: NextRequest) {
  try {
    const { userId, currentPassword, newPassword } = await request.json()

    if (!userId || !currentPassword || !newPassword) {
      return NextResponse.json(
        { message: 'Tất cả các trường là bắt buộc' },
        { status: 400 }
      )
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: 'Mật khẩu mới phải có ít nhất 6 ký tự' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const usersCollection = db.collection('user')

    // Tìm user và kiểm tra mật khẩu hiện tại
    const user = await usersCollection.findOne({ _id: new ObjectId(userId) })
    
    if (!user) {
      return NextResponse.json(
        { message: 'Không tìm thấy user' },
        { status: 404 }
      )
    }

    // Kiểm tra mật khẩu hiện tại
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password)
    
    if (!isCurrentPasswordValid) {
      return NextResponse.json(
        { message: 'Mật khẩu hiện tại không đúng' },
        { status: 400 }
      )
    }

    const hashedNewPassword = await bcrypt.hash(newPassword, 12)

    // Cập nhật mật khẩu
    const updateResult = await usersCollection.updateOne(
      { _id: new ObjectId(userId) },
      { 
        $set: {
          password: hashedNewPassword,
          updatedAt: new Date()
        }
      }
    )

    if (updateResult.modifiedCount === 0) {
      return NextResponse.json(
        { message: 'Không thể cập nhật mật khẩu' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      message: 'Đổi mật khẩu thành công'
    })

  } catch (error) {
    console.error('Change password error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}
