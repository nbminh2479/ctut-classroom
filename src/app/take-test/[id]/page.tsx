'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import TakeTestComponent from '@/components/TakeTestComponent'
import { useAuth } from '@/app/contexts/authContext'

export default function TakeTestPage() {
  const params = useParams()
  const { user } = useAuth()
  const testId = params?.id as string
  const [sessionData, setSessionData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showLoginForm, setShowLoginForm] = useState(true)
  const [testTitle, setTestTitle] = useState('')
  
  // Form data
  const [studentName, setStudentName] = useState('')
  const [password, setPassword] = useState('')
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
      // Lấy studentId từ authenticated user thay vì tạo từ tên
      if (!user) {
        setFormError('Bạn cần đăng nhập để làm bài')
        return
      }

      const studentId = user.id || (user as any)._id?.toString()
      if (!studentId) {
        setFormError('Không tìm thấy ID người dùng')
        return
      }
      
      const startResponse = await fetch(`/api/test/${testId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: user.fullName || studentName.trim(),
          studentId: studentId,
          testPassword: password.trim(),
          deviceFingerprint: navigator.userAgent || 'browser_device'
        })
      })

      const startResult = await startResponse.json()
      
      if (startResult.success) {
        // Lưu session info
        localStorage.setItem('testSessionId', startResult.session.sessionId)
        localStorage.setItem('studentId', studentId.trim())
        localStorage.setItem('studentName', studentName.trim())
        localStorage.setItem('testPassword', password.trim())
        
        setSessionData(startResult.session)
        setShowLoginForm(false)
        
        if (startResult.action === 'RESTORE') {
          console.log('🔄 Session restored:', {
            action: startResult.action,
            questionsCount: startResult.session.shuffledQuestions?.length,
            answeredCount: Object.keys(startResult.session.selectedAnswers || {}).length
          })
        } else {
          console.log('✅ New session created:', {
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

        // Lấy thông tin từ localStorage
        const sessionId = localStorage.getItem('testSessionId')
        const studentId = localStorage.getItem('studentId')
        const savedStudentName = localStorage.getItem('studentName')
        
        // Thử khôi phục session backup nếu có thông tin trong localStorage
        if (sessionId && studentId && savedStudentName) {
          console.log('🔍 Checking existing session:', { sessionId, studentId, testId })
          
          const response = await fetch(`/api/test-session/save-answer?sessionId=${sessionId}&studentId=${studentId}&testId=${testId}`)
          const result = await response.json()

          if (result.success && result.sessionData) {
            console.log('✅ Restored from session backup:', {
              questionsCount: result.sessionData.shuffledQuestions?.length,
              answeredCount: Object.keys(result.sessionData.selectedAnswers || {}).length,
              totalQuestions: result.sessionData.totalQuestions
            })
            
            setSessionData(result.sessionData)
            setShowLoginForm(false)
            setLoading(false)
            return
          } else {
            console.log('❌ Failed to restore session:', result.message)
            // Xóa localStorage cũ nếu session không hợp lệ
            localStorage.removeItem('testSessionId')
            localStorage.removeItem('studentId')
            localStorage.removeItem('studentName')
          }
        }

        // Auto-fill tên người dùng từ auth context
        if (user?.fullName) {
          setStudentName(user.fullName)
          console.log('📝 Auto-filled from auth:', user.fullName)
        } else if (savedStudentName) {
          setStudentName(savedStudentName)
          console.log('📝 Pre-filled student name:', savedStudentName)
        }
        
        // Thử lấy password từ localStorage nếu có
        const savedPassword = localStorage.getItem('testPassword')
        if (savedPassword) {
          setPassword(savedPassword)
          
          // Nếu có đầy đủ thông tin (user + password), tự động bắt đầu
          if (user?.fullName || savedStudentName) {
            console.log('⚡ Auto-starting test with saved credentials')
            // Tự động submit form
            setTimeout(() => {
              const form = document.querySelector('form')
              if (form) {
                form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
              }
            }, 500)
          }
        }

        // Không có session backup, hiển thị form đăng nhập
        setShowLoginForm(true)
        setLoading(false)
        
      } catch (error) {
        console.error('Error checking session:', error)
        setError('Lỗi kiểm tra phiên làm bài')
        setLoading(false)
      }
    }

    checkExistingSession()
  }, [testId])

  // Login form UI
  if (showLoginForm) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-md">
          <div className="text-center mb-6">
            <div className="text-4xl mb-4">�</div>
            <h2 className="text-xl font-semibold text-gray-800">Thông tin học sinh</h2>
            <p className="text-gray-600 mt-2">Vui lòng nhập thông tin để bắt đầu làm bài</p>
          </div>
          
          <form onSubmit={handleStartTest}>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Họ và tên học sinh
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Nhập họ tên đầy đủ"
                autoFocus
                required
              />
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mật khẩu bài kiểm tra
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Nhập mật khẩu bài thi"
                required
              />
            </div>
            
            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
                <p className="text-red-600 text-sm">{formError}</p>
              </div>
            )}
            
            <button
              type="submit"
              disabled={submitting || !studentName.trim() || !password.trim()}
              className={`w-full py-2 px-4 rounded-md font-medium ${
                submitting || !studentName.trim() || !password.trim()
                  ? 'bg-gray-400 text-white cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {submitting ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Đang kiểm tra...</span>
                </div>
              ) : (
                '🚀 Bắt đầu làm bài'
              )}
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải bài kiểm tra...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center p-6 bg-red-50 border border-red-200 rounded-lg">
          <div className="text-6xl mb-4">❌</div>
          <h2 className="text-xl font-semibold mb-2 text-red-800">Lỗi tải bài kiểm tra</h2>
          <p className="text-red-600 mb-4">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Thử lại
          </button>
        </div>
      </div>
    )
  }

  if (!sessionData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center p-6 bg-yellow-50 border border-yellow-200 rounded-lg">
          <div className="text-6xl mb-4">⚠️</div>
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