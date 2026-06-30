import nodemailer from 'nodemailer'
import { connectDB } from './mongodb'
import { ObjectId } from 'mongodb'

export async function sendExamNotification(params: {
  testId: string;
  title: string;
  duration: number;
  password?: string;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  assignedClassId: string | ObjectId | null;
  createdBy: string;
}) {
  const { testId, title, duration, password, startDate, endDate, assignedClassId, createdBy } = params;

  if (!assignedClassId || assignedClassId.toString().trim() === '') {
    console.log('No assignedClassId provided. Skipping notification.');
    return;
  }

  try {
    const db = await connectDB();
    const classIdObj = typeof assignedClassId === 'string' ? new ObjectId(assignedClassId) : assignedClassId;

    const classroom = await db.collection('classrooms').findOne({ _id: classIdObj });
    if (!classroom) {
      console.error('Classroom not found for notification:', classIdObj.toString());
      return;
    }

    // 1. Create classroom announcement
    const announcementTitle = `[LỊCH THI] ${title}`;
    const startText = startDate ? new Date(startDate).toLocaleString('vi-VN') : 'Ngay lập tức';
    const endText = endDate ? new Date(endDate).toLocaleString('vi-VN') : 'Không giới hạn';

    const announcementContent = `Bài kiểm tra "${title}" đã được lên lịch cho lớp học này.
- Thời gian làm bài: ${duration} phút
- Thời gian bắt đầu: ${startText}
- Thời gian kết thúc: ${endText}
- Mật khẩu truy cập: ${password || 'Không yêu cầu'}

Vui lòng chuẩn bị và làm bài thi đúng giờ tại trang Lịch thi hoặc Lớp học của tôi.`;

    const newAnnouncement = {
      classroomId: classIdObj.toString(),
      title: announcementTitle,
      content: announcementContent,
      priority: 'high',
      createdBy,
      createdAt: new Date().toISOString(),
      isPublished: true,
      type: 'exam',
      testId: testId.toString()
    };

    await db.collection('announcements').insertOne(newAnnouncement);
    console.log(' Created exam announcement for classroom:', classIdObj.toString());

    // 2. Fetch student emails
    const studentIds = classroom.students || [];
    if (studentIds.length === 0) {
      console.log('No students enrolled in this classroom. Skipping email dispatch.');
      return;
    }

    const validStudentObjectIds = studentIds
      .map((s: any) => {
        try {
          return new ObjectId(typeof s === 'string' ? s : (s.studentId || s._id?.toString() || s))
        } catch (e) {
          return null
        }
      })
      .filter(Boolean);

    const users = await db.collection('user')
      .find({ _id: { $in: validStudentObjectIds } })
      .project({ email: 1, fullName: 1 })
      .toArray();

    const emails = users.map((u: any) => u.email).filter(Boolean);
    if (emails.length === 0) {
      console.log('No student emails found. Skipping email dispatch.');
      return;
    }

    // 3. Send emails via nodemailer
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

      const mailOptions = {
        from: `"CTUT Classroom" <${process.env.EMAIL_USER}>`,
        bcc: emails.join(','), // Send as BCC to protect privacy
        subject: `[Thông báo lịch thi] Lớp ${classroom.name} - ${title}`,
        html: `
          <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
            <div style="background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
              <h1 style="color: white; margin: 0; font-size: 24px;">CTUT Classroom</h1>
              <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">Thông báo Lịch thi Mới</p>
            </div>
            <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
              <p style="color: #1f2937; font-size: 16px; line-height: 1.6;">
                Xin chào các bạn sinh viên lớp <strong>${classroom.name}</strong>,
              </p>
              <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
                Giảng viên đã lên lịch cho một bài kiểm tra mới trong lớp học của bạn:
              </p>
              <div style="background: #f3f4f6; border-left: 4px solid #3b82f6; border-radius: 4px; padding: 15px; margin: 20px 0;">
                <h3 style="margin: 0 0 10px 0; color: #1e3a8a;">${title}</h3>
                <table style="width: 100%; font-size: 14px; border-collapse: collapse; color: #4b5563;">
                  <tr>
                    <td style="padding: 4px 0; font-weight: bold; width: 140px;">Thời gian làm bài:</td>
                    <td style="padding: 4px 0;">${duration} phút</td>
                  </tr>
                  <tr>
                    <td style="padding: 4px 0; font-weight: bold;">Thời gian bắt đầu:</td>
                    <td style="padding: 4px 0;">${startText}</td>
                  </tr>
                  <tr>
                    <td style="padding: 4px 0; font-weight: bold;">Thời gian kết thúc:</td>
                    <td style="padding: 4px 0;">${endText}</td>
                  </tr>
                  <tr>
                    <td style="padding: 4px 0; font-weight: bold;">Mật khẩu truy cập:</td>
                    <td style="padding: 4px 0; font-family: monospace; font-weight: bold; color: #b91c1c;">${password || 'Không yêu cầu'}</td>
                  </tr>
                </table>
              </div>
              <p style="color: #4b5563; font-size: 14px; line-height: 1.6;">
                Vui lòng truy cập hệ thống để làm bài kiểm tra đúng giờ quy định.
              </p>
              <div style="text-align: center; margin: 30px 0 10px 0;">
                <a href="${appUrl}/online-classroom?classroomId=${classIdObj.toString()}" 
                   style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 15px; display: inline-block;">
                  Vào lớp học làm bài
                </a>
              </div>
            </div>
          </div>
        `
      };

      await transporter.sendMail(mailOptions);
      console.log(` Sent email notifications to ${emails.length} students for class ${classroom.name}`);
    } else {
      console.log(' Email transporter credentials not found in env. Notification emails skipped.');
    }
  } catch (error) {
    console.error('Error sending exam notifications:', error);
  }
}
