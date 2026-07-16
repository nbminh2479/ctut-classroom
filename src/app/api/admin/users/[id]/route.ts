import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { validateAdminAccess } from '@/lib/auth'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = validateAdminAccess(request)
    if (!authResult.valid) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status || 401 }
      )
    }

    const db = await connectDB()
    const { id } = await params
    const { isActive } = await request.json()
    
    console.log(`Updating user ${id} with isActive:`, isActive)
    
    // Validate ObjectId
    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid user ID' },
        { status: 400 }
      )
    }
    
    // Tìm user trước khi cập nhật để kiểm tra trạng thái hiện tại
    const existingUser = await db.collection('user').findOne({ _id: new ObjectId(id) })
    
    if (!existingUser) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      )
    }
    
    console.log('Existing user:', { 
      username: existingUser.username, 
      currentIsActive: existingUser.isActive,
      hasIsActiveField: 'isActive' in existingUser
    })
    
    // Cập nhật trạng thái tài khoản
    // Nếu user chưa có thuộc tính isActive, sẽ được bổ sung
    const updateData = { 
      isActive: Boolean(isActive),
      updatedAt: new Date()
    }
    
    // Nếu user chưa có thuộc tính isActive, thêm thông tin bổ sung
    if (!('isActive' in existingUser)) {
      console.log('User does not have isActive field, adding it...')
      updateData.isActive = Boolean(isActive)
    }
    
    const result = await db.collection('user').updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    )
    
    console.log('Update result:', result)
    
    if (result.matchedCount === 0) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      )
    }
    
    // Tạo thông báo phù hợp
    const actionMessage = isActive 
      ? 'Tài khoản đã được kích hoạt thành công' 
      : 'Tài khoản đã bị khóa thành công'
    
    const statusMessage = !('isActive' in existingUser) 
      ? ' (Đã bổ sung thuộc tính trạng thái tài khoản)'
      : ''
    
    return NextResponse.json({
      success: true,
      message: actionMessage + statusMessage,
      previousStatus: existingUser.isActive,
      newStatus: Boolean(isActive),
      hadIsActiveField: 'isActive' in existingUser
    })
    
  } catch (error) {
    console.error('Error updating user status:', error)
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to update user status',
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}
