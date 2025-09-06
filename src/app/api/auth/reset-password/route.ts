import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import bcrypt from 'bcryptjs'

export async function POST(request: NextRequest) {
  try {
    const { email, newPassword, verificationCode } = await request.json()

    if (!email || !newPassword || !verificationCode) {
      return NextResponse.json(
        { message: 'Tất cả các trường là bắt buộc' },
        { status: 400 }
      )
    }

    // Kiểm tra mã xác thực từ memory store
    const storedData = global.resetCodes?.[email]
    
    if (!storedData) {
      return NextResponse.json(
        { 
          message: 'Mã xác thực không tồn tại hoặc đã hết hạn. Vui lòng yêu cầu gửi lại mã.',
          code: 'INVALID_CODE'
        },
        { status: 400 }
      )
    }

    // Kiểm tra thời gian hết hạn
    if (new Date() > storedData.expiresAt) {
      // Xóa mã đã hết hạn
      if (global.resetCodes) {
        delete global.resetCodes[email]
      }
      return NextResponse.json(
        { 
          message: 'Mã xác thực đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.',
          code: 'INVALID_CODE'
        },
        { status: 400 }
      )
    }

    // Kiểm tra mã có đúng không
    if (storedData.code !== verificationCode.toString()) {
      return NextResponse.json(
        { 
          message: 'Mã xác thực không đúng. Vui lòng kiểm tra lại.',
          code: 'INVALID_CODE'
        },
        { status: 400 }
      )
    }

    // Kiểm tra mật khẩu mới
    if (newPassword.length < 8) {
      return NextResponse.json(
        { message: 'Mật khẩu phải có ít nhất 8 ký tự' },
        { status: 400 }
      )
    }

    // Kết nối database và cập nhật mật khẩu
    const db = await connectDB()
    const usersCollection = db.collection('user')

    // Kiểm tra user có tồn tại không
    const user = await usersCollection.findOne({ email })
    if (!user) {
      return NextResponse.json(
        { message: 'Tài khoản không tồn tại' },
        { status: 404 }
      )
    }

    // Hash mật khẩu mới
    const hashedPassword = await bcrypt.hash(newPassword, 12)

    // Cập nhật mật khẩu trong database
    const result = await usersCollection.updateOne(
      { email },
      { 
        $set: { 
          password: hashedPassword,
          updatedAt: new Date()
        }
      }
    )

    if (result.modifiedCount === 0) {
      return NextResponse.json(
        { message: 'Không thể cập nhật mật khẩu. Vui lòng thử lại.' },
        { status: 500 }
      )
    }

    // Xóa mã xác thực sau khi đặt lại thành công
    if (global.resetCodes) {
      delete global.resetCodes[email]
    }

    return NextResponse.json({
      message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.',
      success: true
    })

  } catch (error) {
    console.error('Reset password error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}
