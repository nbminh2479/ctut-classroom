import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import bcrypt from 'bcryptjs'

export async function POST(request: NextRequest) {
  try {
    const { username, email, password, fullName, role, verificationCode } = await request.json()

    if (!username || !email || !password || !fullName || !role) {
      return NextResponse.json(
        { message: 'Tất cả các trường là bắt buộc' },
        { status: 400 }
      )
    }

    if (!verificationCode) {
      return NextResponse.json(
        { message: 'Mã xác thực là bắt buộc' },
        { status: 400 }
      )
    }

    if (!['teacher', 'student'].includes(role)) {
      return NextResponse.json(
        { message: 'Vai trò không hợp lệ' },
        { status: 400 }
      )
    }

    // Kiểm tra mã xác thực từ memory store
    const storedData = global.verificationCodes?.[email]
    
    if (!storedData) {
      return NextResponse.json(
        { message: 'Mã xác thực không tồn tại hoặc đã hết hạn. Vui lòng yêu cầu gửi lại mã.' },
        { status: 400 }
      )
    }

    // Kiểm tra thời gian hết hạn
    if (new Date() > storedData.expiresAt) {
      // Xóa mã đã hết hạn
      if (global.verificationCodes) {
        delete global.verificationCodes[email]
      }
      return NextResponse.json(
        { message: 'Mã xác thực đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.' },
        { status: 400 }
      )
    }

    // Kiểm tra mã có đúng không
    if (storedData.code !== verificationCode.toString()) {
      return NextResponse.json(
        { message: 'Mã xác thực không đúng. Vui lòng kiểm tra lại.' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const usersCollection = db.collection('user') // Sử dụng collection 'user' đã tạo

    // Tự động tạo indexes cho collection user nếu chưa có
    try {
      await usersCollection.createIndex({ email: 1 }, { unique: true })
      await usersCollection.createIndex({ username: 1 }, { unique: true })
      await usersCollection.createIndex({ role: 1 })
    } catch (error: unknown) {
      // Bỏ qua lỗi nếu indexes đã tồn tại
      const mongoError = error as { code?: number; message?: string }
      if (mongoError.code !== 85) {
        console.log('Warning: Could not create indexes:', mongoError.message)
      }
    }

    // Kiểm tra email và username đã tồn tại một lần nữa
    const existingUser = await usersCollection.findOne({ 
      $or: [{ email }, { username }]
    })
    
    if (existingUser) {
      if (existingUser.email === email) {
        return NextResponse.json(
          { message: 'Email đã tồn tại' },
          { status: 409 }
        )
      } else {
        return NextResponse.json(
          { message: 'Tên đăng nhập đã tồn tại' },
          { status: 409 }
        )
      }
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12)

    // Tạo user mới
    const newUser = {
      username,
      email,
      password: hashedPassword,
      fullName,
      role,
      avatar: null,

      isActive: true, // Thêm thuộc tính isActive

      createdAt: new Date(),
      updatedAt: new Date()
    }

    // Xóa mã xác thực sau khi đăng ký thành công
    if (global.verificationCodes) {
      delete global.verificationCodes[email]
    }

    const result = await usersCollection.insertOne(newUser)
    
    return NextResponse.json({
      message: 'Đăng ký thành công',
      userId: result.insertedId
    }, { status: 201 })

  } catch (error) {
    console.error('Register error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}
