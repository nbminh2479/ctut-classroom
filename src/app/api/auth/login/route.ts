import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import bcrypt from 'bcryptjs';
import { setAuthSessionCookie } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const { emailOrUsername, password } = await request.json();

    if (!emailOrUsername || !password) {
      return NextResponse.json(
        { message: 'Email/Username và mật khẩu là bắt buộc' },
        { status: 400 }
      );
    }

    let db;
    try {
      db = await connectDB();
    } catch (dbError) {
      console.error('Database connection error in login route:', dbError);
      return NextResponse.json(
        { message: 'Lỗi kết nối cơ sở dữ liệu' },
        { status: 500 }
      );
    }
    
    if (!db) {
      return NextResponse.json(
        { message: 'Database connection is not configured' },
        { status: 500 }
      );
    }

    const usersCollection = db.collection('user');

    // Tìm user theo email hoặc username
    const user = await usersCollection.findOne({
      $or: [
        { email: emailOrUsername },
        { username: emailOrUsername }
      ]
    });

    if (!user) {
      return NextResponse.json(
        { message: 'Email/Username hoặc mật khẩu không đúng' },
        { status: 401 }
      );
    }

    // Kiểm tra mật khẩu
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json(
        { message: 'Email/Username hoặc mật khẩu không đúng' },
        { status: 401 }
      );
    }

    // Kiểm tra tài khoản có được kích hoạt không
    if (!user.isActive || user.isActive !== true) {
      return NextResponse.json(
        { 
          message: 'Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ với chúng tôi để biết thêm thông tin.',
          code: 'ACCOUNT_INACTIVE'
        },
        { status: 403 }
      );
    }


    // Trả về thông tin user (không bao gồm password)
    const userWithoutPassword = {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role
    };

    const response = NextResponse.json({
      message: 'Đăng nhập thành công',
      user: userWithoutPassword
    });
    setAuthSessionCookie(response, userWithoutPassword);

    return response;

  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { message: 'Lỗi server nội bộ' },
      { status: 500 }
    );
  }
}
