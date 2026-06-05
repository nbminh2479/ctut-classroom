'use client'

import { useEffect, useState } from 'react'
import { useParams, notFound } from 'next/navigation'
import TakeTestComponent from '@/components/TakeTestComponent'
import { useAuth } from '@/app/contexts/authContext'

interface TestInfo {
  title: string
  duration: number
  startDate?: string | Date
  endDate?: string | Date
  totalQuestions: number
  classroomId?: string | null
}

export default function TakeTestPage() {
  const params = useParams()
  const { user } = useAuth()
  const testId = params?.id as string
  const [sessionData, setSessionData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showLoginForm, setShowLoginForm] = useState(true)
  const [testInfo, setTestInfo] = useState<TestInfo | null>(null)

  // Form data
  const [studentName, setStudentName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Function to start test session
  const handleStartTest = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!studentName.trim() || !password.trim()) {
      setFormError('Vui lòng nhập đầy đủ thông tin')
      return
    }

    setSubmitting(true)
    setFormError('')

    try {
      // Lấy studentId từ authenticated user hoặc tạo guest ID
      let finalStudentId = ''
      
      if (user) {
        finalStudentId = user.id || (user as any)._id?.toString()
      } else {
        // Kiểm tra xem bài kiểm tra có yêu cầu đăng nhập không (có classroomId)
        if (testInfo?.classroomId) {
          setFormError('Bạn cần đăng nhập để làm bài kiểm tra nội bộ lớp này')
          return
        }
        
        // Khách làm bài public
        const savedGuestId = localStorage.getItem('guestStudentId')
        if (savedGuestId) {
          finalStudentId = savedGuestId
        } else {
          // Tạo một guest ID giả có định dạng ObjectId (24 hex characters)
          finalStudentId = [...Array(24)].map(() => Math.floor(Math.random() * 16).toString(16)).join('')
          localStorage.setItem('guestStudentId', finalStudentId)
        }
      }

      if (!finalStudentId) {
        setFormError('Không thể khởi tạo định danh người dùng')
        return
      }

      const startResponse = await fetch(`/api/test/${testId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: user?.fullName || studentName.trim(),
          studentId: finalStudentId,
          testPassword: password.trim(),
          deviceFingerprint: navigator.userAgent || 'browser_device'
        })
      })

      const startResult = await startResponse.json()

      if (startResult.success) {
        // Lưu session info
        localStorage.setItem('testSessionId', startResult.session.sessionId)
        localStorage.setItem('studentId', finalStudentId)
        localStorage.setItem('studentName', studentName.trim())
        localStorage.setItem(`testPassword_${testId}`, password.trim()) // Lưu theo testId

        // 🆕 Cập nhật device session với testId và sessionId để thiết bị khác có thể khôi phục
        const deviceId = localStorage.getItem('device_id_v1')
        if (deviceId && startResult.session.sessionId) {
          fetch('/api/auth/device-sessions', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: finalStudentId,
              deviceId,
              testId: testId,
              sessionId: startResult.session.sessionId
            })
          }).catch(err => console.warn('Could not update device session:', err))
        }

        setSessionData(startResult.session)
        setShowLoginForm(false)

        if (startResult.action === 'RESTORE') {
          console.log('🔄 Session restored:', {
            action: startResult.action,
            questionsCount: startResult.session.shuffledQuestions?.length,
            answeredCount: Object.keys(startResult.session.selectedAnswers || {}).length
          })
        } else {
          console.log(' New session created:', {
            action: startResult.action,
            questionsCount: startResult.session.shuffledQuestions?.length
          })
        }
      } else {
        setFormError(startResult.message || startResult.error || 'Không thể khởi tạo bài kiểm tra')
      }
    } catch (error) {
      console.error('Error creating session:', error)
      setFormError('Lỗi kết nối. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    const checkExistingSession = async () => {
      try {
        if (!testId) return

        setLoading(true)

        // Lấy thông tin bài kiểm tra từ API - PHẢI load xong trước khi hiển thị giao diện
        const testResponse = await fetch(`/api/test/${testId}/info`)
        if (testResponse.ok) {
          const testData = await testResponse.json()
          setTestInfo(testData)
        } else {
          const errorText = await testResponse.text()
          console.error(`Failed to fetch test info: [${testResponse.status}] ${testResponse.statusText}`, errorText, `testId: ${testId}`)
          setLoading(false)
          return
        }

        // Lấy thông tin từ localStorage
        const sessionId = localStorage.getItem('testSessionId')
        const studentId = localStorage.getItem('studentId')
        const savedStudentName = localStorage.getItem('studentName')

        // Thử khôi phục session backup nếu có thông tin trong localStorage
        if (sessionId && studentId && savedStudentName) {
          console.log('🔍 Checking existing session:', { sessionId, studentId, testId })

          const response = await fetch(`/api/test-session/save-answer?sessionId=${sessionId}&studentId=${studentId}&testId=${testId}`)
          const result = await response.json()

          if (result.success && result.session) {
            console.log(' Restored from session backup:', {
              questionsCount: result.session.shuffledQuestions?.length,
              answeredCount: Object.keys(result.session.selectedAnswers || {}).length,
              totalQuestions: result.session.totalQuestions,
              remainingTime: result.session.remainingTime
            })

            // 🆕 Cập nhật device session với testId và sessionId mới (thiết bị này đang tiếp quản)
            const deviceId = localStorage.getItem('device_id_v1')
            if (deviceId && result.session.sessionId) {
              fetch('/api/auth/device-sessions', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  userId: studentId,
                  deviceId,
                  testId: testId,
                  sessionId: result.session.sessionId
                })
              }).catch(err => console.warn('Could not update device session:', err))
            }

            setSessionData(result.session)
            setShowLoginForm(false)
            setLoading(false)
            return
          } else {
            console.log('❌ Failed to restore session:', result.message)
            // Xóa localStorage cũ nếu session không hợp lệ
            localStorage.removeItem('testSessionId')
            localStorage.removeItem('studentId')
            localStorage.removeItem('studentName')
            localStorage.removeItem('testPassword')
          }
        }

        // Auto-fill tên người dùng từ auth context (nhưng không auto-submit)
        if (user?.fullName) {
          setStudentName(user.fullName)
          console.log('📝 Auto-filled from auth:', user.fullName)
        } else if (savedStudentName) {
          setStudentName(savedStudentName)
          console.log('📝 Pre-filled student name:', savedStudentName)
        }

        // Auto-fill password CHỈ cho testId này (cho retake)
        const savedPassword = localStorage.getItem(`testPassword_${testId}`)
        if (savedPassword) {
          setPassword(savedPassword)
          console.log('🔑 Auto-filled password for testId:', testId)
        } else {
          // Clear password field nếu không có password cho test này
          setPassword('')
          console.log('🔑 No saved password for testId:', testId)
        }

        // Hiển thị form đăng nhập
        setShowLoginForm(true)
        setLoading(false)

      } catch (error) {
        console.error('Error checking session:', error)
        setError('Lỗi kiểm tra phiên làm bài')
        setLoading(false)
      }
    }

    checkExistingSession()
  }, [testId, user])

  // Kiểm tra bài kiểm tra đã kết thúc chưa
  const isTestEnded = () => {
    if (!testInfo?.endDate) return false // Không có endDate thì không giới hạn

    const now = new Date()
    const endDate = new Date(testInfo.endDate)
    return now > endDate
  }

  // Login form UI - Modern glassmorphic design
  const canStartTest = () => {
    if (!testInfo?.startDate) return true // Không có startDate thì cho phép làm bất cứ lúc nào

    const now = new Date()
    const startDate = new Date(testInfo.startDate)
    return now >= startDate
  }

  // Tính thời gian còn lại đến khi có thể bắt đầu
  const getTimeUntilStart = () => {
    if (!testInfo?.startDate) return null

    const now = new Date()
    const startDate = new Date(testInfo.startDate)
    const diff = startDate.getTime() - now.getTime()

    if (diff <= 0) return null

    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    const seconds = Math.floor((diff % (1000 * 60)) / 1000)

    return { hours, minutes, seconds }
  }

  // Chặn truy cập trái phép trực tiếp tại client
  if (user) {
    const isTeacherPreview = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('teacherOverride') === 'true' : false;

    if (user.role !== 'student' && !(user.role === 'teacher' && isTeacherPreview)) {
      if (typeof window !== 'undefined') {
        window.location.replace('/not-found');
      }
      return null;
    }
  }

  // Login form UI - Modern glassmorphic design
  if (showLoginForm) {
    // Hiển thị loading khi testInfo chưa được load
    if (loading || !testInfo) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent mb-4"></div>
            <p className="text-gray-600 font-medium">Đang tải thông tin bài kiểm tra...</p>
          </div>
        </div>
      )
    }

    const isTestReady = canStartTest()
    const testEnded = isTestEnded()

    // Nếu bài kiểm tra đã kết thúc, hiển thị thông báo
    if (testEnded) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
          <div className="bg-white/80 backdrop-blur-lg p-6 rounded-2xl shadow-2xl w-full max-w-xl border border-white/20">
            {/* Header Section */}
            <div className="text-center mb-6">
              <div className="inline-block p-3 bg-gradient-to-br from-red-500 to-pink-600 rounded-xl shadow-lg mb-3">
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-1">Bài kiểm tra đã kết thúc</h2>
              <p className="text-sm text-gray-600">Thời gian làm bài đã hết, bạn không thể tham gia bài kiểm tra này</p>
            </div>

            {/* Test Info Section */}
            {testInfo && (
              <div className="mb-5 p-4 bg-gradient-to-r from-red-50 to-pink-50 rounded-xl border border-red-200">
                <h3 className="font-bold text-base text-red-900 mb-3 flex items-center gap-2">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                    <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" />
                  </svg>
                  {testInfo.title}
                </h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex items-start gap-2 text-gray-700">
                    <svg className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                    </svg>
                    <div>
                      <div className="font-semibold text-gray-800">Thời gian làm bài</div>
                      <div className="text-gray-600">{testInfo.duration} phút</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-gray-700">
                    <svg className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                      <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm9.707 5.707a1 1 0 00-1.414-1.414L9 12.586l-1.293-1.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <div>
                      <div className="font-semibold text-gray-800">Số câu hỏi</div>
                      <div className="text-gray-600">{testInfo.totalQuestions} câu</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-gray-700">
                    <svg className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                    </svg>
                    <div>
                      <div className="font-semibold text-gray-800">Thời gian bắt đầu</div>
                      <div className="text-gray-600">
                        {testInfo.startDate
                          ? new Date(testInfo.startDate).toLocaleString('vi-VN', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                          : 'Không giới hạn'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-gray-700">
                    <svg className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                    </svg>
                    <div>
                      <div className="font-semibold text-gray-800">Thời gian kết thúc</div>
                      <div className="text-red-600 font-semibold">
                        {testInfo.endDate
                          ? new Date(testInfo.endDate).toLocaleString('vi-VN', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                          : 'Không giới hạn'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded-lg mb-5">
              <div className="flex items-start gap-3">
                <svg className="w-5 h-5 text-red-600 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <div>
                  <p className="text-red-800 font-semibold">Bài kiểm tra đã đóng</p>
                  <p className="text-red-700 text-sm mt-1">
                    Thời gian làm bài đã kết thúc. Vui lòng liên hệ giáo viên nếu bạn cần hỗ trợ.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => window.location.href = '/dashboard'}
              className="w-full py-3 px-6 rounded-xl font-semibold text-white bg-gradient-to-r from-gray-500 to-gray-600 hover:from-gray-600 hover:to-gray-700 transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <div className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                <span>Về trang chủ</span>
              </div>
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4 relative overflow-hidden">
        {/* Decorative background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-0 w-72 h-72 bg-blue-200/30 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-indigo-200/30 rounded-full blur-3xl translate-x-1/2 translate-y-1/2"></div>
          <div className="absolute top-1/2 left-1/2 w-80 h-80 bg-purple-200/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
        </div>

        <div className="bg-white/90 backdrop-blur-xl p-6 rounded-2xl shadow-2xl w-full max-w-xl border border-white/40 relative z-10">
          {/* Header Section */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 rounded-2xl shadow-lg mb-4 transform hover:scale-105 transition-transform">
              <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-2">Thông tin bài kiểm tra</h2>
            <p className="text-sm text-gray-600">Vui lòng kiểm tra thông tin và điền đầy đủ để bắt đầu</p>
          </div>

          {/* Test Info Section */}
          {testInfo && (
            <div className="mb-5 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200">
              <h3 className="font-bold text-base text-blue-900 mb-3 flex items-center gap-2">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                  <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" />
                </svg>
                {testInfo.title}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-start gap-2 text-gray-700">
                  <svg className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                  </svg>
                  <div>
                    <div className="font-semibold text-gray-800">Thời gian làm bài</div>
                    <div className="text-gray-600">{testInfo.duration} phút</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-gray-700">
                  <svg className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                    <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm9.707 5.707a1 1 0 00-1.414-1.414L9 12.586l-1.293-1.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <div>
                    <div className="font-semibold text-gray-800">Số câu hỏi</div>
                    <div className="text-gray-600">{testInfo.totalQuestions} câu</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-gray-700">
                  <svg className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                  </svg>
                  <div>
                    <div className="font-semibold text-gray-800">Thời gian bắt đầu</div>
                    <div className="text-gray-600">
                      {testInfo.startDate
                        ? new Date(testInfo.startDate).toLocaleString('vi-VN', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                        : 'Không giới hạn'}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-gray-700">
                  <svg className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                  </svg>
                  <div>
                    <div className="font-semibold text-gray-800">Thời gian kết thúc</div>
                    <div className="text-gray-600">
                      {testInfo.endDate
                        ? new Date(testInfo.endDate).toLocaleString('vi-VN', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                        : 'Không giới hạn'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleStartTest} className="space-y-5">
            {/* Student Name Input */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  Họ và tên
                </span>
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white/50"
                placeholder="Nhập họ tên của bạn"
                autoFocus
                required
              />
            </div>

            {/* Password Input with show/hide toggle */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  Mật khẩu bài kiểm tra
                </span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 pr-12 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white/50"
                  placeholder="Nhập mật khẩu được cung cấp"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 focus:outline-none"
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {formError && (
              <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded-lg">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-red-500 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <p className="text-red-700 text-sm font-medium">{formError}</p>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting || !studentName.trim() || !password.trim() || !isTestReady}
              className={`w-full py-4 px-6 rounded-xl font-semibold text-white transition-all duration-200 transform ${submitting || !studentName.trim() || !password.trim() || !isTestReady
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]'
                }`}
            >
              {submitting ? (
                <div className="flex items-center justify-center gap-3">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  <span>Đang kiểm tra...</span>
                </div>
              ) : !isTestReady ? (
                <div className="flex items-center justify-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Chưa đến thời gian làm bài</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <span>Bắt đầu làm bài</span>
                </div>
              )}
            </button>
          </form>

          {/* Footer Info */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <span>Bài làm của bạn sẽ được tự động lưu</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Đang tải bài kiểm tra...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
        <div className="text-center p-8 bg-white/80 backdrop-blur-lg border border-red-200 rounded-2xl shadow-2xl max-w-md">
          <div className="text-6xl mb-4">❌</div>
          <h2 className="text-xl font-semibold mb-2 text-red-800">Lỗi tải bài kiểm tra</h2>
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-all duration-200 font-semibold"
          >
            Thử lại
          </button>
        </div>
      </div>
    )
  }

  if (!sessionData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
        <div className="text-center p-8 bg-white/80 backdrop-blur-lg border border-yellow-200 rounded-2xl shadow-2xl max-w-md">
          <div className="text-6xl mb-4"></div>
          <h2 className="text-xl font-semibold mb-2 text-yellow-800">Không tìm thấy dữ liệu</h2>
          <p className="text-yellow-600">Không thể tải thông tin bài kiểm tra</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <TakeTestComponent testId={testId} sessionData={sessionData} />
    </div>
  )
}