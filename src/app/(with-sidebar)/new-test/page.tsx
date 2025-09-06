'use client'

import React from 'react'
import WordUploadButtonEnhanced from '@/app/components/upload/wordUploadButtonEnhanced'
import BackButton from '@/app/components/layout/backButton'
import { useAuth } from '@/app/contexts/authContext'

function Page() {
  const { user } = useAuth()

  return (
    <div className='h-screen bg-blue-800 flex items-center justify-center p-4'>
      <div className='flex w-full h-full rounded-4xl overflow-hidden shadow-lg'>
        <main className='flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-10 overflow-auto'>
          <div className='mb-6 flex justify-between items-center'>
            <BackButton />
            {user && (
              <div className="bg-white rounded-lg px-4 py-2 shadow-sm">
                <span className="text-sm text-gray-600">Xin chào, </span>
                <span className="font-medium text-blue-800">{user.fullName}</span>
                <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                  {user.role === 'teacher' ? 'Giáo viên' : 'Học sinh'}
                </span>
              </div>
            )}
          </div>
          <div className='max-w-6xl mx-auto'>
            <div className='text-center mb-8'>
              <h1 className='text-3xl font-bold text-blue-800'>
                Tạo bài kiểm tra
              </h1>
              <p className='text-lg text-gray-600'>
                {user 
                  ? 'Tạo bài kiểm tra nhanh chóng với cấu hình đơn giản hoặc nâng cao'
                  : 'Vui lòng đăng nhập để tạo bài kiểm tra'
                }
              </p>
              {!user && (
                <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-yellow-800 text-sm">
                    <strong>Lưu ý:</strong> Bạn cần đăng nhập với vai trò <strong>Giáo viên</strong> để tạo bài kiểm tra.
                    Học sinh chỉ có thể làm bài kiểm tra.
                  </p>
                </div>
              )}
            </div>

            <div className='flex justify-center mt-10'>
              <WordUploadButtonEnhanced setQuestions={(questions: any) => console.log('Questions loaded:', questions)} />
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default Page
