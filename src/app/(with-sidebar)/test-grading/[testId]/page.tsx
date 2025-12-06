'use client'

import { use, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MdArrowBack, MdCheckCircle, MdPending, MdGrade } from 'react-icons/md'

interface StudentAttempt {
  attemptId: string
  studentName: string
  totalAnswered: number
  autoScore: string
  totalScore: string
  isGraded: boolean
  hasEssayQuestions: boolean
  needsManualGrading: boolean
  submittedAt: string
}

interface TestInfo {
  title: string
  totalQuestions: number
  hasWritingQuestions: boolean
}

export default function TestGradingPage({ params }: { params: Promise<{ testId: string }> }) {
  const { testId } = use(params)
  const router = useRouter()
  const [testInfo, setTestInfo] = useState<TestInfo | null>(null)
  const [attempts, setAttempts] = useState<StudentAttempt[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'graded' | 'pending'>('all')

  useEffect(() => {
    fetchTestGradingData()
  }, [testId])

  const fetchTestGradingData = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/test-grading/${testId}/students`)
      
      if (response.ok) {
        const data = await response.json()
        setTestInfo(data.testInfo || null)
        setAttempts(data.attempts || [])
      } else {
        alert('Không thể tải danh sách học sinh')
        setAttempts([])
      }
    } catch (error) {
      console.error('Error fetching grading data:', error)
      alert('Có lỗi xảy ra khi tải dữ liệu')
      setAttempts([])
    } finally {
      setLoading(false)
    }
  }

  const filteredAttempts = (attempts || []).filter(attempt => {
    if (filter === 'graded') return attempt.isGraded
    if (filter === 'pending') return !attempt.isGraded && attempt.needsManualGrading
    return true
  })

  const handleGradeStudent = (attemptId: string) => {
    router.push(`/test-grading/${testId}/student/${attemptId}`)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-r from-slate-100 to-blue-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải dữ liệu...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-r from-slate-100 to-blue-100 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => router.push('/test-management')}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-4"
          >
            <MdArrowBack size={20} />
            <span>Quay lại quản lý bài kiểm tra</span>
          </button>
          
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h1 className="text-3xl font-bold text-gray-800 mb-2">
              Chấm điểm bài kiểm tra
            </h1>
            {testInfo && (
              <div className="text-gray-600">
                <p className="text-xl font-semibold">{testInfo.title}</p>
                <p className="text-sm mt-2">
                  Tổng số câu hỏi: {testInfo.totalQuestions} câu
                  {testInfo.hasWritingQuestions && (
                    <span className="ml-4 text-orange-600 font-medium">
                      (Có câu tự luận cần chấm thủ công)
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Tổng số học sinh</p>
                <p className="text-3xl font-bold text-blue-600">{attempts.length}</p>
              </div>
              <div className="bg-blue-100 p-4 rounded-lg">
                <MdGrade className="text-blue-600" size={32} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Đã chấm</p>
                <p className="text-3xl font-bold text-green-600">
                  {attempts.filter(a => a.isGraded).length}
                </p>
              </div>
              <div className="bg-green-100 p-4 rounded-lg">
                <MdCheckCircle className="text-green-600" size={32} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Chờ chấm</p>
                <p className="text-3xl font-bold text-orange-600">
                  {attempts.filter(a => a.needsManualGrading && !a.isGraded).length}
                </p>
              </div>
              <div className="bg-orange-100 p-4 rounded-lg">
                <MdPending className="text-orange-600" size={32} />
              </div>
            </div>
          </div>
        </div>

        {/* Filter */}
        <div className="bg-white rounded-xl shadow-lg p-4 mb-6">
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-lg font-medium transition ${
                filter === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Tất cả ({attempts.length})
            </button>
            <button
              onClick={() => setFilter('pending')}
              className={`px-4 py-2 rounded-lg font-medium transition ${
                filter === 'pending'
                  ? 'bg-orange-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Chưa chấm ({attempts.filter(a => !a.isGraded && a.needsManualGrading).length})
            </button>
            <button
              onClick={() => setFilter('graded')}
              className={`px-4 py-2 rounded-lg font-medium transition ${
                filter === 'graded'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Đã chấm ({attempts.filter(a => a.isGraded).length})
            </button>
          </div>
        </div>

        {/* Students List */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b-2 border-blue-200">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-bold text-gray-700">STT</th>
                  <th className="px-6 py-4 text-left text-sm font-bold text-gray-700">Tên học sinh</th>
                  <th className="px-6 py-4 text-center text-sm font-bold text-gray-700">Đã làm</th>
                  <th className="px-6 py-4 text-center text-sm font-bold text-gray-700">Điểm tổng</th>
                  <th className="px-6 py-4 text-center text-sm font-bold text-gray-700">Trạng thái</th>
                  <th className="px-6 py-4 text-center text-sm font-bold text-gray-700">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredAttempts.map((attempt, index) => (
                  <tr key={attempt.attemptId} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 text-sm text-gray-700">{index + 1}</td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-800">{attempt.studentName}</div>
                      <div className="text-xs text-gray-500">
                        Nộp bài: {new Date(attempt.submittedAt).toLocaleString('vi-VN')}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center text-sm">
                      <span className="font-medium">{attempt.totalAnswered}/{testInfo?.totalQuestions || 0} câu</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {attempt.isGraded ? (
                        <span className="text-lg font-bold text-green-600">
                          {attempt.totalScore}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      {attempt.isGraded ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                          <MdCheckCircle size={16} />
                          Đã chấm
                        </span>
                      ) : attempt.needsManualGrading ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-sm font-medium">
                          <MdPending size={16} />
                          Cần chấm
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                          <MdCheckCircle size={16} />
                          Tự động
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => handleGradeStudent(attempt.attemptId)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-sm"
                      >
                        {attempt.isGraded ? 'Xem/Sửa điểm' : 'Chấm điểm'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredAttempts.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <p>Không có học sinh nào {filter === 'graded' ? 'đã chấm' : filter === 'pending' ? 'cần chấm' : ''}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
