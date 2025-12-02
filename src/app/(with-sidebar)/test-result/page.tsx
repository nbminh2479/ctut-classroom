'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '../../contexts/authContext'
import { 
  ArrowLeft, 
  Users, 
  Clock, 
  FileText, 
  CheckCircle, 
  XCircle,
  Edit3,
  Save,
  Star,
  AlertTriangle,
  Download,
  Filter,
  Search,
  Eye,
  Calendar
} from 'lucide-react'

interface TestAttempt {
  _id: string
  studentId: string
  studentName: string
  studentEmail?: string
  score: number
  totalQuestions: number
  correctAnswers: number
  startTime: string
  endTime?: string
  status: 'completed' | 'in-progress' | 'terminated'
  attemptNumber: number
  duration: number // in minutes
  timeTaken?: number // actual time taken in minutes
  answers: Array<{
    questionId: string
    selectedAnswer: any
    isCorrect?: boolean
    questionType?: string
    question?: string
    needsManualGrading?: boolean
    manualScore?: number
    teacherComment?: string
    correctAnswer?: any // Added correct answer from original test
    originalQuestion?: string // Added original question text
    options?: any[] // Added question options
  }>
  warningCount?: number
  violations?: string[]
  hasWritingQuestions?: boolean
  needsGrading?: boolean
}

interface TestInfo {
  _id: string
  title: string
  description?: string
  duration: number
  totalQuestions: number
  passingScore?: number
  maxAttempts?: number
  createdAt: string
  hasWritingQuestions?: boolean
}

function TestResultContent() {
  const { user } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const testId = searchParams.get('testId')

  const [testInfo, setTestInfo] = useState<TestInfo | null>(null)
  const [attempts, setAttempts] = useState<TestAttempt[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showMultipleAttempts, setShowMultipleAttempts] = useState(false)
  const [editingGrades, setEditingGrades] = useState<Record<string, any>>({})
  const [expandedAttempt, setExpandedAttempt] = useState<string | null>(null)
  const [isRunningAutoGrade, setIsRunningAutoGrade] = useState(false)

  const fetchTestResults = async () => {
    if (!testId) return

    try {
      setLoading(true)
      const response = await fetch(`/api/test/${testId}/results`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch test results')
      }

      const data = await response.json()
      setTestInfo(data.testInfo)
      setAttempts(data.attempts || [])
    } catch (error) {
      console.error('Error fetching test results:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (testId) {
      fetchTestResults()
    }
  }, [testId])

  // Filter and process attempts
  const processedAttempts = () => {
    let filtered = attempts.filter(attempt => {
      const matchesSearch = attempt.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           attempt.studentEmail?.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatus = statusFilter === 'all' || attempt.status === statusFilter
      return matchesSearch && matchesStatus
    })

    if (!showMultipleAttempts) {
      // Group by studentId and get latest attempt for each student
      const latestAttempts = new Map()
      filtered.forEach(attempt => {
        const existing = latestAttempts.get(attempt.studentId)
        if (!existing || new Date(attempt.endTime || attempt.startTime) > new Date(existing.endTime || existing.startTime)) {
          latestAttempts.set(attempt.studentId, attempt)
        }
      })
      filtered = Array.from(latestAttempts.values())
    }

    return filtered.sort((a, b) => {
      if (showMultipleAttempts) {
        // Sort by student name, then by attempt time
        const nameCompare = a.studentName.localeCompare(b.studentName)
        if (nameCompare === 0) {
          return new Date(b.endTime || b.startTime).getTime() - new Date(a.endTime || a.startTime).getTime()
        }
        return nameCompare
      } else {
        // Sort by score descending
        return b.score - a.score
      }
    })
  }

  const handleSaveManualGrade = async (attemptId: string, questionId: string, score: number, comment?: string) => {
    try {
      const response = await fetch(`/api/test/${testId}/manual-grade`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          attemptId,
          questionId,
          manualScore: score,
          teacherComment: comment,
        }),
      })

      if (response.ok) {
        // Refresh results after grading
        fetchTestResults()
        // Clear editing state
        setEditingGrades(prev => {
          const newState = { ...prev }
          delete newState[`${attemptId}-${questionId}`]
          return newState
        })
      }
    } catch (error) {
      console.error('Error saving manual grade:', error)
    }
  }

  const handleExportResults = async () => {
    try {
      const response = await fetch(`/api/test/${testId}/export`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${testInfo?.title || 'test'}-results.xlsx`
        a.click()
      }
    } catch (error) {
      console.error('Error exporting results:', error)
    }
  }

  const handleRunAutoGrading = async () => {
    setIsRunningAutoGrade(true)
    try {
      let gradedCount = 0
      const totalAttempts = filteredAttempts.length
      
      for (const attempt of filteredAttempts) {
        try {
          const response = await fetch(`/api/test-attempt/${attempt._id}/auto-grade`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
          })
          
          if (response.ok) {
            gradedCount++
            console.log(`✅ Auto-graded attempt ${attempt._id} (${gradedCount}/${totalAttempts})`)
          } else {
            console.error(`❌ Failed to auto-grade attempt ${attempt._id}`)
          }
        } catch (error) {
          console.error(`❌ Error auto-grading attempt ${attempt._id}:`, error)
        }
      }
      
      // Refresh the results after auto-grading
      await fetchTestResults()
      
      alert(`Đã chấm điểm tự động cho ${gradedCount}/${totalAttempts} bài làm thành công!`)
    } catch (error) {
      console.error('Error running auto-grading:', error)
      alert('Có lỗi xảy ra khi chấm điểm tự động!')
    } finally {
      setIsRunningAutoGrade(false)
    }
  }

  const getScoreColor = (score: number, total: number) => {
    const percentage = (score / total) * 100
    if (percentage >= 80) return 'text-green-600'
    if (percentage >= 60) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs">Hoàn thành</span>
      case 'in-progress':
        return <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs">Đang làm</span>
      case 'terminated':
        return <span className="bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs">Bị chấm dứt</span>
      default:
        return <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded-full text-xs">Không xác định</span>
    }
  }

  if (!testId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-xl font-semibold text-gray-900 mb-4">Không tìm thấy bài kiểm tra</h1>
          <button 
            onClick={() => router.back()}
            className="text-blue-600 hover:text-blue-700"
          >
            ← Quay lại
          </button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải kết quả...</p>
        </div>
      </div>
    )
  }

  const filteredAttempts = processedAttempts()

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium self-start"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại
            </button>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                onClick={handleRunAutoGrading}
                disabled={isRunningAutoGrade || filteredAttempts.length === 0}
                className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {isRunningAutoGrade ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Đang chấm...
                  </>
                ) : (
                  <>
                    <Star className="w-4 h-4" />
                    Chấm tự động
                  </>
                )}
              </button>
              <button
                onClick={handleExportResults}
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Xuất Excel
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">{testInfo?.title}</h1>
              <p className="text-gray-600 text-sm">{testInfo?.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600" />
              <div>
                <p className="text-sm text-gray-600">Thời gian</p>
                <p className="font-semibold">{testInfo?.duration} phút</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-green-600" />
              <div>
                <p className="text-sm text-gray-600">Số câu hỏi</p>
                <p className="font-semibold">{testInfo?.totalQuestions} câu</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-600" />
              <div>
                <p className="text-sm text-gray-600">Lượt làm bài</p>
                <p className="font-semibold">{filteredAttempts.length} lượt</p>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Tìm kiếm theo tên học sinh..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="completed">Hoàn thành</option>
                <option value="in-progress">Đang làm</option>
                <option value="terminated">Bị chấm dứt</option>
              </select>
              <label className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
                <input
                  type="checkbox"
                  checked={showMultipleAttempts}
                  onChange={(e) => setShowMultipleAttempts(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm whitespace-nowrap">Hiển thị tất cả lần làm</span>
              </label>
            </div>
          </div>
        </div>

        {/* Results Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Học sinh
                  </th>
                  {showMultipleAttempts && (
                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Lần
                    </th>
                  )}
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Điểm
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Thời gian làm
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Trạng thái
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Hành động
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredAttempts.length === 0 ? (
                  <tr>
                    <td colSpan={showMultipleAttempts ? 6 : 5} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center">
                        <FileText className="w-12 h-12 text-gray-300 mb-3" />
                        <p className="text-gray-500">Chưa có kết quả nào</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredAttempts.map((attempt) => (
                    <tr key={attempt._id} className="hover:bg-gray-50">
                      <td className="px-3 sm:px-6 py-4">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{attempt.studentName}</div>
                          {attempt.studentEmail && (
                            <div className="text-sm text-gray-500">{attempt.studentEmail}</div>
                          )}
                        </div>
                      </td>
                      {showMultipleAttempts && (
                        <td className="px-3 sm:px-6 py-4">
                          <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs font-medium">
                            Lần {attempt.attemptNumber}
                          </span>
                        </td>
                      )}
                      <td className="px-3 sm:px-6 py-4">
                        <div>
                          <div className={`text-lg font-bold ${getScoreColor(attempt.score, testInfo?.totalQuestions || 10)}`}>
                            {attempt.score.toFixed(1)}/{testInfo?.totalQuestions}
                          </div>
                          <div className="text-sm text-gray-500">
                            {((attempt.score / (testInfo?.totalQuestions || 10)) * 100).toFixed(1)}%
                          </div>
                          {attempt.needsGrading && (
                            <div className="text-xs text-orange-600 flex items-center gap-1 mt-1">
                              <AlertTriangle className="w-3 h-3" />
                              Cần chấm tay
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 sm:px-6 py-4">
                        <div className="text-sm">
                          <div>Bắt đầu: {new Date(attempt.startTime).toLocaleString('vi-VN')}</div>
                          {attempt.endTime && (
                            <div>Kết thúc: {new Date(attempt.endTime).toLocaleString('vi-VN')}</div>
                          )}
                          {attempt.timeTaken && (
                            <div className="text-gray-500">Làm trong: {attempt.timeTaken} phút</div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 sm:px-6 py-4">
                        <div className="flex flex-col gap-1">
                          {getStatusBadge(attempt.status)}
                          {attempt.warningCount && attempt.warningCount > 0 && (
                            <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full text-xs">
                              {attempt.warningCount} cảnh báo
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 sm:px-6 py-4">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <button
                            onClick={() => setExpandedAttempt(expandedAttempt === attempt._id ? null : attempt._id)}
                            className="text-blue-600 hover:text-blue-700 text-sm flex items-center gap-1"
                          >
                            <Eye className="w-4 h-4" />
                            {expandedAttempt === attempt._id ? 'Thu gọn' : 'Chi tiết'}
                          </button>
                          {attempt.needsGrading && (
                            <span className="text-orange-600 text-sm flex items-center gap-1">
                              <Edit3 className="w-4 h-4" />
                              Chấm điểm
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Expanded Attempt Details */}
        {expandedAttempt && (
          <div className="mt-6 bg-white rounded-lg shadow-sm p-4 sm:p-6">
            {(() => {
              const attempt = filteredAttempts.find(a => a._id === expandedAttempt)
              if (!attempt) return null

              return (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Chi tiết bài làm của {attempt.studentName}
                  </h3>
                  
                  <div className="space-y-4">
                    {attempt.answers.map((answer, index) => (
                      <div key={index} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium text-gray-900">Câu {index + 1}</h4>
                            {/* Display question type for teacher */}
                            {user?.role === 'teacher' && answer.questionType && (
                              <span className={`px-2 py-1 rounded-full text-xs ${
                                answer.questionType === '1A' ? 'bg-blue-100 text-blue-800' :
                                answer.questionType === '2A' ? 'bg-purple-100 text-purple-800' :
                                answer.questionType === 'FORM' ? 'bg-yellow-100 text-yellow-800' :
                                answer.questionType === 'WRITING' ? 'bg-red-100 text-red-800' :
                                'bg-gray-100 text-gray-800'
                              }`}>
                                {answer.questionType === '1A' ? '1 đáp án' :
                                 answer.questionType === '2A' ? 'Nhiều đáp án' :
                                 answer.questionType === 'FORM' ? 'Điền khuyết' :
                                 answer.questionType === 'WRITING' ? 'Tự luận' :
                                 answer.questionType}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {answer.questionType === 'WRITING' || answer.questionType === 'FORM' ? (
                              answer.needsManualGrading ? (
                                <span className="bg-orange-100 text-orange-800 px-2 py-1 rounded-full text-xs">
                                  Cần chấm tay
                                </span>
                              ) : (
                                <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs">
                                  Đã chấm
                                </span>
                              )
                            ) : (
                              answer.isCorrect ? (
                                <CheckCircle className="w-5 h-5 text-green-600" />
                              ) : (
                                <XCircle className="w-5 h-5 text-red-600" />
                              )
                            )}
                          </div>
                        </div>
                        
                        {answer.question && (
                          <p className="text-gray-700 mb-2">{answer.question}</p>
                        )}
                        
                        <div className="bg-gray-50 rounded p-3 mb-2">
                          <p className="text-sm text-gray-600 mb-1">Câu trả lời của học sinh:</p>
                          {answer.questionType === '2A' && Array.isArray(answer.selectedAnswer) ? (
                            <div className="space-y-1">
                              {answer.selectedAnswer.map((ans: string, idx: number) => (
                                <div key={idx} className="bg-white px-2 py-1 rounded border text-sm">
                                  {ans}
                                </div>
                              ))}
                              {answer.selectedAnswer.length === 0 && (
                                <p className="text-gray-500">Không chọn đáp án nào</p>
                              )}
                            </div>
                          ) : (
                            <p className="text-gray-900">
                              {typeof answer.selectedAnswer === 'string' 
                                ? answer.selectedAnswer 
                                : JSON.stringify(answer.selectedAnswer) || 'Không trả lời'}
                            </p>
                          )}
                        </div>

                        {/* Show correct answer for teachers and for multiple choice questions */}
                        {(user?.role === 'teacher' || !answer.needsManualGrading) && answer.correctAnswer && (
                          <div className="bg-green-50 rounded p-3 mb-2">
                            <p className="text-sm text-green-600 mb-1">Đáp án đúng:</p>
                            {answer.questionType === '2A' && Array.isArray(answer.correctAnswer) ? (
                              <div className="space-y-1">
                                {answer.correctAnswer.map((ans: string, idx: number) => (
                                  <div key={idx} className="bg-green-100 px-2 py-1 rounded border text-sm text-green-800">
                                    {ans}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-green-800 font-medium">
                                {typeof answer.correctAnswer === 'string' 
                                  ? answer.correctAnswer 
                                  : JSON.stringify(answer.correctAnswer)}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Manual Grading for Writing and Form Questions */}
                        {(answer.questionType === 'WRITING' || answer.questionType === 'FORM') && answer.needsManualGrading && user?.role === 'teacher' && (
                          <div className="border-t border-gray-200 pt-3 mt-3">
                            <h5 className="font-medium text-gray-900 mb-2">Chấm điểm thủ công</h5>
                            {editingGrades[`${attempt._id}-${answer.questionId}`] ? (
                              <div className="space-y-3">
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Điểm (0-10)
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    max="10"
                                    step="0.1"
                                    className="w-20 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    defaultValue={answer.manualScore || 0}
                                    onChange={(e) => {
                                      setEditingGrades(prev => ({
                                        ...prev,
                                        [`${attempt._id}-${answer.questionId}`]: {
                                          ...prev[`${attempt._id}-${answer.questionId}`],
                                          score: parseFloat(e.target.value) || 0
                                        }
                                      }))
                                    }}
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Nhận xét (tùy chọn)
                                  </label>
                                  <textarea
                                    rows={3}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    placeholder="Nhận xét của giáo viên..."
                                    defaultValue={answer.teacherComment || ''}
                                    onChange={(e) => {
                                      setEditingGrades(prev => ({
                                        ...prev,
                                        [`${attempt._id}-${answer.questionId}`]: {
                                          ...prev[`${attempt._id}-${answer.questionId}`],
                                          comment: e.target.value
                                        }
                                      }))
                                    }}
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => {
                                      const gradeData = editingGrades[`${attempt._id}-${answer.questionId}`]
                                      handleSaveManualGrade(
                                        attempt._id,
                                        answer.questionId,
                                        gradeData?.score || 0,
                                        gradeData?.comment
                                      )
                                    }}
                                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
                                  >
                                    <Save className="w-4 h-4" />
                                    Lưu điểm
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditingGrades(prev => {
                                        const newState = { ...prev }
                                        delete newState[`${attempt._id}-${answer.questionId}`]
                                        return newState
                                      })
                                    }}
                                    className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
                                  >
                                    Hủy
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div>
                                {answer.manualScore !== undefined ? (
                                  <div className="space-y-2">
                                    <p className="text-sm">
                                      <span className="font-medium">Điểm:</span> {answer.manualScore}/10
                                    </p>
                                    {answer.teacherComment && (
                                      <p className="text-sm">
                                        <span className="font-medium">Nhận xét:</span> {answer.teacherComment}
                                      </p>
                                    )}
                                    <button
                                      onClick={() => {
                                        setEditingGrades(prev => ({
                                          ...prev,
                                          [`${attempt._id}-${answer.questionId}`]: {
                                            score: answer.manualScore || 0,
                                            comment: answer.teacherComment || ''
                                          }
                                        }))
                                      }}
                                      className="text-blue-600 hover:text-blue-700 text-sm flex items-center gap-1"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                      Chỉnh sửa điểm
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => {
                                      setEditingGrades(prev => ({
                                        ...prev,
                                        [`${attempt._id}-${answer.questionId}`]: { score: 0, comment: '' }
                                      }))
                                    }}
                                    className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors flex items-center gap-2"
                                  >
                                    <Star className="w-4 h-4" />
                                    Chấm điểm
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Show existing manual score and comment for graded questions */}
                        {answer.questionType === 'WRITING' && !answer.needsManualGrading && answer.manualScore !== undefined && (
                          <div className="border-t border-gray-200 pt-3 mt-3">
                            <div className="bg-green-50 rounded p-3">
                              <p className="text-sm font-medium text-green-800">
                                Điểm: {answer.manualScore}/10
                              </p>
                              {answer.teacherComment && (
                                <p className="text-sm text-green-700 mt-1">
                                  Nhận xét: {answer.teacherComment}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })()}
          </div>
        )}
      </div>
    </div>
  )
}

export default function TestResultPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải...</p>
        </div>
      </div>
    }>
      <TestResultContent />
    </Suspense>
  )
}