'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { useRouter } from 'next/navigation'

import AuthWrapper from '@/app/components/auth/authWrapper'


import Link from 'next/link'
import { MdArrowBack } from 'react-icons/md'

export default function LoginPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {

    // Nếu đã đăng nhập, chuyển hướng về dashboard/admin dựa trên role
    if (user) {
      if (user.role === 'admin') {
        router.push('/admin')
      } else {
        router.push('/dashboard')
      }

   

    } else {
      setIsLoading(false)
    }
  }, [user, router])

  const handleSuccess = () => {
    // Redirect dựa trên role
    if (user?.role === 'admin') {
      router.push('/admin')
    } else {
      router.push('/dashboard')
    }

  

  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-lg p-8">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-gray-600">Đang kiểm tra đăng nhập...</span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Back button */}
        <div className="mb-6">
          <Link 
            href="/"
            className="flex items-center gap-2 text-blue-700 hover:text-blue-900 transition-colors"
          >
            <MdArrowBack size={20} />
            <span>Về trang chủ</span>
          </Link>
        </div>

        {/* Login Form */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="bg-blue-600 text-white p-6 text-center">
            <h1 className="text-2xl font-bold">CTUT Test System</h1>
            <p className="text-blue-100 mt-2">Hệ thống tạo và quản lý bài kiểm tra</p>
          </div>
          
          <div className="p-6">
            <AuthWrapper 
              onSuccess={handleSuccess}
              onRegisterRedirect={() => router.push('/register')}
            />
          </div>
        </div>

      </div>
    </div>
  )
}
