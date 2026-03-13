'use client'

import Link from 'next/link'
import { FaCheckCircle, FaUser, FaSignOutAlt } from 'react-icons/fa'
import { useAuth } from '../../contexts/authContext'
import TakeExamButton from '../test/takeExamButton'

export default function HomePageClient() {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen font-sans bg-gradient-to-br from-indigo-100 via-sky-200 to-white flex flex-col">
      {/* Navbar */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-6 shadow-sm bg-white/20 backdrop-blur-md">
        <div className="text-2xl font-bold text-gray-800">CTUT-CLASSROOM</div>
        <nav className="hidden md:flex space-x-6 text-gray-700 text-base">
          <a href="#" className="hover:text-indigo-600 transition">Trang chủ</a>
          <a href="#" className="hover:text-indigo-600 transition">Hướng dẫn</a>
        </nav>
        
        {/* Authentication buttons */}
        <div className="flex flex-wrap gap-3 items-center">
          {user ? (
            // Hiển thị khi đã đăng nhập
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-gray-700">
                <FaUser className="text-indigo-600" />
                <span className="text-sm font-medium">{user.fullName}</span>
                <span className="text-xs bg-indigo-100 text-indigo-600 px-2 py-1 rounded-full">
                  {user.role === 'teacher' ? 'Giáo viên' : 'Học sinh'}
                </span>
              </div>
              <Link href="/dashboard">
                <button className="bg-indigo-600 text-white px-4 py-2 rounded-full text-sm hover:bg-indigo-700 transition">
                  Dashboard
                </button>
              </Link>
              <button 
                onClick={() => logout()}
                className="bg-gray-100 text-gray-600 px-4 py-2 rounded-full text-sm hover:bg-gray-200 transition flex items-center gap-2"
              >
                <FaSignOutAlt size={12} />
                Đăng xuất
              </button>
            </div>
          ) : (
            // Hiển thị khi chưa đăng nhập
            <>
              <Link href="/login">
                <button className="bg-indigo-600 text-white px-4 py-2 rounded-full text-sm hover:bg-indigo-700 transition">Đăng nhập</button>
              </Link>
              <Link href="/register">
                <button className="bg-indigo-100 text-indigo-600 px-4 py-2 rounded-full text-sm hover:bg-indigo-200 transition">Đăng ký</button>
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Banner */}
      <div className="flex-grow flex flex-col items-center justify-center px-8 py-12 lg:px-24 text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 mb-2">
          Tạo bài thi trắc nghiệm trực tuyến
        </h1>
        <p className="text-gray-600 text-base md:text-lg mt-2 max-w-2xl">
          Tạo đề thi nhanh chóng, dễ dàng và tiện lợi cho học sinh và giáo viên.
        </p>

        {/* Ưu điểm */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-6 mt-10 text-sm text-gray-700">
          {[
            { delay: '0ms', title: 'Đơn giản', desc: 'Tạo đề thi trong vài bước' },
            { delay: '300ms', title: 'Nhanh chóng', desc: 'Không cần cài đặt phần mềm' },
            { delay: '600ms', title: 'Tiện lợi', desc: 'Sử dụng mọi lúc, mọi nơi' },
          ].map(({ delay, title, desc }) => (
            <div key={delay} className={`flex flex-col items-center space-y-1 animate-fade-in delay-[${delay}]`}>
              <FaCheckCircle className="text-blue-500 text-xl" />
              <span className="font-medium">{title}</span>
              <p className="text-xs text-center text-gray-500">{desc}</p>
            </div>
          ))}
        </div>

        {/* Action buttons */}
        <div className="mt-12 flex flex-col sm:flex-row gap-4 items-center">
          {user ? (
            // Hiển thị khi đã đăng nhập
            <Link href="/dashboard">
              <button className="bg-indigo-500 hover:bg-indigo-600 text-white px-8 md:px-20 py-4 md:py-5 rounded-full text-lg shadow-xl transition-all duration-300">
                Tạo bài kiểm tra
              </button>
            </Link>
          ) : (
            // Hiển thị khi chưa đăng nhập
            <Link href="/login">
              <button className="bg-indigo-500 hover:bg-indigo-600 text-white px-8 md:px-20 py-4 md:py-5 rounded-full text-lg shadow-xl transition-all duration-300">
                Đăng nhập để tạo bài kiểm tra
              </button>
            </Link>
          )}

          <div className="flex flex-col items-center gap-2">
            <TakeExamButton />
            <p className="text-xs text-gray-500 italic">* Không cần đăng nhập</p>
          </div>
        </div>
      </div>
    </div>
  )
}
