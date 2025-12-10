'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/authContext'
import { useRouter } from 'next/navigation'
import { MdHistory, MdAccessTime, MdScore, MdVisibility, MdSearch, MdCheckCircle, MdPending } from 'react-icons/md'

interface TestAttempt {
  _id: string
  documentId: string // ID của document gốc trong DB để navigate
  testId: string
  testTitle: string
  studentName: string
  score: number | null
  totalQuestions: number
  correctAnswers: number | null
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
  hasEssayQuestions?: boolean
  scoresPublished?: boolean
  maxAttempts?: number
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
  
  // Track active sessions for each test
  const [activeSessions, setActiveSessions] = useState<Record<string, boolean>>({})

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
        
        // Check active sessions for each test
        checkActiveSessions(data.attempts || [])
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
  
  const checkActiveSessions = async (attempts: TestAttempt[]) => {
    const sessions: Record<string, boolean> = {}
    
    // Get unique testIds
    const uniqueTestIds = Array.from(new Set(attempts.map(a => a.testId)))
    
    for (const testId of uniqueTestIds) {
      const hasSession = await checkActiveSession(testId)
      sessions[testId] = hasSession
    }
    
    setActiveSessions(sessions)
  }
  
  // Get latest attempt for each test
  const getLatestAttemptId = (testId: string): string => {
    const testAttempts = attempts
      .filter(a => a.testId === testId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    return testAttempts[0]?._id || ''
  }
  
  const checkActiveSession = async (testId: string): Promise<boolean> => {
    try {
      const sessionId = localStorage.getItem('testSessionId') || localStorage.getItem('sessionId')
      const studentId = localStorage.getItem('studentId')
      
      if (!sessionId || !studentId) return false
      
      // Sử dụng GET method giống như StudentTestsTab
      const response = await fetch(
        `/api/test-session/save-answer?sessionId=${sessionId}&studentId=${studentId}&testId=${testId}`
      )
      
      if (response.ok) {
        const data = await response.json()
        return data.success && data.session && data.session.status === 'ACTIVE'
      }
      
      return false
    } catch (error) {
      console.error('Error checking session:', error)
      return false
    }
  }
  
  const handleRetake = (testId: string, hasActiveSession: boolean) => {
    if (hasActiveSession) {
      // Continue with existing session - preserve session data
      router.push(`/take-test/${testId}`)
    } else {
      // Start new test - clear previous session
      localStorage.removeItem('sessionId')
      localStorage.removeItem('studentId')
      localStorage.removeItem('testPassword')
      router.push(`/take-test/${testId}`)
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
    return `${minutes} phút ${remainingSeconds} giây`
  }

  const filteredAttempts = attempts
    .filter(attempt =>
      attempt.testTitle.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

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
        <div className="bg-white rounded-xl shadow-sm p-12 text-center">
          <MdHistory size={64} className="mx-auto text-gray-300 mb-4" />
          <h3 className="text-xl font-semibold text-gray-600 mb-2">
            {searchTerm ? 'Không tìm thấy bài kiểm tra' : 'Chưa có lịch sử làm bài'}
          </h3>
          <p className="text-gray-400">
            {searchTerm ? 'Thử tìm kiếm với từ khóa khác' : 'Bạn chưa làm bài kiểm tra nào'}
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
              className="bg-white rounded-xl shadow-md hover:shadow-lg transition-shadow overflow-hidden"
            >
              <div className="p-5">
                {/* Header: Tên bài kiểm tra và trạng thái */}
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-200">
                  <div className="flex items-center gap-2 flex-1">
                    <h3 className="text-lg font-bold text-gray-800">{attempt.testTitle}</h3>
                    {attempt.attemptNumber > 1 && (
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">
                        Lần {attempt.attemptNumber}
                      </span>
                    )}
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${getStatusColor(attempt.status)}`}>
                    {getStatusText(attempt.status)}
                  </span>
                </div>

                {/* Thông tin chính trên cùng một hàng */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-center">
                  {/* Ngày làm bài */}
                  <div className="flex items-center gap-2">
                    <MdAccessTime className="text-blue-600 flex-shrink-0" size={20} />
                    <div className="min-w-0">
                      <p className="text-xs text-gray-500 mb-0.5">Ngày làm</p>
                      <p className="text-sm font-semibold text-gray-800 truncate">
                        {new Date(attempt.createdAt).toLocaleDateString('vi-VN')}
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(attempt.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>

                  {/* Thời gian */}
                  <div className="flex items-center gap-2">
                    <MdAccessTime className="text-purple-600 flex-shrink-0" size={20} />
                    <div className="min-w-0">
                      <p className="text-xs text-gray-500 mb-0.5">Thời gian</p>
                      <p className="text-sm font-semibold text-gray-800">
                        {formatDuration(attempt.timeTaken)}
                      </p>
                    </div>
                  </div>

                  {/* Số câu */}
                  <div className="flex items-center gap-2">
                    <MdCheckCircle className="text-green-600 flex-shrink-0" size={20} />
                    <div className="min-w-0">
                      <p className="text-xs text-gray-500 mb-0.5">Số câu</p>
                      <p className="text-sm font-semibold text-gray-800">
                        {attempt.totalQuestions}
                      </p>
                    </div>
                  </div>

                  {/* Điểm số */}
                  <div className="flex items-center gap-2">
                    <MdScore className="text-orange-600 flex-shrink-0" size={20} />
                    <div className="min-w-0">
                      <p className="text-xs text-gray-500 mb-0.5">Điểm</p>
                      {attempt.hasEssayQuestions && !attempt.scoresPublished ? (
                        <div className="flex items-center gap-1">
                          <MdPending className="text-yellow-600" size={14} />
                          <p className="text-xs font-medium text-yellow-700">Chờ chấm</p>
                        </div>
                      ) : (
                        <p className="text-lg font-bold text-orange-600">
                          {attempt.score !== null ? attempt.score.toFixed(3) : '-'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Nút hành động */}
                  <div className="col-span-2 md:col-span-1 flex justify-end gap-2">
                    {attempt.status === 'completed' && attempt.canViewDetails && (
                      <>
                        {(() => {
                          // Kiểm tra xem đây có phải là attempt mới nhất không
                          const latestAttemptId = getLatestAttemptId(attempt.testId)
                          const isLatest = latestAttemptId === attempt._id
                          const hasRetakeButton = isLatest && (activeSessions[attempt.testId] || true)
                          
                          return (
                            <div className={`flex ${hasRetakeButton ? 'flex-col' : 'flex-row'} gap-2 w-full justify-end`}>
                              <button
                                onClick={() => router.push(`/test-result/${attempt.documentId}`)}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap min-w-[120px]"
                              >
                                <MdVisibility size={16} />
                                Xem chi tiết
                              </button>
                              
                              {/* Hiển thị nút Tiếp tục/Làm lại chỉ cho attempt mới nhất và khi maxAttempts cho phép */}
                              {isLatest && (attempt.maxAttempts === -1 || (attempt.maxAttempts && attempt.maxAttempts > 1)) && (
                                activeSessions[attempt.testId] ? (
                                  <button
                                    onClick={() => handleRetake(attempt.testId, true)}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors whitespace-nowrap min-w-[120px]"
                                  >
                                    Tiếp tục làm bài
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleRetake(attempt.testId, false)}
                                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-semibold transition-colors whitespace-nowrap min-w-[120px]"
                                  >
                                    Làm lại
                                  </button>
                                )
                              )}
                            </div>
                          )
                        })()}
                      </>
                    )}
                    
                    {attempt.status === 'completed' && !attempt.canViewDetails && (
                      <div className="px-4 py-2 bg-gray-100 text-gray-500 rounded-lg text-xs font-medium text-center">
                        Không cho xem lại
                      </div>
                    )}
                    
                    {attempt.status !== 'completed' && (
                      <div className="px-4 py-2 bg-red-50 text-red-600 rounded-lg text-xs font-medium text-center">
                        Bị chấm dứt
                      </div>
                    )}
                  </div>
                </div>
              </div>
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
