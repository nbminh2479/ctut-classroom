'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { useRouter } from 'next/navigation'
import AuthWrapper from '@/app/components/auth/authWrapper'
import PublicHeader from '@/app/components/layout/publicHeader'
import ImageCarousel from '@/app/components/auth/ImageCarousel'

const LOGIN_IMAGES = [
  '/assets/login/Login1.jpg',
  '/assets/login/Login2.jpg',
  '/assets/login/Login3.jpg',
  '/assets/login/Login4.jpg'
]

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

      {/* Main Content - Split Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[2fr_1fr]" style={{ minHeight: '650px' }}>
        {/* Left Side - Carousel */}
        <div className="relative hidden lg:block pl-12 pr-6" style={{ paddingTop: '32px', paddingBottom: '32px' }}>
          <div className="h-full overflow-hidden" style={{ 
            WebkitMaskImage: 'linear-gradient(to right, transparent, black 2%, black 98%, transparent), linear-gradient(to bottom, transparent, black 2%, black 98%, transparent)',
            WebkitMaskComposite: 'source-in',
            maskImage: 'linear-gradient(to right, transparent, black 2%, black 98%, transparent), linear-gradient(to bottom, transparent, black 2%, black 98%, transparent)',
            maskComposite: 'intersect'
          }}>
            <ImageCarousel images={LOGIN_IMAGES} interval={5000} />
          </div>
        </div>

        {/* Right Side - Login Form */}
        <div className="relative flex items-start justify-center px-4 sm:px-8" style={{ paddingTop: '35px', paddingBottom: '5px' }}>
          <div className="w-full" style={{ maxWidth: '408px' }}>
            <div className="shadow-lg overflow-hidden" style={{ 
              height: '540px',
              borderRadius: '19px',
              border: '6px solid white',
              WebkitMaskImage: 'linear-gradient(to right, transparent, black 2%, black 98%, transparent), linear-gradient(to bottom, transparent, black 2%, black 98%, transparent)',
              WebkitMaskComposite: 'source-in',
              maskImage: 'linear-gradient(to right, transparent, black 2%, black 98%, transparent), linear-gradient(to bottom, transparent, black 2%, black 98%, transparent)',
              maskComposite: 'intersect'
            }}>
              <div className="p-4 text-center">
                <h1 className="text-2xl sm:text-3xl font-bold mb-1 text-gray-800">Đăng nhập</h1>
                <p className="text-gray-600 text-sm sm:text-base">Chào mừng trở lại với CTUT Test</p>
              </div>
              
              <div className="px-6 sm:px-8 py-2 overflow-y-auto custom-scrollbar" style={{ height: 'calc(540px - 100px)' }}>
                <AuthWrapper 
                  onSuccess={handleSuccess}
                  onRegisterRedirect={() => router.push('/register')}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white/30 backdrop-blur-sm border-t border-white/20 py-3">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-gray-700 font-medium text-sm">Edit By Deck Quan Tam</p>
        </div>
      </footer>
    </div>
  )
}
