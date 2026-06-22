'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useState } from 'react'
import { FaUser, FaSignOutAlt } from 'react-icons/fa'
import { useAuth } from '@/app/contexts/authContext'
import Toast from '@/app/components/ui/toast'
import useMediaQuery from '@mui/material/useMediaQuery'

export default function PublicHeader() {
  const { user, logout } = useAuth()
  const [showToast, setShowToast] = useState(false)
  const isMobile = useMediaQuery('(max-width:768px)')

  const handleOnlineClassroomClick = () => {
    setShowToast(true)
  }

  return (
    <>
      {showToast && (
        <Toast
          message="Vui lòng đăng nhập để truy cập lớp học trực tuyến"
          type="warning"
          duration={3000}
          onClose={() => setShowToast(false)}
        />
      )}
      <div className="flex flex-col sm:flex-row items-center justify-between px-4 sm:px-8 py-0 shadow-sm bg-white/20 backdrop-blur-md">
        <Link href="/" className="mb-0 sm:mb-0">
          <Image
            src="/assets/CTUT.png"
            alt="CTUT-CLASSROOM Logo"
            width={450}
            height={110}
            className="h-18 sm:h-22 w-auto"
            priority
          />
        </Link>

        {/* Center navigation - ẩn trên mobile */}
        <nav className="hidden sm:flex items-center justify-center flex-1 mx-8">
          <div className="flex space-x-8 text-gray-700 text-base font-medium">
            <Link href="/" className="hover:text-indigo-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-white/30">
              Trang chủ
            </Link>
            <Link href="/guide" className="hover:text-indigo-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-white/30">
              Hướng dẫn
            </Link>
            {user ? (
              <Link href="/online-classroom" className="hover:text-indigo-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-white/30">
                Lớp học trực tuyến
              </Link>
            ) : (
              <button
                onClick={handleOnlineClassroomClick}
                className="hover:text-indigo-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-white/30"
              >
                Lớp học trực tuyến
              </button>
            )}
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

                <span className={`text-xs px-2 py-1 rounded-full ${user.role === 'admin'
                  ? 'bg-red-100 text-red-600'
                  : user.role === 'teacher'
                    ? 'bg-indigo-100 text-indigo-600'
                    : 'bg-green-100 text-green-600'
                  }`}>
                  {user.role === 'admin' ? 'Quản trị viên' : user.role === 'teacher' ? 'Giảng viên' : 'Sinh viên'}
                </span>
              </div>
              <div className="flex gap-2">
                <Link href={user.role === 'admin' ? '/admin' : '/dashboard'}>
                  <button className="bg-indigo-600 text-white px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm hover:bg-indigo-700 transition">
                    Dashboard
                  </button>
                </Link>
                <button
                  onClick={() => logout()}
                  className="bg-gray-100 text-gray-600 px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm hover:bg-gray-200 transition flex items-center gap-1 sm:gap-2"
                >
                  <FaSignOutAlt size={10} />
                  Đăng xuất
                </button>
              </div>
            </div>
          ) : (
            // Hiển thị khi chưa đăng nhập
            <div className={`flex gap-3 ${isMobile ? 'mb-6' : ''}`}>
              <Link href="/login">
                <button className="bg-white/80 backdrop-blur-sm text-indigo-600 border border-indigo-200 px-4 sm:px-5  py-2 rounded-full text-xs sm:text-sm font-medium hover:bg-white hover:border-indigo-300 hover:shadow-md transition-all duration-200">
                  Đăng nhập
                </button>
              </Link>
              <Link href="/register">
                <button className="bg-indigo-500 text-white px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-medium hover:bg-indigo-600 hover:shadow-lg transition-all duration-200">
                  Đăng ký
                </button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
