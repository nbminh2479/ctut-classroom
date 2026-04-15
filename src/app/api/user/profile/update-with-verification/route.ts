import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import nodemailer from 'nodemailer'

// Hàm gửi mã xác nhận email (tạm thời sử dụng memory store)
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
    purpose: 'profile_update'
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId, fullName, email, currentEmail, action } = await request.json()

    if (!userId || !currentEmail) {
      return NextResponse.json(
        { message: 'User ID và email hiện tại là bắt buộc' },
        { status: 400 }
      )
    }

    // Kiểm tra action
    if (action === 'send_verification') {
      // Gửi mã xác nhận
      if (!email && !fullName) {
        return NextResponse.json(
          { message: 'Cần có thông tin để cập nhật' },
          { status: 400 }
        )
      }

      // Tạo mã xác nhận
      const verificationCode = generateVerificationCode()
      storeVerificationCode(currentEmail, verificationCode)

      // Gửi email thực tế
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
          }
        })

        const changesList = []
        if (fullName) changesList.push(`Tên: ${fullName}`)
        if (email) changesList.push(`Email: ${email}`)

        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: currentEmail,
          subject: 'Xác nhận cập nhật thông tin tài khoản - CTUT classroom',
          html: `
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 28px;">CTUT classroom</h1>
                <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">Xác nhận cập nhật thông tin</p>
              </div>
              
              <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                <h2 style="color: #333; margin: 0 0 20px 0;">Yêu cầu cập nhật thông tin</h2>
                
                <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0;">
                  Bạn đã yêu cầu cập nhật thông tin tài khoản với các thay đổi sau:
                </p>
                
                <div style="background: #f8f9fa; border-left: 4px solid #667eea; padding: 15px; margin: 20px 0;">
                  ${changesList.map(change => `<p style="margin: 5px 0; color: #333;">• ${change}</p>`).join('')}
                </div>
                
                <p style="color: #666; line-height: 1.6; margin: 20px 0;">
                  Để xác nhận những thay đổi này, vui lòng sử dụng mã xác thực bên dưới:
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
                    <br>• Mã xác thực này có hiệu lực trong <strong>10 phút</strong>
                    <br>• Không chia sẻ mã này với bất kỳ ai
                    <br>• Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email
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
    console.error('Profile update with verification error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId, fullName, email, currentEmail, verificationCode } = await request.json()

    if (!userId || !currentEmail || !verificationCode) {
      return NextResponse.json(
        { message: 'User ID, email hiện tại và mã xác nhận là bắt buộc' },
        { status: 400 }
      )
    }

    // Kiểm tra mã xác nhận
    const storedData = global.verificationCodes?.[currentEmail]
    
    if (!storedData || storedData.purpose !== 'profile_update') {
      return NextResponse.json(
        { message: 'Mã xác nhận không tồn tại hoặc đã hết hạn' },
        { status: 400 }
      )
    }

    if (new Date() > storedData.expiresAt) {
      if (global.verificationCodes) {
        delete global.verificationCodes[currentEmail]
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

    // Validate email nếu có thay đổi
    if (email && email !== currentEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email)) {
        return NextResponse.json(
          { message: 'Email không hợp lệ' },
          { status: 400 }
        )
      }
    }

    const db = await connectDB()
    const usersCollection = db.collection('user')

    // Kiểm tra email mới đã tồn tại chưa (nếu có thay đổi email)
    if (email && email !== currentEmail) {
      const existingUser = await usersCollection.findOne({ 
        $and: [
          { _id: { $ne: new ObjectId(userId) } },
          { email }
        ]
      })
      
      if (existingUser) {
        return NextResponse.json(
          { message: 'Email đã được sử dụng bởi tài khoản khác' },
          { status: 409 }
        )
      }
    }

    // Tạo object update
    const updateData: any = {
      updatedAt: new Date()
    }

    if (fullName) {
      updateData.fullName = fullName
    }

    if (email && email !== currentEmail) {
      updateData.email = email
    }

    // Cập nhật thông tin user
    const updateResult = await usersCollection.updateOne(
      { _id: new ObjectId(userId) },
      { $set: updateData }
    )

    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy user' },
        { status: 404 }
      )
    }

    // Xóa mã xác nhận sau khi sử dụng
    if (global.verificationCodes) {
      delete global.verificationCodes[currentEmail]
    }

    // Lấy thông tin user sau khi cập nhật
    const updatedUser = await usersCollection.findOne(
      { _id: new ObjectId(userId) },
      { projection: { password: 0 } }
    )

    return NextResponse.json({
      message: 'Cập nhật thông tin thành công',
      user: updatedUser
    })

  } catch (error) {
    console.error('Profile update error:', error)
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    )
  }
}
