'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { useRouter } from 'next/navigation'
import AuthWrapper from '@/app/components/auth/authWrapper'
import PublicHeader from '@/app/components/layout/publicHeader'
import GuideCarousel from '@/app/components/auth/GuideCarousel'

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
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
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
    <div className="min-h-screen bg-gradient-to-br from-indigo-100 via-sky-200 to-white flex flex-col">
      {/* Header */}
      <div className="relative z-30">
        <PublicHeader />
      </div>

      {/* Main Content - Two Column Layout */}
      <div className="flex-1 flex items-stretch px-3 sm:px-4 md:px-6 lg:px-8 py-2 sm:py-3 md:py-4">
        <div
          className="w-full max-w-7xl mx-auto flex flex-col 2xl:flex-row gap-3 sm:gap-4 md:gap-6 items-center 2xl:items-stretch"
          style={{ maxHeight: 'calc(100vh - 140px)' }}
        >

          {/* Left side - Guide Carousel (fills height) */}
          <div className="hidden 2xl:flex 2xl:w-[60%] h-full">
            <div className="w-full h-full">
              <GuideCarousel />
            </div>
          </div>

          {/* Right side - Login Form */}
          <div className="w-full 2xl:w-[40%] flex items-center justify-center 2xl:justify-end py-2 sm:py-3 h-full">
            <div className="w-full max-w-sm px-2 sm:px-0">
              <div className="bg-white shadow-lg sm:shadow-xl overflow-hidden flex flex-col rounded-2xl sm:rounded-3xl border-4 sm:border-6 border-white">
                <div className="p-3 sm:p-4 md:p-5 text-center">
                  <h1 className="text-xl sm:text-2xl md:text-3xl font-bold mb-1 text-gray-800">
                    Đăng nhập
                  </h1>
                  <p className="text-gray-600 text-xs sm:text-sm md:text-base">
                    Chào mừng trở lại với CTUT Test
                  </p>
                </div>

                <div
                  className="px-4 sm:px-6 md:px-8 py-2 overflow-y-auto custom-scrollbar"
                  style={{ maxHeight: 'calc(100vh - 180px)' }}
                >
                  <AuthWrapper
                    onSuccess={handleSuccess}
                    onRegisterRedirect={() => router.push('/register')}
                  />
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

    </div>
  )
}
