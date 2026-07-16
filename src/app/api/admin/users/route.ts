import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { validateAdminAccess } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
   
    const authResult = validateAdminAccess(request)
    if (!authResult.valid) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status || 401 }
      )
    }

    const db = await connectDB()
   
    
    // Lấy tham số query
    const { searchParams } = new URL(request.url)
    const role = searchParams.get('role') // all, teacher, student
    const status = searchParams.get('status') // all, active, inactive
    const search = searchParams.get('search') // tìm kiếm theo tên, email, username
    
   
    
    // Tạo filter query
    const filter: any = {}
    
    // Lọc theo role (loại trừ admin)
    if (role && role !== 'all') {
      filter.role = role
    } else {
      filter.role = { $ne: 'admin' } // Không hiển thị admin
    }
    
    // Lọc theo trạng thái
    if (status && status !== 'all') {
      if (status === 'active') {
        // Chỉ lấy user có isActive = true
        filter.isActive = true
      } else if (status === 'inactive') {
        // Lấy user có isActive = false hoặc không có thuộc tính isActive
        filter.$or = [
          { isActive: false },
          { isActive: { $exists: false } },
          { isActive: null }
        ]
      }
    }
    
    // Xử lý trường hợp có cả search và status filter
    if (search && search.trim() && status !== 'all') {
      const searchRegex = new RegExp(search.trim(), 'i')
      const searchConditions = [
        { fullName: searchRegex },
        { email: searchRegex },
        { username: searchRegex }
      ]
      
      // Kết hợp search với status filter
      if (status === 'active') {
        filter.$and = [
          { isActive: true },
          { $or: searchConditions }
        ]
      } else if (status === 'inactive') {
        filter.$and = [
          { 
            $or: [
              { isActive: false },
              { isActive: { $exists: false } },
              { isActive: null }
            ]
          },
          { $or: searchConditions }
        ]
      }
      
      // Xóa filter.$or cũ để tránh conflict
      delete filter.$or
    } else if (search && search.trim()) {
      // Chỉ có search, không có status filter
      const searchRegex = new RegExp(search.trim(), 'i')
      filter.$or = [
        { fullName: searchRegex },
        { email: searchRegex },
        { username: searchRegex }
      ]
    }
    
   
    
    // Lấy danh sách users từ database
    const users = await db.collection('user')
      .find(filter, {
        projection: {
          password: 0 // Không trả về password
        }
      })
      .sort({ createdAt: -1 }) // Sắp xếp theo ngày tạo mới nhất
      .toArray()
    
    
    
    // Chuyển đổi ObjectId thành string và xử lý isActive
    const formattedUsers = users.map((user: any) => ({
      ...user,
      _id: user._id.toString(),
      id: user._id.toString(),
      // Đảm bảo isActive luôn có giá trị boolean
      // Nếu isActive là true thì kích hoạt, ngược lại (false, null hoặc không tồn tại) thì tạm khóa
      isActive: user.isActive === true,
      // Thêm flag để biết user có thuộc tính isActive ban đầu không
      hadIsActiveField: 'isActive' in user && user.isActive !== null && user.isActive !== undefined
    }))
    
   
    
    return NextResponse.json({
      success: true,
      users: formattedUsers,
      total: formattedUsers.length
    })
    
  } catch (error) {
    console.error('Error fetching users:', error)
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to fetch users', 
        details: error instanceof Error ? error.message : String(error) 
      },
      { status: 500 }
    )
  }
}
