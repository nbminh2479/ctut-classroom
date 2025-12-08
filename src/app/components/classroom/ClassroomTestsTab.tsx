'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { 
  MdAssignment, 
  MdAccessTime, 
  MdCheckCircle, 
  MdScore, 
  MdVisibility,
  MdPending,
  MdPlayArrow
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
  createdAt: string
  attempts: TestAttempt[]
}

interface ClassroomTestsTabProps {
  tests: Test[]
  loading: boolean
}

export default function ClassroomTestsTab({ tests, loading }: ClassroomTestsTabProps) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState('')

  const filteredTests = tests.filter(test =>
    test.title.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes} phút ${remainingSeconds} giây`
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

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          placeholder="Tìm kiếm bài kiểm tra..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-4 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Tests List */}
      {filteredTests.length === 0 ? (
        <div className="text-center py-12">
          <MdAssignment className="w-16 h-16 mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500 text-lg">
            {searchTerm ? 'Không tìm thấy bài kiểm tra' : 'Chưa có bài kiểm tra nào trong lớp'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredTests.map((test) => (
            <div
              key={test._id}
              className="bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Test Header */}
              <div className="p-5 border-b border-gray-100">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="bg-blue-100 p-2 rounded-lg">
                      <MdAssignment className="w-6 h-6 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-gray-900 mb-1">{test.title}</h3>
                      <p className="text-sm text-gray-600">{test.description || 'Không có mô tả'}</p>
                    </div>
                  </div>
                  {!test.isActive && (
                    <span className="px-3 py-1 bg-gray-100 text-gray-600 text-xs font-medium rounded-full">
                      Đã đóng
                    </span>
                  )}
                </div>

                {/* Test Info */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div className="flex items-center gap-2 text-gray-600">
                    <Clock className="w-4 h-4" />
                    <span>{test.duration} phút</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <FileText className="w-4 h-4" />
                    <span>{test.totalQuestions} câu</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <MdScore className="w-4 h-4" />
                    <span>Điểm đạt: {test.passScore}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <Calendar className="w-4 h-4" />
                    <span>{new Date(test.createdAt).toLocaleDateString('vi-VN')}</span>
                  </div>
                </div>
              </div>

              {/* Test Attempts */}
              <div className="p-5">
                {test.attempts.length === 0 ? (
                  <div className="text-center py-6 bg-gray-50 rounded-lg">
                    <p className="text-gray-500 mb-3">Bạn chưa làm bài kiểm tra này</p>
                    {test.isActive && (
                      <button
                        onClick={() => router.push(`/take-test/${test._id}`)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                      >
                        <MdPlayArrow size={20} />
                        Bắt đầu làm bài
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-gray-700">
                        Lịch sử làm bài ({test.attempts.length} lần)
                      </h4>
                      {test.isActive && test.allowRetake && (
                        test.maxAttempts === -1 || test.attempts.length < test.maxAttempts
                      ) && (
                        <button
                          onClick={() => router.push(`/take-test/${test._id}`)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg font-medium transition-colors"
                        >
                          <MdPlayArrow size={16} />
                          Làm lại
                        </button>
                      )}
                    </div>

                    {test.attempts.map((attempt, index) => (
                      <div
                        key={attempt._id}
                        className="bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-gray-700">
                              Lần {attempt.attemptNumber}
                            </span>
                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStatusColor(attempt.status)}`}>
                              {getStatusText(attempt.status)}
                            </span>
                          </div>
                          {attempt.status === 'completed' && attempt.canViewDetails && (
                            <button
                              onClick={() => router.push(`/test-result/${attempt._id}`)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg font-medium transition-colors"
                            >
                              <MdVisibility size={16} />
                              Xem chi tiết
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          {/* Ngày làm */}
                          <div className="flex items-center gap-2">
                            <MdAccessTime className="text-blue-600 flex-shrink-0" size={18} />
                            <div>
                              <p className="text-xs text-gray-500">Ngày làm</p>
                              <p className="text-sm font-medium text-gray-800">
                                {new Date(attempt.createdAt).toLocaleDateString('vi-VN')}
                              </p>
                              <p className="text-xs text-gray-500">
                                {new Date(attempt.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            </div>
                          </div>

                          {/* Thời gian làm bài */}
                          <div className="flex items-center gap-2">
                            <Clock className="text-purple-600 flex-shrink-0 w-[18px] h-[18px]" />
                            <div>
                              <p className="text-xs text-gray-500">Thời gian</p>
                              <p className="text-sm font-medium text-gray-800">
                                {formatDuration(attempt.timeTaken)}
                              </p>
                            </div>
                          </div>

                          {/* Số câu */}
                          <div className="flex items-center gap-2">
                            <MdCheckCircle className="text-green-600 flex-shrink-0" size={18} />
                            <div>
                              <p className="text-xs text-gray-500">Số câu</p>
                              <p className="text-sm font-medium text-gray-800">
                                {attempt.totalQuestions}
                              </p>
                            </div>
                          </div>

                          {/* Điểm */}
                          <div className="flex items-center gap-2">
                            <MdScore className="text-orange-600 flex-shrink-0" size={18} />
                            <div>
                              <p className="text-xs text-gray-500">Điểm</p>
                              {attempt.hasEssayQuestions && !attempt.scoresPublished ? (
                                <div className="flex items-center gap-1">
                                  <MdPending className="text-yellow-600" size={14} />
                                  <p className="text-xs font-medium text-yellow-700">Chờ chấm</p>
                                </div>
                              ) : (
                                <p className="text-lg font-bold text-orange-600">
                                  {attempt.score !== null ? attempt.score.toFixed(1) : '-'}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
