'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { MdPeople, MdSearch, MdAdd, MdVisibility, MdLock, MdLockOpen, MdSchool, MdPerson } from 'react-icons/md'
import { useMediaQuery } from '@mui/material'
import UserDetailModal from '@/app/components/admin/userDetailModal'
import Link from 'next/link'

interface User {
  _id: string
  id: string
  username: string
  email: string
  fullName: string
  role: 'teacher' | 'student' | 'admin'
  createdAt: string
  updatedAt?: string
  isActive: boolean
  hadIsActiveField?: boolean // Flag để biết user có thuộc tính isActive ban đầu không
}

export default function AccountManagementPage() {
  const { user } = useAuth()
  const isMobile = useMediaQuery('(max-width: 768px)')
  const [users, setUsers] = useState<User[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | 'teacher' | 'student'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [loading, setLoading] = useState(true)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const [usersPerPage] = useState(10)
  const [totalUsers, setTotalUsers] = useState(0)

  // Fetch users từ API
  const fetchUsers = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (roleFilter !== 'all') params.append('role', roleFilter)
      if (statusFilter !== 'all') params.append('status', statusFilter)
      if (searchTerm.trim()) params.append('search', searchTerm.trim())

      const url = `/api/admin/users?${params.toString()}`
     

      const response = await fetch(url)
      const data = await response.json()

     

      if (data.success) {
        setUsers(data.users)
       
      } else {
        console.error('Failed to fetch users:', data.error)
        console.error('Error details:', data.details)
        alert('Lỗi khi tải danh sách tài khoản: ' + (data.details || data.error))
      }
    } catch (error) {
      console.error('Error fetching users:', error)
      alert('Có lỗi xảy ra khi kết nối API')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [roleFilter, statusFilter])

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers()
    }, 500)

    return () => clearTimeout(timer)
  }, [searchTerm])

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.username.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  // Pagination logic
  const totalPages = Math.ceil(filteredUsers.length / usersPerPage)
  const startIndex = (currentPage - 1) * usersPerPage
  const endIndex = startIndex + usersPerPage
  const currentUsers = filteredUsers.slice(startIndex, endIndex)

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, roleFilter, statusFilter])

  const getRoleDisplay = (role: string) => {
    switch (role) {
      case 'teacher': return 'Giáo viên'
      case 'student': return 'Học sinh'
      case 'admin': return 'Quản trị viên'
      default: return role
    }
  }

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'teacher': return 'bg-blue-100 text-blue-800'
      case 'student': return 'bg-green-100 text-green-800'
      case 'admin': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  // Helper function để đảm bảo isActive được xử lý đúng
  const getUserStatus = (user: User) => {
    // Nếu isActive là true thì kích hoạt, ngược lại (false hoặc undefined) thì tạm khóa
    return user.isActive === true
  }

  // *** EARLY RETURN MOVED AFTER ALL HOOKS TO FIX HOOK ORDER ISSUE ***
  // Kiểm tra quyền admin
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Truy cập bị từ chối</h1>
          <p className="text-gray-600">Bạn không có quyền truy cập trang này.</p>
        </div>
      </div>
    )
  }

  const handleToggleActive = async (userId: string) => {
    const user = users.find(u => u._id === userId)
    if (!user) return

    // Sử dụng getUserStatus để đảm bảo trạng thái đúng
    const currentStatus = getUserStatus(user)
    const newStatus = !currentStatus
    
    // Tạo thông báo xác nhận dựa trên hành động
    const actionText = newStatus ? 'kích hoạt' : 'khóa'
    const confirmMessage = newStatus 
      ? `Bạn có chắc chắn muốn kích hoạt lại tài khoản của "${user.fullName}"?\n\nTài khoản sẽ chuyển sang trạng thái hoạt động.`
      : `Bạn có chắc chắn muốn khóa tài khoản của "${user.fullName}"?\n\nTài khoản sẽ chuyển sang trạng thái tạm khóa và người dùng sẽ không thể đăng nhập.`
    
    // Hiển thị thông báo xác nhận
    const confirmed = window.confirm(confirmMessage)
    if (!confirmed) {
      return // Hủy bỏ nếu người dùng không xác nhận
    }
    
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isActive: newStatus }),
      })

      const data = await response.json()
      if (data.success) {
        // Cập nhật state với trạng thái mới
        setUsers(prev => prev.map(user => 
          user._id === userId ? { ...user, isActive: newStatus } : user
        ))
        
        // Hiển thị thông báo thành công
        const successMessage = newStatus 
          ? `Tài khoản "${user.fullName}" đã được kích hoạt thành công!`
          : `Tài khoản "${user.fullName}" đã bị khóa thành công!`
        alert(successMessage)
        
        // Refresh lại danh sách để đảm bảo dữ liệu đồng bộ
        fetchUsers()
      } else {
        alert(`Có lỗi xảy ra khi ${actionText} tài khoản: ` + data.error)
      }
    } catch (error) {
      console.error(`Error ${actionText} user:`, error)
      alert(`Có lỗi xảy ra khi ${actionText} tài khoản. Vui lòng thử lại.`)
    }
  }

  const handleViewDetail = (user: User) => {
    setSelectedUser(user)
    setShowDetailModal(true)
  }

  if (loading) {
    return (
      <div className="h-screen flex">
        <main className={isMobile 
          ? 'flex-grow bg-gray-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
          : 'flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
        }>
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-gray-600">Đang tải dữ liệu...</p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="h-screen flex">
      <main className={isMobile 
        ? 'flex-grow bg-gray-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
        : 'flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
      }>
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <MdPeople className="text-blue-600" size={32} />
            <h1 className="text-2xl font-semibold">Quản lý tài khoản</h1>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg p-4 mb-6 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <div className="relative">
                <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Tìm kiếm theo tên, email, username..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            
            <div>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | 'teacher' | 'student')}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">Tất cả vai trò</option>
                <option value="teacher">Giáo viên</option>
                <option value="student">Học sinh</option>
              </select>
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="active">Hoạt động</option>
                <option value="inactive">Tạm khóa</option>
              </select>
            </div>

            <div className="text-sm text-gray-600 flex items-center">
              Tổng: {filteredUsers.length} tài khoản
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
            <div className="text-2xl font-bold text-blue-600">
              {users.filter(u => u.role === 'teacher').length}
            </div>
            <div className="text-blue-700 text-sm">Giáo viên</div>
          </div>
          <div className="bg-green-50 rounded-lg p-4 border border-green-200">
            <div className="text-2xl font-bold text-green-600">
              {users.filter(u => u.role === 'student').length}
            </div>
            <div className="text-green-700 text-sm">Học sinh</div>
          </div>
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
            <div className="text-2xl font-bold text-gray-600">
              {users.filter(u => u.isActive).length}
            </div>
            <div className="text-gray-700 text-sm">Tài khoản hoạt động</div>
          </div>
        </div>
        <br />
        
        {/* Users Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Người dùng
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Vai trò
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ngày tạo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Trạng thái
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Hành động
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                          {user.role === 'teacher' ? (
                            <MdSchool size={20} className="text-white" />
                          ) : (
                            <MdPerson size={20} className="text-white" />
                          )}
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">{user.fullName}</div>
                          <div className="text-sm text-gray-500">{user.email}</div>
                          <div className="text-xs text-gray-400">@{user.username}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getRoleColor(user.role)}`}>
                        {getRoleDisplay(user.role)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(user.createdAt).toLocaleDateString('vi-VN')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        getUserStatus(user)
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {getUserStatus(user) ? 'Hoạt động' : 'Tạm khóa'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleViewDetail(user)}
                          className="text-blue-600 hover:text-blue-900 p-1 rounded hover:bg-blue-50"
                          title="Xem chi tiết"
                        >
                          <MdVisibility size={16} />
                        </button>
                        <button
                          onClick={() => handleToggleActive(user._id)}
                          className={`p-1 rounded ${
                            getUserStatus(user)
                              ? 'text-red-600 hover:text-red-900 hover:bg-red-50' 
                              : 'text-green-600 hover:text-green-900 hover:bg-green-50'
                          }`}
                          title={getUserStatus(user) ? 'Khóa tài khoản' : 'Kích hoạt tài khoản'}
                        >
                          {getUserStatus(user) ? <MdLock size={16} /> : <MdLockOpen size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredUsers.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <MdPeople size={48} className="mx-auto mb-4 text-gray-300" />
              <p>Không tìm thấy tài khoản nào</p>
              <p className="text-sm mt-2">Thử thay đổi bộ lọc tìm kiếm</p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6 mt-4 rounded-lg shadow-sm">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Trước
              </button>
              <span className="text-sm text-gray-700 flex items-center">
                Trang {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Sau
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Hiển thị{' '}
                  <span className="font-medium">{startIndex + 1}</span>
                  {' '}đến{' '}
                  <span className="font-medium">{Math.min(endIndex, filteredUsers.length)}</span>
                  {' '}trong{' '}
                  <span className="font-medium">{filteredUsers.length}</span>
                  {' '}kết quả
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    ‹
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(page => 
                      page === 1 || 
                      page === totalPages || 
                      (page >= currentPage - 2 && page <= currentPage + 2)
                    )
                    .map((page, idx, arr) => (
                      <React.Fragment key={page}>
                        {idx > 0 && arr[idx - 1] !== page - 1 && (
                          <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                            ...
                          </span>
                        )}
                        <button
                          onClick={() => setCurrentPage(page)}
                          className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                            currentPage === page
                              ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                              : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                          }`}
                        >
                          {page}
                        </button>
                      </React.Fragment>
                    ))}
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    ›
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* User Detail Modal */}
      <UserDetailModal
        user={selectedUser}
        isOpen={showDetailModal}
        onClose={() => {
          setShowDetailModal(false)
          setSelectedUser(null)
        }}
      />
    </div>
  )
}
