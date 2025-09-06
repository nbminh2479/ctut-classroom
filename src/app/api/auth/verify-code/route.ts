import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { email, code } = await request.json()

    if (!email || !code) {
      return NextResponse.json(
        { message: 'Email và mã xác thực là bắt buộc' },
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
    if (storedData.code !== code.toString()) {
      return NextResponse.json(
        { message: 'Mã xác thực không đúng. Vui lòng kiểm tra lại.' },
        { status: 400 }
      )
    }

    // Xóa mã sau khi xác thực thành công
    if (global.verificationCodes) {
      delete global.verificationCodes[email]
    }

    return NextResponse.json({
      message: 'Xác thực email thành công',
      success: true
    })

  } catch (error) {
    console.error('Verify code error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}
