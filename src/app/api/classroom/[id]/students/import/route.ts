import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'
import * as XLSX from 'xlsx'

const uri = process.env.MONGODB_URI!
const client = new MongoClient(uri)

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
    const data = XLSX.utils.sheet_to_json(worksheet) as Array<{
      STT?: number
      Tên?: string
      MSSV?: string
      Lớp?: string
      Email?: string
    }>

    if (data.length === 0) {
      return NextResponse.json(
        { success: false, message: 'File Excel không có dữ liệu' },
        { status: 400 }
      )
    }

    await client.connect()
    const db = client.db('CTUT-TEST')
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

    // Process each row
    for (const row of data) {
      const email = row.Email?.trim()

      if (!email) {
        errors++
        continue
      }

      // Find user by email
      const user = await users.findOne({ email, role: 'student' })
      
      if (!user) {
        errors++
        continue
      }

      // Check if student already in classroom
      const existingStudent = classroom.students?.find(
        (s: any) => s.studentId === user._id.toString()
      )

      if (existingStudent) {
        skipped++
        continue
      }

      // Add student to classroom
      await classrooms.updateOne(
        { _id: new ObjectId(id) },
        {
          $push: {
            students: {
              studentId: user._id.toString(),
              studentName: user.fullName || user.username,
              email: user.email,
              joinedAt: new Date().toISOString(),
              isActive: true
            }
          } as any
        }
      )

      added++
    }

    return NextResponse.json({
      success: true,
      message: `Import thành công ${added} học sinh`,
      added,
      skipped,
      errors
    })
  } catch (error) {
    console.error('Error importing students:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi import học sinh' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}
