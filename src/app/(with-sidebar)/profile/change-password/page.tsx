'use client'

import React, { useState } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { MdLock, MdVisibility, MdVisibilityOff, MdSave, MdArrowBack } from 'react-icons/md'
import { useRouter } from 'next/navigation'

function ChangePasswordPage() {
  const { user, sendPasswordVerification, changePasswordWithVerification } = useAuth()
  const router = useRouter()
  const [formData, setFormData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  })
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [showVerification, setShowVerification] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [verificationLoading, setVerificationLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage({ type: '', text: '' })

    // Validation
    if (!formData.currentPassword) {
      setMessage({ type: 'error', text: 'Vui lòng nhập mật khẩu hiện tại' })
      setLoading(false)
      return
    }

    if (formData.newPassword !== formData.confirmPassword) {
      setMessage({ type: 'error', text: 'Mật khẩu mới và xác nhận mật khẩu không khớp' })
      setLoading(false)
      return
    }

    if (formData.newPassword.length < 6) {
      setMessage({ type: 'error', text: 'Mật khẩu mới phải có ít nhất 6 ký tự' })
      setLoading(false)
      return
    }

    if (formData.currentPassword === formData.newPassword) {
      setMessage({ type: 'error', text: 'Mật khẩu mới phải khác mật khẩu hiện tại' })
      setLoading(false)
      return
    }

    try {
      // Gửi mã xác nhận email với mật khẩu hiện tại để kiểm tra
      const verificationResult = await sendPasswordVerification(formData.currentPassword)
      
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

  const handleVerifyAndChangePassword = async () => {
    if (!verificationCode.trim()) {
      setMessage({ type: 'error', text: 'Vui lòng nhập mã xác nhận' })
      return
    }

    setVerificationLoading(true)
    setMessage({ type: '', text: '' })

    try {
      const result = await changePasswordWithVerification({
        currentPassword: formData.currentPassword,
        newPassword: formData.newPassword,
        verificationCode: verificationCode.trim()
      })
      
      if (result.success) {
        setMessage({ type: 'success', text: 'Đổi mật khẩu thành công!' })
        setFormData({
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        })
        setShowVerification(false)
        setVerificationCode('')
      } else {
        setMessage({ type: 'error', text: result.error || 'Đổi mật khẩu thất bại' })
      }
    } catch {
      setMessage({ type: 'error', text: 'Có lỗi xảy ra khi đổi mật khẩu' })
    } finally {
      setVerificationLoading(false)
    }
  }

  const togglePasswordVisibility = (field: 'current' | 'new' | 'confirm') => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field]
    }))
  }

  return (
    <div className='h-screen flex'>
      <main className='flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'>
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-2 text-blue-600 hover:text-blue-800 mb-4"
            >
              <MdArrowBack size={20} />
              Quay lại
            </button>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Đổi mật khẩu</h1>
            <p className="text-gray-600">Cập nhật mật khẩu bảo mật cho tài khoản của bạn</p>
          </div>

      {/* Message */}
      {message.text && (
        <div className={`mb-6 p-4 rounded-lg ${
          message.type === 'success' 
            ? 'bg-green-50 border border-green-200 text-green-700' 
            : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {message.text}
        </div>
      )}

      {/* Form */}
      <div className="bg-white rounded-xl shadow-sm border">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Thay đổi mật khẩu</h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Current Password */}
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
              <MdLock size={18} />
              Mật khẩu hiện tại *
            </label>
            <div className="relative">
              <input
                type={showPasswords.current ? 'text' : 'password'}
                required
                value={formData.currentPassword}
                onChange={(e) => setFormData(prev => ({ ...prev, currentPassword: e.target.value }))}
                className="w-full pl-4 pr-12 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 [&::-ms-reveal]:hidden [&::-webkit-credentials-auto-fill-button]:hidden"
                placeholder="Nhập mật khẩu hiện tại"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => togglePasswordVisibility('current')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 z-10"
              >
                {showPasswords.current ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
              <MdLock size={18} />
              Mật khẩu mới *
            </label>
            <div className="relative">
              <input
                type={showPasswords.new ? 'text' : 'password'}
                required
                value={formData.newPassword}
                onChange={(e) => setFormData(prev => ({ ...prev, newPassword: e.target.value }))}
                className="w-full pl-4 pr-12 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 [&::-ms-reveal]:hidden [&::-webkit-credentials-auto-fill-button]:hidden"
                placeholder="Nhập mật khẩu mới (ít nhất 6 ký tự)"
                minLength={6}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => togglePasswordVisibility('new')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 z-10"
              >
                {showPasswords.new ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
              <MdLock size={18} />
              Xác nhận mật khẩu mới *
            </label>
            <div className="relative">
              <input
                type={showPasswords.confirm ? 'text' : 'password'}
                required
                value={formData.confirmPassword}
                onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                className="w-full pl-4 pr-12 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 [&::-ms-reveal]:hidden [&::-webkit-credentials-auto-fill-button]:hidden"
                placeholder="Nhập lại mật khẩu mới"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => togglePasswordVisibility('confirm')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 z-10"
              >
                {showPasswords.confirm ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex gap-4 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition font-medium"
            >
              <MdSave size={18} />
              {loading ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            </button>
            
            <button
              type="button"
              onClick={() => router.back()}
              className="px-6 py-3 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition font-medium"
            >
              Hủy
            </button>
          </div>
        </form>

        {/* Security Tips */}
        <div className="p-6 bg-gray-50 border-t border-gray-200 rounded-b-xl">
          <h3 className="font-medium text-gray-900 mb-3">💡 Lời khuyên bảo mật:</h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li>• Sử dụng mật khẩu có ít nhất 8 ký tự</li>
            <li>• Kết hợp chữ hoa, chữ thường, số và ký tự đặc biệt</li>
            <li>• Không sử dụng thông tin cá nhân dễ đoán</li>
            <li>• Không chia sẻ mật khẩu với bất kỳ ai</li>
          </ul>
        </div>
      </div>

      {/* Email Verification Modal */}
      {showVerification && (
        <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white/80 backdrop-blur-lg border border-white/20 rounded-2xl shadow-2xl p-6 w-full max-w-md mx-4 relative">
            {/* Glass morphism overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-white/5 rounded-2xl"></div>
            
            <div className="relative z-10">
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Xác nhận email</h3>
              <p className="text-gray-700 mb-4">
                Chúng tôi đã gửi mã xác nhận đến email <strong className="text-blue-600">{user?.email}</strong>. 
                Vui lòng nhập mã để hoàn tất việc đổi mật khẩu.
              </p>
              
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Mã xác nhận (6 chữ số)
                </label>
                <input
                  type="text"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300/50 bg-white/50 backdrop-blur-sm rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-center tracking-widest font-mono text-lg"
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
                  className="flex-1 px-4 py-2 border border-gray-300/50 bg-gray-100/50 backdrop-blur-sm rounded-lg hover:bg-gray-200/50 transition"
                >
                  Hủy
                </button>
                <button
                  onClick={handleVerifyAndChangePassword}
                  disabled={verificationLoading || !verificationCode.trim()}
                  className="flex-1 px-4 py-2 bg-blue-600/90 backdrop-blur-sm text-white rounded-lg hover:bg-blue-700/90 disabled:bg-gray-400/70 transition"
                >
                  {verificationLoading ? 'Đang xác nhận...' : 'Xác nhận'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
        </div>
      </main>
    </div>
  )
}

export default ChangePasswordPage
