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

interface AcademicPeriod {
  _id: string
  academicYear: string
  semester: string
  isActive: boolean
  createdAt: string
  updatedAt: string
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
        <div className="bg-red-50 rounded-xl p-6 border border-red-200 mb-6">
          <h3 className="text-lg font-semibold text-red-800 mb-3">
            Hướng dẫn quản trị hệ thống
          </h3>
          <div className="text-red-700 text-sm space-y-2">
            <p>1. <strong>Quản lý tài khoản:</strong> Theo dõi và quản lý tài khoản người dùng</p>
            <p>2. <strong>Ngân hàng câu hỏi:</strong> Kiểm duyệt và quản lý các bộ câu hỏi</p>
          </div>
        </div>

        {/* Academic Periods Management */}
        <AcademicPeriodsManager />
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

// Academic Periods Manager Component
function AcademicPeriodsManager() {
  const [periods, setPeriods] = useState<AcademicPeriod[]>([])
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [newPeriod, setNewPeriod] = useState({
    academicYear: '',
    semester: '1'
  })

  useEffect(() => {
    fetchPeriods()
  }, [])

  const fetchPeriods = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/admin/academic-periods')
      if (response.ok) {
        const data = await response.json()
        setPeriods(data.periods || [])
      }
    } catch (error) {
      console.error('Error fetching periods:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreatePeriod = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!newPeriod.academicYear.trim()) {
      alert('Vui lòng nhập năm học')
      return
    }

    try {
      const response = await fetch('/api/admin/academic-periods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPeriod)
      })

      const data = await response.json()

      if (response.ok) {
        alert('Tạo năm học và học kỳ thành công!')
        setNewPeriod({ academicYear: '', semester: '1' })
        setShowCreateForm(false)
        fetchPeriods()
      } else {
        alert(data.message || 'Có lỗi xảy ra')
      }
    } catch (error) {
      console.error('Error creating period:', error)
      alert('Có lỗi xảy ra khi tạo năm học và học kỳ')
    }
  }

  const handleDeletePeriod = async (id: string, academicYear: string, semester: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa năm học ${academicYear} - học kỳ ${semester}?`)) {
      return
    }

    try {
      const response = await fetch(`/api/admin/academic-periods?id=${id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        alert('Xóa thành công!')
        fetchPeriods()
      } else {
        const data = await response.json()
        alert(data.message || 'Có lỗi xảy ra')
      }
    } catch (error) {
      console.error('Error deleting period:', error)
      alert('Có lỗi xảy ra khi xóa')
    }
  }

  return (
    <div className="bg-blue-50 rounded-xl p-6 border border-blue-200">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-blue-800 flex items-center gap-2">
          <MdBook size={20} />
          Quản lý năm học và học kỳ
        </h3>
        <button
          onClick={() => setShowCreateForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <MdAssignment size={16} />
          Thêm mới
        </button>
      </div>

      {loading ? (
        <div className="text-center py-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {periods.map((period) => (
            <div key={period._id} className="bg-white rounded-lg p-4 border border-blue-200">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium text-gray-800">Năm học {period.academicYear}</h4>
                  <p className="text-sm text-gray-600">Học kỳ {period.semester}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Tạo: {new Date(period.createdAt).toLocaleDateString('vi-VN')}
                  </p>
                </div>
                <button
                  onClick={() => handleDeletePeriod(period._id, period.academicYear, period.semester)}
                  className="text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors"
                  title="Xóa"
                >
                  <MdExitToApp size={16} />
                </button>
              </div>
              <div className={`mt-2 text-xs px-2 py-1 rounded-full inline-block ${
                period.isActive 
                  ? 'bg-green-100 text-green-800'
                  : 'bg-gray-100 text-gray-600'
              }`}>
                {period.isActive ? 'Đang hoạt động' : 'Không hoạt động'}
              </div>
            </div>
          ))}
        </div>
      )}

      {periods.length === 0 && !loading && (
        <div className="text-center py-8 text-gray-500">
          <MdBook size={48} className="mx-auto mb-2 opacity-50" />
          <p>Chưa có năm học và học kỳ nào</p>
        </div>
      )}

      {/* Create Form Modal */}
      {showCreateForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-md p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Thêm năm học và học kỳ mới</h3>
            <form onSubmit={handleCreatePeriod} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Năm học *
                </label>
                <input
                  type="text"
                  required
                  value={newPeriod.academicYear}
                  onChange={(e) => setNewPeriod({ ...newPeriod, academicYear: e.target.value })}
                  placeholder="Ví dụ: 2025-2026"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Học kỳ *
                </label>
                <select
                  value={newPeriod.semester}
                  onChange={(e) => setNewPeriod({ ...newPeriod, semester: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="1">Học kỳ 1</option>
                  <option value="2">Học kỳ 2</option>
                  <option value="3">Học kỳ 3</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateForm(false)
                    setNewPeriod({ academicYear: '', semester: '1' })
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Tạo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
