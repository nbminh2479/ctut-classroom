'use client'
import React, { useState, useEffect } from 'react'
import { MdClose, MdPeople, MdTimer, MdWarning, MdCheckCircle, MdCancel, MdSchedule, MdComputer, MdFlag, MdEdit, MdContentCopy, MdLink, MdKey, MdInfo } from 'react-icons/md'
import { QRCodeSVG } from 'qrcode.react'

interface TestAttempt {
  id: string
  studentId: string
  studentName: string
  startTime: string
  endTime?: string
  status: 'in-progress' | 'completed' | 'time-up'
  score?: number
  correctAnswers?: number
  totalQuestions?: number
  warningCount: number
  violations: string[]
  ipAddress?: string
  userAgent?: string
  answerReview?: AnswerReviewItem[]
}

interface AnswerReviewItem {
  questionIndex: number
  questionText: string
  questionType: string
  options: any[]
  studentAnswer: any
  correctAnswer: any
  isCorrect?: boolean
  partialScore?: number
}

// Component riêng cho mỗi học sinh để tránh hook violation
interface StudentCardProps {
  student: {
    studentName: string
    studentId: string
    attempts: TestAttempt[]
  }
  testTotalQuestions: number
  formatDateTime: (date: string | Date) => string
  getStatusColor: (status: string) => string
  getStatusText: (status: string) => string
}

function StudentCard({ student, testTotalQuestions, formatDateTime, getStatusColor, getStatusText }: StudentCardProps) {
  const [showAllAttempts, setShowAllAttempts] = useState(false)
  const [expandedAnswers, setExpandedAnswers] = useState<{ [attemptId: string]: boolean }>({})

  const scores = student.attempts
    .filter(a => a.score !== undefined)
    .map(a => a.score || 0)
  const highestScore = scores.length > 0 ? Math.max(...scores) : 0
  const averageScore = scores.length > 0
    ? scores.reduce((a, b) => a + b, 0) / scores.length
    : 0

  // Lần làm gần nhất
  const latestAttempt = student.attempts[student.attempts.length - 1]
  // Các lần làm trước đó
  const previousAttempts = student.attempts.slice(0, -1)

  // Check if has essay questions and scores not published
  const hasEssay = (latestAttempt as any)?.hasEssayQuestions
  const scoresPublished = (latestAttempt as any)?.scoresPublished

  const formatAnswerValue = (value: any): string => {
    if (value === null || value === undefined || value === '') return 'Chưa trả lời'
    if (Array.isArray(value)) return value.map(item => formatAnswerValue(item)).join(', ')
    if (typeof value === 'object') {
      if ('text' in value) return formatAnswerValue(value.text)
      if ('selectedAnswer' in value) return formatAnswerValue(value.selectedAnswer)
      return Object.values(value).map(item => formatAnswerValue(item)).join(', ')
    }
    return String(value).replace(/<img[^>]*>/g, '[Hình ảnh]')
  }

  const renderAnswerReview = (attempt: TestAttempt) => {
    const answerReview = attempt.answerReview || []

    return (
      <div className="mt-4">
        <button
          onClick={() => setExpandedAnswers(prev => ({ ...prev, [attempt.id]: !prev[attempt.id] }))}
          className="w-full sm:w-auto px-4 py-2 bg-white border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 transition text-sm font-semibold flex items-center justify-center"
        >
          {expandedAnswers[attempt.id] ? 'Ẩn câu trả lời' : `Xem câu trả lời (${answerReview.length || testTotalQuestions} câu)`}
        </button>

        {expandedAnswers[attempt.id] && (
          <div className="mt-3 space-y-3">
            {answerReview.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-lg p-3 text-sm text-gray-500">
                Chưa có dữ liệu câu hỏi và đáp án cho lần làm này.
              </div>
            ) : (
              answerReview.map((item) => {
                const studentAnswer = formatAnswerValue(item.studentAnswer)
                const correctAnswer = formatAnswerValue(item.correctAnswer)
                const statusClass = item.isCorrect === true
                  ? 'bg-green-50 border-green-200 text-green-700'
                  : item.isCorrect === false
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-gray-50 border-gray-200 text-gray-600'

                return (
                  <div key={item.questionIndex} className="bg-white border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1">
                        <div className="text-xs font-semibold text-blue-700 mb-1">
                          Câu {item.questionIndex + 1} · {item.questionType}
                        </div>
                        <div
                          className="text-sm font-medium text-gray-800 leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: item.questionText || '' }}
                        />
                      </div>
                      <span className={`px-2 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${statusClass}`}>
                        {item.isCorrect === true ? 'Đúng' : item.isCorrect === false ? 'Sai' : 'Chưa chấm'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
                        <div className="text-xs font-semibold text-blue-700 mb-1">Học sinh chọn</div>
                        <div className="text-gray-800 whitespace-pre-wrap">{studentAnswer}</div>
                      </div>
                      <div className="bg-green-50 border border-green-100 rounded-lg p-3">
                        <div className="text-xs font-semibold text-green-700 mb-1">Đáp án đúng</div>
                        <div className="text-gray-800 whitespace-pre-wrap">{correctAnswer}</div>
                      </div>
                    </div>

                    {item.options && item.options.length > 0 && (
                      <div className="mt-3 text-xs text-gray-500">
                        Các lựa chọn: {item.options.map(option => formatAnswerValue(option)).join(' | ')}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl overflow-hidden">
      {/* Header - Student Info */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 border-b border-gray-200">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1">
            <h4 className="font-bold text-gray-800 text-lg">{student.studentName}</h4>
            <p className="text-sm text-gray-600">ID: {student.studentId}</p>
          </div>
          <div className="grid grid-cols-3 sm:flex items-center gap-2 sm:gap-4 w-full lg:w-auto">
            {/* Số lần làm */}
            <div className="text-center bg-white p-2 sm:px-4 sm:py-2 rounded-lg border border-blue-200 flex-1 sm:flex-initial">
              <div className="text-[10px] sm:text-xs text-gray-600">Số lần làm</div>
              <div className="text-base sm:text-xl font-bold text-blue-600">{student.attempts.length}</div>
            </div>

            {/* Điểm cao nhất */}
            <div className="text-center bg-white p-2 sm:px-4 sm:py-2 rounded-lg border border-green-200 flex-1 sm:flex-initial">
              <div className="text-[10px] sm:text-xs text-gray-600">Điểm cao nhất</div>
              <div className="text-base sm:text-xl font-bold text-green-600 truncate">
                {hasEssay && !scoresPublished ? 'Chưa chấm' : `${highestScore.toFixed(1)}/10`}
              </div>
            </div>

            {/* Điểm trung bình */}
            <div className="text-center bg-white p-2 sm:px-4 sm:py-2 rounded-lg border border-orange-200 flex-1 sm:flex-initial">
              <div className="text-[10px] sm:text-xs text-gray-600">Điểm TB</div>
              <div className="text-base sm:text-xl font-bold text-orange-600 truncate">
                {hasEssay && !scoresPublished ? 'Chưa chấm' : `${averageScore.toFixed(1)}/10`}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Latest Attempt - Always Show */}
      <div className="p-4 bg-blue-50 border-b border-blue-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 bg-blue-500 text-white rounded-full text-xs font-bold">
              Lần #{student.attempts.length} (Gần nhất)
            </span>
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(latestAttempt.status)}`}>
              {getStatusText(latestAttempt.status)}
            </span>
          </div>

          {/* Toggle button - chỉ hiện khi có > 1 lần làm */}
          {student.attempts.length > 1 && (
            <button
              onClick={() => setShowAllAttempts(!showAllAttempts)}
              className="w-full sm:w-auto px-4 py-2 bg-white border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 transition text-sm font-semibold flex items-center justify-center gap-2"
            >
              {showAllAttempts ? (
                <>
                  <span>▲</span>
                  <span>Ẩn {previousAttempts.length} lần trước</span>
                </>
              ) : (
                <>
                  <span>▼</span>
                  <span>Xem {previousAttempts.length} lần trước</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white/50 p-3 rounded-lg sm:bg-transparent sm:p-0">
            <div className="text-xs text-gray-600 mb-1">Điểm</div>
            <div className="text-base sm:text-lg font-bold text-gray-800">
              {hasEssay && !scoresPublished
                ? 'Chưa chấm'
                : latestAttempt.score !== undefined ? `${latestAttempt.score}/10` : '-'
              }
            </div>
          </div>
          <div className="bg-white/50 p-3 rounded-lg sm:bg-transparent sm:p-0">
            <div className="text-xs text-gray-600 mb-1">Đúng/Tổng</div>
            <div className="text-base sm:text-lg font-bold text-gray-800">
              {latestAttempt.correctAnswers || 0}/{latestAttempt.totalQuestions || testTotalQuestions}
            </div>
          </div>
          <div className="bg-white/50 p-3 rounded-lg sm:bg-transparent sm:p-0">
            <div className="text-xs text-gray-600 mb-1">Thời gian làm</div>
            <div className="text-xs sm:text-sm font-medium text-gray-700 break-words">
              {formatDateTime(latestAttempt.startTime)}
            </div>
          </div>
          <div className="bg-white/50 p-3 rounded-lg sm:bg-transparent sm:p-0">
            <div className="text-xs text-gray-600 mb-1">Cảnh báo</div>
            <div className={`text-base sm:text-lg font-bold flex items-center gap-1 ${latestAttempt.warningCount > 0 ? 'text-red-600' : 'text-green-600'
              }`}>
              {latestAttempt.warningCount > 0 && <MdWarning size={18} />}
              {latestAttempt.warningCount || 0}
            </div>
          </div>
        </div>
        {renderAnswerReview(latestAttempt)}
      </div>

      {/* Previous Attempts - Collapsible */}
      {showAllAttempts && previousAttempts.length > 0 && (
        <div className="p-4 space-y-3 bg-gray-50">
          <h5 className="font-semibold text-gray-700 text-sm mb-2">Lịch sử các lần làm trước:</h5>
          {previousAttempts.map((attempt, index) => {
            const attemptNumber = index + 1

            return (
              <div key={attempt.id} className="bg-white p-4 rounded-lg border border-gray-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 sm:border-0 sm:pb-0">
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 bg-gray-200 text-gray-700 rounded-full text-xs font-bold">
                      Lần #{attemptNumber}
                    </span>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(attempt.status)}`}>
                      {getStatusText(attempt.status)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm">
                    <div>
                      <span className="text-gray-600">Điểm: </span>
                      <span className="font-bold text-gray-800">
                        {hasEssay && !scoresPublished
                          ? 'Chưa chấm'
                          : attempt.score !== undefined ? `${attempt.score}/10` : '-'
                        }
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-600">Đúng: </span>
                      <span className="font-bold text-gray-800">
                        {attempt.correctAnswers || 0}/{attempt.totalQuestions || testTotalQuestions}
                      </span>
                    </div>
                    <div className="text-gray-500 sm:text-gray-600">
                      {formatDateTime(attempt.startTime)}
                    </div>
                    {attempt.warningCount > 0 && (
                      <div className="text-red-600 font-medium flex items-center gap-1">
                        <MdWarning size={16} />
                        <span>{attempt.warningCount}</span>
                      </div>
                    )}
                  </div>
                </div>
                {renderAnswerReview(attempt)}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

interface TestStats {
  totalStudents: number
  inProgress: number
  completed: number
  timeUp: number
  averageScore: number
  passRate: number
}

interface TestConfig {
  id?: string
  title: string
  description?: string
  password?: string
  duration: number
  totalQuestions: number
  passingScore?: number
  allowReview: boolean
  showResults: boolean
  maxAttempts?: number
  startDate?: Date | string
  endDate?: Date | string
  createdAt: string | Date
  createdBy?: string
  assignedClassId?: string | null
  classroomId?: string | null
}

interface TestDetail {
  test: TestConfig
  attempts: TestAttempt[]
  stats: TestStats
}

interface Props {
  testDetail: TestDetail
  onClose: () => void
  onTestUpdate?: (updatedTest: TestConfig) => void
}

export default function TestDetailModal({ testDetail, onClose, onTestUpdate }: Props) {
  const [activeTab, setActiveTab] = useState<'overview' | 'students' | 'violations' | 'edit' | 'info'>('overview')
  const [editMode, setEditMode] = useState(false)
  const [editedTest, setEditedTest] = useState<TestConfig>(testDetail.test)
  const [copiedLink, setCopiedLink] = useState(false)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [forceSubmitLoading, setForceSubmitLoading] = useState<{ [key: string]: boolean }>({})
  const [forceSubmitSuccess, setForceSubmitSuccess] = useState<{ [key: string]: boolean }>({})
  const [forceSubmitError, setForceSubmitError] = useState<{ [key: string]: string }>({})

  const [classrooms, setClassrooms] = useState<any[]>([])

  useEffect(() => {
    if (activeTab === 'edit' && testDetail.test.createdBy) {
      fetch(`/api/classroom?teacherId=${testDetail.test.createdBy}`)
        .then(res => res.json())
        .then(data => setClassrooms(data.classrooms || []))
        .catch(err => console.error('Error fetching classrooms in detail modal:', err))
    }
  }, [activeTab, testDetail.test.createdBy])


  // Utility function to format date for datetime-local input
  const formatDateForInput = (date?: Date | string): string => {
    if (!date) return ''
    const dateObj = typeof date === 'string' ? new Date(date) : date
    // Format as YYYY-MM-DDTHH:MM for datetime-local input
    const year = dateObj.getFullYear()
    const month = String(dateObj.getMonth() + 1).padStart(2, '0')
    const day = String(dateObj.getDate()).padStart(2, '0')
    const hours = String(dateObj.getHours()).padStart(2, '0')
    const minutes = String(dateObj.getMinutes()).padStart(2, '0')
    return `${year}-${month}-${day}T${hours}:${minutes}`
  }

  // Utility function to parse datetime-local input to Date
  const parseDateFromInput = (dateString: string): Date | undefined => {
    if (!dateString) return undefined
    return new Date(dateString)
  }

  // Check if there are students currently taking the test
  const hasActiveStudents = testDetail.attempts.some(attempt => attempt.status === 'in-progress')

  // Tạo link làm bài kiểm tra
  const testLink = typeof window !== 'undefined'
    ? `${window.location.origin}/take-test/${testDetail.test.id}`
    : `https://yourdomain.com/take-test/${testDetail.test.id}`

  const copyToClipboard = async (text: string, type: string) => {
    try {
      // Check if clipboard API is available
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        // Fallback for older browsers or insecure contexts
        const textArea = document.createElement('textarea')
        textArea.value = text
        textArea.style.position = 'fixed'
        textArea.style.left = '-999999px'
        textArea.style.top = '-999999px'
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()

        const successful = document.execCommand('copy')
        document.body.removeChild(textArea)

        if (!successful) {
          throw new Error('Document.execCommand failed')
        }
      }

      if (type === 'Link') {
        setCopiedLink(true)
        setTimeout(() => setCopiedLink(false), 2000)
      }

      // Show success message
      const successMessage = document.createElement('div')
      successMessage.textContent = `${type} đã được sao chép!`
      successMessage.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 transition-opacity'
      document.body.appendChild(successMessage)

      setTimeout(() => {
        successMessage.style.opacity = '0'
        setTimeout(() => {
          if (document.body.contains(successMessage)) {
            document.body.removeChild(successMessage)
          }
        }, 300)
      }, 2000)

    } catch (err) {
      console.error('Failed to copy: ', err)

      // Show error message with manual copy instruction
      const errorMessage = document.createElement('div')
      errorMessage.innerHTML = `
        <div>Không thể sao chép tự động.</div>
        <div class="text-sm mt-1">Vui lòng sao chép thủ công: <strong>${text}</strong></div>
      `
      errorMessage.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 max-w-sm'
      document.body.appendChild(errorMessage)

      setTimeout(() => {
        if (document.body.contains(errorMessage)) {
          document.body.removeChild(errorMessage)
        }
      }, 5000)
    }
  }

  const formatDateTime = (dateString: string | Date) => {
    const date = typeof dateString === 'string' ? new Date(dateString) : dateString
    return date.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in-progress':
        return 'text-blue-600 bg-blue-100'
      case 'completed':
        return 'text-green-600 bg-green-100'
      case 'time-up':
        return 'text-red-600 bg-red-100'
      default:
        return 'text-gray-600 bg-gray-100'
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'in-progress':
        return 'Đang làm bài'
      case 'completed':
        return 'Đã hoàn thành'
      case 'time-up':
        return 'Hết thời gian'
      default:
        return 'Không xác định'
    }
  }

  const studentsWithViolations = testDetail.attempts.filter(attempt =>
    attempt.warningCount > 0 || (Array.isArray(attempt.violations) && attempt.violations.length > 0)
  )

  // Kiểm tra trùng lặp tên và ID
  const duplicateStudents = testDetail.attempts.reduce((acc, attempt, index) => {
    const duplicates = testDetail.attempts.filter((other, otherIndex) =>
      otherIndex !== index &&
      (other.studentName === attempt.studentName || other.studentId === attempt.studentId)
    )

    if (duplicates.length > 0) {
      const key = `${attempt.studentName}_${attempt.studentId}`
      if (!acc.find(group => group.key === key)) {
        acc.push({
          key,
          students: [attempt, ...duplicates]
        })
      }
    }

    return acc
  }, [] as Array<{ key: string; students: TestAttempt[] }>)

  const handleUpdateTest = async () => {
    // Validate mật khẩu bắt buộc
    if (!editedTest.password || editedTest.password.trim() === '') {
      alert('Mật khẩu làm bài là bắt buộc! Vui lòng nhập mật khẩu trước khi cập nhật.')
      return
    }

    console.log('Sending test update with data:', {
      ...editedTest,
      startDate: editedTest.startDate,
      endDate: editedTest.endDate
    })

    try {
      const response = await fetch(`/api/teacher/tests/${testDetail.test.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editedTest),
      })

      if (response.ok) {
        const updatedTest = await response.json()
        console.log('Received updated test:', updatedTest)
        onTestUpdate?.(updatedTest)
        setEditMode(false)
        setShowSuccessModal(true)

        // Tự động đóng modal sau 2 giây
        setTimeout(() => {
          setShowSuccessModal(false)
          onClose()
          window.location.reload()
        }, 2000)
      } else {
        alert('Có lỗi xảy ra khi cập nhật')
      }
    } catch (error) {
      console.error('Error updating test:', error)
      alert('Có lỗi xảy ra khi cập nhật')
    }
  }

  // Force submit student's test
  const handleForceSubmit = async (attempt: TestAttempt) => {
    if (!confirm(`Bạn có chắc muốn thu bài của ${attempt.studentName}? Hành động này không thể hoàn tác.`)) {
      return
    }

    setForceSubmitLoading({ ...forceSubmitLoading, [attempt.id]: true })
    setForceSubmitError({ ...forceSubmitError, [attempt.id]: '' })

    try {
      // Get current user ID (teacher)
      const teacherId = localStorage.getItem('userId') || 'unknown'

      const response = await fetch('/api/test-session/force-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: attempt.id, // Use attempt ID as session ID
          studentId: attempt.studentId,
          testId: testDetail.test.id,
          teacherId: teacherId,
          reason: `Vi phạm: ${attempt.violations?.length || 0} lần, Cảnh báo: ${attempt.warningCount || 0} lần`
        })
      })

      const result = await response.json()

      if (result.success) {
        setForceSubmitSuccess({ ...forceSubmitSuccess, [attempt.id]: true })
        alert(` Đã thu bài của ${attempt.studentName} thành công!`)
        // Reload page to update data
        window.location.reload()
      } else {
        throw new Error(result.message || 'Không thể thu bài')
      }
    } catch (error) {
      console.error('Force submit error:', error)
      const errorMessage = error instanceof Error ? error.message : 'Lỗi khi thu bài'
      setForceSubmitError({ ...forceSubmitError, [attempt.id]: errorMessage })
      alert(`❌ Lỗi: ${errorMessage}`)
    } finally {
      setForceSubmitLoading({ ...forceSubmitLoading, [attempt.id]: false })
    }
  }

  return (
    <div className="fixed inset-0 backdrop-blur-md bg-black/20 flex items-center justify-center z-50 p-4">
      <div className="bg-white/95 backdrop-blur-sm border border-white/20 rounded-2xl shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4 sm:p-6">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-bold">{testDetail.test.title}</h2>
              <p className="text-blue-100 mt-1">{testDetail.test.description}</p>
              <div className="flex items-center gap-4 mt-3 text-sm">
                <span className="flex items-center gap-1">
                  <MdTimer />
                  {testDetail.test.duration} phút
                </span>
                <span className="flex items-center gap-1">
                  <MdPeople />
                  {testDetail.test.totalQuestions} câu hỏi
                </span>
                <span>Tạo: {formatDateTime(testDetail.test.createdAt)}</span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:text-gray-200 p-2 rounded-full hover:bg-black hover:bg-opacity-20 transition"
            >
              <MdClose size={24} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 overflow-x-auto scrollbar-thin">
          <nav className="flex min-w-max">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${activeTab === 'overview'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
            >
              Tổng quan
            </button>
            <button
              onClick={() => setActiveTab('info')}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${activeTab === 'info'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
            >
              <div className="flex items-center gap-2">
                <MdInfo />
                Thông tin bài kiểm tra
              </div>
            </button>
            <button
              onClick={() => setActiveTab('students')}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${activeTab === 'students'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              title="Danh sách học sinh đã làm bài (không bao gồm giáo viên ra đề)"
            >
              Học sinh ({testDetail.stats.totalStudents})
            </button>
            <button
              onClick={() => setActiveTab('violations')}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${activeTab === 'violations'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
            >
              <div className="flex items-center gap-2">
                <MdWarning />
                Vi phạm ({studentsWithViolations.length})
              </div>
            </button>
            <button
              onClick={() => setActiveTab('edit')}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${activeTab === 'edit'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
            >
              Chỉnh sửa
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto max-h-[60vh]">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="flex items-center gap-3">
                    <MdPeople className="text-blue-600" size={24} />
                    <div>
                      <div className="text-2xl font-bold text-blue-600">{testDetail.stats.totalStudents}</div>
                      <div className="text-sm text-gray-600">Học sinh làm bài</div>
                      <div className="text-xs text-gray-500">(Không bao gồm giáo viên)</div>
                    </div>
                  </div>
                </div>

                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="flex items-center gap-3">
                    <MdCheckCircle className="text-green-600" size={24} />
                    <div>
                      <div className="text-2xl font-bold text-green-600">{testDetail.stats.completed}</div>
                      <div className="text-sm text-gray-600">Đã hoàn thành</div>
                    </div>
                  </div>
                </div>

                <div className="bg-yellow-50 p-4 rounded-lg">
                  <div className="flex items-center gap-3">
                    <MdSchedule className="text-yellow-600" size={24} />
                    <div>
                      <div className="text-2xl font-bold text-yellow-600">{testDetail.stats.inProgress}</div>
                      <div className="text-sm text-gray-600">Đang làm bài</div>
                    </div>
                  </div>
                </div>

                <div className="bg-red-50 p-4 rounded-lg">
                  <div className="flex items-center gap-3">
                    <MdCancel className="text-red-600" size={24} />
                    <div>
                      <div className="text-2xl font-bold text-red-600">{testDetail.stats.timeUp}</div>
                      <div className="text-sm text-gray-600">Hết thời gian</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Score Statistics */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="font-semibold mb-2">Điểm trung bình</h3>
                  <div className="text-3xl font-bold text-blue-600">
                    {testDetail.stats.averageScore.toFixed(1)}/10
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="font-semibold mb-2">Tỷ lệ đạt</h3>
                  <div className="text-3xl font-bold text-green-600">
                    {testDetail.stats.passRate.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Duplicate Detection */}
              {duplicateStudents.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <h3 className="font-semibold text-yellow-800 mb-3 flex items-center gap-2">
                    <MdWarning />
                    Phát hiện trùng lặp thông tin ({duplicateStudents.length} nhóm)
                  </h3>
                  <div className="space-y-2">
                    {duplicateStudents.map((group, index) => (
                      <div key={index} className="bg-white p-3 rounded border">
                        <div className="font-medium text-sm text-gray-800 mb-2">
                          Nhóm {index + 1}: {group.students.length} học sinh cùng thông tin
                        </div>
                        <div className="text-xs text-gray-600 space-y-1">
                          {group.students.map((student, i) => (
                            <div key={i}>
                              • {student.studentName} (ID: {student.studentId}) - {getStatusText(student.status)}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'info' && (
            <div className="space-y-6">
              {/* Test Link */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-blue-800 mb-4 flex items-center gap-2">
                  <MdLink />
                  Đường link làm bài kiểm tra
                </h3>
                <div className="bg-white rounded-lg p-4 border">
                  <div className="flex items-center justify-between">
                    <code className="text-sm text-gray-700 break-all flex-1 mr-4">
                      {testLink}
                    </code>
                    <button
                      onClick={() => copyToClipboard(testLink, 'Link')}
                      className={`px-3 py-2 rounded-lg transition flex items-center gap-2 ${copiedLink
                        ? 'bg-green-100 text-green-700'
                        : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                        }`}
                    >
                      <MdContentCopy size={16} />
                      {copiedLink ? 'Đã sao chép!' : 'Sao chép'}
                    </button>
                  </div>
                </div>
                <p className="text-sm text-blue-600 mt-2">
                  Chia sẻ link này với học sinh để họ có thể làm bài kiểm tra. Học sinh sẽ cần nhập mật khẩu để truy cập.
                </p>

                {/* QR Code */}
                <div className="mt-4 flex justify-center">
                  <div className="bg-white p-4 rounded-lg border-2 border-blue-200 shadow-sm">
                    <QRCodeSVG
                      value={testLink}
                      size={180}
                      level="H"
                      includeMargin={true}
                    />
                    <p className="text-xs text-center text-gray-500 mt-2">
                      Quét mã QR để truy cập bài kiểm tra
                    </p>
                  </div>
                </div>
              </div>

              {/* Test ID */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <MdInfo />
                  Thông tin định danh
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white rounded-lg p-4 border">
                    <label className="block text-sm font-medium text-gray-600 mb-2">
                      ID Bài kiểm tra
                    </label>
                    <div className="flex items-center justify-between">
                      <code className="text-sm text-gray-800 font-mono">
                        {testDetail.test.id}
                      </code>
                      <button
                        onClick={() => copyToClipboard(testDetail.test.id || '', 'ID')}
                        className="px-2 py-1 text-xs bg-gray-100 text-gray-700 hover:bg-gray-200 rounded transition"
                      >
                        <MdContentCopy size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="bg-white rounded-lg p-4 border">
                    <label className="block text-sm font-medium text-gray-600 mb-2">
                      Mật khẩu làm bài (Bắt buộc)
                    </label>
                    <div className="flex items-center justify-between">
                      {testDetail.test.password ? (
                        <>
                          <code className="text-sm text-gray-800 font-mono">
                            {testDetail.test.password}
                          </code>
                          <button
                            onClick={() => copyToClipboard(testDetail.test.password || '', 'Mật khẩu')}
                            className="px-2 py-1 text-xs bg-gray-100 text-gray-700 hover:bg-gray-200 rounded transition"
                          >
                            <MdContentCopy size={14} />
                          </button>
                        </>
                      ) : (
                        <span className="text-sm text-red-500 italic">Chưa thiết lập mật khẩu</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Test Settings */}
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <MdTimer />
                  Cài đặt bài kiểm tra
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="text-sm">
                    <span className="font-medium text-gray-600">Thời gian:</span>
                    <div className="text-gray-800">{testDetail.test.duration} phút</div>
                  </div>
                  <div className="text-sm">
                    <span className="font-medium text-gray-600">Số câu hỏi:</span>
                    <div className="text-gray-800">{testDetail.test.totalQuestions} câu</div>
                  </div>
                  <div className="text-sm">
                    <span className="font-medium text-gray-600">Điểm đạt:</span>
                    <div className="text-gray-800">{testDetail.test.passingScore || 50}%</div>
                  </div>
                  <div className="text-sm">
                    <span className="font-medium text-gray-600">Số lần làm:</span>
                    <div className="text-gray-800">
                      {testDetail.test.maxAttempts === -1 ? 'Không giới hạn' : testDetail.test.maxAttempts}
                    </div>
                  </div>
                  <div className="text-sm">
                    <span className="font-medium text-gray-600">Xem lại đáp án:</span>
                    <div className="text-gray-800">
                      {testDetail.test.allowReview ? 'Có' : 'Không'}
                    </div>
                  </div>
                  <div className="text-sm">
                    <span className="font-medium text-gray-600">Hiển thị kết quả:</span>
                    <div className="text-gray-800">
                      {testDetail.test.showResults ? 'Ngay lập tức' : 'Không hiển thị'}
                    </div>
                  </div>
                </div>
              </div>

              {/* QR Code Section (Future enhancement) */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-green-800 mb-4">
                  Hướng dẫn chia sẻ với học sinh
                </h3>
                <div className="space-y-3 text-sm text-green-700">
                  <div className="flex items-start gap-3">
                    <span className="font-medium">1.</span>
                    <span>Sao chép đường link làm bài và gửi cho học sinh qua email, tin nhắn hoặc LMS</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="font-medium">2.</span>
                    <span>Cung cấp ID bài kiểm tra: <code className="bg-white px-1 rounded">{testDetail.test.id}</code></span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="font-medium">3.</span>
                    <span>
                      Cung cấp mật khẩu bắt buộc:
                      {testDetail.test.password ? (
                        <code className="bg-white px-1 rounded ml-1">{testDetail.test.password}</code>
                      ) : (
                        <span className="text-red-600 ml-1 font-semibold">(Chưa thiết lập)</span>
                      )}
                    </span>
                  </div>
                </div>

                {!testDetail.test.password && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-700 text-sm font-medium">
                      Chưa thiết lập mật khẩu! Học sinh sẽ không thể làm bài kiểm tra mà không có mật khẩu.
                    </p>
                    <p className="text-red-600 text-xs mt-1">
                      Hãy chỉnh sửa bài kiểm tra để thêm mật khẩu trước khi chia sẻ.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'students' && (
            <div className="space-y-4">
              {/* Tổng hợp theo học sinh */}
              <div className="space-y-4">
                {(() => {
                  // Nhóm attempts theo studentId
                  const groupedAttempts = testDetail.attempts.reduce((acc, attempt) => {
                    if (!acc[attempt.studentId]) {
                      acc[attempt.studentId] = {
                        studentName: attempt.studentName,
                        studentId: attempt.studentId,
                        attempts: []
                      }
                    }
                    acc[attempt.studentId].attempts.push(attempt)
                    return acc
                  }, {} as Record<string, { studentName: string; studentId: string; attempts: TestAttempt[] }>)

                  // Sắp xếp attempts của mỗi học sinh theo thời gian
                  Object.values(groupedAttempts).forEach(student => {
                    student.attempts.sort((a, b) =>
                      new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
                    )
                  })

                  return Object.values(groupedAttempts).map((student) => (
                    <StudentCard
                      key={student.studentId}
                      student={student}
                      testTotalQuestions={testDetail.test.totalQuestions}
                      formatDateTime={formatDateTime}
                      getStatusColor={getStatusColor}
                      getStatusText={getStatusText}
                    />
                  ))
                })()}
              </div>
            </div>
          )}

          {activeTab === 'violations' && (
            <div className="space-y-4">
              {studentsWithViolations.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <MdCheckCircle size={48} className="mx-auto mb-4 text-green-500" />
                  <p>Không có vi phạm nào được ghi nhận</p>
                </div>
              ) : (
                studentsWithViolations.map((attempt) => (
                  <div key={attempt.id} className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-medium text-red-800">
                          {attempt.studentName} (ID: {attempt.studentId})
                        </h4>
                        <div className="text-sm text-red-600 mt-1">
                          <div>Số cảnh báo: {attempt.warningCount}</div>
                          <div>Thời gian bắt đầu: {formatDateTime(attempt.startTime)}</div>
                          {attempt.ipAddress && (
                            <div className="flex items-center gap-1 mt-1">
                              <MdComputer size={16} />
                              IP: {attempt.ipAddress}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <MdFlag className="text-red-500" size={24} />
                        {attempt.status === 'in-progress' && (
                          <button
                            onClick={() => handleForceSubmit(attempt)}
                            disabled={forceSubmitLoading[attempt.id]}
                            className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${forceSubmitLoading[attempt.id]
                              ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                              : 'bg-red-600 text-white hover:bg-red-700 shadow-md hover:shadow-lg'
                              }`}
                          >
                            {forceSubmitLoading[attempt.id] ? (
                              <span className="flex items-center gap-2">
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                Đang thu...
                              </span>
                            ) : forceSubmitSuccess[attempt.id] ? (
                              ' Đã thu bài'
                            ) : (
                              ' Thu bài ngay'
                            )}
                          </button>
                        )}
                        {attempt.status === 'completed' && (
                          <span className="px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm font-medium">
                            Đã nộp bài
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Render violations đúng format */}
                    {Array.isArray(attempt.violations) && attempt.violations.length > 0 && (
                      <div className="mt-3">
                        <div className="text-sm font-medium text-red-800 mb-2">Chi tiết vi phạm:</div>
                        <ul className="text-sm text-red-700 space-y-2">
                          {attempt.violations.map((violation: any, index) => {
                            const rawType = typeof violation === 'string' ? violation : violation.type || 'Vi phạm không xác định';
                            const translatedType = rawType === 'TAB_SWITCH' ? 'Chuyển tab/cửa sổ' : 
                                                   rawType === 'SCREENSHOT' ? 'Chụp màn hình' : 
                                                   rawType === 'BROWSER_CLOSE' ? 'Tắt trình duyệt/Tải lại trang' : rawType;
                            return (
                              <li key={index} className="bg-red-50 p-2 rounded border-l-4 border-red-300">
                                <div className="font-medium">
                                  • {translatedType}
                                </div>
                                {typeof violation === 'object' && violation.timestamp && (
                                  <div className="text-xs text-red-600 mt-1">
                                    {new Date(violation.timestamp).toLocaleString('vi-VN')}
                                    {violation.severity && (
                                      <span className={`ml-2 px-2 py-1 rounded text-xs font-medium ${violation.severity === 'critical' ? 'bg-red-200 text-red-800' : 'bg-yellow-200 text-yellow-800'
                                        }`}>
                                        {violation.severity === 'critical' ? 'Nghiêm trọng' : 'Cảnh báo'}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                    {/* Fallback cho violations không phải array */}
                    {!Array.isArray(attempt.violations) && attempt.violations && (
                      <div className="mt-3">
                        <div className="text-sm font-medium text-red-800 mb-2">Chi tiết vi phạm:</div>
                        <div className="text-sm text-red-700">
                          • {typeof attempt.violations === 'string' ? attempt.violations : JSON.stringify(attempt.violations)}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'edit' && (
            <div className="space-y-6">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                <div className="flex items-center gap-2 text-yellow-800">
                  <MdWarning />
                  <span className="font-medium">Lưu ý:</span>
                </div>
                <p className="text-yellow-700 text-sm mt-1">
                  Các thay đổi sẽ được áp dụng ngay lập tức và có thể ảnh hưởng đến học sinh đang làm bài.
                </p>
              </div>

              {hasActiveStudents && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                  <div className="flex items-center gap-2 text-red-800">
                    <MdWarning />
                    <span className="font-medium">Hạn chế chỉnh sửa:</span>
                  </div>
                  <p className="text-red-700 text-sm mt-1">
                    Hiện có <strong>{testDetail.stats.inProgress} học sinh</strong> đang làm bài.
                    Thời gian làm bài, ngày giờ bắt đầu/kết thúc không thể chỉnh sửa để đảm bảo tính công bằng.
                    Bạn chỉ có thể điều chỉnh điểm đạt, mật khẩu và các cài đặt khác.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Thời gian làm bài (phút)
                    {hasActiveStudents && (
                      <span className="text-red-500 text-xs ml-2">
                        (Không thể chỉnh sửa - có học sinh đang làm bài)
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editedTest.duration || ''}
                    onChange={(e) => {
                      const value = e.target.value
                      if (value === '') {
                        // Cho phép xóa hoàn toàn để nhập lại
                        setEditedTest(prev => ({ ...prev, duration: 0 }))
                      } else if (/^\d+$/.test(value)) {
                        // Chỉ chấp nhận số nguyên dương
                        const numValue = parseInt(value, 10)
                        setEditedTest(prev => ({ ...prev, duration: numValue }))
                      }
                    }}
                    onKeyDown={(e) => {
                      // Chặn tất cả ký tự không phải số
                      if (!/[\d]/.test(e.key) &&
                        !['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
                        e.preventDefault()
                      }
                    }}
                    onPaste={(e) => {
                      // Chặn paste nội dung không phải số
                      const paste = e.clipboardData.getData('text')
                      if (!/^\d+$/.test(paste)) {
                        e.preventDefault()
                      }
                    }}
                    disabled={hasActiveStudents}
                    className={`w-full border rounded-lg px-3 py-2 ${hasActiveStudents
                      ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                      }`}
                    placeholder="Nhập thời gian làm bài"
                  />
                  {hasActiveStudents && (
                    <p className="text-xs text-gray-500 mt-1">
                      Không thể thay đổi khi có học sinh đang làm bài
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Điểm đạt (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={editedTest.passingScore || 50}
                    onChange={(e) => setEditedTest(prev => ({ ...prev, passingScore: parseInt(e.target.value) || 50 }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Mật khẩu làm bài (Bắt buộc) *
                </label>
                <input
                  type="text"
                  value={editedTest.password || ''}
                  onChange={(e) => setEditedTest(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Nhập mật khẩu cho học sinh..."
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Học sinh phải nhập mật khẩu này để có thể làm bài kiểm tra
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Lớp học
                  </label>
                  <select
                    value={(editedTest as any).assignedClassId || ''}
                    onChange={(e) => setEditedTest(prev => ({ ...prev, assignedClassId: e.target.value || null }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                  >
                    <option value="">Không có</option>
                    {classrooms.map((cls: any) => (
                      <option key={cls._id || cls.id} value={cls._id || cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    Chọn lớp học được áp dụng bài kiểm tra này (hoặc "Không có")
                  </p>
                </div>
              </div>


              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Thời gian bắt đầu (tùy chọn)
                    {hasActiveStudents && (
                      <span className="text-red-500 text-xs ml-2">
                        (Không thể chỉnh sửa - có học sinh đang làm bài)
                      </span>
                    )}
                  </label>
                  <input
                    type="datetime-local"
                    value={formatDateForInput(editedTest.startDate)}
                    onChange={(e) => setEditedTest(prev => ({
                      ...prev,
                      startDate: e.target.value ? parseDateFromInput(e.target.value) : undefined
                    }))}
                    disabled={hasActiveStudents}
                    className={`w-full border rounded-lg px-3 py-2 ${hasActiveStudents
                      ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                      }`}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {hasActiveStudents
                      ? 'Không thể thay đổi khi có học sinh đang làm bài'
                      : 'Để trống nếu muốn học sinh có thể làm bài ngay lập tức'
                    }
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Thời gian kết thúc (tùy chọn)
                    {hasActiveStudents && (
                      <span className="text-red-500 text-xs ml-2">
                        (Không thể chỉnh sửa - có học sinh đang làm bài)
                      </span>
                    )}
                  </label>
                  <input
                    type="datetime-local"
                    value={formatDateForInput(editedTest.endDate)}
                    onChange={(e) => setEditedTest(prev => ({
                      ...prev,
                      endDate: e.target.value ? parseDateFromInput(e.target.value) : undefined
                    }))}
                    disabled={hasActiveStudents}
                    className={`w-full border rounded-lg px-3 py-2 ${hasActiveStudents
                      ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                      }`}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {hasActiveStudents
                      ? 'Không thể thay đổi khi có học sinh đang làm bài'
                      : 'Để trống nếu muốn bài kiểm tra không có thời hạn kết thúc'
                    }
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={editedTest.allowReview}
                      onChange={(e) => setEditedTest(prev => ({ ...prev, allowReview: e.target.checked }))}
                      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">Cho phép xem lại đáp án</span>
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={editedTest.showResults}
                      onChange={(e) => setEditedTest(prev => ({ ...prev, showResults: e.target.checked }))}
                      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">Hiển thị kết quả ngay</span>
                  </label>
                </div>
              </div>

              <div className="border-t pt-6 flex justify-end gap-3">
                <button
                  onClick={() => {
                    setEditedTest(testDetail.test)
                    setActiveTab('overview')
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
                >
                  Hủy
                </button>
                <button
                  onClick={handleUpdateTest}
                  disabled={!editedTest.password || editedTest.password.trim() === ''}
                  className={`px-4 py-2 rounded-lg transition ${editedTest.password && editedTest.password.trim() !== ''
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                >
                  Cập nhật ngay
                </button>
                {(!editedTest.password || editedTest.password.trim() === '') && (
                  <p className="text-xs text-red-500 mt-1">
                    Vui lòng nhập mật khẩu trước khi cập nhật
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-lg p-6 max-w-sm w-full mx-4 text-center shadow-2xl">
            <div className="mb-4">
              <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                <MdCheckCircle className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Cập nhật thành công!
              </h3>
              <p className="text-gray-600 text-sm">
                Bài kiểm tra đã được cập nhật. Tự động đóng sau 2 giây...
              </p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1">
              <div className="bg-green-600 h-1 rounded-full animate-pulse" style={{ width: '100%' }}></div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
