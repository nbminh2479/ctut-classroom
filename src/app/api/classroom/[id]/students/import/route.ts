import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import * as XLSX from 'xlsx'
import { connectDB } from '@/lib/mongodb'
import bcrypt from 'bcryptjs'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy file' },
        { status: 400 }
      )
    }

    // Read Excel file
    const buffer = Buffer.from(await file.arrayBuffer())
    const workbook = XLSX.read(buffer, { type: 'buffer' })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const data = XLSX.utils.sheet_to_json(worksheet) as Array<any>

    if (data.length === 0) {
      return NextResponse.json(
        { success: false, message: 'File Excel không có dữ liệu' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const users = db.collection('user')
    const classrooms = db.collection('classrooms')

    // Check if classroom exists
    const classroom = await classrooms.findOne({ _id: new ObjectId(id) })
    if (!classroom) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy lớp học' },
        { status: 404 }
      )
    }

    let added = 0
    let skipped = 0
    let errors = 0
    let newlyCreated = 0
    
    const existingUserEmails: string[] = []
    const newUserEmails: string[] = []

    // Mật khẩu mặc định đã mã hóa
    const defaultPasswordHash = await bcrypt.hash('123456', 10)

    // Process each row
    for (const row of data) {
      // Tìm key linh hoạt không phân biệt hoa thường
      const keys = Object.keys(row)
      const emailKey = keys.find(k => k.toLowerCase().trim() === 'email' || k.toLowerCase().trim() === 'e-mail')
      const nameKey = keys.find(k => ['tên', 'họ tên', 'name', 'fullname', 'họ và tên'].includes(k.toLowerCase().trim()))
      const mssvKey = keys.find(k => ['mssv', 'mã số sinh viên', 'student id', 'id', 'mã sv', 'masv'].includes(k.toLowerCase().trim()))
      const classKey = keys.find(k => ['lớp', 'class', 'classroom'].includes(k.toLowerCase().trim()))

      const email = emailKey ? String(row[emailKey]).trim() : null

      if (!email || email === 'undefined' || email === '') {
        errors++
        continue
      }

      const nameVal = nameKey ? String(row[nameKey]).trim() : ''
      const mssvVal = mssvKey ? String(row[mssvKey]).trim() : ''
      const classVal = classKey ? String(row[classKey]).trim() : ''

      // Find user by email
      let user = await users.findOne({ email })
      let isNewUser = false

      if (!user) {
        // Tự động tạo sinh viên mới
        const newUser = {
          username: email.split('@')[0] + Math.floor(Math.random() * 1000), // Ensure unique
          email: email,
          password: defaultPasswordHash,
          fullName: nameVal || mssvVal || email.split('@')[0],
          role: 'student',
          studentId: mssvVal || '',
          class: classVal || '',
          createdAt: new Date().toISOString(),
          isVerified: true
        }
        const insertResult = await users.insertOne(newUser)
        user = { _id: insertResult.insertedId, ...newUser }
        newlyCreated++
        isNewUser = true
      }

      // Check if student already in classroom (classroom.students is an array of strings or ObjectIds)
      const studentIdStr = user._id.toString()
      const existingStudent = classroom.students?.some(
        (s: any) => typeof s === 'string' ? s === studentIdStr : (s.studentId === studentIdStr || s._id?.toString() === studentIdStr)
      )

      if (existingStudent) {
        skipped++
        continue
      }

      // Add student to classroom (as string ID, matching other API routes)
      await classrooms.updateOne(
        { _id: new ObjectId(id) },
        {
          $addToSet: { students: studentIdStr },
          $set: { updatedAt: new Date().toISOString() }
        }
      )

      // Update classroom object in memory so subsequent checks for duplicates within the same batch work
      if (!classroom.students) classroom.students = []
      classroom.students.push(studentIdStr)
      
      // Add email to appropriate notification list
      if (isNewUser) {
        newUserEmails.push(email)
      } else {
        existingUserEmails.push(email)
      }

      added++
    }

    // Gửi email thông báo (chạy ngầm không đợi để tránh timeout)
    if (added > 0) {
      import('@/lib/enrollmentNotification').then(({ sendEnrollmentNotification }) => {
        sendEnrollmentNotification({
          classroomName: classroom.name || classroom.className || 'Lớp học',
          classroomId: id,
          existingUserEmails,
          newUserEmails
        })
      }).catch(err => console.error('Failed to send enrollment emails:', err))
    }

    return NextResponse.json({
      success: true,
      message: `Import thành công ${added} sinh viên (Đã tự động tạo tài khoản cho ${newlyCreated} sinh viên mới).`,
      added,
      skipped,
      errors,
      newlyCreated
    })
  } catch (error) {
    console.error('Error importing students:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi import sinh viên' },
      { status: 500 }
    )
  }
}
