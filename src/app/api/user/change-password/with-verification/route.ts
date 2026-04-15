import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import bcrypt from 'bcryptjs'
import nodemailer from 'nodemailer'

// Hàm gửi mã xác nhận email
function generateVerificationCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

function storeVerificationCode(email: string, code: string) {
  if (!global.verificationCodes) {
    global.verificationCodes = {}
  }
  
  global.verificationCodes[email] = {
    code,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 phút
    purpose: 'change_password'
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId, email, action, currentPassword } = await request.json()

    if (!userId || !email) {
      return NextResponse.json(
        { message: 'User ID và email là bắt buộc' },
        { status: 400 }
      )
    }

    if (action === 'send_verification') {
      if (!currentPassword) {
        return NextResponse.json(
          { message: 'Mật khẩu hiện tại là bắt buộc' },
          { status: 400 }
        )
      }

      // Kiểm tra user tồn tại và mật khẩu hiện tại trước khi gửi mã
      const db = await connectDB()
      const usersCollection = db.collection('user')
      
      const user = await usersCollection.findOne({ 
        _id: new ObjectId(userId),
        email: email
      })

      if (!user) {
        return NextResponse.json(
          { message: 'Thông tin user không hợp lệ' },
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

      // Tạo và lưu mã xác nhận
      const verificationCode = generateVerificationCode()
      storeVerificationCode(email, verificationCode)

      // Gửi email thực tế
      try {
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
          subject: 'Xác nhận đổi mật khẩu - CTUT classroom',
          html: `
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 28px;">CTUT classroom</h1>
                <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">Xác nhận đổi mật khẩu</p>
              </div>
              
              <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                <h2 style="color: #333; margin: 0 0 20px 0;">Yêu cầu đổi mật khẩu</h2>
                
                <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0;">
                  Bạn đã yêu cầu đổi mật khẩu cho tài khoản của mình. Để xác nhận thay đổi này, vui lòng sử dụng mã xác thực bên dưới:
                </p>
                
                <div style="background: #f8f9fa; border: 2px dashed #667eea; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0;">
                  <h3 style="color: #333; margin: 0 0 10px 0;">Mã xác thực của bạn:</h3>
                  <div style="font-size: 32px; font-weight: bold; color: #667eea; letter-spacing: 5px; font-family: 'Courier New', monospace;">
                    ${verificationCode}
                  </div>
                </div>
                
                <div style="background: #ffe6e6; border: 1px solid #ff9999; border-radius: 6px; padding: 15px; margin: 20px 0;">
                  <p style="margin: 0; color: #cc0000; font-size: 14px;">
                    🔒 <strong>Bảo mật quan trọng:</strong>
                    <br>• Mã xác thực này có hiệu lực trong <strong>10 phút</strong>
                    <br>• Không chia sẻ mã này với bất kỳ ai
                    <br>• Nếu bạn không yêu cầu đổi mật khẩu, vui lòng bỏ qua email này
                    <br>• Liên hệ ngay với chúng tôi nếu bạn nghi ngờ tài khoản bị xâm phạm
                  </p>
                </div>
              </div>
            </div>
          `
        }

        await transporter.sendMail(mailOptions)
      } catch (emailError) {
        console.error('Email sending error:', emailError)
        return NextResponse.json({
          message: 'Đã tạo mã xác nhận nhưng không thể gửi email. Vui lòng thử lại.',
          success: false
        }, { status: 500 })
      }

      return NextResponse.json({
        message: 'Mã xác nhận đã được gửi đến email của bạn',
        success: true
      })
    }

    return NextResponse.json(
      { message: 'Action không hợp lệ' },
      { status: 400 }
    )

  } catch (error) {
    console.error('Change password verification error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId, email, currentPassword, newPassword, verificationCode } = await request.json()

    if (!userId || !email || !currentPassword || !newPassword || !verificationCode) {
      return NextResponse.json(
        { message: 'Tất cả các trường là bắt buộc' },
        { status: 400 }
      )
    }

    // Kiểm tra mã xác nhận
    const storedData = global.verificationCodes?.[email]
    
    if (!storedData || storedData.purpose !== 'change_password') {
      return NextResponse.json(
        { message: 'Mã xác nhận không tồn tại hoặc đã hết hạn' },
        { status: 400 }
      )
    }

    if (new Date() > storedData.expiresAt) {
      if (global.verificationCodes) {
        delete global.verificationCodes[email]
      }
      return NextResponse.json(
        { message: 'Mã xác nhận đã hết hạn' },
        { status: 400 }
      )
    }

    if (storedData.code !== verificationCode.toString()) {
      return NextResponse.json(
        { message: 'Mã xác nhận không đúng' },
        { status: 400 }
      )
    }

    // Validate password
    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: 'Mật khẩu mới phải có ít nhất 6 ký tự' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const usersCollection = db.collection('user')

    // Kiểm tra user và mật khẩu hiện tại
    const user = await usersCollection.findOne({ 
      _id: new ObjectId(userId),
      email: email
    })

    if (!user) {
      return NextResponse.json(
        { message: 'Thông tin user không hợp lệ' },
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

    // Hash mật khẩu mới
    const hashedNewPassword = await bcrypt.hash(newPassword, 10)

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

    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không thể cập nhật mật khẩu' },
        { status: 500 }
      )
    }

    // Xóa mã xác nhận sau khi sử dụng
    if (global.verificationCodes) {
      delete global.verificationCodes[email]
    }

    return NextResponse.json({
      message: 'Đổi mật khẩu thành công',
      success: true
    })

  } catch (error) {
    console.error('Change password error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}
