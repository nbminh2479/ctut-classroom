'use client'

import React, { useState } from 'react'
import AuthForm from './authForm'
import ForgotPasswordForm from './forgotPasswordForm'

interface Props {
  initialMode?: 'login' | 'register'
  onSuccess?: (redirectTo?: string) => void
  onLoginRedirect?: () => void // Callback khi cần redirect đến trang login
  onRegisterRedirect?: () => void // Callback khi cần redirect đến trang register riêng
}

type ViewMode = 'login' | 'register' | 'forgot-password'

export default function AuthWrapper({ 
  initialMode = 'login', 
  onSuccess, 
  onLoginRedirect,
  onRegisterRedirect 
}: Props) {
  const [viewMode, setViewMode] = useState<ViewMode>(initialMode)

  const handleModeChange = (mode: 'login' | 'register') => {
    if (mode === 'register' && onRegisterRedirect) {
      // Nếu có callback redirect, sử dụng nó thay vì thay đổi local state
      onRegisterRedirect()
    } else if (mode === 'login' && onLoginRedirect) {
      // Tương tự cho login redirect
      onLoginRedirect()
    } else {
      setViewMode(mode)
    }
  }

  const handleForgotPassword = () => {
    setViewMode('forgot-password')
  }

  const handleBackToLogin = () => {
    setViewMode('login')
  }

  const handleForgotPasswordSuccess = () => {
    // Sau khi reset password thành công, quay lại login và hiển thị thông báo
    setViewMode('login')
    // Có thể thêm toast notification ở đây
  }

  if (viewMode === 'forgot-password') {
    return (
      <ForgotPasswordForm 
        onBackToLogin={handleBackToLogin}
        onSuccess={handleForgotPasswordSuccess}
      />
    )
  }

  return (
    <AuthForm 
      mode={viewMode as 'login' | 'register'}
      onModeChange={handleModeChange}
      onForgotPassword={handleForgotPassword}
      onSuccess={onSuccess}
      onLoginRedirect={onLoginRedirect}
    />
  )
}
