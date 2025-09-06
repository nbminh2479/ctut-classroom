'use client'

import React, { useState, useEffect } from 'react'
import { MdVisibility, MdDownload, MdBarChart, MdPerson, MdTimer, MdCheck, MdClose } from 'react-icons/md'
import type { TestAttempt, TestConfig, Question } from '../../types'

interface Props {
  testId: string
  config: TestConfig
  questions: Question[]
}

export default function TestResultsManager({ testId, config, questions }: Props) {
  const [attempts, setAttempts] = useState<TestAttempt[]>([])
  const [selectedAttempt, setSelectedAttempt] = useState<TestAttempt | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [sortBy, setSortBy] = useState<'score' | 'date' | 'student'>('score')
  const [filterStatus, setFilterStatus] = useState<'all' | 'completed' | 'in-progress'>('all')

  // Mock data - trong thực tế sẽ fetch từ API
  useEffect(() => {
    const mockAttempts: TestAttempt[] = [
      {
        id: '1',
        testId,
        studentId: 'student1',
        studentName: 'Nguyễn Văn A',
        answers: [
          { questionId: '1', selectedAnswer: 'A' },
          { questionId: '2', selectedAnswer: 'B' }
        ],
        score: 85,
        startTime: new Date('2024-01-15T09:00:00'),
        endTime: new Date('2024-01-15T10:30:00'),
        status: 'completed',
        attemptNumber: 1,
        isSubmitted: true
      },
      {
        id: '2',
        testId,
        studentId: 'student2',
        studentName: 'Trần Thị B',
        answers: [
          { questionId: '1', selectedAnswer: 'B' },
          { questionId: '2', selectedAnswer: 'A' }
        ],
        score: 72,
        startTime: new Date('2024-01-15T14:00:00'),
        endTime: new Date('2024-01-15T15:15:00'),
        status: 'completed',
        attemptNumber: 1,
        isSubmitted: true
      }
    ]
    setAttempts(mockAttempts)
  }, [testId])

  const filteredAttempts = attempts
    .filter(attempt => filterStatus === 'all' || attempt.status === filterStatus)
    .sort((a, b) => {
      switch (sortBy) {
        case 'score':
          return b.score - a.score
        case 'date':
          return new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
        case 'student':
          return a.studentId.localeCompare(b.studentId)
        default:
          return 0
      }
    })

  const getStudentName = (studentId: string) => {
    // Trong thực tế sẽ lấy từ database
    const studentNames: Record<string, string> = {
      'student1': 'Nguyễn Văn A',
      'student2': 'Trần Thị B',
      'student3': 'Lê Văn C'
    }
    return studentNames[studentId] || studentId
  }

  const calculateStatistics = () => {
    const completedAttempts = attempts.filter(a => a.status === 'completed')
    if (completedAttempts.length === 0) return null

    const scores = completedAttempts.map(a => a.score)
    const average = scores.reduce((sum, score) => sum + score, 0) / scores.length
    const highest = Math.max(...scores)
    const lowest = Math.min(...scores)
    const passCount = config.passingScore ? scores.filter(s => s >= config.passingScore!).length : 0

    return {
      totalAttempts: completedAttempts.length,
      average: Math.round(average * 10) / 10,
      highest,
      lowest,
      passCount,
      passRate: config.passingScore ? Math.round((passCount / completedAttempts.length) * 100) : null
    }
  }

  const exportResults = () => {
    const csv = [
      ['Họ tên', 'Điểm số', 'Thời gian bắt đầu', 'Thời gian kết thúc', 'Trạng thái', 'Lần thử'],
      ...filteredAttempts.map(attempt => [
        getStudentName(attempt.studentId),
        attempt.score.toString(),
        attempt.startTime.toLocaleString('vi-VN'),
        attempt.endTime?.toLocaleString('vi-VN') || '',
        attempt.status === 'completed' ? 'Hoàn thành' : 
        attempt.status === 'in-progress' ? 'Đang làm' : 'Hết thời gian',
        attempt.attemptNumber.toString()
      ])
    ].map(row => row.join(',')).join('\n')

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `ket-qua-${config.title}-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  const viewAttemptDetail = (attempt: TestAttempt) => {
    setSelectedAttempt(attempt)
    setShowDetailModal(true)
  }

  const statistics = calculateStatistics()

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <MdBarChart className="text-blue-600" size={28} />
          <h2 className="text-2xl font-bold text-gray-800">Kết quả bài kiểm tra</h2>
        </div>
        <button
          onClick={exportResults}
          className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition flex items-center gap-2"
        >
          <MdDownload size={20} />
          Xuất kết quả
        </button>
      </div>

      {/* Thống kê tổng quan */}
      {statistics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-600 font-medium">Tổng lượt thi</p>
                <p className="text-2xl font-bold text-blue-800">{statistics.totalAttempts}</p>
              </div>
              <MdPerson className="text-blue-400" size={32} />
            </div>
          </div>

          <div className="bg-green-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-600 font-medium">Điểm trung bình</p>
                <p className="text-2xl font-bold text-green-800">{statistics.average}</p>
              </div>
              <MdBarChart className="text-green-400" size={32} />
            </div>
          </div>

          <div className="bg-yellow-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-yellow-600 font-medium">Điểm cao nhất</p>
                <p className="text-2xl font-bold text-yellow-800">{statistics.highest}</p>
              </div>
              <div className="text-yellow-400">🏆</div>
            </div>
          </div>

          {statistics.passRate !== null && (
            <div className="bg-purple-50 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-purple-600 font-medium">Tỷ lệ đạt</p>
                  <p className="text-2xl font-bold text-purple-800">{statistics.passRate}%</p>
                </div>
                <MdCheck className="text-purple-400" size={32} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bộ lọc và sắp xếp */}
      <div className="flex flex-wrap gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Sắp xếp theo</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'score' | 'date' | 'student')}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="score">Điểm số</option>
            <option value="date">Thời gian</option>
            <option value="student">Tên học sinh</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Lọc trạng thái</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | 'completed' | 'in-progress')}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">Tất cả</option>
            <option value="completed">Hoàn thành</option>
            <option value="in-progress">Đang làm</option>
          </select>
        </div>

        <div className="text-sm text-gray-600 flex items-end pb-2">
          {filteredAttempts.length} kết quả
        </div>
      </div>

      {/* Danh sách kết quả */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-gray-200 rounded-lg">
          <thead className="bg-gray-50">
            <tr>
              <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-900">
                Học sinh
              </th>
              <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-900">
                Điểm số
              </th>
              <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-900">
                Thời gian làm bài
              </th>
              <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-900">
                Trạng thái
              </th>
              <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-900">
                Lần thử
              </th>
              <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-900">
                Hành động
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredAttempts.map(attempt => {
              const duration = attempt.endTime && attempt.startTime
                ? Math.round((new Date(attempt.endTime).getTime() - new Date(attempt.startTime).getTime()) / 60000)
                : null

              return (
                <tr key={attempt.id} className="hover:bg-gray-50">
                  <td className="border border-gray-200 px-4 py-3 text-sm text-gray-900">
                    {getStudentName(attempt.studentId)}
                  </td>
                  <td className="border border-gray-200 px-4 py-3 text-sm">
                    <span className={`font-semibold ${
                      attempt.score >= 8 ? 'text-green-600' :
                      attempt.score >= 6 ? 'text-yellow-600' : 'text-red-600'
                    }`}>
                      {attempt.score}
                    </span>
                    {config.passingScore && (
                      <span className="ml-2">
                        {attempt.score >= config.passingScore ? (
                          <MdCheck className="inline text-green-600" size={16} />
                        ) : (
                          <MdClose className="inline text-red-600" size={16} />
                        )}
                      </span>
                    )}
                  </td>
                  <td className="border border-gray-200 px-4 py-3 text-sm text-gray-600">
                    <div className="flex items-center gap-1">
                      <MdTimer size={16} />
                      {duration ? `${duration} phút` : 'N/A'}
                    </div>
                    <div className="text-xs text-gray-500">
                      {attempt.startTime.toLocaleString('vi-VN')}
                    </div>
                  </td>
                  <td className="border border-gray-200 px-4 py-3 text-sm">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      attempt.status === 'completed' ? 'bg-green-100 text-green-800' :
                      attempt.status === 'in-progress' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {attempt.status === 'completed' ? 'Hoàn thành' :
                       attempt.status === 'in-progress' ? 'Đang làm' : 'Hết thời gian'}
                    </span>
                  </td>
                  <td className="border border-gray-200 px-4 py-3 text-sm text-gray-600">
                    {attempt.attemptNumber}/{config.maxAttempts}
                  </td>
                  <td className="border border-gray-200 px-4 py-3 text-sm">
                    {config.allowReview && attempt.status === 'completed' && (
                      <button
                        onClick={() => viewAttemptDetail(attempt)}
                        className="text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
                      >
                        <MdVisibility size={16} />
                        Xem chi tiết
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {filteredAttempts.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <MdBarChart size={48} className="mx-auto mb-4 text-gray-300" />
          <p>Chưa có kết quả nào</p>
        </div>
      )}

      {/* Modal chi tiết kết quả */}
      {showDetailModal && selectedAttempt && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">
                Chi tiết kết quả - {getStudentName(selectedAttempt.studentId)}
              </h3>
              <button
                onClick={() => setShowDetailModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <MdClose size={24} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-blue-50 rounded-lg p-4 text-center">
                <p className="text-sm text-blue-600 font-medium">Điểm số</p>
                <p className="text-2xl font-bold text-blue-800">{selectedAttempt.score}</p>
              </div>
              <div className="bg-green-50 rounded-lg p-4 text-center">
                <p className="text-sm text-green-600 font-medium">Thời gian làm bài</p>
                <p className="text-lg font-bold text-green-800">
                  {selectedAttempt.endTime && selectedAttempt.startTime
                    ? `${Math.round((new Date(selectedAttempt.endTime).getTime() - new Date(selectedAttempt.startTime).getTime()) / 60000)} phút`
                    : 'N/A'}
                </p>
              </div>
              <div className="bg-yellow-50 rounded-lg p-4 text-center">
                <p className="text-sm text-yellow-600 font-medium">Lần thử</p>
                <p className="text-lg font-bold text-yellow-800">
                  {selectedAttempt.attemptNumber}/{config.maxAttempts}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-semibold text-gray-800">Chi tiết câu trả lời:</h4>
              {selectedAttempt.answers.map((answer, index) => {
                const question = questions.find(q => q.id === answer.questionId)
                if (!question) return null

                return (
                  <div key={index} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <h5 className="font-medium text-gray-800">Câu {index + 1}</h5>
                      <span className="text-sm text-gray-500">
                        {question.level === 'understand' ? 'Thông hiểu' :
                         question.level === 'apply' ? 'Vận dụng' : 'Vận dụng cao'}
                      </span>
                    </div>
                    <p className="text-gray-700 mb-3">{question.question}</p>
                    <div className="space-y-2">
                      {question.answer.map((option, optIndex) => {
                        const optionLetter = String.fromCharCode(65 + optIndex)
                        const isSelected = answer.selectedAnswer === optionLetter
                        
                        return (
                          <div key={optIndex} className={`p-3 rounded-lg ${
                            isSelected
                              ? 'bg-blue-100 border-2 border-blue-300 text-blue-800'
                              : 'bg-gray-50 border border-gray-200'
                          }`}>
                            <div className="flex items-center gap-2">
                              {isSelected && <span className="text-blue-600">👉</span>}
                              <span className="font-medium">
                                {optionLetter}.
                              </span>
                              <span className={isSelected ? 'font-semibold' : ''}>{option}</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    
                    <div className="mt-3 text-sm">
                      {answer.selectedAnswer ? (
                        <span className="text-blue-600 font-medium">
                          Đã chọn: <strong>{answer.selectedAnswer}</strong>
                        </span>
                      ) : (
                        <span className="text-red-600">❌ Chưa trả lời</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setShowDetailModal(false)}
                className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
