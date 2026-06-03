'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { notFound } from 'next/navigation'
import { MdDashboard, MdQuiz, MdBook, MdPerson, MdExitToApp, MdAssignment, MdHistory } from 'react-icons/md'
import Link from 'next/link'
import TakeExamModal from '@/app/components/test/takeExamModal'
import LogoutModal from '@/app/components/auth/logoutModal'

interface MenuItem {
  icon: React.ReactElement
  title: string
  description: string
  color: string
  href?: string
  component?: React.ReactElement
}

export default function DashboardPage() {
  const { user, logout, loading: authLoading } = useAuth()
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const [stats, setStats] = useState({
    testsCreated: 0,
    questionSets: 0,
    testsCompleted: 0, // Cho học sinh
    averageScore: 0, // Cho học sinh
    availableTests: 0 // Cho học sinh
  })
  const [loading, setLoading] = useState(true)

  // Load thống kê dữ liệu
  useEffect(() => {
    const loadStats = async () => {
      if (!user) return
      
      try {
        setLoading(true)
        
        if (user.role === 'teacher') {
          // Load dữ liệu cho giáo viên
          const [testsResponse, questionSetsResponse] = await Promise.all([
            fetch(`/api/test?createdBy=${user.id}`),
            fetch(`/api/question-set?teacherId=${user.id}`)
          ])
          
          console.log('API responses:', {
            testsStatus: testsResponse.status,
            questionSetsStatus: questionSetsResponse.status
          })
          
          if (testsResponse.ok) {
            const testsData = await testsResponse.json()
            setStats(prev => ({ ...prev, testsCreated: testsData.tests?.length || 0 }))
            console.log('Tests data:', testsData) // Debug log
          } else {
            console.error('Tests API error:', await testsResponse.text())
          }
          
          if (questionSetsResponse.ok) {
            const questionSetsData = await questionSetsResponse.json()
            // API trả về trực tiếp array, không phải object với property questionSets
            setStats(prev => ({ ...prev, questionSets: Array.isArray(questionSetsData) ? questionSetsData.length : 0 }))
            console.log('Question sets data:', questionSetsData) // Debug log
          } else {
            console.error('Question sets API error:', await questionSetsResponse.text())
          }
        } else if (user.role === 'student') {
          // Load dữ liệu cho học sinh từ testAttempt
          try {
            const response = await fetch(`/api/test-attempt/history?userId=${user.id}`)
            
            if (response.ok) {
              const data = await response.json()
              console.log('Student test history:', data) // Debug log
              
              const attemptsData = data.attempts || []
              
              // Lọc các attempt đã hoàn thành và có điểm
              const completedAttempts = attemptsData.filter((attempt: any) => {
                return typeof attempt.score === 'number'
              })
              
              // Tính điểm trung bình
              const totalScore = completedAttempts.reduce((sum: number, attempt: any) => 
                sum + (attempt.score || 0), 0
              )
              const averageScore = completedAttempts.length > 0 
                ? Math.round((totalScore / completedAttempts.length) * 10) / 10 
                : 0
              
              setStats(prev => ({
                ...prev,
                testsCompleted: completedAttempts.length,
                averageScore: averageScore
              }))
            } else {
              const errorText = await response.text()
              console.error('Student attempts API error:', response.status, errorText)
            }
          } catch (error) {
            console.error('Error loading student stats:', error)
          }
        }
      } catch (error) {
        console.error('Error loading stats:', error)
      } finally {
        setLoading(false)
      }
    }
    
    loadStats()
  }, [user])

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Yêu cầu đăng nhập</h1>
          <p className="text-gray-600 mb-4">
            Bạn cần đăng nhập để truy cập trang này. 
            Vui lòng đăng nhập với tài khoản giáo viên hoặc học sinh.
          </p>
          <div className="space-y-3">
            <Link 
              href="/login"
              className="block w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-center"
            >
              Đăng nhập
            </Link>
            <Link 
              href="/"
              className="block w-full bg-gray-100 text-gray-600 px-4 py-2 rounded-lg hover:bg-gray-200 text-center"
            >
              Về trang chủ
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const isTeacher = user.role === 'teacher'
  const isStudent = user.role === 'student'

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">Đang tải...</div>
      </div>
    )
  }

  // Block any other roles (e.g. admin) from accessing dashboard
  if (!isTeacher && !isStudent) {
    if (typeof window !== 'undefined') {
      window.location.replace('/not-found');
    }
    return null;
  }


  const teacherMenuItems: MenuItem[] = [
    {
      icon: <MdQuiz size={24} />,
      title: 'Tạo bài kiểm tra',
      description: 'Tạo bài kiểm tra mới với nhiều tùy chọn',
      href: '/new-test',
      color: 'bg-blue-500'
    },
    {
      icon: <MdAssignment size={24} />,
      title: 'Quản lý bài kiểm tra',
      description: 'Xem và quản lý các bài kiểm tra đã tạo',
      href: '/test-management',
      color: 'bg-purple-500'
    },
    {
      icon: <MdBook size={24} />,
      title: 'Bộ câu hỏi',
      description: 'Quản lý bộ câu hỏi',
      href: '/question-set',
      color: 'bg-orange-500'
    }
  ]

  const studentMenuItems: MenuItem[] = [
    {
      icon: <MdQuiz size={24} />,
      title: 'Làm bài kiểm tra',
      description: 'Tham gia các bài kiểm tra khả dụng',
      href: '/take-test',
      color: 'bg-blue-500'
    },
    {
      icon: <MdHistory size={24} />,
      title: 'Lịch sử bài kiểm tra',
      description: 'Xem lại các bài kiểm tra đã làm',
      href: '/test-history',
      color: 'bg-green-500'
    },
    {
      icon: <MdPerson size={24} />,
      title: 'Thông tin cá nhân',
      description: 'Cập nhật thông tin cá nhân',
      href: '/profile',
      color: 'bg-purple-500'
    }
  ]

  const menuItems = isTeacher ? teacherMenuItems : studentMenuItems

  return (
    <div className='min-h-screen flex flex-col md:flex-row'>
      <main className='flex-grow bg-gray-100 p-4 md:p-6 mt-3 mb-3 md:mr-3 overflow-auto rounded-4xl shadow-lg'>
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm p-4 md:p-6 mb-6">
          <div className="flex flex-col space-y-4 md:space-y-0 md:flex-row md:justify-between md:items-center">
            <div className="flex items-center gap-3">
              <MdDashboard className="text-blue-600 flex-shrink-0" size={28} />
              <div className="min-w-0">
                <h1 className="text-xl md:text-2xl font-bold text-gray-800 leading-tight">
                  Dashboard {isTeacher ? 'Giáo viên' : 'Học sinh'}
                </h1>
                <p className="text-gray-600 text-sm md:text-base truncate">Xin chào, {user.fullName}</p>
              </div>
            </div>
            <button
              onClick={() => setShowLogoutModal(true)}
              className="flex items-center gap-2 bg-red-100 text-red-700 px-3 md:px-4 py-2 rounded-lg hover:bg-red-200 transition text-sm md:text-base"
            >
              <MdExitToApp size={16} />
              Đăng xuất
            </button>
          </div>
        </div>

        {/* Menu Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 mb-8">
          {menuItems.map((item, index) => {
            if (item.component) {
              return (
                <div key={index} className="block bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-200 overflow-hidden group">
                  <div className="p-4 md:p-6">
                    <div className={`${item.color} w-10 md:w-12 h-10 md:h-12 rounded-lg flex items-center justify-center text-white mb-3 md:mb-4 group-hover:scale-110 transition-transform`}>
                      {item.icon}
                    </div>
                    <h3 className="text-base md:text-lg font-semibold text-gray-800 mb-2 group-hover:text-blue-600 transition-colors leading-tight">
                      {item.title}
                    </h3>
                    <p className="text-gray-600 text-xs md:text-sm mb-4 leading-relaxed">
                      {item.description}
                    </p>
                    {item.component}
                  </div>
                </div>
              )
            }
            
            return (
              <Link
                key={index}
                href={item.href!}
                className="block bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-200 overflow-hidden group"
              >
                <div className="p-4 md:p-6">
                  <div className={`${item.color} w-10 md:w-12 h-10 md:h-12 rounded-lg flex items-center justify-center text-white mb-3 md:mb-4 group-hover:scale-110 transition-transform`}>
                    {item.icon}
                  </div>
                  <h3 className="text-base md:text-lg font-semibold text-gray-800 mb-2 group-hover:text-blue-600 transition-colors leading-tight">
                    {item.title}
                  </h3>
                  <p className="text-gray-600 text-xs md:text-sm leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>

        {/* Quick Stats */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Thống kê nhanh</h2>
          <div className={`grid grid-cols-1 ${isTeacher ? 'md:grid-cols-2' : 'md:grid-cols-2'} gap-6`}>
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">
                {loading ? '...' : (isTeacher ? stats.testsCreated : stats.testsCompleted)}
              </div>
              <div className="text-gray-600 text-sm">
                {isTeacher ? 'Bài kiểm tra đã tạo' : 'Bài kiểm tra đã làm'}
              </div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">
                {loading ? '...' : (isTeacher ? stats.questionSets : stats.averageScore)}
              </div>
              <div className="text-gray-600 text-sm">
                {isTeacher ? 'Bộ câu hỏi' : 'Điểm trung bình'}
              </div>
            </div>
          </div>
        </div>

        {/* Getting Started */}
        <div className="bg-blue-50 rounded-xl p-6 border border-blue-200">
          <h3 className="text-lg font-semibold text-blue-800 mb-3">
            {isTeacher ? 'Bắt đầu tạo bài kiểm tra' : 'Cách sử dụng hệ thống'}
          </h3>
          <div className="text-blue-700 text-sm space-y-2">
            {isTeacher ? (
              <>
                <p>1. Nhấp vào &ldquo;Tạo bài kiểm tra&rdquo; để bắt đầu</p>
                <p>2. Tải lên file Excel chứa câu hỏi hoặc chọn từ bộ câu hỏi</p>
                <p>3. Cấu hình thời gian, số câu hỏi và các tùy chọn khác</p>
                <p>4. Chia sẻ mã bài kiểm tra với học sinh</p>
              </>
            ) : (
              <>
                <p>1. Nhận mã bài kiểm tra từ giáo viên</p>
                <p>2. Nhấp vào &ldquo;Làm bài kiểm tra&rdquo; và nhập mã</p>
                <p>3. Hoàn thành bài kiểm tra trong thời gian qui định</p>
                <p>4. Xem kết quả và lịch sử bài kiểm tra trong &ldquo;Lịch sử&rdquo;</p>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Logout Modal */}
      <LogoutModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={() => {
          setShowLogoutModal(false)
          logout()
        }}
        userName={user.fullName}
      />
    </div>
  )
}
