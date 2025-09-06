import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { connectDB } from '@/lib/mongodb'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    console.log('Restoring test with ID:', id)
    
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ message: 'Invalid test ID' }, { status: 400 })
    }

    const db = await connectDB()
    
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
