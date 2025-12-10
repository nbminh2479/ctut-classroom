'use client'

import Link from 'next/link'
import { FaCheckCircle, FaUser, FaSignOutAlt } from 'react-icons/fa'
import { useAuth } from './contexts/authContext'
import TakeExamButton from './components/test/takeExamButton'

export default function HomePage() {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen font-sans bg-gradient-to-br from-indigo-100 via-sky-200 to-white flex flex-col">
      {/* Navbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between px-4 sm:px-8 py-4 sm:py-6 shadow-sm bg-white/20 backdrop-blur-md">
        <div className="text-xl sm:text-2xl font-bold text-gray-800 mb-2 sm:mb-0">CTUT-CLASSROOM</div>
        
        {/* Center navigation - ẩn trên mobile */}
        <nav className="hidden sm:flex items-center justify-center flex-1 mx-8">
          <div className="flex space-x-8 text-gray-700 text-base font-medium">
            <a href="#" className="hover:text-indigo-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-white/30">
              Trang chủ
            </a>
            <Link href="/guide" className="hover:text-indigo-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-white/30">
              Hướng dẫn
            </Link>
            <Link href="/(with-sidebar)/online-classroom" className="hover:text-indigo-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-white/30">
              Lớp học trực tuyến
            </Link>
          </div>
        </nav>
        
        {/* Authentication buttons */}
        <div className="flex flex-wrap gap-2 sm:gap-3 items-center justify-center">
          {user ? (
            // Hiển thị khi đã đăng nhập
            <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-2 text-gray-700 text-center sm:text-left">
                <FaUser className="text-indigo-600" />
                <span className="text-xs sm:text-sm font-medium">{user.fullName}</span>

                <span className={`text-xs px-2 py-1 rounded-full ${
                  user.role === 'admin' 
                    ? 'bg-red-100 text-red-600' 
                    : user.role === 'teacher' 
                    ? 'bg-indigo-100 text-indigo-600' 
                    : 'bg-green-100 text-green-600'
                }`}>
                  {user.role === 'admin' ? 'Quản trị viên' : user.role === 'teacher' ? 'Giáo viên' : 'Học sinh'}
                </span>
              </div>
              <div className="flex gap-2">
                <Link href={user.role === 'admin' ? '/admin' : '/dashboard'}>
                  <button className="bg-indigo-600 text-white px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm hover:bg-indigo-700 transition">
                    Dashboard
                  </button>
                </Link>
                <button 
                  onClick={logout}
                  className="bg-gray-100 text-gray-600 px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm hover:bg-gray-200 transition flex items-center gap-1 sm:gap-2"
                >
                  <FaSignOutAlt size={10} />
                  Đăng xuất
                </button>
              </div>
            </div>
          ) : (
            // Hiển thị khi chưa đăng nhập
            <div className="flex gap-2">
              <Link href="/login">
                <button className="bg-indigo-600 text-white px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm hover:bg-indigo-700 transition">Đăng nhập</button>
              </Link>
              <Link href="/register">
                <button className="bg-indigo-100 text-indigo-600 px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm hover:bg-indigo-200 transition">Đăng ký</button>
              </Link>
            </div>
          )}
        </div>
      </div>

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
        
        {/* Note cho nút Làm bài kiểm tra */}
        <div className="mt-4">
          <p className="text-xs text-gray-500 italic">* Làm bài kiểm tra không cần đăng nhập</p>
        </div>
      </div>

      {/* New Classroom System Section */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white/60 backdrop-blur-sm rounded-2xl p-8 border border-white/20 shadow-lg">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800 mb-4">🎓 Lớp học trực tuyến với AI</h2>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Trải nghiệm lớp học trực tuyến thông minh với AI hỗ trợ, live streaming, và quản lý tài liệu tự động
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 mb-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🤖</span>
              </div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">AI Trợ giảng thông minh</h3>
              <p className="text-gray-600">
                AI tự động học tài liệu giảng dạy và trả lời câu hỏi của học sinh 24/7
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">📹</span>
              </div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">Live Session tích hợp</h3>
              <p className="text-gray-600">
                Tạo buổi học trực tuyến với Jitsi Meet, chia sẻ màn hình và tương tác real-time
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">📚</span>
              </div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">Quản lý tài liệu tự động</h3>
              <p className="text-gray-600">
                Upload tài liệu và AI tự động tạo tóm tắt, key points cho việc học tập hiệu quả
              </p>
            </div>
          </div>

          <div className="text-center">
            <Link href="/(with-sidebar)/online-classroom" className="inline-flex items-center space-x-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white px-8 py-4 rounded-full text-lg font-medium hover:from-blue-700 hover:to-purple-700 transition-all duration-300 shadow-lg">
              <span>🚀 Khám phá lớp học AI</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
