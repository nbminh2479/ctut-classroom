'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { useRouter } from 'next/navigation'
import AuthWrapper from '@/app/components/auth/authWrapper'
import PublicHeader from '@/app/components/layout/publicHeader'
import GuideCarousel from '@/app/components/auth/GuideCarousel'

const REASON_MESSAGES: Record<string, string> = {
  force_logout: 'Bạn đã đăng nhập từ thiết bị khác. Phiên làm việc trên thiết bị này đã bị kết thúc.',
  session_expired: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
}

export default function LoginPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const reason = params.get('reason')
    if (reason && REASON_MESSAGES[reason]) {
      setNoticeMessage(REASON_MESSAGES[reason])
      // Xóa query param khỏi URL mà không reload trang
      params.delete('reason')
      const newUrl = params.toString() ? `${window.location.pathname}?${params}` : window.location.pathname
      window.history.replaceState({}, '', newUrl)
    }
  }, [])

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

      {/* Modal thông báo khi bị đăng xuất từ thiết bị khác */}
      {noticeMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-2xl shadow-2xl p-6 mx-4 max-w-sm w-full text-center">
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-yellow-100 flex items-center justify-center">
                <svg className="w-8 h-8 text-yellow-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                </svg>
              </div>
            </div>
            <h2 className="text-lg font-semibold text-gray-800 mb-2">Thông báo</h2>
            <p className="text-gray-600 text-sm mb-6">{noticeMessage}</p>
            <button
              onClick={() => setNoticeMessage(null)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-xl transition-colors"
            >
              Xác nhận
            </button>
          </div>
        </div>
      )}

    </div>
  )
}

