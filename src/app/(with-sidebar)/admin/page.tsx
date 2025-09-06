'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { MdDashboard, MdPeople, MdBook, MdExitToApp, MdAdminPanelSettings, MdAssignment, MdStorage } from 'react-icons/md'
import Link from 'next/link'
import LogoutModal from '@/app/components/auth/logoutModal'

interface AdminMenuItem {
  icon: React.ReactElement
  title: string
  description: string
  href?: string
  color: string
  component?: React.ReactElement
}

interface AdminStats {
  users: {
    teachers: number
    students: number
    total: number
  }
  content: {
    tests: number
    questionSets: number
  }
  activity: {
    totalAttempts: number
    activeTests: number
  }
}

export default function AdminDashboardPage() {
  const { user, logout } = useAuth()
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetch admin statistics
  const fetchStats = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await fetch('/api/admin/stats')
      
      if (!response.ok) {
        throw new Error('Failed to fetch statistics')
      }
      
      const data = await response.json()
      setStats(data)
    } catch (error) {
      console.error('Error fetching admin stats:', error)
      setError('Không thể tải thống kê hệ thống')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user && user.role === 'admin') {
      fetchStats()
    }
  }, [user])

  // Kiểm tra quyền admin
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Truy cập bị từ chối</h1>
          <p className="text-gray-600 mb-4">
            Bạn không có quyền truy cập trang admin. 
            Vui lòng đăng nhập với tài khoản administrator.
          </p>
          <div className="space-y-3">
            <Link 
              href="/login"
              className="block w-full bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 text-center"
            >
              Đăng nhập lại
            </Link>
            <Link 
              href="/"
              className="block w-full bg-gray-100 text-gray-600 px-4 py-2 rounded-lg hover:bg-gray-200 text-center"
            >
              Về trang chủ
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const adminMenuItems: AdminMenuItem[] = [
    {
      icon: <MdPeople size={24} />,
      title: 'Quản lý tài khoản',
      description: 'Quản lý tài khoản giáo viên và học sinh',
      href: '/admin/account-management',
      color: 'bg-blue-500'
    },
    {
      icon: <MdBook size={24} />,
      title: 'Ngân hàng câu hỏi',
      description: 'Quản lý tất cả bộ câu hỏi trong hệ thống',
      href: '/admin/question-bank',
      color: 'bg-green-500'
    }
  ]

  return (
    <div className='h-screen flex flex-row'>
      <main className='flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 md:mr-3 overflow-auto rounded-4xl shadow-lg'>
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <MdAdminPanelSettings className="text-red-600" size={32} />
              <div>
                <h1 className="text-2xl font-bold text-gray-800">
                  Admin Dashboard
                </h1>
                <p className="text-gray-600">Xin chào, {user.fullName}</p>
              </div>
            </div>
            <button
              onClick={() => setShowLogoutModal(true)}
              className="flex items-center gap-2 bg-red-100 text-red-700 px-4 py-2 rounded-lg hover:bg-red-200 transition"
            >
              <MdExitToApp size={16} />
              Đăng xuất
            </button>
          </div>
        </div>

        {/* Menu Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 mb-8">
          {adminMenuItems.map((item, index) => (
            <Link
              key={index}
              href={item.href!}
              className="block bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-200 overflow-hidden group"
            >
              <div className="p-6">
                <div className={`${item.color} w-12 h-12 rounded-lg flex items-center justify-center text-white mb-4 group-hover:scale-110 transition-transform`}>
                  {item.icon}
                </div>
                <h3 className="text-lg font-semibold text-gray-800 mb-2 group-hover:text-blue-600 transition-colors">
                  {item.title}
                </h3>
                <p className="text-gray-600 text-sm">
                  {item.description}
                </p>
              </div>
            </Link>
          ))}
        </div>

        {/* Quick Stats */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-800">Thống kê hệ thống</h2>
            <button
              onClick={fetchStats}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-2 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 disabled:opacity-50 transition"
              title="Làm mới thống kê"
            >
              <MdDashboard size={16} className={loading ? 'animate-spin' : ''} />
              {loading ? 'Đang tải...' : 'Làm mới'}
            </button>
          </div>
          {loading ? (
            <div className="flex justify-center items-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-2 text-gray-600">Đang tải thống kê...</span>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-red-600">{error}</p>
              <button 
                onClick={fetchStats}
                className="mt-2 text-blue-600 hover:text-blue-800 text-sm"
              >
                Thử lại
              </button>
            </div>
          ) : stats ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600">{stats.users.teachers}</div>
                <div className="text-gray-600 text-sm">Tổng số giáo viên</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">{stats.users.students}</div>
                <div className="text-gray-600 text-sm">Tổng số học sinh</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600">{stats.content.tests}</div>
                <div className="text-gray-600 text-sm">Bài kiểm tra đã được tạo</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-orange-600">{stats.content.questionSets}</div>
                <div className="text-gray-600 text-sm">Bộ câu hỏi</div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600">0</div>
                <div className="text-gray-600 text-sm">Tổng số giáo viên</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">0</div>
                <div className="text-gray-600 text-sm">Tổng số học sinh</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600">0</div>
                <div className="text-gray-600 text-sm">Bài kiểm tra đã được tạo</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-orange-600">0</div>
                <div className="text-gray-600 text-sm">Bộ câu hỏi</div>
              </div>
            </div>
          )}
        </div>

        {/* System Status */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Trạng thái hệ thống</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-gray-700">Database</span>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${stats ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span className={`text-sm ${stats ? 'text-green-600' : 'text-red-600'}`}>
                  {stats ? 'Hoạt động' : 'Lỗi kết nối'}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-700">API Server</span>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-green-600 text-sm">Hoạt động</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-700">Thống kê</span>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${loading ? 'bg-yellow-500' : error ? 'bg-red-500' : 'bg-green-500'}`}></div>
                <span className={`text-sm ${loading ? 'text-yellow-600' : error ? 'text-red-600' : 'text-green-600'}`}>
                  {loading ? 'Đang tải...' : error ? 'Lỗi' : 'Cập nhật'}
                </span>
              </div>
            </div>
            {stats && (
              <div className="flex items-center justify-between">
                <span className="text-gray-700">Dữ liệu</span>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span className="text-blue-600 text-sm">
                    {stats.users.total} users, {stats.content.tests} tests
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Admin Guidelines */}
        <div className="bg-red-50 rounded-xl p-6 border border-red-200">
          <h3 className="text-lg font-semibold text-red-800 mb-3">
            Hướng dẫn quản trị hệ thống
          </h3>
          <div className="text-red-700 text-sm space-y-2">
            <p>1. <strong>Quản lý tài khoản:</strong> Theo dõi và quản lý tài khoản người dùng</p>
            <p>2. <strong>Ngân hàng câu hỏi:</strong> Kiểm duyệt và quản lý các bộ câu hỏi</p>
          </div>
        </div>
      </main>

      {/* Logout Modal */}
      <LogoutModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={() => {
          setShowLogoutModal(false)
          logout()
        }}
        userName={user.fullName}
      />
    </div>
  )
}
