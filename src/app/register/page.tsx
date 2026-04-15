'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { useRouter } from 'next/navigation'
import AuthWrapper from '@/app/components/auth/authWrapper'
import PublicHeader from '@/app/components/layout/publicHeader'
import GuideCarousel from '@/app/components/auth/GuideCarousel'

export default function RegisterPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Nếu đã đăng nhập, chuyển hướng về dashboard
    if (user) {
      router.push('/dashboard')
    } else {
      setIsLoading(false)
    }
  }, [user, router])

  const handleSuccess = () => {
    // Sau khi đăng ký thành công, chuyển về trang đăng nhập
    router.push('/login')
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-lg p-8">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-gray-600">Đang kiểm tra đăng nhập...</span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen md:h-screen md:max-h-screen flex flex-col md:overflow-hidden">
      {/* Header - separate, not overlapped */}
      <div className="relative z-30 bg-gradient-to-br from-indigo-100 via-sky-200 to-white">
        <PublicHeader />
      </div>

      {/* Content area: carousel background + form overlay */}
      <div className="relative flex-1 min-h-0">
        {/* Fullscreen Guide Carousel Background - only below header */}
        <div className="absolute inset-0 z-0">
          <GuideCarousel fullscreen />
        </div>

        {/* Register Form - overlay on top of carousel */}
        <div className="relative z-20 flex items-center justify-center md:justify-end min-h-full md:h-full px-4 sm:px-8 md:px-12 lg:px-20 py-8 md:py-4 pointer-events-none">
          <div className="w-full max-w-sm md:max-h-full flex flex-col pointer-events-auto md:min-h-0">
            <div className="bg-white/95 backdrop-blur-3xl shadow-2xl overflow-hidden flex flex-col md:h-[520px] md:max-h-full rounded-2xl sm:rounded-3xl border border-white/60 md:min-h-0">
              <div className="p-4 sm:p-5 md:p-6 text-center flex-shrink-0">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold mb-1 text-gray-800">
                  Đăng ký
                </h1>
                <p className="text-gray-600 text-xs sm:text-sm md:text-base">
                  Tạo tài khoản mới với CTUT classroom
                </p>
              </div>

              <div className="px-5 sm:px-7 md:px-9 py-3 flex-1 md:overflow-y-auto md:custom-scrollbar md:min-h-0 pb-6 md:pb-3">
                <AuthWrapper
                  initialMode="register"
                  onSuccess={handleSuccess}
                  onLoginRedirect={() => router.push('/login')}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}
