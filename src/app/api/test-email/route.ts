import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json(
        { message: 'Email là bắt buộc' },
        { status: 400 }
      )
    }

    // Tạo mã test
    const testCode = '123456'

    // Cấu hình email transporter
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    })

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Test Email Verification - CTUT classroom',
      html: `
        <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px;">CTUT classroom</h1>
            <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">Test Email Verification</p>
          </div>
          
          <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
            <h2 style="color: #333; margin: 0 0 20px 0;">Email Test Thành Công! ✅</h2>
            
            <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0;">
              Chúc mừng! Hệ thống gửi email của CTUT classroom đã hoạt động bình thường. 
              Bạn sẽ nhận được các email xác nhận khi thực hiện:
            </p>
            
            <ul style="color: #666; line-height: 1.8; margin: 20px 0;">
              <li>Cập nhật thông tin profile</li>
              <li>Đổi mật khẩu</li>
              <li>Các hoạt động quan trọng khác</li>
            </ul>
            
            <div style="background: #f8f9fa; border: 2px dashed #667eea; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0;">
              <h3 style="color: #333; margin: 0 0 10px 0;">Mã test:</h3>
              <div style="font-size: 32px; font-weight: bold; color: #667eea; letter-spacing: 5px; font-family: 'Courier New', monospace;">
                ${testCode}
              </div>
            </div>
            
            <div style="background: #d4edda; border: 1px solid #c3e6cb; border-radius: 6px; padding: 15px; margin: 20px 0;">
              <p style="margin: 0; color: #155724; font-size: 14px;">
                ✅ <strong>Hệ thống email đã sẵn sàng!</strong>
                <br>Email verification cho profile update và change password đã được kích hoạt.
              </p>
            </div>
          </div>
        </div>
      `
    }

    await transporter.sendMail(mailOptions)

    return NextResponse.json({
      message: 'Email test đã được gửi thành công!',
      success: true
    })

  } catch (error) {
    console.error('Test email error:', error)
    return NextResponse.json(
      { 
        message: 'Không thể gửi email test: ' + (error instanceof Error ? error.message : String(error))
      },
      { status: 500 }
    )
  }
}
