import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { connectDB } from '@/lib/mongodb'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Kiểm tra authentication và role
    const authCookie = request.cookies.get('auth_user')
    if (!authCookie) {
      return NextResponse.json({ message: 'Unauthorized - No authentication' }, { status: 401 })
    }

    let currentUser
    try {
      currentUser = JSON.parse(authCookie.value)
    } catch (error) {
      return NextResponse.json({ message: 'Unauthorized - Invalid authentication' }, { status: 401 })
    }

    // Kiểm tra role phải là teacher
    if (currentUser.role !== 'teacher') {
      return NextResponse.json({ message: 'Forbidden - Teacher access only' }, { status: 403 })
    }

    const { id } = await params
    console.log('Restoring test with ID:', id)
    
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ message: 'Invalid test ID' }, { status: 400 })
    }

    const db = await connectDB()
    
    // Kiểm tra test có phải của giáo viên này không
    const test = await db.collection('test').findOne({ _id: new ObjectId(id) })
    
    if (!test) {
      return NextResponse.json({ message: 'Test not found' }, { status: 404 })
    }

    if (test.createdBy !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - You can only restore your own tests' }, { status: 403 })
    }
    
    // Khôi phục bài kiểm tra bị ẩn
    const result = await db.collection('test').updateOne(
      { _id: new ObjectId(id) },
      { 
        $unset: {
          isHidden: "",
          hiddenAt: ""
        },
        $set: {
          updatedAt: new Date()
        }
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({ message: 'Test not found' }, { status: 404 })
    }

    console.log('Test restored successfully')
    return NextResponse.json({ 
      message: 'Test restored successfully',
      type: 'restored'
    })
  } catch (error) {
    console.error('Error restoring test:', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}
