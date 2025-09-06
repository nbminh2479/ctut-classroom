'use client'

import React, { useState, useEffect } from 'react'

import { MdEmail, MdLock, MdPerson, MdVisibility, MdVisibilityOff, MdVerifiedUser, MdSend } from 'react-icons/md'

import { useAuth } from '../../contexts/authContext'

interface Props {
  mode: 'login' | 'register'
  onModeChange: (mode: 'login' | 'register') => void

  onForgotPassword?: () => void // Thêm callback cho forgot password
  onSuccess?: () => void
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
        onSuccess?.()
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
    <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md mx-auto">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">
          {mode === 'login' ? 'Đăng nhập' : 'Đăng ký'}
        </h2>
        <p className="text-gray-600 mt-2">
          {mode === 'login' 
            ? 'Đăng nhập để truy cập hệ thống'
            : 'Tạo tài khoản mới'
          }
        </p>
      </div>


      {/* Thông báo tài khoản bị khóa */}
      {isAccountInactive && (
        <div className="mb-4 p-4 bg-orange-50 border border-orange-200 rounded-lg">
          <div className="flex items-start gap-2">
            <div className="text-orange-600 mt-0.5">⚠️</div>
            <div>
              <p className="text-orange-800 text-sm">
                Tài khoản của bạn đang bị tạm khóa. Vui lòng{' '}
                <button
                  type="button"
                  onClick={() => {
                    const subject = encodeURIComponent('Yêu cầu mở khóa tài khoản - CTUT Test System')
                    const body = encodeURIComponent(`Xin chào,

Tôi muốn yêu cầu mở khóa tài khoản của mình trên hệ thống CTUT Test.

Thông tin tài khoản:
- Email/Username: ${formData.emailOrUsername}

Vui lòng hỗ trợ tôi giải quyết vấn đề này.

Cảm ơn!`)
                    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=nhkha070904@gmail.com&subject=${subject}&body=${body}`
                    window.open(gmailUrl, '_blank')
                  }}
                  className="text-orange-700 underline hover:text-orange-900 font-medium"
                >
                  liên hệ với chúng tôi
                </button>
                {' '}để biết thêm thông tin.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Chỉ hiển thị error chung cho các lỗi không phải verification và không phải tài khoản bị khóa */}
      {error && !isAccountInactive && (

     

        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'register' && (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Họ và tên *
              </label>
              <div className="relative">
                <MdPerson className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Nhập họ và tên"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tên đăng nhập *
              </label>
              <div className="relative">
                <MdPerson className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Nhập tên đăng nhập"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Vai trò *
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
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
                <label className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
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

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {mode === 'login' ? 'Email hoặc Tên đăng nhập *' : 'Email *'}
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
                // Clear email error khi user chỉnh sửa email
                if (mode === 'register' && emailError) {
                  setEmailError('')
                }
              }}
              className={`w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-blue-500 focus:border-blue-500 ${
                emailError ? 'border-red-300 bg-red-50' : 'border-gray-300'
              }`}
              placeholder={mode === 'login' ? 'Nhập email hoặc tên đăng nhập' : 'Nhập email'}
            />
          </div>
          {/* Hiển thị email error */}
          {mode === 'register' && emailError && (
            <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 text-sm">{emailError}</p>
            </div>
          )}
        </div>

        {/* Ô nhập mã xác thực cho register - hiển thị cùng với email */}
        {mode === 'register' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mã xác thực *
            </label>
            <div className="flex gap-2">
              <div className="flex-1">
                <input
                  type="text"
                  maxLength={6}
                  value={verificationCode}
                  onChange={(e) => {
                    setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    // Clear error khi user bắt đầu nhập
                    if (verificationError) setVerificationError('')
                  }}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-blue-500 focus:border-blue-500 text-center text-lg tracking-widest ${
                    verificationError ? 'border-red-300 bg-red-50' : 'border-gray-300'
                  }`}
                  placeholder="000000"
                />
              </div>
              <button
                type="button"
                onClick={sendVerificationCode}
                disabled={isCodeSending || !formData.email || countdown > 0}
                className="px-4 py-2 text-blue-600 bg-white border border-blue-600 rounded-lg hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm whitespace-nowrap"
              >
                {isCodeSending ? 'Đang gửi...' : 
                 countdown > 0 ? `Gửi lại (${countdown}s)` :
                 (isCodeSent ? 'Gửi lại mã' : 'Gửi mã')}
              </button>
            </div>
            {/* Hiển thị verification error */}
            {verificationError && (
              <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-700 text-sm">{verificationError}</p>
              </div>
            )}
            {/* Hiển thị thông báo thời gian hết hạn */}
            {isCodeSent && (
              <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-blue-700 text-sm">
                  ⏱️ Mã xác thực có hiệu lực trong 1 phút. Vui lòng kiểm tra email và nhập mã.
                </p>
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Mật khẩu *
          </label>
          <div className="relative">
            <MdLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={formData.password}
              onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
              className="w-full pl-10 pr-12 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 [&::-ms-reveal]:hidden [&::-webkit-credentials-auto-fill-button]:hidden"
              placeholder="Nhập mật khẩu"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 z-10"
            >
              {showPassword ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
            </button>
          </div>
        </div>

        {mode === 'register' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Xác nhận mật khẩu *
            </label>
            <div className="relative">
              <MdLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.confirmPassword}
                onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 [&::-ms-reveal]:hidden [&::-webkit-credentials-auto-fill-button]:hidden"
                placeholder="Nhập lại mật khẩu"
              />
            </div>
          </div>
        )}

        {/* Thông báo đăng ký thành công */}
        {mode === 'register' && isEmailVerified && (
          <div className="border border-green-200 rounded-lg p-4 bg-green-50">
            <div className="flex items-center gap-2">
              <MdVerifiedUser className="text-green-600" size={20} />
              <div>
                <h3 className="font-medium text-green-800">Email đã được xác thực!</h3>
                <p className="text-sm text-green-700">Đang tạo tài khoản cho bạn...</p>
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || isCodeSending || isRegistering}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition font-medium"
        >
          {isRegistering ? 'Đang tạo tài khoản...' : 
           isCodeSending ? 'Đang gửi mã...' : 
           loading ? 'Đang xử lý...' : 
           (mode === 'login' ? 'Đăng nhập' : 'Đăng ký')}
        </button>

        {/* Link quên mật khẩu chỉ hiển thị trong mode login */}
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

      <div className="mt-6 text-center">
        <p className="text-gray-600">
          {mode === 'login' ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'}
          <button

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
