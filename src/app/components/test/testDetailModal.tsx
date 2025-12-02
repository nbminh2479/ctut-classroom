'use client'
import React, { useState } from 'react'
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
        }, 2000)
      } else {
        alert('Có lỗi xảy ra khi cập nhật')
      }
    } catch (error) {
      console.error('Error updating test:', error)
      alert('Có lỗi xảy ra khi cập nhật')
    }
  }

  return (
    <div className="fixed inset-0 backdrop-blur-md bg-black/20 flex items-center justify-center z-50 p-4">
      <div className="bg-white/95 backdrop-blur-sm border border-white/20 rounded-2xl shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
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
        <div className="border-b border-gray-200">
          <nav className="flex">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                activeTab === 'overview'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Tổng quan
            </button>
            <button
              onClick={() => setActiveTab('info')}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                activeTab === 'info'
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
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                activeTab === 'students'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
              title="Danh sách học sinh đã làm bài (không bao gồm giáo viên ra đề)"
            >
              Học sinh ({testDetail.stats.totalStudents})
            </button>
            <button
              onClick={() => setActiveTab('violations')}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                activeTab === 'violations'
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
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                activeTab === 'edit'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Chỉnh sửa
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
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
                      className={`px-3 py-2 rounded-lg transition flex items-center gap-2 ${
                        copiedLink 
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
                      ⚠️ Chưa thiết lập mật khẩu! Học sinh sẽ không thể làm bài kiểm tra mà không có mật khẩu.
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
              <div className="overflow-x-auto">
                {(() => {
                  // Nhóm attempts theo studentId
                  const groupedAttempts = testDetail.attempts.reduce((acc, attempt) => {
                    if (!acc[attempt.studentId]) {
                      acc[attempt.studentId] = []
                    }
                    acc[attempt.studentId].push(attempt)
                    return acc
                  }, {} as Record<string, TestAttempt[]>)

                  // Sắp xếp attempts của mỗi học sinh theo thời gian
                  Object.keys(groupedAttempts).forEach(studentId => {
                    groupedAttempts[studentId].sort((a, b) => 
                      new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
                    )
                  })

                  return (
                    <table className="w-full border-collapse border border-gray-200">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="border border-gray-200 px-4 py-2 text-left">Tên học sinh</th>
                          <th className="border border-gray-200 px-4 py-2 text-left">ID</th>
                          <th className="border border-gray-200 px-4 py-2 text-left">Lần làm</th>
                          <th className="border border-gray-200 px-4 py-2 text-left">Trạng thái</th>
                          <th className="border border-gray-200 px-4 py-2 text-left">Điểm</th>
                          <th className="border border-gray-200 px-4 py-2 text-left">Bắt đầu</th>
                          <th className="border border-gray-200 px-4 py-2 text-left">Kết thúc</th>
                          <th className="border border-gray-200 px-4 py-2 text-left">Cảnh báo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(groupedAttempts).map(([studentId, attempts]) => (
                          attempts.map((attempt, attemptIndex) => (
                            <tr key={attempt.id} className="hover:bg-gray-50">
                              <td className="border border-gray-200 px-4 py-2">
                                {attemptIndex === 0 ? attempt.studentName : ''}
                              </td>
                              <td className="border border-gray-200 px-4 py-2">
                                {attemptIndex === 0 ? attempt.studentId : ''}
                              </td>
                              <td className="border border-gray-200 px-4 py-2">
                                <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                                  Lần {attemptIndex + 1}
                                </span>
                              </td>
                              <td className="border border-gray-200 px-4 py-2">
                                <span className={`px-2 py-1 rounded-full text-xs ${getStatusColor(attempt.status)}`}>
                                  {getStatusText(attempt.status)}
                                </span>
                              </td>
                              <td className="border border-gray-200 px-4 py-2">
                                {attempt.score !== undefined ? `${attempt.score}/10` : '-'}
                              </td>
                              <td className="border border-gray-200 px-4 py-2">
                                {formatDateTime(attempt.startTime)}
                              </td>
                              <td className="border border-gray-200 px-4 py-2">
                                {attempt.endTime ? formatDateTime(attempt.endTime) : '-'}
                              </td>
                              <td className="border border-gray-200 px-4 py-2">
                                {attempt.warningCount > 0 && (
                                  <span className="text-red-600 font-medium">{attempt.warningCount}</span>
                                )}
                              </td>
                            </tr>
                          ))
                        ))}
                      </tbody>
                    </table>
                  )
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
                      <div>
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
                      <MdFlag className="text-red-500" size={24} />
                    </div>
                    
                    {/* Render violations đúng format */}
                    {Array.isArray(attempt.violations) && attempt.violations.length > 0 && (
                      <div className="mt-3">
                        <div className="text-sm font-medium text-red-800 mb-2">Chi tiết vi phạm:</div>
                        <ul className="text-sm text-red-700 space-y-2">
                          {attempt.violations.map((violation: any, index) => (
                            <li key={index} className="bg-red-50 p-2 rounded border-l-4 border-red-300">
                              <div className="font-medium">
                                • {typeof violation === 'string' ? violation : violation.type || 'Vi phạm không xác định'}
                              </div>
                              {typeof violation === 'object' && violation.timestamp && (
                                <div className="text-xs text-red-600 mt-1">
                                  {new Date(violation.timestamp).toLocaleString('vi-VN')}
                                  {violation.severity && (
                                    <span className={`ml-2 px-2 py-1 rounded text-xs font-medium ${
                                      violation.severity === 'critical' ? 'bg-red-200 text-red-800' : 'bg-yellow-200 text-yellow-800'
                                    }`}>
                                      {violation.severity === 'critical' ? 'Nghiêm trọng' : 'Cảnh báo'}
                                    </span>
                                  )}
                                </div>
                              )}
                            </li>
                          ))}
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
                    className={`w-full border rounded-lg px-3 py-2 ${
                      hasActiveStudents 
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
                    className={`w-full border rounded-lg px-3 py-2 ${
                      hasActiveStudents 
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
                    className={`w-full border rounded-lg px-3 py-2 ${
                      hasActiveStudents 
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
                  className={`px-4 py-2 rounded-lg transition ${
                    editedTest.password && editedTest.password.trim() !== ''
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
              <div className="bg-green-600 h-1 rounded-full animate-pulse" style={{width: '100%'}}></div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
