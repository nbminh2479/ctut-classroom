'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/authContext'
import { useRouter } from 'next/navigation'
import { MdHistory, MdAccessTime, MdScore, MdVisibility, MdSearch } from 'react-icons/md'

interface TestAttempt {
  _id: string
  testId: string
  testTitle: string
  studentName: string
  score: number
  totalQuestions: number
  correctAnswers: number
  duration: number
  timeTaken: number
  status: 'completed' | 'terminated-cheating' | 'terminated-time'
  startTime: string
  endTime: string
  createdAt: string
  attemptNumber: number
  warningCount: number
  violations: string[]
  allowReview: boolean
  canViewDetails: boolean
}

export default function TestHistoryPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [attempts, setAttempts] = useState<TestAttempt[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const [attemptsPerPage] = useState(6) // 6 attempts per page

  useEffect(() => {
    if (user?.role !== 'student') {
      router.push('/dashboard')
      return
    }
    fetchTestHistory()
  }, [user, router])

  const fetchTestHistory = async () => {
    if (!user?.id && !(user as any)?._id) {
      console.log('No user ID available')
      setLoading(false)
      return
    }

    try {
      const userId = user?.id || (user as any)?._id
      console.log('Fetching test history for user:', userId)
      
      const response = await fetch(`/api/test-attempt/history?userId=${userId}`)
      if (response.ok) {
        const data = await response.json()
        console.log('Received test history:', data)
        setAttempts(data.attempts || [])
      } else {
        console.error('Failed to fetch test history:', response.status)
        const errorData = await response.json()
        console.error('Error details:', errorData)
      }
    } catch (error) {
      console.error('Error fetching test history:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'text-green-600 bg-green-100'
      case 'terminated-cheating':
        return 'text-red-600 bg-red-100'
      case 'terminated-time':
        return 'text-orange-600 bg-orange-100'
      default:
        return 'text-gray-600 bg-gray-100'
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed':
        return 'Hoàn thành'
      case 'terminated-cheating':
        return 'Bị chấm dứt do vi phạm'
      case 'terminated-time':
        return 'Hết thời gian'
      default:
        return 'Không xác định'
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('vi-VN')
  }

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const filteredAttempts = attempts.filter(attempt =>
    attempt.testTitle.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm])

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-600"></div>
      </div>
    )
  }

  return (
    <div className='min-h-screen flex flex-col md:flex-row'>
      <main className='flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-4 md:p-6 mt-3 mb-3 md:mr-3 overflow-auto rounded-4xl shadow-lg'>
        <div className="mb-6 md:mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">Lịch sử bài kiểm tra</h1>
          <p className="text-gray-600 text-sm md:text-base">Xem lại những bài kiểm tra bạn đã làm</p>
        </div>

      {/* Search Bar */}
      <div className="mb-6">
        <div className="relative">
          <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Tìm kiếm bài kiểm tra..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Pagination info */}
      {filteredAttempts.length > attemptsPerPage && (
        <div className="bg-white rounded-lg p-4 mb-4 shadow-sm">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-sm text-gray-600">
              Hiển thị {Math.min((currentPage - 1) * attemptsPerPage + 1, filteredAttempts.length)} - {Math.min(currentPage * attemptsPerPage, filteredAttempts.length)} trong tổng số {filteredAttempts.length} bài kiểm tra
            </div>
            
            {/* Mobile pagination */}
            <div className="sm:hidden flex items-center justify-between w-full">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                ‹ Trước
              </button>
              
              <span className="text-sm text-gray-600">
                {currentPage} / {Math.ceil(filteredAttempts.length / attemptsPerPage)}
              </span>
              
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filteredAttempts.length / attemptsPerPage)))}
                disabled={currentPage === Math.ceil(filteredAttempts.length / attemptsPerPage)}
                className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Sau ›
              </button>
            </div>
            
            {/* Desktop pagination */}
            <div className="hidden sm:flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                ‹ Trước
              </button>
              
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.ceil(filteredAttempts.length / attemptsPerPage) }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`px-3 py-2 text-sm rounded-lg ${
                      page === currentPage 
                        ? 'bg-gray-800 text-white' 
                        : 'border hover:bg-gray-50'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>
              
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filteredAttempts.length / attemptsPerPage)))}
                disabled={currentPage === Math.ceil(filteredAttempts.length / attemptsPerPage)}
                className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Sau ›
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Test History */}
      {filteredAttempts.length === 0 ? (
        <div className="text-center py-12">
          <MdHistory size={64} className="mx-auto text-gray-400 mb-4" />
          <h3 className="text-xl font-semibold text-gray-600 mb-2">Chưa có lịch sử làm bài</h3>
          <p className="text-gray-500">
            {searchTerm ? 'Không tìm thấy bài kiểm tra phù hợp' : 'Bạn chưa làm bài kiểm tra nào'}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
          {(() => {
            // Calculate pagination
            const totalPages = Math.ceil(filteredAttempts.length / attemptsPerPage)
            const startIndex = (currentPage - 1) * attemptsPerPage
            const endIndex = Math.min(startIndex + attemptsPerPage, filteredAttempts.length)
            const currentAttempts = filteredAttempts.slice(startIndex, endIndex)
            
            return currentAttempts.map((attempt) => (
            <div
              key={attempt._id}
              className="bg-white rounded-4xl shadow-md border border-gray-200 p-4 md:p-6"
            >
              <div className="flex flex-col space-y-3 md:space-y-0 md:flex-row md:items-center justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-base md:text-lg font-semibold text-gray-800 mb-1 leading-tight">{attempt.testTitle}</h3>
                  <p className="text-xs md:text-sm text-gray-500">{formatDate(attempt.createdAt)}</p>
                </div>
                <div className="flex items-center">
                  <span className={`px-2 md:px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(attempt.status)}`}>
                    {getStatusText(attempt.status)}
                  </span>
                </div>
              </div>

              {/* Mobile layout: Stack vertically */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4 mb-4">
                <div className="flex items-start space-x-2">
                  <MdScore className="text-gray-600 mt-1 flex-shrink-0" size={16} />
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500">Điểm số</p>
                    <p className="font-semibold text-gray-800 text-sm">{attempt.score.toFixed(1)}/10</p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-2">
                  <MdVisibility className="text-gray-600 mt-1 flex-shrink-0" size={16} />
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500">Đúng/Tổng</p>
                    <p className="font-semibold text-gray-800 text-sm">{attempt.correctAnswers}/{attempt.totalQuestions}</p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-2">
                  <MdAccessTime className="text-gray-600 mt-1 flex-shrink-0" size={16} />
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500">Thời gian</p>
                    <p className="font-semibold text-gray-800 text-sm">{formatDuration(attempt.timeTaken)}</p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-2">
                  <MdAccessTime className="text-gray-600 mt-1 flex-shrink-0" size={16} />
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500">Giới hạn</p>
                    <p className="font-semibold text-gray-800 text-sm">{attempt.duration}p</p>
                  </div>
                </div>
              </div>

              {/* Thông tin bổ sung - Mobile optimized */}
              <div className="flex flex-wrap gap-4 mb-4 text-xs md:text-sm">
                <div className="flex items-center text-gray-600">
                  <span className="font-medium">Lần:</span>
                  <span className="ml-1">{attempt.attemptNumber}</span>
                </div>
                
                <div className="flex items-center text-gray-600">
                  <span className="font-medium">Cảnh báo:</span>
                  <span className="ml-1">{attempt.warningCount || 0}</span>
                </div>
                
                <div className="flex items-center text-gray-600">
                  <span className="font-medium">Vi phạm:</span>
                  <span className="ml-2">{attempt.violations?.length || 0}</span>
                </div>
              </div>

              {attempt.status === 'completed' && attempt.canViewDetails ? (
                <div className="flex justify-end">
                  <button
                    onClick={() => router.push(`/test-result/${attempt._id}`)}
                    className="px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded-lg text-sm font-medium transition-colors duration-200"
                  >
                    Xem chi tiết
                  </button>
                </div>
              ) : attempt.status === 'completed' && !attempt.canViewDetails ? (
                <div className="flex justify-end">
                  <div className="px-4 py-2 bg-gray-200 text-gray-500 rounded-lg text-sm font-medium cursor-not-allowed">
                    Không cho phép xem lại
                  </div>
                </div>
              ) : (
                <div className="flex justify-end">
                  <div className="px-4 py-2 bg-red-100 text-red-600 rounded-lg text-sm font-medium">
                    {getStatusText(attempt.status)}
                  </div>
                </div>
              )}
            </div>
            ))
          })()}
          </div>
          
          {/* Bottom pagination */}
          {filteredAttempts.length > attemptsPerPage && (
            <div className="mt-6 flex justify-center">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  ‹ Trước
                </button>
                
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.ceil(filteredAttempts.length / attemptsPerPage) }, (_, i) => i + 1).map(page => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-2 text-sm rounded-lg ${
                        page === currentPage 
                          ? 'bg-gray-800 text-white' 
                          : 'border hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filteredAttempts.length / attemptsPerPage)))}
                  disabled={currentPage === Math.ceil(filteredAttempts.length / attemptsPerPage)}
                  className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Sau ›
                </button>
              </div>
            </div>
          )}
        </>
      )}
      </main>
    </div>
  )
}
