import { NextRequest, NextResponse } from 'next/server'
import { MongoClient, ObjectId } from 'mongodb'

const uri = process.env.MONGODB_URI!
const client = new MongoClient(uri)

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; studentId: string } }
) {
  try {
    await client.connect()
    const db = client.db('ctut_test')
    const classrooms = db.collection('classrooms')

    const result = await classrooms.updateOne(
      { _id: new ObjectId(params.id) },
      { 
        $pull: { students: params.studentId } as any,
        $set: { updatedAt: new Date().toISOString() }
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy lớp học' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Xóa học sinh khỏi lớp thành công'
    })
  } catch (error) {
    console.error('Error removing student:', error)
    return NextResponse.json(
      { success: false, message: 'Lỗi khi xóa học sinh' },
      { status: 500 }
    )
  } finally {
    await client.close()
  }
}
