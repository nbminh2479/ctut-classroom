'use client'

import React, { useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { useRouter } from 'next/navigation'
import CreateTestButton from '@/app/components/test/createTestButton'

function Page() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()

  // Kiểm tra quyền truy cập - chỉ giáo viên mới được tạo test
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">Đang tải...</div>
      </div>
    )
  }

  if (user && user.role !== 'teacher') {
    if (typeof window !== 'undefined') {
      window.location.replace('/not-found');
    }
    return null;
  }

  // Authentication modal - similar to dashboard
  if (!user) {
    return (
      <div className="h-screen flex">
        <main className="flex-grow bg-gray-100 p-6 mt-3 mb-3 md:mr-3 overflow-auto flex flex-col items-center justify-center rounded-4xl shadow-lg">
          <div className="bg-white/80 backdrop-blur-lg border border-white/20 rounded-2xl shadow-2xl p-8 w-full max-w-md mx-4 relative">
            {/* Glass morphism overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-white/5 rounded-2xl"></div>
            
            <div className="relative z-10 text-center">
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Yêu cầu đăng nhập</h2>
              <p className="text-gray-600 mb-6">
                Bạn cần đăng nhập để truy cập trang này. Vui lòng đăng nhập với tài khoản giáo viên hoặc học sinh.
              </p>
              
              <div className="space-y-3">
                <a
                  href="/login"
                  className="w-full bg-blue-600/90 backdrop-blur-sm text-white py-3 px-6 rounded-lg hover:bg-blue-700/90 transition block text-center font-medium"
                >
                  Đăng nhập
                </a>
                <a
                  href="/"
                  className="w-full border border-gray-300/50 bg-gray-100/50 backdrop-blur-sm py-3 px-6 rounded-lg hover:bg-gray-200/50 transition block text-center"
                >
                  Về trang chủ
                </a>
              </div>
            </div>
          </div>
        </main>
      </div>
    )
  }
  return (
    <div className='h-screen flex flex-row'>
      <main className='flex-grow bg-gray-100 p-6 mt-3 mb-3 md:mr-3 overflow-auto flex flex-col items-center justify-center rounded-4xl shadow-lg'>

        <div className='text-center mb-8'>
          <h1 className='text-3xl font-bold text-blue-800'>Chọn loại bài kiểm tra muốn tạo</h1>
          <p className='text-lg text-gray-600'>
            Để tạo bài kiểm tra vui lòng xem hướng dẫn thiết lập cấu trúc file Excel câu hỏi{' '}
            <a href="/guide" className="text-blue-600 underline hover:text-blue-800 transition">tại đây</a>.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center gap-6 md:flex-row mt-10 px-4">
          <div className="flex flex-col md:flex-row items-center justify-center gap-4">
            <CreateTestButton />
          </div>
        </div>
      </main>
    </div>
  )
}

export default Page
