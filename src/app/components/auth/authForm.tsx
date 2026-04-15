'use client'

import React, { useState, useEffect } from 'react'

import { MdEmail, MdLock, MdPerson, MdVisibility, MdVisibilityOff, MdVerifiedUser, MdSend } from 'react-icons/md'

import { useAuth } from '../../contexts/authContext'

interface Props {
  mode: 'login' | 'register'
  onModeChange: (mode: 'login' | 'register') => void

  onForgotPassword?: () => void // Thêm callback cho forgot password
  onSuccess?: (redirectTo?: string) => void
  onLoginRedirect?: () => void // Thêm callback riêng cho việc redirect về login
}

export default function AuthForm({ mode, onModeChange, onForgotPassword, onSuccess, onLoginRedirect }: Props) {

  const { login, register, loading } = useAuth()
  
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    emailOrUsername: '', // Thêm field cho login
    password: '',
    confirmPassword: '',
    fullName: '',
    role: 'student' as 'teacher' | 'student'
  })
  
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isAccountInactive, setIsAccountInactive] = useState(false) // State cho tài khoản bị khóa

  // States cho email verification
  const [isRegistering, setIsRegistering] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [verificationError, setVerificationError] = useState('') // Error riêng cho verification
  const [isCodeSending, setIsCodeSending] = useState(false)
  const [isEmailVerified, setIsEmailVerified] = useState(false)
  const [emailError, setEmailError] = useState('') // Error riêng cho email
  const [isCodeSent, setIsCodeSent] = useState(false) // Trạng thái đã gửi mã
  const [countdown, setCountdown] = useState(0) // Countdown cho resend button

  // Effect để đếm ngược thời gian resend
  useEffect(() => {
    let timer: NodeJS.Timeout
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000)
    }
    return () => clearTimeout(timer)
  }, [countdown])

  // Hàm gửi mã xác thực
  const sendVerificationCode = async () => {
    if (!formData.email) {
      setEmailError('Vui lòng nhập email')
      return
    }

    setIsCodeSending(true)
    setEmailError('')
    setVerificationError('') // Clear verification error

    try {
      const response = await fetch('/api/send-verification-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: formData.email }),
      })

      const data = await response.json()

      if (response.ok) {
        setIsCodeSent(true)
        setEmailError('')
        setVerificationError('')
        setCountdown(60) // Bắt đầu đếm ngược 60 giây
      } else {
        if (response.status === 409) {
          setEmailError(data.message || 'Email đã tồn tại')
        } else {
          setEmailError(data.message || 'Không thể gửi mã xác thực')
        }
      }
    } catch (error) {
      setEmailError('Lỗi kết nối. Vui lòng thử lại.')
    } finally {
      setIsCodeSending(false)
    }
  }

  // Hàm xác thực mã (không cần thiết nữa vì đã tích hợp vào đăng ký)
  // const verifyCode = async () => { ... }

  // Hàm thực hiện đăng ký thực sự
  const performRegistration = async () => {
    setIsRegistering(true)
    
    const result = await register({
      username: formData.username,
      email: formData.email,
      password: formData.password,
      fullName: formData.fullName,
      role: formData.role,
      verificationCode: verificationCode
    })

    if (result.success) {
      setIsEmailVerified(true)
      onSuccess?.()
    } else {
      if (result.error === 'Email đã tồn tại') {
        setEmailError(result.error)
      } else if (result.error?.includes('Mã xác thực')) {
        setVerificationError(result.error)
      } else {
        setError(result.error || 'Đăng ký thất bại')
      }
    }
    setIsRegistering(false)
  }

  // Hàm reset form khi chuyển mode
  const resetForm = () => {
    setFormData({
      username: '',
      email: '',
      emailOrUsername: '',
      password: '',
      confirmPassword: '',
      fullName: '',
      role: 'student' as 'teacher' | 'student'
    })
    setVerificationCode('')
    setIsEmailVerified(false)
    setError('')
    setVerificationError('') // Clear verification error
    setEmailError('') // Clear email error
    setIsAccountInactive(false) // Clear account inactive state
    setIsCodeSent(false) // Reset code sent status
    setCountdown(0) // Reset countdown
  }

  const handleModeChange = (newMode: 'login' | 'register') => {
    resetForm()
    if (newMode === 'login' && onLoginRedirect) {
      // Sử dụng callback riêng nếu có
      onLoginRedirect()
    } else {
      onModeChange(newMode)
    }
  }


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (mode === 'register') {
      // Validate form trước khi đăng ký

      if (formData.password !== formData.confirmPassword) {
        setError('Mật khẩu xác nhận không khớp')
        return
      }
      
      if (formData.password.length < 8) {
        setError('Mật khẩu phải có ít nhất 8 ký tự')
        return
      }

      if (!verificationCode || verificationCode.length !== 6) {
        setVerificationError('Vui lòng nhập mã xác thực 6 số')
        return
      }

      // Thực hiện đăng ký
      await performRegistration()
      
    } else {
      // Reset states
      setIsAccountInactive(false)
      setError('')
      

    

      const result = await login(formData.emailOrUsername, formData.password)
      
      if (result.success) {
        onSuccess?.(result.redirectTo)
      } else {

        // Kiểm tra nếu là lỗi tài khoản bị khóa
        if (result.code === 'ACCOUNT_INACTIVE') {
          setIsAccountInactive(true)
          setError('')
        } else {
          setError(result.error || 'Đăng nhập thất bại')
          setIsAccountInactive(false)
        }



      }
    }
  }

  return (
    <div className="w-full">
      {/* Account Inactive Alert */}
      {isAccountInactive && (
        <div className="mb-4 p-4 bg-orange-50 border border-orange-200 rounded-lg">
          <div className="flex items-start gap-3">
            <div className="text-orange-600 text-xl mt-0.5">⚠️</div>
            <div>
              <p className="text-orange-800 text-sm font-medium">
                Tài khoản của bạn đang bị tạm khóa
              </p>
              <p className="text-orange-700 text-xs mt-1">
                Vui lòng{' '}
                <button
                  type="button"
                  onClick={() => {
                    const subject = encodeURIComponent('Yêu cầu mở khóa tài khoản - CTUT classroom')
                    const body = encodeURIComponent(`Xin chào,

Tôi muốn yêu cầu mở khóa tài khoản của mình trên hệ thống CTUT classroom.

Thông tin tài khoản:
- Email/Username: ${formData.emailOrUsername}

Vui lòng hỗ trợ tôi giải quyết vấn đề này.

Cảm ơn!`)
                    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=nhkha070904@gmail.com&subject=${subject}&body=${body}`
                    window.open(gmailUrl, '_blank')
                  }}
                  className="text-orange-700 underline hover:text-orange-900 font-semibold"
                >
                  liên hệ với chúng tôi
                </button>
                {' '}để biết thêm thông tin.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && !isAccountInactive && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-start gap-3">
            <span className="text-red-600 text-lg">✕</span>
            <p className="text-red-700 text-sm font-medium">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'register' && (
          <>
            {/* Full Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Họ và tên <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <MdPerson className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none"
                  placeholder="Nhập họ và tên"
                />
              </div>
            </div>

            {/* Username */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tên đăng nhập <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <MdPerson className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none"
                  placeholder="Nhập tên đăng nhập"
                />
              </div>
            </div>

            {/* Role Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Vai trò <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 p-3 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="role"
                    value="student"
                    checked={formData.role === 'student'}
                    onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value as 'student' | 'teacher' }))}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span className="text-sm">Học sinh</span>
                </label>
                <label className="flex items-center gap-2 p-3 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="role"
                    value="teacher"
                    checked={formData.role === 'teacher'}
                    onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value as 'student' | 'teacher' }))}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span className="text-sm">Giáo viên</span>
                </label>
              </div>
            </div>
          </>
        )}

        {/* Email Input */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {mode === 'login' ? 'Email hoặc Tên đăng nhập' : 'Email'} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <MdEmail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type={mode === 'login' ? 'text' : 'email'}
              required
              value={mode === 'login' ? formData.emailOrUsername : formData.email}
              onChange={(e) => {
                setFormData(prev => ({
                  ...prev,
                  [mode === 'login' ? 'emailOrUsername' : 'email']: e.target.value
                }))
                if (mode === 'register' && emailError) {
                  setEmailError('')
                }
              }}
              className={`w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:outline-none ${
                emailError ? 'border-red-300 bg-red-50 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
              }`}
              placeholder={mode === 'login' ? 'Nhập email hoặc tên đăng nhập' : 'Nhập email'}
            />
          </div>
          {mode === 'register' && emailError && (
            <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 text-xs font-medium">{emailError}</p>
            </div>
          )}
        </div>

        {/* Verification Code */}
        {mode === 'register' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mã xác thực <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={verificationCode}
                onChange={(e) => {
                  setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  if (verificationError) setVerificationError('')
                }}
                className={`flex-1 min-w-0 px-2 sm:px-3 py-2 border rounded-lg focus:ring-2 focus:outline-none text-center text-lg tracking-widest font-semibold placeholder-gray-300 ${
                  verificationError ? 'border-red-300 bg-red-50 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                }`}
                placeholder="000000"
              />
              <button
                type="button"
                onClick={sendVerificationCode}
                disabled={isCodeSending || !formData.email || countdown > 0}
                className="px-2 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-xs sm:text-sm whitespace-nowrap flex-shrink-0"
              >
                {isCodeSending ? 'Đang gửi...' :
                 countdown > 0 ? `${countdown}s` :
                 (isCodeSent ? 'Gửi lại' : 'Gửi')}
              </button>
            </div>
            {verificationError && (
              <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-700 text-xs font-medium">{verificationError}</p>
              </div>
            )}
            {isCodeSent && (
              <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-blue-700 text-xs font-medium">Mã xác thực có hiệu lực trong 1 phút</p>
              </div>
            )}
          </div>
        )}

        {/* Password */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Mật khẩu <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <MdLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={formData.password}
              onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
              className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none [&::-ms-reveal]:hidden [&::-webkit-credentials-auto-fill-button]:hidden"
              placeholder="Nhập mật khẩu"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showPassword ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
            </button>
          </div>
        </div>

        {/* Confirm Password */}
        {mode === 'register' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Xác nhận mật khẩu <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <MdLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.confirmPassword}
                onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none [&::-ms-reveal]:hidden [&::-webkit-credentials-auto-fill-button]:hidden"
                placeholder="Nhập lại mật khẩu"
              />
            </div>
          </div>
        )}

        {/* Success message */}
        {mode === 'register' && isEmailVerified && (
          <div className="border border-green-200 rounded-lg p-3 bg-green-50">
            <div className="flex items-center gap-2">
              <MdVerifiedUser className="text-green-600" size={20} />
              <div>
                <h3 className="font-medium text-green-800 text-sm">Email đã được xác thực!</h3>
                <p className="text-xs text-green-700">Đang tạo tài khoản cho bạn...</p>
              </div>
            </div>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading || isCodeSending || isRegistering}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          {isRegistering ? 'Đang tạo tài khoản...' :
           isCodeSending ? 'Đang gửi mã...' :
           loading ? 'Đang xử lý...' :
           (mode === 'login' ? 'Đăng nhập' : 'Đăng ký')}
        </button>

        {/* Forgot Password Link */}
        {mode === 'login' && onForgotPassword && (
          <div className="text-center">
            <button
              type="button"
              onClick={onForgotPassword}
              className="text-sm text-blue-600 hover:text-blue-800 underline"
            >
              Quên mật khẩu?
            </button>
          </div>
        )}
      </form>

      {/* Toggle between Login/Register */}
      <div className="mt-6 pt-4 border-t border-gray-200 text-center">
        <p className="text-gray-600 text-sm">
          {mode === 'login' ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'}
          <button
            type="button"
            onClick={() => handleModeChange(mode === 'login' ? 'register' : 'login')}
            className="ml-2 text-blue-600 hover:text-blue-800 font-medium"
          >
            {mode === 'login' ? 'Đăng ký ngay' : 'Đăng nhập'}
          </button>
        </p>
      </div>
    </div>
  )
}
