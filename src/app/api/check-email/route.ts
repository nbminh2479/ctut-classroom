import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json(
        { message: 'Email là bắt buộc' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const usersCollection = db.collection('user')
    
    // Kiểm tra email có tồn tại trong database không
    const existingUser = await usersCollection.findOne({ email })
    
    if (existingUser) {
      return NextResponse.json(
        { exists: true, message: 'Email đã được sử dụng để đăng ký tài khoản' },
        { status: 200 }
      )
    }

    return NextResponse.json(
      { exists: false, message: 'Email có thể sử dụng' },
      { status: 200 }
    )

  } catch (error) {
    console.error('Check email error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}
