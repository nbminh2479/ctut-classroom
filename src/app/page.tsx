'use client'

import Link from 'next/link'
import { FaCheckCircle } from 'react-icons/fa'
import TakeExamButton from './components/test/takeExamButton'
import PublicHeader from './components/layout/publicHeader'
import { useAuth } from './contexts/authContext'

export default function HomePage() {
  const { user } = useAuth()
  
  return (
    <div className="min-h-screen font-sans bg-gradient-to-br from-indigo-100 via-sky-200 to-white flex flex-col">
      {/* Navbar */}
      <PublicHeader />

      {/* Banner */}
      <div className="flex-grow flex flex-col items-center justify-center px-4 sm:px-8 py-8 sm:py-12 lg:px-24 text-center">
        <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-gray-900 mb-2 px-2">
          Tạo bài thi trắc nghiệm trực tuyến
        </h1>
        <p className="text-gray-600 text-sm sm:text-base md:text-lg mt-2 max-w-2xl px-4">
          Tạo đề thi nhanh chóng, dễ dàng và tiện lợi cho học sinh và giáo viên.
        </p>

        {/* Ưu điểm */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6 mt-8 sm:mt-10 text-sm text-gray-700 px-4">
          {[
            { delay: '0ms', title: 'Đơn giản', desc: 'Tạo đề thi trong vài bước' },
            { delay: '300ms', title: 'Nhanh chóng', desc: 'Không cần cài đặt phần mềm' },
            { delay: '600ms', title: 'Tiện lợi', desc: 'Sử dụng mọi lúc, mọi nơi' },
          ].map(({ delay, title, desc }) => (
            <div key={delay} className="flex flex-col items-center space-y-1 animate-fade-in p-4 bg-white/30 rounded-lg backdrop-blur-sm">
              <FaCheckCircle className="text-blue-500 text-lg sm:text-xl" />
              <span className="font-medium text-sm sm:text-base">{title}</span>
              <p className="text-xs text-center text-gray-500">{desc}</p>
            </div>
          ))}
        </div>

        {/* Mobile navigation - hiển thị trên mobile */}
        <div className="flex sm:hidden gap-4 mt-6">
          <Link href="/guide" className="text-indigo-600 hover:text-indigo-800 transition-colors duration-200 px-3 py-2 rounded-lg bg-white/30">
            Hướng dẫn
          </Link>
        </div>

        {/* Action buttons */}
        <div className="mt-8 sm:mt-12 flex flex-col sm:flex-row gap-3 sm:gap-4 items-center justify-center w-full px-4">
          {user ? (
            // Hiển thị khi đã đăng nhập
            <>
              <Link href="/dashboard" className="w-full sm:w-auto">
                <button className="w-full bg-indigo-500 hover:bg-indigo-600 text-white px-6 sm:px-8 md:px-12 py-3 sm:py-4 md:py-5 rounded-full text-base sm:text-lg shadow-xl transition-all duration-300">
                  Tạo bài kiểm tra
                </button>
              </Link>
              <div className="w-full sm:w-auto">
                <TakeExamButton />
              </div>
            </>
          ) : (
            // Hiển thị khi chưa đăng nhập
            <>
              <Link href="/login" className="w-full sm:w-auto">
                <button className="w-full bg-indigo-500 hover:bg-indigo-600 text-white px-6 sm:px-8 md:px-12 py-3 sm:py-4 md:py-5 rounded-full text-base sm:text-lg shadow-xl transition-all duration-300">
                  Đăng nhập để tạo bài kiểm tra
                </button>
              </Link>
              <div className="w-full sm:w-auto">
                <TakeExamButton />
              </div>
            </>
          )}
        </div>
      
      </div>

      {/* New Classroom System Section */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white/60 backdrop-blur-sm rounded-2xl p-8 border border-white/20 shadow-lg">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800 mb-4">🎓 Lớp học trực tuyến với AI</h2>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Trải nghiệm lớp học trực tuyến thông minh với AI hỗ trợ giải đáp 24/7, live streaming, và quản lý lớp học hiệu quả  
            </p>
          </div>

          

         
        </div>
      </div>
    </div>
  )
}
