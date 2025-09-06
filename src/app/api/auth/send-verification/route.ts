import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json(
        { message: 'Email là bắt buộc' },
        { status: 400 }
      )
    }

    // TODO: Implement email verification logic here
    // For now, return a placeholder response

    return NextResponse.json({
      message: 'Email xác thực đã được gửi',
      success: true
    })

  } catch (error) {
    console.error('Error sending verification email:', error)
    return NextResponse.json(
      { 
        message: 'Lỗi server nội bộ',
        error: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}