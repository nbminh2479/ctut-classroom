'use client'

import React, { useState } from 'react'
import { MdEmail, MdLock, MdVerifiedUser, MdArrowBack } from 'react-icons/md'

interface Props {
  onBackToLogin: () => void
  onSuccess?: () => void
}

export default function ForgotPasswordForm({ onBackToLogin, onSuccess }: Props) {
  const [formData, setFormData] = useState({
    email: '',
    newPassword: '',
    confirmPassword: '',
    verificationCode: ''
  })
  
  const [error, setError] = useState('')
  const [verificationError, setVerificationError] = useState('')
  const [showPasswordFields, setShowPasswordFields] = useState(false)
  const [isCodeSending, setIsCodeSending] = useState(false)
  const [isResetting, setIsResetting] = useState(false)

  // Hàm gửi mã xác thực cho reset password
  const sendResetCode = async () => {
    if (!formData.email) {
      setError('Vui lòng nhập email')
      return
    }

    setIsCodeSending(true)
    setError('')
    setVerificationError('')

    try {
      const response = await fetch('/api/auth/send-reset-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: formData.email }),
      })

      const data = await response.json()

      if (response.ok) {
        setShowPasswordFields(true)
        setError('')
      } else {
        setError(data.message || 'Không thể gửi mã xác thực')
      }
    } catch (error) {
      setError('Lỗi kết nối. Vui lòng thử lại.')
    } finally {
      setIsCodeSending(false)
    }
  }

  // Hàm đặt lại mật khẩu
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setVerificationError('')

    // Validate mật khẩu
    if (formData.newPassword !== formData.confirmPassword) {
      setError('Mật khẩu xác nhận không khớp')
      return
    }
    
    if (formData.newPassword.length < 8) {
      setError('Mật khẩu phải có ít nhất 8 ký tự')
      return
    }

    if (!formData.verificationCode || formData.verificationCode.length !== 6) {
      setVerificationError('Vui lòng nhập đầy đủ mã xác thực 6 số')
      return
    }

    setIsResetting(true)

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: formData.email,
          newPassword: formData.newPassword,
          verificationCode: formData.verificationCode
        }),
      })

      const data = await response.json()

      if (response.ok) {
        onSuccess?.()
      } else {
        if (data.code === 'INVALID_CODE') {
          setVerificationError(data.message || 'Mã xác thực không đúng')
        } else {
          setError(data.message || 'Đặt lại mật khẩu thất bại')
        }
      }
    } catch (error) {
      setError('Lỗi kết nối. Vui lòng thử lại.')
    } finally {
      setIsResetting(false)
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md mx-auto">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Đặt lại mật khẩu</h2>
        <p className="text-gray-600 mt-2">
          {!showPasswordFields 
            ? 'Nhập email để nhận mã xác thực'
            : 'Nhập mật khẩu mới và mã xác thực'
          }
        </p>
      </div>

      {/* Hiển thị lỗi chung */}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      <form onSubmit={handleResetPassword} className="space-y-4">
        {/* Email field */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Email *
          </label>
          <div className="relative">
            <MdEmail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
              placeholder="Nhập email đã đăng ký"
              disabled={showPasswordFields}
            />
          </div>
          
          {/* Nút gửi mã xác thực */}
          {!showPasswordFields && (
            <div className="mt-3">
              <button
                type="button"
                onClick={sendResetCode}
                disabled={isCodeSending || !formData.email}
                className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition font-medium"
              >
                {isCodeSending ? 'Đang gửi...' : 'Nhận mã xác thực'}
              </button>
            </div>
          )}
        </div>

        {/* Password fields - chỉ hiển thị sau khi gửi mã */}
        {showPasswordFields && (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mật khẩu mới *
              </label>
              <div className="relative">
                <MdLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="password"
                  required
                  value={formData.newPassword}
                  onChange={(e) => setFormData(prev => ({ ...prev, newPassword: e.target.value }))}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Nhập mật khẩu mới"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Xác nhận mật khẩu mới *
              </label>
              <div className="relative">
                <MdLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="password"
                  required
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Nhập lại mật khẩu mới"
                />
              </div>
            </div>

            {/* Verification code field */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mã xác thực *
              </label>
              <div className="space-y-2">
                <div className="relative">
                  <MdVerifiedUser className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                  <input
                    type="text"
                    maxLength={6}
                    value={formData.verificationCode}
                    onChange={(e) => {
                      setFormData(prev => ({ 
                        ...prev, 
                        verificationCode: e.target.value.replace(/\D/g, '').slice(0, 6) 
                      }))
                      // Clear error khi user bắt đầu nhập
                      if (verificationError) setVerificationError('')
                    }}
                    className={`w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-blue-500 focus:border-blue-500 text-center text-lg tracking-widest ${
                      verificationError ? 'border-red-300 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="000000"
                  />
                </div>
                
                {/* Hiển thị lỗi verification ngay dưới ô input */}
                {verificationError && (
                  <div className="p-2 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-700 text-sm">{verificationError}</p>
                  </div>
                )}

                {/* Nút gửi lại mã */}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={sendResetCode}
                    disabled={isCodeSending}
                    className="text-sm text-blue-600 hover:text-blue-800 underline disabled:opacity-50"
                  >
                    {isCodeSending ? 'Đang gửi...' : 'Gửi lại mã'}
                  </button>
                </div>
              </div>
            </div>

            {/* Thông báo đã gửi mã */}
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2">
                <MdVerifiedUser className="text-blue-600" size={16} />
                <p className="text-blue-700 text-sm">
                  Mã xác thực đã được gửi đến <strong>{formData.email}</strong>
                </p>
              </div>
            </div>
          </>
        )}

        {/* Submit button */}
        {showPasswordFields && (
          <button
            type="submit"
            disabled={isResetting}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition font-medium"
          >
            {isResetting ? 'Đang đặt lại...' : 'Đặt lại mật khẩu'}
          </button>
        )}
      </form>

      {/* Back to login link */}
      <div className="mt-6 text-center">
        <button
          onClick={onBackToLogin}
          className="flex items-center justify-center gap-2 text-gray-600 hover:text-gray-800 transition-colors mx-auto"
        >
          <MdArrowBack size={16} />
          <span>Quay lại đăng nhập</span>
        </button>
      </div>
    </div>
  )
}
