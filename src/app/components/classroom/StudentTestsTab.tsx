'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { 
  MdAssignment, 
  MdAccessTime, 
  MdCheckCircle, 
  MdScore, 
  MdVisibility,
  MdPending,
  MdPlayArrow,
  MdSearch
} from 'react-icons/md'
import { Clock, Calendar, FileText } from 'lucide-react'

interface TestAttempt {
  _id: string
  attemptNumber: number
  score: number | null
  totalQuestions: number
  correctAnswers: number | null
  status: 'completed' | 'terminated-cheating' | 'terminated-time'
  timeTaken: number
  createdAt: string
  hasEssayQuestions?: boolean
  scoresPublished?: boolean
  canViewDetails: boolean
}

interface Test {
  _id: string
  title: string
  description: string
  duration: number
  totalQuestions: number
  passScore: number
  allowReview: boolean
  allowRetake: boolean
  maxAttempts: number
  isActive: boolean
  startDate: string | null
  endDate: string | null
  createdAt: string
  showResults?: boolean
  attempts: TestAttempt[]
}

interface StudentTestsTabProps {
  tests: Test[]
  loading: boolean
}

export default function StudentTestsTab({ tests, loading }: StudentTestsTabProps) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState('')
  const [activeSubTab, setActiveSubTab] = useState<'available' | 'history'>('available')
  const [activeSessions, setActiveSessions] = useState<Record<string, boolean>>({})

  // Kiểm tra xem bài test đã bắt đầu chưa
  const hasTestStarted = (test: Test) => {
    if (!test.startDate) return true // Không có startDate = luôn sẵn sàng
    const now = new Date()
    const startDate = new Date(test.startDate)
    return now >= startDate
  }

  // Kiểm tra xem bài test đã hết hạn chưa
  const hasTestExpired = (test: Test) => {
    if (!test.endDate) return false // Không có endDate = không bao giờ hết hạn
    const now = new Date()
    const endDate = new Date(test.endDate)
    return now > endDate
  }
  
  // Check active session for each test
  const checkActiveSession = async (testId: string): Promise<boolean> => {
    try {
      const sessionId = localStorage.getItem('testSessionId') || localStorage.getItem('sessionId')
      const studentId = localStorage.getItem('studentId')
      
      if (!sessionId || !studentId) return false
      
      // Sử dụng GET method như trong test-result/[id]/page.tsx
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
  
  // Get latest attempt for each test
  const getLatestAttempt = (test: Test): TestAttempt | null => {
    if (test.attempts.length === 0) return null
    return test.attempts.reduce((latest, current) => {
      return new Date(current.createdAt) > new Date(latest.createdAt) ? current : latest
    })
  }

  // Lọc bài kiểm tra chưa làm (available) - bao gồm cả bài chưa bắt đầu
  const availableTests = tests.filter(test => 
    test.isActive && 
    test.attempts.length === 0 &&
    !hasTestExpired(test) && // Chỉ loại bỏ bài đã hết hạn
    test.title.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Lọc bài kiểm tra đã làm (history)
  const completedTests = tests.filter(test => 
    test.attempts.length > 0 &&
    test.title.toLowerCase().includes(searchTerm.toLowerCase())
  )
  
  // Check active sessions when tests load
  React.useEffect(() => {
    const checkSessions = async () => {
      const sessions: Record<string, boolean> = {}
      
      // Check sessions for both available and completed tests
      const allTestIds = Array.from(new Set([
        ...availableTests.map(t => t._id),
        ...completedTests.map(t => t._id)
      ]))
      
      for (const testId of allTestIds) {
        const hasSession = await checkActiveSession(testId)
        sessions[testId] = hasSession
      }
      
      setActiveSessions(sessions)
    }
    
    if (tests.length > 0) {
      checkSessions()
    }
  }, [tests])

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes} phút ${remainingSeconds > 0 ? `${remainingSeconds} giây` : ''}`
  }

  const formatDateTime = (dateString: string | null) => {
    if (!dateString) return 'Không giới hạn'
    const date = new Date(dateString)
    return date.toLocaleString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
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

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // Tính toán thống kê
  const validTestsForStats = completedTests.filter(test => {
    // Không thống kê nếu giảng viên không cho hiển thị điểm
    if (test.showResults === false) return false;

    // Chỉ thống kê những bài có ít nhất 1 lần làm bài đã được chấm điểm hợp lệ
    const validAttempts = test.attempts.filter(a => 
      a.score !== null && (!a.hasEssayQuestions || a.scoresPublished)
    );
    
    return validAttempts.length > 0;
  });

  const completedTestsCount = validTestsForStats.length;
  const totalScore = validTestsForStats.reduce((sum, test) => {
    // Lấy attempt mới nhất có điểm hợp lệ
    const latestAttempt = test.attempts
      .filter(a => a.score !== null && (!a.hasEssayQuestions || a.scoresPublished))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    return sum + (latestAttempt?.score || 0);
  }, 0);
  const averageScore = completedTestsCount > 0 ? totalScore / completedTestsCount : 0;

  return (
    <div className="space-y-6">
      {/* Thống kê nhanh */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Thống kê nhanh</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <div className="text-3xl font-bold text-blue-600">{completedTestsCount}</div>
            <div className="text-sm text-gray-600 mt-1">Bài kiểm tra đã làm</div>
          </div>
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <div className="text-3xl font-bold text-green-600">{averageScore.toFixed(1)}</div>
            <div className="text-sm text-gray-600 mt-1">Điểm trung bình</div>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-8">
          <button
            onClick={() => setActiveSubTab('available')}
            className={`flex items-center gap-2 py-3 px-1 border-b-2 font-medium text-sm ${
              activeSubTab === 'available'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <MdPlayArrow className="w-4 h-4" />
            Bài chưa làm ({availableTests.length})
          </button>
          <button
            onClick={() => setActiveSubTab('history')}
            className={`flex items-center gap-2 py-3 px-1 border-b-2 font-medium text-sm ${
              activeSubTab === 'history'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <MdAssignment className="w-4 h-4" />
            Lịch sử ({completedTests.length})
          </button>
        </nav>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
        <input
          type="text"
          placeholder="Tìm kiếm bài kiểm tra..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Available Tests Tab */}
      {activeSubTab === 'available' && (
        <div className="space-y-4">
          {availableTests.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg">
              <MdAssignment className="w-16 h-16 mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500 text-lg">
                {searchTerm ? 'Không tìm thấy bài kiểm tra' : 'Không có bài kiểm tra nào chưa làm'}
              </p>
            </div>
          ) : (
            availableTests.map((test) => (
              <div
                key={test._id}
                className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow overflow-hidden border border-gray-200"
              >
                {/* Header */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-5 py-3 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-gray-900">{test.title}</h3>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      hasTestStarted(test) 
                        ? 'bg-green-100 text-green-700' 
                        : 'bg-yellow-100 text-yellow-700'
                    }`}>
                      {hasTestStarted(test) ? 'Chưa làm' : 'Chưa bắt đầu'}
                    </span>
                  </div>
                  {test.description && (
                    <p className="text-sm text-gray-600 mt-1">{test.description}</p>
                  )}
                </div>

                {/* Content */}
                <div className="px-5 py-4">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-center">
                    {/* Số câu */}
                    <div>
                      <div className="flex items-center gap-2 text-green-600 mb-1">
                        <MdCheckCircle size={18} />
                        <span className="text-xs font-medium">Số câu</span>
                      </div>
                      <div className="text-sm font-semibold text-gray-900">
                        {test.totalQuestions}
                      </div>
                    </div>

                    {/* Thời gian */}
                    <div>
                      <div className="flex items-center gap-2 text-purple-600 mb-1">
                        <Clock size={18} />
                        <span className="text-xs font-medium">Thời gian</span>
                      </div>
                      <div className="text-sm font-semibold text-gray-900">
                        {test.duration} phút
                      </div>
                    </div>

                    {/* Thời gian bắt đầu */}
                    <div>
                      <div className="flex items-center gap-2 text-blue-600 mb-1">
                        <Calendar size={18} />
                        <span className="text-xs font-medium">Bắt đầu</span>
                      </div>
                      <div className="text-sm font-semibold text-gray-900">
                        {test.startDate ? (
                          <>
                            <div>
                              {new Date(test.startDate).toLocaleDateString('vi-VN', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric'
                              })}
                            </div>
                            <div className="text-xs text-gray-500">
                              {new Date(test.startDate).toLocaleTimeString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </div>
                          </>
                        ) : (
                          <span className="text-xs text-gray-500">Không giới hạn</span>
                        )}
                      </div>
                    </div>

                    {/* Thời gian kết thúc */}
                    <div>
                      <div className="flex items-center gap-2 text-orange-600 mb-1">
                        <Calendar size={18} />
                        <span className="text-xs font-medium">Kết thúc</span>
                      </div>
                      <div className="text-sm font-semibold text-gray-900">
                        {test.endDate ? (
                          <>
                            <div>
                              {new Date(test.endDate).toLocaleDateString('vi-VN', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric'
                              })}
                            </div>
                            <div className="text-xs text-gray-500">
                              {new Date(test.endDate).toLocaleTimeString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </div>
                          </>
                        ) : (
                          <span className="text-xs text-gray-500">Không giới hạn</span>
                        )}
                      </div>
                    </div>

                    {/* Action button */}
                    <div className="col-span-2 md:col-span-1 flex items-center justify-end">
                      {hasTestStarted(test) ? (
                        activeSessions[test._id] ? (
                          <button
                            onClick={() => handleRetake(test._id, true)}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors"
                          >
                            Tiếp tục làm bài
                          </button>
                        ) : (
                          <button
                            onClick={() => router.push(`/take-test/${test._id}`)}
                            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-semibold transition-colors"
                          >
                            Làm bài
                          </button>
                        )
                      ) : (
                        <button
                          disabled
                          className="px-4 py-2 bg-gray-300 text-gray-500 rounded-lg text-sm font-semibold cursor-not-allowed"
                        >
                          Chưa bắt đầu
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* History Tab */}
      {activeSubTab === 'history' && (
        <div className="space-y-4">
          {completedTests.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg">
              <MdAssignment className="w-16 h-16 mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500 text-lg">
                {searchTerm ? 'Không tìm thấy bài kiểm tra' : 'Bạn chưa làm bài kiểm tra nào'}
              </p>
            </div>
          ) : (
            completedTests.map((test) => (
              test.attempts.map((attempt) => (
                <div
                  key={attempt._id}
                  className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow overflow-hidden border border-gray-200"
                >
                  {/* Header */}
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-5 py-3 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-gray-900">{test.title}</h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        attempt.status === 'completed' ? 'bg-green-100 text-green-700' :
                        attempt.status === 'terminated-time' ? 'bg-orange-100 text-orange-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        Hoàn thành
                      </span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="px-5 py-4">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                      {/* Ngày làm */}
                      <div>
                        <div className="flex items-center gap-2 text-blue-600 mb-1">
                          <MdAccessTime size={18} />
                          <span className="text-xs font-medium">Ngày làm</span>
                        </div>
                        <div className="text-sm font-semibold text-gray-900">
                          {new Date(attempt.createdAt).toLocaleDateString('vi-VN', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric'
                          })}
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(attempt.createdAt).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>
                      </div>

                      {/* Thời gian */}
                      <div>
                        <div className="flex items-center gap-2 text-purple-600 mb-1">
                          <Clock size={18} />
                          <span className="text-xs font-medium">Thời gian</span>
                        </div>
                        <div className="text-sm font-semibold text-gray-900">
                          {formatDuration(attempt.timeTaken)}
                        </div>
                      </div>

                      {/* Số câu */}
                      <div>
                        <div className="flex items-center gap-2 text-green-600 mb-1">
                          <MdCheckCircle size={18} />
                          <span className="text-xs font-medium">Số câu</span>
                        </div>
                        <div className="text-sm font-semibold text-gray-900">
                          {attempt.totalQuestions}
                        </div>
                      </div>

                      {/* Điểm */}
                      <div>
                        <div className="flex items-center gap-2 text-orange-600 mb-1">
                          <MdScore size={18} />
                          <span className="text-xs font-medium">Điểm</span>
                        </div>
                        {attempt.hasEssayQuestions && !attempt.scoresPublished ? (
                          <div className="flex items-center gap-1">
                            <MdPending className="text-yellow-600" size={16} />
                            <span className="text-xs font-medium text-yellow-700">Chờ chấm</span>
                          </div>
                        ) : (
                          <div className="text-lg font-bold text-orange-600">
                            {attempt.score !== null ? attempt.score.toFixed(2) : '-'}
                          </div>
                        )}
                      </div>

                      {/* Action button */}
                      <div className="flex items-center justify-end gap-2">
                        {attempt.status === 'completed' && attempt.canViewDetails ? (
                          <>
                            {/* Chỉ hiển thị nút cho lần làm bài gần nhất */}
                            {(() => {
                              const latestAttempt = getLatestAttempt(test)
                              const isLatest = latestAttempt && latestAttempt._id === attempt._id
                              const hasRetakeButton = isLatest && (activeSessions[test._id] || true)
                              
                              return (
                                <div className={`flex ${hasRetakeButton ? 'flex-col' : 'flex-row'} gap-2 w-full justify-end`}>
                                  <button
                                    onClick={() => router.push(`/test-result/${attempt._id}`)}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap min-w-[120px]"
                                  >
                                    <MdVisibility size={16} />
                                    Xem chi tiết
                                  </button>
                                  
                                  {/* Chỉ hiển thị nút làm lại khi maxAttempts > 1 hoặc -1 */}
                                  {isLatest && (test.maxAttempts === -1 || test.maxAttempts > 1) && (
                                    activeSessions[test._id] ? (
                                      <button
                                        onClick={() => handleRetake(test._id, true)}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors whitespace-nowrap min-w-[120px]"
                                      >
                                        Tiếp tục làm bài
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => handleRetake(test._id, false)}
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
                        ) : attempt.status === 'completed' && !attempt.canViewDetails ? (
                          <div className="text-xs text-gray-500 text-center">
                            Không cho xem lại
                          </div>
                        ) : (
                          <div className="text-xs text-red-600 text-center font-medium">
                            Bị chấm dứt
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ))
          )}
        </div>
      )}
    </div>
  )
}
