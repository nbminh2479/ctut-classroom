'use client'

import React, { useState } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { MdEdit, MdSave, MdCancel, MdPerson, MdEmail, MdSchool, MdVerifiedUser, MdArrowBack } from 'react-icons/md'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

function ProfilePage() {
  const { user, logout, updateProfile, sendProfileVerification, updateProfileWithVerification } = useAuth()
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    username: user?.username || ''
  })
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [showVerification, setShowVerification] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [pendingChanges, setPendingChanges] = useState<{
    fullName?: string
    email?: string
  }>({})
  const [verificationLoading, setVerificationLoading] = useState(false)
  const [emailCheckLoading, setEmailCheckLoading] = useState(false)
  const [emailExists, setEmailExists] = useState(false)
  const [emailCheckTimeout, setEmailCheckTimeout] = useState<NodeJS.Timeout | null>(null)

  const checkEmailExists = async (email: string) => {
    if (!email || email === user?.email) {
      setEmailExists(false)
      return
    }

    setEmailCheckLoading(true)
    try {
      const response = await fetch('/api/user/profile/check-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          currentUserId: user?.id
        })
      })

      const result = await response.json()
      setEmailExists(result.exists)

      if (result.exists) {
        setMessage({ type: 'error', text: result.message })
      } else if (message.type === 'error' && message.text.includes('Email đã được sử dụng')) {
        setMessage({ type: '', text: '' })
      }
    } catch (error) {
      console.error('Error checking email:', error)
    } finally {
      setEmailCheckLoading(false)
    }
  }

  const handleEdit = () => {
    setIsEditing(true)
    setFormData({
      fullName: user?.fullName || '',
      email: user?.email || '',
      username: user?.username || ''
    })
  }

  const handleCancel = () => {
    setIsEditing(false)
    setFormData({
      fullName: user?.fullName || '',
      email: user?.email || '',
      username: user?.username || ''
    })
    setMessage({ type: '', text: '' })
    setShowVerification(false)
    setVerificationCode('')
    setPendingChanges({})
    setEmailExists(false)
    if (emailCheckTimeout) {
      clearTimeout(emailCheckTimeout)
      setEmailCheckTimeout(null)
    }
  }

  const handleSave = async () => {
    // Kiểm tra email đã tồn tại trước khi tiếp tục
    if (emailExists) {
      setMessage({ type: 'error', text: 'Email đã được sử dụng bởi tài khoản khác. Vui lòng chọn email khác.' })
      return
    }

    setLoading(true)
    setMessage({ type: '', text: '' })

    try {
      // Kiểm tra xem có thay đổi email hoặc fullName không
      const hasEmailChange = formData.email !== user?.email
      const hasNameChange = formData.fullName !== user?.fullName

      if (!hasEmailChange && !hasNameChange) {
        setMessage({ type: 'info', text: 'Không có thay đổi nào để lưu' })
        setIsEditing(false)
        return
      }

      // Nếu có thay đổi, cần xác nhận email
      const changes: { fullName?: string, email?: string } = {}
      if (hasNameChange) changes.fullName = formData.fullName
      if (hasEmailChange) changes.email = formData.email

      setPendingChanges(changes)

      // Gửi mã xác nhận
      const verificationResult = await sendProfileVerification(changes)

      if (verificationResult.success) {
        setShowVerification(true)
        setMessage({ type: 'success', text: 'Mã xác nhận đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư.' })
      } else {
        setMessage({ type: 'error', text: verificationResult.error || 'Gửi mã xác nhận thất bại' })
      }
    } catch {
      setMessage({ type: 'error', text: 'Có lỗi xảy ra khi gửi mã xác nhận' })
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyAndSave = async () => {
    if (!verificationCode.trim()) {
      setMessage({ type: 'error', text: 'Vui lòng nhập mã xác nhận' })
      return
    }

    setVerificationLoading(true)
    setMessage({ type: '', text: '' })

    try {
      const result = await updateProfileWithVerification({
        ...pendingChanges,
        verificationCode: verificationCode.trim()
      })

      if (result.success) {
        setMessage({ type: 'success', text: 'Cập nhật thông tin thành công!' })
        setIsEditing(false)
        setShowVerification(false)
        setVerificationCode('')
        setPendingChanges({})
      } else {
        setMessage({ type: 'error', text: result.error || 'Cập nhật thất bại' })
      }
    } catch {
      setMessage({ type: 'error', text: 'Có lỗi xảy ra khi cập nhật thông tin' })
    } finally {
      setVerificationLoading(false)
    }
  }

  const getRoleDisplay = (role: string) => {
    switch (role) {
      case 'teacher': return 'Giảng viên'
      case 'student': return 'Sinh viên'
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

  if (!user) {
    return (
      <div className='h-screen flex'>
        <main className='flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'>
          <div className="flex items-center justify-center h-full">
            <div className="bg-white/80 backdrop-blur-lg border border-white/20 rounded-2xl shadow-2xl p-8 w-full max-w-md mx-4 relative">
              {/* Glass morphism overlay */}
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-white/5 rounded-2xl"></div>

              <div className="relative z-10 text-center">
                <h2 className="text-2xl font-bold text-gray-800 mb-4">Yêu cầu đăng nhập</h2>
                <p className="text-gray-600 mb-6">
                  Bạn cần đăng nhập để truy cập trang này. Vui lòng đăng nhập với tài khoản giảng viên hoặc sinh viên.
                </p>

                <div className="space-y-3">
                  <a
                    href="/login"
                    className="w-full bg-blue-600/90 backdrop-blur-sm text-white py-3 px-6 rounded-lg hover:bg-blue-700/90 transition block text-center font-medium"
                  >
                    Đăng nhập
                  </a>
                  <a
                    href="/"
                    className="w-full border border-gray-300/50 bg-gray-100/50 backdrop-blur-sm py-3 px-6 rounded-lg hover:bg-gray-200/50 transition block text-center"
                  >
                    Về trang chủ
                  </a>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className='h-screen flex'>
      <main className='flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'>
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Thông tin cá nhân</h1>
            <p className="text-gray-600">Quản lý thông tin tài khoản của bạn</p>
          </div>

          {/* Message */}
          {message.text && (
            <div className={`mb-6 p-4 rounded-lg ${message.type === 'success'
              ? 'bg-green-50 border border-green-200 text-green-700'
              : 'bg-red-50 border border-red-200 text-red-700'
              }`}>
              {message.text}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Avatar Section */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-xl shadow-sm border p-6 text-center">
                <div className="w-32 h-32 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full mx-auto mb-4 flex items-center justify-center">
                  <MdPerson size={64} className="text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{user.fullName}</h3>
                <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${getRoleColor(user.role)}`}>
                  <MdVerifiedUser size={16} />
                  {getRoleDisplay(user.role)}
                </div>
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <p className="text-sm text-gray-500">Tham gia từ</p>
                  <p className="text-sm font-medium text-gray-900">
                    {new Date().toLocaleDateString('vi-VN')}
                  </p>
                </div>
              </div>
            </div>

            {/* Profile Information */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-xl shadow-sm border">
                {/* Header */}
                <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                  <h2 className="text-xl font-semibold text-gray-900">Thông tin chi tiết</h2>
                  {!isEditing ? (
                    <button
                      onClick={handleEdit}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                    >
                      <MdEdit size={18} />
                      Chỉnh sửa
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        onClick={handleSave}
                        disabled={loading || emailExists}
                        className={`flex items-center gap-2 px-4 py-2 text-white rounded-lg transition ${loading || emailExists
                          ? 'bg-gray-400 cursor-not-allowed'
                          : 'bg-green-600 hover:bg-green-700'
                          }`}
                      >
                        <MdSave size={18} />
                        {loading ? 'Đang lưu...' : 'Lưu'}
                      </button>
                      <button
                        onClick={handleCancel}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition"
                      >
                        <MdCancel size={18} />
                        Hủy
                      </button>
                    </div>
                  )}
                </div>

                {/* Form */}
                <div className="p-6 space-y-6">
                  {/* Full Name */}
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                      <MdPerson size={18} />
                      Họ và tên
                    </label>
                    {isEditing ? (
                      <input
                        type="text"
                        value={formData.fullName}
                        onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="Nhập họ và tên"
                      />
                    ) : (
                      <div className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900">
                        {user.fullName}
                      </div>
                    )}
                  </div>

                  {/* Username - Read Only */}
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                      <MdPerson size={18} />
                      Tên đăng nhập
                    </label>
                    <div className="w-full px-4 py-3 bg-gray-100 border border-gray-300 rounded-lg text-gray-600">
                      {user.username}
                      <span className="text-sm text-gray-500 ml-2">(Không thể thay đổi)</span>
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                      <MdEmail size={18} />
                      Email
                    </label>
                    {isEditing ? (
                      <div className="relative">
                        <input
                          type="email"
                          value={formData.email}
                          onChange={(e) => {
                            setFormData(prev => ({ ...prev, email: e.target.value }))
                            // Debounce email check
                            if (emailCheckTimeout) {
                              clearTimeout(emailCheckTimeout)
                            }
                            const timeout = setTimeout(() => {
                              checkEmailExists(e.target.value)
                            }, 500)
                            setEmailCheckTimeout(timeout)
                          }}
                          className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${emailExists
                            ? 'border-red-300 bg-red-50'
                            : 'border-gray-300'
                            }`}
                          placeholder="Nhập email"
                        />
                        {emailCheckLoading && (
                          <div className="absolute right-3 top-3">
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                          </div>
                        )}
                        {emailExists && (
                          <p className="text-red-600 text-sm mt-1">
                            Email này đã được sử dụng bởi tài khoản khác
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900">
                        {user.email}
                      </div>
                    )}
                  </div>

                  {/* Role (Read-only) */}
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                      <MdSchool size={18} />
                      Vai trò
                    </label>
                    <div className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900">
                      {getRoleDisplay(user.role)}
                      <span className="text-sm text-gray-500 ml-2">(Không thể thay đổi)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Account Actions */}
              <div className="mt-6 bg-white rounded-xl shadow-sm border">
                <div className="p-6 border-b border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-900">Cài đặt tài khoản</h3>
                </div>
                <div className="p-6 space-y-4">
                  <Link
                    href="/profile/change-password"
                    className="block w-full text-left px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                  >
                    <div className="font-medium text-gray-900">Đổi mật khẩu</div>
                    <div className="text-sm text-gray-500">Cập nhật mật khẩu bảo mật</div>
                  </Link>

                  <button
                    onClick={() => logout()}
                    className="w-full text-left px-4 py-3 border border-red-300 rounded-lg hover:bg-red-50 transition text-red-600"
                  >
                    <div className="font-medium">Đăng xuất</div>
                    <div className="text-sm text-red-500">Thoát khỏi tài khoản hiện tại</div>
                  </button>
                </div>
              </div>
            </div>

            {/* Email Verification Modal */}
            {showVerification && (
              <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 p-4">
                <div className="bg-white/90 backdrop-blur-xl border border-white/30 rounded-3xl shadow-2xl p-8 w-full max-w-md mx-4 relative overflow-hidden animate-fade-in-up">
                  {/* Enhanced Glass morphism overlay */}
                  <div className="absolute inset-0 bg-gradient-to-br from-white/20 via-white/10 to-transparent rounded-3xl"></div>
                  <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/5 via-transparent to-purple-500/5 rounded-3xl"></div>

                  {/* Floating decoration elements */}
                  <div className="absolute -top-4 -right-4 w-24 h-24 bg-gradient-to-br from-blue-400/20 to-purple-400/20 rounded-full blur-xl"></div>
                  <div className="absolute -bottom-4 -left-4 w-16 h-16 bg-gradient-to-tr from-green-400/20 to-blue-400/20 rounded-full blur-lg"></div>

                  <div className="relative z-10">
                    <div className="text-center mb-6">
                      <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-lg">
                        <MdEmail size={32} className="text-white" />
                      </div>
                      <h3 className="text-2xl font-bold text-gray-900 mb-2">Xác nhận email</h3>
                      <p className="text-gray-700 text-sm leading-relaxed">
                        Chúng tôi đã gửi mã xác nhận đến email
                      </p>
                      <p className="text-blue-600 font-semibold mt-1">{user?.email}</p>
                    </div>

                    <div className="mb-6">
                      <label className="block text-sm font-semibold text-gray-800 mb-3">
                        Mã xác nhận (6 chữ số)
                      </label>
                      <input
                        type="text"
                        value={verificationCode}
                        onChange={(e) => setVerificationCode(e.target.value)}
                        className="w-full px-4 py-4 border border-white/40 bg-white/60 backdrop-blur-sm rounded-xl focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-center tracking-widest font-mono text-xl font-bold shadow-inner transition-all duration-200"
                        placeholder="000000"
                        maxLength={6}
                      />
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => {
                          setShowVerification(false)
                          setVerificationCode('')
                        }}
                        className="flex-1 px-6 py-3 border border-white/40 bg-white/60 backdrop-blur-sm rounded-xl hover:bg-white/80 transition-all duration-200 font-medium text-gray-700 shadow-sm"
                      >
                        Hủy
                      </button>
                      <button
                        onClick={handleVerifyAndSave}
                        disabled={verificationLoading || !verificationCode.trim()}
                        className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-500 transition-all duration-200 font-semibold shadow-lg backdrop-blur-sm"
                      >
                        {verificationLoading ? (
                          <div className="flex items-center justify-center gap-2">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                            Đang xác nhận...
                          </div>
                        ) : (
                          'Xác nhận'
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </main>
    </div>
  )
}

export default ProfilePage
