'use client'
import React, { useState } from 'react'
import { useMediaQuery } from '@mui/material'
import { useAuth } from '../../contexts/authContext'
import QuestionBankManager from '../../components/question/questionBankManager'
import { MdCloudUpload, MdLibraryBooks } from 'react-icons/md'
import type { QuestionSet } from '../../types'

function Page() {
  const { user } = useAuth()
  const isMobile = useMediaQuery('(max-width: 768px)')
  const [currentView, setCurrentView] = useState<'browse' | 'upload'>('browse')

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
        ? 'flex-grow bg-gray-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
        : 'flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
      }>
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
         
          
     
        </div>

        <div className="bg-white rounded-xl shadow-sm">
          <QuestionBankManager
            onQuestionSetSelect={(questionSet) => {
              console.log('Selected question set:', questionSet)
              // Handle question set selection for creating a new test
              // This could navigate to test creation with pre-selected questions
            }}
            onQuestionSetDetails={(questionSet) => {
              console.log('Viewing details of question set:', questionSet)
              // Handle viewing question set details
            }}
          />
        </div>

        {/* hướng dẫn */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-blue-800 mb-3">
            Hướng dẫn sử dụng ngân hàng câu hỏi
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-blue-700">
            <div>
              <h4 className="font-medium mb-2">📥 Tải lên bộ câu hỏi:</h4>
              <ul className="space-y-1 ml-4">
                <li>• Chuẩn bị file Excel với cột Question, Answer1-Answer4</li>
                <li>• Phân loại câu hỏi theo mức độ (Thông hiểu, Vận dụng, Vận dụng cao)</li>
                <li>• Thiết lập quyền chia sẻ (công khai/riêng tư)</li>
                <li>• Nhập tên môn học và thông tin mô tả</li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-medium mb-2">📚 Sử dụng bộ câu hỏi:</h4>
              <ul className="space-y-1 ml-4">
                <li>• Chọn &ldquo;Chọn&rdquo; để sử dụng toàn bộ bộ câu hỏi cho bài kiểm tra mới</li>
                <li>• Chọn &ldquo;Xem chi tiết&rdquo; để xem nội dung các câu hỏi trong bộ đề</li>
                <li>• Lọc theo môn học và người tạo</li>
                <li>• Tìm kiếm theo tên hoặc thẻ</li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default Page
