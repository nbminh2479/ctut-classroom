import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function PUT(request: NextRequest) {
  try {
    const { userId, fullName, email, username } = await request.json()

    if (!userId || !fullName || !email || !username) {
      return NextResponse.json(
        { message: 'Tất cả các trường là bắt buộc' },
        { status: 400 }
      )
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { message: 'Email không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const usersCollection = db.collection('user')

    // Kiểm tra email và username đã tồn tại (trừ user hiện tại)
    const existingUser = await usersCollection.findOne({ 
      $and: [
        { _id: { $ne: new ObjectId(userId) } },
        { $or: [{ email }, { username }] }
      ]
    })
    
    if (existingUser) {
      if (existingUser.email === email) {
        return NextResponse.json(
          { message: 'Email đã được sử dụng bởi tài khoản khác' },
          { status: 409 }
        )
      } else {
        return NextResponse.json(
          { message: 'Tên đăng nhập đã được sử dụng bởi tài khoản khác' },
          { status: 409 }
        )
      }
    }

    // Cập nhật thông tin user
    const updateResult = await usersCollection.updateOne(
      { _id: new ObjectId(userId) },
      { 
        $set: {
          fullName,
          email,
          username,
          updatedAt: new Date()
        }
      }
    )

    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy user' },
        { status: 404 }
      )
    }

    // Lấy thông tin user sau khi cập nhật
    const updatedUser = await usersCollection.findOne(
      { _id: new ObjectId(userId) },
      { projection: { password: 0 } } // Không trả về password
    )

    return NextResponse.json({
      message: 'Cập nhật thông tin thành công',
      user: updatedUser
    })

  } catch (error) {
    console.error('Update profile error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { message: 'User ID là bắt buộc' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const usersCollection = db.collection('user')

    const user = await usersCollection.findOne(
      { _id: new ObjectId(userId) },
      { projection: { password: 0 } } // Không trả về password
    )

    if (!user) {
      return NextResponse.json(
        { message: 'Không tìm thấy user' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Lấy thông tin thành công',
      user
    })

  } catch (error) {
    console.error('Get profile error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}
