'use client'

import React, { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { useRouter } from 'next/navigation'
import AuthWrapper from '@/app/components/auth/authWrapper'
import PublicHeader from '@/app/components/layout/publicHeader'
import GuideCarousel from '@/app/components/auth/GuideCarousel'
import { cleanupExamSecurityState } from '@/components/ExamSecurityMonitor'

const REASON_MESSAGES: Record<string, string> = {
  force_logout: 'Bạn đã đăng nhập từ thiết bị khác. Phiên làm việc trên thiết bị này đã bị kết thúc.',
  session_expired: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
}

export default function LoginPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null)
  // 🔧 FIX: Ngăn useEffect auto-redirect về /dashboard khi có bài làm dở cần redirect về /take-test
  const skipAutoRedirectRef = useRef(false)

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

    // 🔧 Safety net: Cleanup mọi residual exam security CSS/state khi login page mount
    // Phòng trường hợp ExamSecurityMonitor không cleanup được (crash, force close, etc.)
    cleanupExamSecurityState()
      // Reset __skipBeforeUnload flag
      ; (window as Window & { __skipBeforeUnload?: boolean }).__skipBeforeUnload = false
  }, [])

  useEffect(() => {
    // Nếu đã đăng nhập, chuyển hướng về dashboard/admin dựa trên role
    if (user) {
      // 🔧 FIX: Không auto-redirect nếu đang chờ redirect về /take-test (bài làm dở)
      if (skipAutoRedirectRef.current) {
        return
      }
      if (user.role === 'admin') {
        router.push('/admin')
      } else {
        router.push('/dashboard')
      }
    } else {
      setIsLoading(false)
    }
  }, [user, router])

  const handleSuccess = (redirectTo?: string) => {
    if (redirectTo) {
      // Có bài làm dở → hard redirect đến trang thi để khôi phục session
      skipAutoRedirectRef.current = true
      window.location.href = redirectTo
      return
    }
    // Redirect bình thường dựa trên role (useEffect cũng sẽ handle, nhưng gọi tường minh cho chắc)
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

        {/* Navigation/Carousel overlay doesn't need pointer-events-none if we use explicit layout */}
        <div className="relative z-20 flex items-center justify-center md:justify-end min-h-full md:h-full px-4 sm:px-8 md:px-12 lg:px-20 py-8 md:py-4">
          <div className="w-full max-w-sm md:max-h-full flex flex-col md:min-h-0 bg-transparent">
            {/* 🔧 FIX: Đảm bảo pointer-events hoạt động trên form */}
            <div className="bg-white/95 backdrop-blur-3xl shadow-2xl overflow-hidden flex flex-col md:h-[520px] md:max-h-full rounded-2xl sm:rounded-3xl border border-white/60 md:min-h-0 relative z-30">
              <div className="p-4 sm:p-5 md:p-6 text-center flex-shrink-0">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold mb-1 text-gray-800">
                  Đăng nhập
                </h1>
                <p className="text-gray-600 text-xs sm:text-sm md:text-base">
                  Chào mừng trở lại với CTUT classroom
                </p>
              </div>

              <div className="px-5 sm:px-7 md:px-9 py-3 flex-1 md:overflow-y-auto md:custom-scrollbar md:min-h-0 pb-6 md:pb-3">
                <AuthWrapper
                  onSuccess={handleSuccess}
                  onRegisterRedirect={() => router.push('/register')}
                />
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

