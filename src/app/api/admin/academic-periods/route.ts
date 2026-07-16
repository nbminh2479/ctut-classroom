import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '../../../../lib/mongodb'
import { ObjectId } from 'mongodb'
import { validateAdminAccess } from '@/lib/auth'

// GET - Lấy danh sách tất cả năm học và học kỳ
export async function GET() {
  try {
    const db = await connectDB()
    const academicPeriodsCollection = db.collection('academicPeriods')
    
    const periods = await academicPeriodsCollection.find({}).sort({ academicYear: -1, semester: 1 }).toArray()
    
    return NextResponse.json({
      success: true,
      periods
    })
  } catch (error) {
    console.error('Error fetching academic periods:', error)
    return NextResponse.json(
      { message: 'Lỗi khi lấy danh sách năm học và học kỳ' },
      { status: 500 }
    )
  }
}

// POST - Tạo năm học và học kỳ mới
export async function POST(request: NextRequest) {
  try {
    const authResult = validateAdminAccess(request)
    if (!authResult.valid) {
      return NextResponse.json(
        { message: authResult.error },
        { status: authResult.status || 401 }
      )
    }

    const body = await request.json()
    const { academicYear, semester, isActive = true } = body

    if (!academicYear || !semester) {
      return NextResponse.json(
        { message: 'Năm học và học kỳ là bắt buộc' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const academicPeriodsCollection = db.collection('academicPeriods')

    // Kiểm tra xem đã tồn tại chưa
    const existing = await academicPeriodsCollection.findOne({
      academicYear,
      semester
    })

    if (existing) {
      return NextResponse.json(
        { message: 'Năm học và học kỳ này đã tồn tại' },
        { status: 400 }
      )
    }

    const newPeriod = {
      academicYear,
      semester,
      isActive,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    const result = await academicPeriodsCollection.insertOne(newPeriod)

    return NextResponse.json({
      success: true,
      message: 'Tạo năm học và học kỳ thành công',
      period: { _id: result.insertedId, ...newPeriod }
    })
  } catch (error) {
    console.error('Error creating academic period:', error)
    return NextResponse.json(
      { message: 'Lỗi khi tạo năm học và học kỳ' },
      { status: 500 }
    )
  }
}

// DELETE - Xóa năm học và học kỳ
export async function DELETE(request: NextRequest) {
  try {
    const authResult = validateAdminAccess(request)
    if (!authResult.valid) {
      return NextResponse.json(
        { message: authResult.error },
        { status: authResult.status || 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { message: 'ID là bắt buộc' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const academicPeriodsCollection = db.collection('academicPeriods')

    const result = await academicPeriodsCollection.deleteOne({ _id: new ObjectId(id) })

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy năm học và học kỳ' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Xóa năm học và học kỳ thành công'
    })
  } catch (error) {
    console.error('Error deleting academic period:', error)
    return NextResponse.json(
      { message: 'Lỗi khi xóa năm học và học kỳ' },
      { status: 500 }
    )
  }
}
