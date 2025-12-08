import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

interface TestSubmissionResultProps {
  testId: string
  attemptId: string
  hasEssayQuestions: boolean
  score?: number
  correctAnswers?: number
  totalQuestions: number
  timeSpent: number
  studentName?: string
}

interface TestInfo {
  title: string
  duration: number
  maxAttempts?: number
  currentAttemptCount?: number
}

const TestSubmissionResult: React.FC<TestSubmissionResultProps> = ({
  testId,
  attemptId,
  hasEssayQuestions,
  score,
  correctAnswers,
  totalQuestions,
  timeSpent,
  studentName
}) => {
  const router = useRouter()
  const [testInfo, setTestInfo] = useState<TestInfo | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchTestInfo = async () => {
      try {
        // Get studentId from localStorage
        const studentId = localStorage.getItem('studentId')
        const url = studentId 
          ? `/api/test/${testId}/info?studentId=${studentId}`
          : `/api/test/${testId}/info`
        
        const response = await fetch(url)
        if (response.ok) {
          const data = await response.json()
          setTestInfo(data)
        }
      } catch (error) {
        console.error('Error fetching test info:', error)
      } finally {
        setLoading(false)
      }
    }
    
    if (testId) {
      fetchTestInfo()
    }
  }, [testId])

  // Hiển thị loading khi chưa có testInfo
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-green-500 border-t-transparent mb-4"></div>
          <p className="text-gray-600 font-medium">Đang tải kết quả...</p>
        </div>
      </div>
    )
  }

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-600'
    if (score >= 5) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getScoreBgColor = (score: number) => {
    if (score >= 8) return 'bg-green-50 border-green-200'
    if (score >= 5) return 'bg-yellow-50 border-yellow-200'
    return 'bg-red-50 border-red-200'
  }

  // Check if retake is allowed
  const canRetake = testInfo && (
    testInfo.maxAttempts === -1 || 
    (testInfo.currentAttemptCount !== undefined && testInfo.currentAttemptCount < testInfo.maxAttempts!)
  )

  // Handle retake test
  const handleRetake = async () => {
    if (!canRetake) return
    
    // Clear ALL session data for this test
    const keys = Object.keys(sessionStorage)
    keys.forEach(key => {
      if (key.includes(testId)) {
        sessionStorage.removeItem(key)
      }
    })
    
    // Clear localStorage session data (but keep password for auto-fill)
    localStorage.removeItem('testSessionId')
    localStorage.removeItem('studentId')
    localStorage.removeItem('studentName')
    // Keep password: localStorage.getItem(`testPassword_${testId}`)
    
    // Exit fullscreen safely before navigation
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {
          // Ignore errors - fullscreen might have already exited
        })
        // Wait for fullscreen to fully exit
        await new Promise(resolve => setTimeout(resolve, 150))
      }
    } catch (err) {
      // Ignore permission errors
    }
    
    // Use window.location.href to force full page reload
    window.location.href = `/take-test/${testId}`
  }

  // Helper to exit fullscreen before navigation
  const handleNavigateWithExitFullscreen = async (path: string) => {
    // Exit fullscreen safely
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {})
        // Wait for fullscreen to fully exit
        await new Promise(resolve => setTimeout(resolve, 150))
      }
    } catch (err) {
      // Ignore permission errors, continue navigation
    }
    
    // Navigate regardless of fullscreen status
    router.push(path)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-72 h-72 bg-green-200/30 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-blue-200/30 rounded-full blur-3xl translate-x-1/2 translate-y-1/2"></div>
        <div className="absolute top-1/3 right-1/4 w-64 h-64 bg-indigo-200/20 rounded-full blur-3xl"></div>
      </div>
      
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl p-6 max-w-2xl w-full relative z-10 border border-white/50">
        {/* Header - Nộp bài thành công */}
        <div className="text-center mb-4">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-green-400 via-emerald-500 to-teal-600 rounded-full shadow-lg mb-3 animate-bounce-slow">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Nộp bài thành công
          </h1>
        </div>

        {/* Score Section - Chỉ hiển thị cho bài trắc nghiệm */}
        {!hasEssayQuestions && score !== undefined && correctAnswers !== undefined ? (
          <>
            {/* Score Display - Centered */}
            <div className={`p-5 rounded-xl border-2 ${getScoreBgColor(score)} text-center mb-4`}>
              <p className={`text-6xl font-bold ${getScoreColor(score)} mb-1`}>
                {score.toFixed(1)}
              </p>
              <p className="text-gray-500 text-sm">/ 10 điểm</p>
            </div>

            {/* Test Info Grid 2 columns */}
            <div className="mb-4 grid grid-cols-2 gap-3">
              {testInfo && (
                <div className="col-span-2 p-3 bg-gray-50 rounded-lg border border-gray-200 flex items-start gap-3">
                  <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-600 mb-1">Tên bài kiểm tra</p>
                    <p className="font-semibold text-gray-800 break-words">{testInfo.title}</p>
                  </div>
                </div>
              )}
              
              {studentName && (
                <div className="col-span-2 p-3 bg-gray-50 rounded-lg border border-gray-200 flex items-start gap-3">
                  <div className="flex-shrink-0 w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-600 mb-1">Thí sinh</p>
                    <p className="font-semibold text-gray-800">{studentName}</p>
                  </div>
                </div>
              )}
              
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 flex items-start gap-3">
                <div className="flex-shrink-0 w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-600 mb-1">Thời gian</p>
                  <p className="font-semibold text-gray-800">{formatTime(timeSpent)}</p>
                </div>
              </div>
              
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 flex items-start gap-3">
                <div className="flex-shrink-0 w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-600 mb-1">Số câu đúng</p>
                  <p className="font-semibold text-gray-800">
                    {Math.ceil(correctAnswers)}/{totalQuestions}
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : hasEssayQuestions ? (
          <>
            <div className="mb-4 p-4 bg-blue-50 rounded-xl border border-blue-200 text-center">
              <p className="text-sm text-gray-700">
                Kết quả sẽ được hiển thị sau khi giáo viên chấm bài
              </p>
            </div>

            {/* Test Info Grid 2 columns cho bài tự luận */}
            <div className="mb-4 grid grid-cols-2 gap-3">
              {testInfo && (
                <div className="col-span-2 p-3 bg-gray-50 rounded-lg border border-gray-200 flex items-start gap-3">
                  <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-600 mb-1">Tên bài kiểm tra</p>
                    <p className="font-semibold text-gray-800 break-words">{testInfo.title}</p>
                  </div>
                </div>
              )}
              
              {studentName && (
                <div className="col-span-2 p-3 bg-gray-50 rounded-lg border border-gray-200 flex items-start gap-3">
                  <div className="flex-shrink-0 w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-600 mb-1">Thí sinh</p>
                    <p className="font-semibold text-gray-800">{studentName}</p>
                  </div>
                </div>
              )}
              
              <div className="col-span-2 p-3 bg-gray-50 rounded-lg border border-gray-200 flex items-start gap-3">
                <div className="flex-shrink-0 w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-600 mb-1">Thời gian làm bài</p>
                  <p className="font-semibold text-gray-800">{formatTime(timeSpent)}</p>
                </div>
              </div>
            </div>
          </>
        ) : null}

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3">
          {!hasEssayQuestions && (
            <button
              onClick={() => handleNavigateWithExitFullscreen(`/test-result/${attemptId}`)}
              className="py-2.5 px-4 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Xem chi tiết
            </button>
          )}

          {canRetake && (
            <button
              onClick={handleRetake}
              className={`py-2.5 px-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-lg font-medium hover:from-green-700 hover:to-emerald-700 transition-all flex items-center justify-center gap-2 text-sm shadow-md hover:shadow-lg ${
                hasEssayQuestions && !canRetake ? 'col-span-2' : ''
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Làm lại
            </button>
          )}
          
          <button
            onClick={() => handleNavigateWithExitFullscreen('/dashboard')}
            className={`py-2.5 px-4 bg-gray-600 text-white rounded-lg font-medium hover:bg-gray-700 transition-colors flex items-center justify-center gap-2 text-sm ${
              !hasEssayQuestions && !canRetake ? 'col-span-2' : 
              hasEssayQuestions && canRetake ? 'col-span-2' : ''
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            Về trang chủ
          </button>
        </div>
      </div>
    </div>
  )
}

export default TestSubmissionResult
