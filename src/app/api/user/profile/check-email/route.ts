import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function POST(request: NextRequest) {
  try {
    const { email, currentUserId } = await request.json()

    if (!email) {
      return NextResponse.json(
        { message: 'Email là bắt buộc' },
        { status: 400 }
      )
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { message: 'Email không hợp lệ', exists: false },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const usersCollection = db.collection('user')

    // Kiểm tra email đã tồn tại chưa (loại trừ user hiện tại)
    const query: any = { email }
    if (currentUserId) {
      query._id = { $ne: new ObjectId(currentUserId) }
    }

    const existingUser = await usersCollection.findOne(query)
    
    return NextResponse.json({
      exists: !!existingUser,
      message: existingUser ? 'Email đã được sử dụng bởi tài khoản khác' : 'Email có thể sử dụng'
    })

  } catch (error) {
    console.error('Check email error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ', exists: false },
      { status: 500 }
    )
  }
}
