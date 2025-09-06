import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import { connectDB } from '@/lib/mongodb'

// Memory store để lưu tạm thời verification codes
declare global {
  var verificationCodes: { [email: string]: { code: string; expiresAt: Date; purpose?: string } } | undefined
}

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json(
        { message: 'Email là bắt buộc' },
        { status: 400 }
      )
    }

    // Kiểm tra email có tồn tại trong database không
    const db = await connectDB()
    const usersCollection = db.collection('user')
    
    const existingUser = await usersCollection.findOne({ email })
    if (existingUser) {
      return NextResponse.json(
        { message: 'Email đã được sử dụng để đăng ký tài khoản' },
        { status: 409 }
      )
    }

    // Tạo mã xác thực 6 số ngẫu nhiên
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString()

    // Lưu mã xác thực vào memory store
    global.verificationCodes = global.verificationCodes || {}
    global.verificationCodes[email] = {
      code: verificationCode,
      expiresAt: new Date(Date.now() + 1 * 60 * 1000) // Hết hạn sau 1 phút
    }

    // Cấu hình email transporter với Gmail SMTP
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    })

    // Template email xác thực
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Mã xác thực tài khoản CTUT Test',
      html: `
        <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px;">CTUT Test System</h1>
            <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">Xác thực tài khoản của bạn</p>
          </div>
          
          <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
            <h2 style="color: #333; margin: 0 0 20px 0;">Chào bạn!</h2>
            
            <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0;">
              Cảm ơn bạn đã đăng ký tài khoản tại CTUT Test System. Để hoàn tất quá trình đăng ký, vui lòng sử dụng mã xác thực bên dưới:
            </p>
            
            <div style="background: #f8f9fa; border: 2px dashed #667eea; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0;">
              <h3 style="color: #333; margin: 0 0 10px 0;">Mã xác thực của bạn:</h3>
              <div style="font-size: 32px; font-weight: bold; color: #667eea; letter-spacing: 5px; font-family: 'Courier New', monospace;">
                ${verificationCode}
              </div>
            </div>
            
            <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 6px; padding: 15px; margin: 20px 0;">
              <p style="margin: 0; color: #856404; font-size: 14px;">
                ⚠️ <strong>Lưu ý quan trọng:</strong>
                <br>• Mã xác thực này có hiệu lực trong <strong>1 phút</strong>
                <br>• Không chia sẻ mã này với bất kỳ ai
                <br>• Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email
              </p>
            </div>
            
            <p style="color: #666; line-height: 1.6; margin: 20px 0 0 0;">
              Nếu bạn gặp khó khăn, vui lòng liên hệ với chúng tôi để được hỗ trợ.
            </p>
            
            <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
            
            <p style="color: #999; font-size: 12px; text-align: center; margin: 0;">
              © 2025 CTUT Test System. Đây là email tự động, vui lòng không trả lời.
            </p>
          </div>
        </div>
      `
    }

    // Gửi email
    try {
      await transporter.sendMail(mailOptions)
      
      return NextResponse.json({
        message: 'Mã xác thực đã được gửi đến email của bạn',
        success: true
      })
    } catch (emailError) {
      console.error('Email sending error:', emailError)
      
      return NextResponse.json(
        { message: 'Không thể gửi email xác thực. Vui lòng kiểm tra lại email và thử lại sau.' },
        { status: 500 }
      )
    }

  } catch (error) {
    console.error('Send verification error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}
