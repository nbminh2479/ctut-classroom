import nodemailer from 'nodemailer'

export async function sendEnrollmentNotification(params: {
  classroomName: string;
  classroomId: string;
  existingUserEmails: string[];
  newUserEmails: string[];
}) {
  const { classroomName, classroomId, existingUserEmails, newUserEmails } = params;

  if (existingUserEmails.length === 0 && newUserEmails.length === 0) {
    return;
  }

  try {
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });

      let appUrl = process.env.NEXT_PUBLIC_APP_URL;
      if (!appUrl) {
        if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
          appUrl = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
        } else if (process.env.VERCEL_URL) {
          appUrl = `https://${process.env.VERCEL_URL}`;
        } else {
          appUrl = 'http://localhost:3000';
        }
      }
      
      const classLink = `${appUrl}/online-classroom?classroomId=${classroomId}`;

      // 1. Send to existing users
      if (existingUserEmails.length > 0) {
        const mailOptionsExisting = {
          from: `"CTUT Classroom" <${process.env.EMAIL_USER}>`,
          bcc: existingUserEmails.join(','),
          subject: `[Thông báo] Bạn đã được thêm vào lớp ${classroomName}`,
          html: `
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
              <div style="background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CTUT Classroom</h1>
                <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">Thông báo Nhập học</p>
              </div>
              <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb;">
                <p style="color: #1f2937; font-size: 16px;">Xin chào,</p>
                <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
                  Giảng viên vừa thêm bạn vào lớp học <strong>${classroomName}</strong> trên hệ thống CTUT Classroom.
                </p>
                <div style="text-align: center; margin: 30px 0 10px 0;">
                  <a href="${classLink}" 
                     style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 15px; display: inline-block;">
                    Vào lớp học ngay
                  </a>
                </div>
              </div>
            </div>
          `
        };
        await transporter.sendMail(mailOptionsExisting);
      }

      // 2. Send to new users
      if (newUserEmails.length > 0) {
        const mailOptionsNew = {
          from: `"CTUT Classroom" <${process.env.EMAIL_USER}>`,
          bcc: newUserEmails.join(','),
          subject: `[Chào mừng] Bạn đã được thêm vào lớp ${classroomName} & Tạo tài khoản`,
          html: `
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
              <div style="background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CTUT Classroom</h1>
                <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">Tài khoản mới & Nhập học</p>
              </div>
              <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb;">
                <p style="color: #1f2937; font-size: 16px;">Xin chào,</p>
                <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
                  Giảng viên vừa thêm bạn vào lớp học <strong>${classroomName}</strong> trên hệ thống CTUT Classroom.
                </p>
                <div style="background: #f3f4f6; border-left: 4px solid #10b981; border-radius: 4px; padding: 15px; margin: 20px 0;">
                  <p style="margin: 0 0 10px 0; color: #4b5563; font-size: 14px;">Vì bạn chưa có tài khoản, hệ thống đã tự động tạo cho bạn một tài khoản với mật khẩu mặc định:</p>
                  <table style="width: 100%; font-size: 14px; border-collapse: collapse; color: #4b5563;">
                    <tr>
                      <td style="padding: 4px 0; font-weight: bold; width: 140px;">Tài khoản (Email):</td>
                      <td style="padding: 4px 0;">Email nhận thư này</td>
                    </tr>
                    <tr>
                      <td style="padding: 4px 0; font-weight: bold;">Mật khẩu:</td>
                      <td style="padding: 4px 0; font-family: monospace; font-weight: bold; color: #b91c1c; font-size: 16px;">123456</td>
                    </tr>
                  </table>
                </div>
                <p style="color: #b91c1c; font-size: 14px; font-style: italic;">
                  * Vui lòng đăng nhập và thay đổi mật khẩu của bạn ngay sau khi truy cập!
                </p>
                <div style="text-align: center; margin: 30px 0 10px 0;">
                  <a href="${appUrl}" 
                     style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 15px; display: inline-block;">
                    Đăng nhập & Vào lớp học
                  </a>
                </div>
              </div>
            </div>
          `
        };
        await transporter.sendMail(mailOptionsNew);
      }

      console.log(`Sent enrollment emails: ${existingUserEmails.length} existing, ${newUserEmails.length} new.`);
    } else {
      console.log('Email credentials missing. Enrollment emails skipped.');
    }
  } catch (error) {
    console.error('Error sending enrollment notifications:', error);
  }
}
