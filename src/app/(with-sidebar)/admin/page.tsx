'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { MdDashboard, MdPeople, MdBook, MdExitToApp, MdAdminPanelSettings, MdAssignment, MdClass, MdLibraryBooks, MdPlayCircle, MdWarning } from 'react-icons/md'
import Link from 'next/link'
import LogoutModal from '@/app/components/auth/logoutModal'
import GlassModal from '@/app/components/common/GlassModal'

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
    inactive: number
  }
  content: {
    tests: number
    questionSets: number
    lessons: number
    publishedLessons: number
    materials: number
    videos: number
    announcements: number
  }
  classrooms: {
    total: number
    active: number
  }
  activity: {
    totalAttempts: number
    recentAttempts: number
    activeSessions: number
    activeTests: number
    testsNeedReview: number
  }
}

interface SystemStatusItem {
  key: string
  label: string
  status: 'healthy' | 'warning' | 'missing' | 'error'
  detail: string
  value?: string
}

interface SystemStatusResponse {
  success: boolean
  checkedAt: string
  services: SystemStatusItem[]
  summary: {
    total: number
    healthy: number
    warning: number
    missing: number
    error: number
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
  const { user, logout, loading: authLoading } = useAuth()
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [systemStatus, setSystemStatus] = useState<SystemStatusResponse | null>(null)
  const [systemStatusLoading, setSystemStatusLoading] = useState(true)
  const [systemStatusError, setSystemStatusError] = useState<string | null>(null)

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

  const fetchSystemStatus = async () => {
    try {
      setSystemStatusLoading(true)
      setSystemStatusError(null)

      const response = await fetch('/api/admin/system-status')

      if (!response.ok) {
        throw new Error('Failed to fetch system status')
      }

      const data = await response.json()
      setSystemStatus(data)
    } catch (error) {
      console.error('Error fetching system status:', error)
      setSystemStatusError('Không thể tải trạng thái hệ thống')
    } finally {
      setSystemStatusLoading(false)
    }
  }

  useEffect(() => {
    if (user && user.role === 'admin') {
      fetchStats()
      fetchSystemStatus()
    }
  }, [user])

  // Chờ load auth xong
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-gray-600">Đang tải...</div>
      </div>
    )
  }

  // Kiểm tra quyền admin
  if (!user || user.role !== 'admin') {
    if (typeof window !== 'undefined') {
      window.location.replace('/not-found');
    }
    return null;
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
    },
    {
      icon: <MdClass size={24} />,
      title: 'Quản lý lớp học',
      description: 'Theo dõi lớp học, giáo viên phụ trách và sĩ số',
      href: '/admin/classrooms',
      color: 'bg-purple-500'
    },
    {
      icon: <MdAssignment size={24} />,
      title: 'Năm học & học kỳ',
      description: 'Quản lý chu kỳ vận hành và học kỳ hiện tại',
      href: '/admin#academic-periods',
      color: 'bg-orange-500'
    },
    {
      icon: <MdWarning size={24} />,
      title: 'Trạng thái hệ thống',
      description: 'Kiểm tra hạ tầng, API và các biến môi trường',
      href: '/admin#system-status',
      color: 'bg-red-500'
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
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
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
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
              <div className="text-center">
                <div className="text-3xl font-bold text-indigo-600">{stats.classrooms.total}</div>
                <div className="text-gray-600 text-sm">Lớp học</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-teal-600">{stats.content.lessons}</div>
                <div className="text-gray-600 text-sm">Bài học</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-rose-600">{stats.activity.totalAttempts}</div>
                <div className="text-gray-600 text-sm">Lượt làm bài</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-red-600">{stats.users.inactive}</div>
                <div className="text-gray-600 text-sm">Tài khoản cần xử lý</div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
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

        {stats && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <MdLibraryBooks className="text-teal-600" />
                Học liệu LMS
              </h2>
              <div className="space-y-3 text-sm">
               
                <div className="flex justify-between"><span className="text-gray-600">Tài liệu học tập</span><span className="font-bold">{stats.content.materials}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Video bài học</span><span className="font-bold">{stats.content.videos}</span></div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <MdPlayCircle className="text-blue-600" />
                Hoạt động học tập
              </h2>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-gray-600">Lớp đang hoạt động</span><span className="font-bold">{stats.classrooms.active}/{stats.classrooms.total}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Bài kiểm tra đang mở</span><span className="font-bold">{stats.activity.activeTests}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Phiên làm bài đang chạy</span><span className="font-bold">{stats.activity.activeSessions}</span></div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <MdWarning className="text-orange-600" />
                Việc cần xử lý
              </h2>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-gray-600">Tài khoản tạm khóa/chưa kích hoạt</span><span className="font-bold text-red-600">{stats.users.inactive}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Bài cần chấm tay</span><span className="font-bold text-orange-600">{stats.activity.testsNeedReview}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Lượt làm 7 ngày gần đây</span><span className="font-bold text-green-600">{stats.activity.recentAttempts}</span></div>
              </div>
            </div>
          </div>
        )}

        {/* System Status */}
        <div id="system-status" className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-800">Trạng thái hệ thống</h2>
            <button
              onClick={fetchSystemStatus}
              disabled={systemStatusLoading}
              className="flex items-center gap-2 px-3 py-2 text-sm bg-red-100 text-red-700 rounded-lg hover:bg-red-200 disabled:opacity-50 transition"
              title="Làm mới trạng thái"
            >
              <MdDashboard size={16} className={systemStatusLoading ? 'animate-spin' : ''} />
              {systemStatusLoading ? 'Đang tải...' : 'Làm mới'}
            </button>
          </div>
          {systemStatusLoading ? (
            <div className="flex justify-center items-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
              <span className="ml-2 text-gray-600">Đang kiểm tra dịch vụ...</span>
            </div>
          ) : systemStatusError ? (
            <div className="text-center py-8">
              <p className="text-red-600">{systemStatusError}</p>
              <button
                onClick={fetchSystemStatus}
                className="mt-2 text-blue-600 hover:text-blue-800 text-sm"
              >
                Thử lại
              </button>
            </div>
          ) : systemStatus ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
                <div className="rounded-xl bg-green-50 p-4 border border-green-200">
                  <div className="text-sm text-green-700">Ổn định</div>
                  <div className="text-2xl font-bold text-green-600">{systemStatus.summary.healthy}</div>
                </div>
                <div className="rounded-xl bg-yellow-50 p-4 border border-yellow-200">
                  <div className="text-sm text-yellow-700">Cảnh báo</div>
                  <div className="text-2xl font-bold text-yellow-600">{systemStatus.summary.warning}</div>
                </div>
                <div className="rounded-xl bg-red-50 p-4 border border-red-200">
                  <div className="text-sm text-red-700">Thiếu cấu hình</div>
                  <div className="text-2xl font-bold text-red-600">{systemStatus.summary.missing}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                  <div className="text-sm text-slate-700">Lỗi</div>
                  <div className="text-2xl font-bold text-slate-600">{systemStatus.summary.error}</div>
                </div>
              </div>

              <div className="space-y-3">
                {systemStatus.services.map((service) => {
                  const statusClasses = {
                    healthy: 'bg-green-100 text-green-700 border-green-200',
                    warning: 'bg-yellow-100 text-yellow-700 border-yellow-200',
                    missing: 'bg-red-100 text-red-700 border-red-200',
                    error: 'bg-slate-100 text-slate-700 border-slate-200'
                  }

                  return (
                    <div key={service.key} className={`rounded-xl border p-4 ${statusClasses[service.status]}`}>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                          <div className="font-semibold">{service.label}</div>
                          <div className="text-sm opacity-80">{service.detail}</div>
                        </div>
                        <div className="text-sm font-medium uppercase tracking-wide">
                          {service.status}
                        </div>
                      </div>
                      {service.value && (
                        <div className="mt-2 text-xs font-mono opacity-80 break-all">
                          {service.value}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="mt-4 text-xs text-gray-500">
                Cập nhật lúc {new Date(systemStatus.checkedAt).toLocaleString('vi-VN')}
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-gray-500">
              Không có dữ liệu trạng thái
            </div>
          )}
        </div>

        {/* Admin Guidelines */}
        <div className="bg-red-50 rounded-xl p-6 border border-red-200 mb-6">
          <h3 className="text-lg font-semibold text-red-800 mb-3">
            Hướng dẫn quản trị hệ thống
          </h3>
          <div className="text-red-700 text-sm space-y-2">
            <p>1. <strong>Quản lý tài khoản:</strong> Theo dõi và quản lý tài khoản người dùng</p>
            <p>2. <strong>Ngân hàng câu hỏi:</strong> Kiểm duyệt và quản lý các bộ câu hỏi</p>
            <p>3. <strong>Lớp học và học liệu:</strong> Theo dõi lớp, bài học, tài liệu, video và thông báo</p>
            <p>4. <strong>Năm học và hệ thống:</strong> Quản lý chu kỳ vận hành, theo dõi API và cấu hình môi trường</p>
            <p>5. <strong>Vận hành kiểm tra:</strong> Ưu tiên xử lý bài cần chấm tay, phiên đang làm và tài khoản bất thường</p>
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
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [isNewYear, setIsNewYear] = useState(false)
  const [isNewSemester, setIsNewSemester] = useState(false)
  const [newPeriod, setNewPeriod] = useState({
    academicYear: '',
    semester: '1'
  })
  
  // Modal states
  const [modal, setModal] = useState<{
    isOpen: boolean
    type: 'success' | 'error' | 'warning' | 'info' | 'confirm'
    title: string
    message: string
    onConfirm?: () => void
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: ''
  })

  // Get unique academic years from existing periods
  const existingYears = [...new Set(periods.map(p => p.academicYear))].sort()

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
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu thông tin',
        message: 'Vui lòng chọn hoặc nhập năm học'
      })
      return
    }

    // Check if this combination already exists
    const exists = periods.some(p => 
      p.academicYear === newPeriod.academicYear && 
      p.semester === newPeriod.semester
    )

    if (exists) {
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Trùng lặp',
        message: `Năm học ${newPeriod.academicYear} - Học kỳ ${newPeriod.semester} đã tồn tại!`
      })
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
        setNewPeriod({ academicYear: '', semester: '1' })
        setIsNewYear(false)
        setShowCreateForm(false)
        setShowSuccessModal(true)
        fetchPeriods()
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: data.message || 'Có lỗi xảy ra'
        })
      }
    } catch (error) {
      console.error('Error creating period:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi tạo năm học và học kỳ'
      })
    }
  }

  const handleDeletePeriod = async (id: string, academicYear: string, semester: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: `Bạn có chắc chắn muốn xóa năm học ${academicYear} - học kỳ ${semester}?`,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/admin/academic-periods?id=${id}`, {
            method: 'DELETE'
          })

          if (response.ok) {
            setModal({
              isOpen: true,
              type: 'success',
              title: 'Thành công',
              message: 'Xóa thành công!'
            })
            fetchPeriods()
          } else {
            const data = await response.json()
            setModal({
              isOpen: true,
              type: 'error',
              title: 'Lỗi',
              message: data.message || 'Có lỗi xảy ra'
            })
          }
        } catch (error) {
          console.error('Error deleting period:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi',
            message: 'Có lỗi xảy ra khi xóa'
          })
        }
      }
    })
  }

  return (
    <div id="academic-periods" className="bg-blue-50 rounded-xl p-6 border border-blue-200">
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
        <div className="fixed inset-0 backdrop-blur-md bg-gradient-to-br from-white/20 via-blue-500/10 to-purple-500/10 flex items-center justify-center z-50 p-4">
          {/* Glassmorphism floating elements */}
          <div className="absolute top-20 left-20 w-32 h-32 bg-white/20 rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute bottom-20 right-20 w-40 h-40 bg-blue-400/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
          <div className="absolute top-1/2 left-1/3 w-24 h-24 bg-purple-400/20 rounded-full blur-2xl animate-pulse delay-500"></div>
          
          <div className="relative bg-white/90 backdrop-blur-xl rounded-2xl w-full max-w-md p-8 shadow-2xl border border-white/30 transform transition-all">
            {/* Glass shine effects */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/10 to-transparent rounded-2xl pointer-events-none"></div>
            <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"></div>
            <div className="absolute top-0 left-0 w-px h-full bg-gradient-to-b from-white/60 via-white/20 to-transparent"></div>
            
            <div className="relative z-10">
              <h3 className="text-2xl font-bold mb-6 text-center bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Thêm năm học và học kỳ mới
              </h3>
              <form onSubmit={handleCreatePeriod} className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Năm học *
                  </label>
                  
                  {/* Toggle between existing year and new year */}
                  <div className="flex items-center gap-2 mb-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewYear(false)
                        setNewPeriod({ ...newPeriod, academicYear: existingYears[0] || '' })
                      }}
                      className={`px-3 py-1 text-xs rounded-lg transition-all ${
                        !isNewYear 
                          ? 'bg-blue-600 text-white shadow-md' 
                          : 'bg-white/60 text-gray-600 hover:bg-white/80'
                      }`}
                    >
                      Chọn có sẵn
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewYear(true)
                        setNewPeriod({ ...newPeriod, academicYear: '' })
                      }}
                      className={`px-3 py-1 text-xs rounded-lg transition-all ${
                        isNewYear 
                          ? 'bg-green-600 text-white shadow-md' 
                          : 'bg-white/60 text-gray-600 hover:bg-white/80'
                      }`}
                    >
                      Tạo mới
                    </button>
                  </div>

                  {isNewYear ? (
                    <input
                      type="text"
                      required
                      value={newPeriod.academicYear}
                      onChange={(e) => setNewPeriod({ ...newPeriod, academicYear: e.target.value })}
                      placeholder="Ví dụ: 2025 - 2026"
                      className="w-full px-4 py-3 bg-white/60 backdrop-blur-sm border border-white/40 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900 placeholder-gray-500"
                    />
                  ) : existingYears.length > 0 ? (
                    <select
                      required
                      value={newPeriod.academicYear}
                      onChange={(e) => setNewPeriod({ ...newPeriod, academicYear: e.target.value })}
                      className="w-full px-4 py-3 bg-white/60 backdrop-blur-sm border border-white/40 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                    >
                      <option value="">-- Chọn năm học --</option>
                      {existingYears.map(year => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="text-sm text-gray-600 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                      Chưa có năm học nào. Vui lòng chọn "Tạo mới" để thêm năm học đầu tiên.
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Học kỳ *
                  </label>
                  
                  {/* Toggle between preset semester and custom semester */}
                  <div className="flex items-center gap-2 mb-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewSemester(false)
                        setNewPeriod({ ...newPeriod, semester: '1' })
                      }}
                      className={`px-3 py-1 text-xs rounded-lg transition-all ${
                        !isNewSemester 
                          ? 'bg-blue-600 text-white shadow-md' 
                          : 'bg-white/60 text-gray-600 hover:bg-white/80'
                      }`}
                    >
                      Chọn có sẵn
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewSemester(true)
                        setNewPeriod({ ...newPeriod, semester: '' })
                      }}
                      className={`px-3 py-1 text-xs rounded-lg transition-all ${
                        isNewSemester 
                          ? 'bg-green-600 text-white shadow-md' 
                          : 'bg-white/60 text-gray-600 hover:bg-white/80'
                      }`}
                    >
                      Tạo mới
                    </button>
                  </div>

                  {isNewSemester ? (
                    <input
                      type="text"
                      required
                      value={newPeriod.semester}
                      onChange={(e) => setNewPeriod({ ...newPeriod, semester: e.target.value })}
                      placeholder="Ví dụ: Học kỳ 3, Học kỳ hè..."
                      className="w-full px-4 py-3 bg-white/60 backdrop-blur-sm border border-white/40 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900 placeholder-gray-500"
                    />
                  ) : (
                    <select
                      value={newPeriod.semester}
                      onChange={(e) => setNewPeriod({ ...newPeriod, semester: e.target.value })}
                      className="w-full px-4 py-3 bg-white/60 backdrop-blur-sm border border-white/40 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                    >
                      <option value="1">Học kỳ 1</option>
                      <option value="2">Học kỳ 2</option>
                      <option value="3">Học kỳ 3</option>
                      <option value="Học kỳ hè">Học kỳ hè</option>
                    </select>
                  )}
                </div>
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateForm(false)
                      setNewPeriod({ academicYear: '', semester: '1' })
                      setIsNewYear(false)
                      setIsNewSemester(false)
                    }}
                    className="flex-1 px-5 py-3 bg-white/60 backdrop-blur-sm border border-white/40 text-gray-700 font-medium rounded-xl hover:bg-white/80 transition-all"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium px-5 py-3 rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg shadow-blue-500/30"
                  >
                    Tạo
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 backdrop-blur-md bg-gradient-to-br from-white/20 via-green-500/10 to-blue-500/10 flex items-center justify-center z-50 p-4">
          {/* Glassmorphism floating elements */}
          <div className="absolute top-20 left-20 w-32 h-32 bg-green-400/20 rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute bottom-20 right-20 w-40 h-40 bg-blue-400/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
          
          <div className="relative bg-white/90 backdrop-blur-xl rounded-2xl w-full max-w-md p-8 shadow-2xl border border-white/30 transform transition-all animate-scale-in">
            {/* Glass shine effects */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/10 to-transparent rounded-2xl pointer-events-none"></div>
            <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"></div>
            
            <div className="relative z-10 text-center">
              {/* Success Icon */}
              <div className="mx-auto w-20 h-20 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-green-500/30 animate-bounce-in">
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              
              <h3 className="text-2xl font-bold text-gray-900 mb-3">
                Tạo năm học và học kỳ thành công!
              </h3>
              <p className="text-gray-600 mb-6">
                Năm học và học kỳ đã được thêm vào hệ thống
              </p>
              
              <button
                onClick={() => setShowSuccessModal(false)}
                className="w-full bg-gradient-to-r from-green-600 to-blue-600 text-white font-medium px-6 py-3 rounded-xl hover:from-green-700 hover:to-blue-700 transition-all shadow-lg shadow-green-500/30"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Glass Modal */}
      <GlassModal
        isOpen={modal.isOpen}
        onClose={() => setModal({ ...modal, isOpen: false })}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
      />
    </div>
  )
}
