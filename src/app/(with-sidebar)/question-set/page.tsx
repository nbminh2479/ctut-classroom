'use client'
import React, { useEffect } from 'react'
import { useMediaQuery } from '@mui/material'
import { useAuth } from '../../contexts/authContext'
import { useRouter } from 'next/navigation'
import QuestionSetList from '../../components/question/QuestionSetList'

function Page() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const isMobile = useMediaQuery('(max-width: 768px)')

  // Kiểm tra quyền truy cập - chỉ giáo viên mới được quản lý bộ câu hỏi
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

  if (!user) {
    return (
      <div className="h-screen flex">
        <main className={isMobile 
          ? 'flex-grow bg-gray-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
          : 'flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
        }>
          <div className="flex items-center justify-center h-full">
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
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className='h-screen flex'>
      <main className={isMobile 
        ? 'flex-grow bg-gradient-to-br from-blue-50 via-white to-purple-50 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
        : 'flex-grow bg-gradient-to-br from-blue-50 via-white to-purple-50 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
      }>
        <QuestionSetList 
          teacherId={user.id} 
          teacherName={user.fullName}
        />
      </main>
    </div>
  )
}

export default Page
