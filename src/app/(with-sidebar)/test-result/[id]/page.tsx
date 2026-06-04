'use client'

import React, { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from '../../../contexts/authContext'
import { MdArrowBack, MdCheckCircle, MdCancel, MdAccessTime, MdScore, MdWarning, MdImage, MdClose } from 'react-icons/md'

// 🖼️ Image Modal Component
const ImageModal = ({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) => {
  return (
    <div
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="relative max-w-4xl max-h-[70vh] w-full">
        <button
          onClick={onClose}
          className="absolute top-2 right-2 bg-white rounded-full p-2 shadow-lg hover:bg-gray-100 transition z-10"
        >
          <MdClose size={24} className="text-gray-800" />
        </button>
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-contain rounded-lg"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </div>
  )
}

// 🖼️ Utility function to render content with GridFS images and formatting (superscript, subscript)
const renderContentWithImages = (content: string | any, onImageClick?: (src: string, alt: string) => void) => {
  if (!content) return 'Chưa có câu trả lời'

  // If it's not a string, convert to string
  const textContent = typeof content === 'string' ? content : JSON.stringify(content)

  // Check if content contains HTML tags (img, sup, sub)
  if (textContent.includes('<img') || textContent.includes('<sup>') || textContent.includes('<sub>')) {
    // For content with images that need click handlers, parse manually
    if (textContent.includes('<img') && onImageClick) {
      const imgRegex = /<img[^>]+src="([^"]*)"[^>]*>/gi
      const parts = []
      let lastIndex = 0
      let match

      while ((match = imgRegex.exec(textContent)) !== null) {
        // Add text before the image (preserve HTML tags like sup/sub)
        if (match.index > lastIndex) {
          const textBefore = textContent.substring(lastIndex, match.index)
          if (textBefore.trim()) {
            parts.push(
              <span
                key={`text-${lastIndex}`}
                className="mr-2"
                dangerouslySetInnerHTML={{ __html: textBefore }}
              />
            )
          }
        }

        // Add the image with responsive sizing
        const imgSrc = match[1]
        parts.push(
          <img
            key={`img-${match.index}`}
            src={imgSrc}
            alt="Answer Image"
            className="inline-block max-w-full sm:max-w-xs h-auto rounded border shadow-sm my-1 mr-2 cursor-pointer hover:opacity-80 transition"
            style={{ maxHeight: '120px' }}
            onClick={() => onImageClick && onImageClick(imgSrc, 'Answer Image')}
            onError={(e) => {
              console.error('Failed to load image:', imgSrc)
                ; (e.target as HTMLImageElement).style.display = 'none'
            }}
          />
        )

        lastIndex = match.index + match[0].length
      }

      // Add remaining text (preserve HTML tags like sup/sub)
      if (lastIndex < textContent.length) {
        const remainingText = textContent.substring(lastIndex)
        if (remainingText.trim()) {
          parts.push(
            <span
              key={`text-${lastIndex}`}
              dangerouslySetInnerHTML={{ __html: remainingText }}
            />
          )
        }
      }

      return parts.length > 0 ? <div className="flex flex-wrap items-center">{parts}</div> : textContent
    }

    // For content without click handlers, use dangerouslySetInnerHTML directly
    return <div dangerouslySetInnerHTML={{ __html: textContent }} />
  }

  // Return plain text
  return textContent
}

interface Question {
  _id: string
  questionText?: string
  question?: string
  answers?: string[] // Từ shuffledQuestions
  answer?: string[] // Fallback
  correctAnswer: string | string[]
  type: string
  image?: string
  points?: number // Điểm số câu hỏi
}

interface AnswerFile {
  filename: string
  fileId?: string
  data?: string
  type: string
}

interface AttemptHistoryItem {
  attemptNumber: number
  score: number
  correctAnswers: number
  totalQuestions: number
  timeSpent: number
  startTime: string
  submitTime: string
  status: string
  isCurrentAttempt: boolean
}

interface TestResult {
  _id: string
  testId: string
  testTitle: string
  studentName: string
  score: number
  totalQuestions: number
  correctAnswers: number
  duration: number
  timeTaken: number
  timeSpent?: number
  status: string
  startTime: string
  endTime: string
  attemptNumber: number
  attemptCount: number
  maxAttempts: number
  warningCount: number
  violations: string[]
  answers: Array<{
    questionId: string
    selectedAnswer: string | any
  }>
  answerFiles?: { [key: number]: AnswerFile[] } // Files đính kèm theo question index
  detailedResults?: Array<{
    questionIndex: number
    isCorrect: boolean
    partialScore: number
    questionType: string
  }>
  manualGrades?: Array<{
    questionIndex: number
    manualScore?: number
    teacherComment?: string
  }>
  questions: Question[]
  allowReview: boolean
}

export default function TestResultPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const [result, setResult] = useState<TestResult | null>(null)
  const [attemptHistory, setAttemptHistory] = useState<AttemptHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [imageModal, setImageModal] = useState<{ src: string; alt: string } | null>(null)
  const [retakeLoading, setRetakeLoading] = useState(false)
  const [showAttemptHistory, setShowAttemptHistory] = useState(false)
  const [hasActiveSession, setHasActiveSession] = useState(false)
  const [historyPage, setHistoryPage] = useState(1) // Trang hiện tại của lịch sử
  const questionsPerPage = 10
  const historyPerPage = 10 // Số lượng lịch sử mỗi trang

  // *** Lấy attemptNumber từ URL query params ***
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const attemptNumber = searchParams?.get('attemptNumber') || null

  useEffect(() => {
    console.log('🔍 Test result page - User info:', {
      user: user,
      role: user?.role,
      id: user?.id || (user as any)?._id,
      params: params.id
    })

    // Cho phép cả teacher và student xem kết quả test
    if (user && !['student', 'teacher', 'admin'].includes(user?.role)) {
      console.log('❌ User role not authorized, redirecting to dashboard. Role:', user?.role)
      router.push('/dashboard')
      return
    }

    // Chỉ fetch khi đã có user và params.id
    if (user && params.id) {
      console.log(' Loading test result for attemptId:', params.id)
      fetchTestResult(params.id as string)
    }
  }, [params.id, user, router])

  const fetchTestResult = async (attemptId: string) => {
    try {
      const userId = user?.id || (user as any)?._id

      // *** Thêm attemptNumber vào URL nếu có ***
      let apiUrl = `/api/test-attempt/result/${attemptId}?userId=${userId}`
      if (attemptNumber) {
        apiUrl += `&attemptNumber=${attemptNumber}`
      }

      const response = await fetch(apiUrl)

      if (response.ok) {
        const data = await response.json()
        console.log('📊 Test result data:', {
          maxAttempts: data.result.maxAttempts,
          attemptCount: data.result.attemptCount,
          attemptNumber: data.result.attemptNumber,
          canRetake: data.result.maxAttempts === -1 || data.result.attemptCount < data.result.maxAttempts,
          userRole: user?.role,
          questionsCount: data.result.questions?.length || 0
        })

        // *** Đảm bảo questions luôn là array ***
        if (data.result) {
          data.result.questions = data.result.questions || []
          data.result.answers = data.result.answers || []
        }

        setResult(data.result)
        setAttemptHistory(data.attemptHistory || [])

        // *** Kiểm tra xem có session đang active không ***
        checkActiveSession(data.result.testId, userId)
      } else {
        const errorData = await response.json()
        setError(errorData.message || 'Không thể tải kết quả bài kiểm tra')
      }
    } catch (error) {
      console.error('Error fetching test result:', error)
      setError('Có lỗi xảy ra khi tải dữ liệu')
    } finally {
      setLoading(false)
    }
  }

  const checkActiveSession = async (testId: string, userId: string) => {
    try {
      const sessionId = localStorage.getItem('testSessionId')
      const studentId = localStorage.getItem('studentId')

      if (!sessionId || !studentId) {
        setHasActiveSession(false)
        return
      }

      // Kiểm tra session có còn active không
      const response = await fetch(
        `/api/test-session/save-answer?sessionId=${sessionId}&studentId=${studentId}&testId=${testId}`
      )
      const result = await response.json()

      if (result.success && result.session && result.session.status === 'ACTIVE') {
        console.log(' Found active session:', {
          sessionId,
          remainingTime: result.session.remainingTime
        })
        setHasActiveSession(true)
      } else {
        console.log('❌ No active session found')
        setHasActiveSession(false)
      }
    } catch (error) {
      console.error('Error checking active session:', error)
      setHasActiveSession(false)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('vi-VN')
  }

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  // 🔍 Check if test has essay questions
  const hasEssayQuestions = result?.questions?.some(question =>
    question.type?.toUpperCase() === 'WRITING'
  ) || false

  // 🔍 Check if there are ungraded essay questions
  // Logic: WRITING question is ungraded if partialScore is 0 or 1 (initial state)
  // After teacher grades, partialScore will be a decimal like 0.8, 0.6, etc.
  const hasUngradedEssay = result?.questions?.some((question, index) => {
    if (question.type?.toUpperCase() !== 'WRITING') return false

    const detailedResult = result.detailedResults?.find(r => r.questionIndex === index)
    if (!detailedResult) return true // No result means ungraded

    // Check if it's in initial state (partialScore is exactly 0 or 1)
    // After grading, score will be like 0.8, 0.6, 0.4, etc based on points
    const userAnswer = result.answers?.find(a => a.questionId === question._id)
    if (!userAnswer?.selectedAnswer) return false // No answer, not ungraded

    // If score is exactly 1, it means it's just marked as "answered" but not graded
    // After grading, even full score will be like 0.83, 1.67, etc based on question points
    return detailedResult.partialScore === 1 || detailedResult.partialScore === 0
  }) || false

  // Show score if: no essay questions OR all essay questions are graded
  const canShowScore = !hasEssayQuestions || !hasUngradedEssay

  // Check if retake is allowed
  const canRetake = result && (
    result.maxAttempts === -1 ||
    result.attemptCount < result.maxAttempts
  )

  console.log('📊 Score display logic:', {
    hasEssayQuestions,
    hasUngradedEssay,
    canShowScore,
    score: result?.score,
    detailedResults: result?.detailedResults,
    canRetake,
    maxAttempts: result?.maxAttempts,
    attemptCount: result?.attemptCount
  })

  // Handle retake test
  const handleRetake = async () => {
    if (!result) return

    const testId = result.testId

    // Nếu có session active, chỉ cần navigate (giữ session)
    if (hasActiveSession) {
      console.log('📝 Continuing active session')
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => { })
          await new Promise(resolve => setTimeout(resolve, 150))
        }
      } catch (err) { }

      window.location.href = `/take-test/${testId}`
      return
    }

    // Nếu không có session active hoặc đã hết lần làm, xóa data và tạo mới
    if (!canRetake) {
      alert('Bạn đã hết số lần làm bài cho phép')
      return
    }

    console.log('🔄 Creating new test session')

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
        await document.exitFullscreen().catch(() => { })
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
        await document.exitFullscreen().catch(() => { })
        // Wait for fullscreen to fully exit
        await new Promise(resolve => setTimeout(resolve, 150))
      }
    } catch (err) {
      // Ignore permission errors, continue navigation
    }

    // Navigate regardless of fullscreen status
    router.push(path)
  }

  // 📊 Calculate score for each question
  const getQuestionScore = (question: Question, userAnswer: string | any, index: number) => {
    const questionType = (question.type || '1A').toUpperCase()
    const maxPoints = question.points || 10 / (result?.totalQuestions || 1) // Điểm tối đa mỗi câu

    // Get detailed result if available
    const detailedResult = result?.detailedResults?.find(r => r.questionIndex === index)

    if (questionType === 'WRITING' || questionType === 'FORM') {
      // For WRITING/FORM, check manual grades first
      const manualGrade = result?.manualGrades?.find((g: any) => g.questionIndex === index)

      if (manualGrade && manualGrade.manualScore !== undefined) {
        return manualGrade.manualScore // Return manualScore directly (already scaled to 0-10)
      }

      // Otherwise check detailedResult
      if (detailedResult && detailedResult.partialScore !== 1 && detailedResult.partialScore !== 0) {
        // partialScore not 0 or 1 means it was graded
        return detailedResult.partialScore * maxPoints
      }

      return null // Chưa chấm
    } else if (questionType === '2A') {
      // For 2A, can be 0, 0.5, or 1
      if (detailedResult) {
        return detailedResult.partialScore * maxPoints
      }
      // Fallback calculation
      const correctAnswerArray = Array.isArray(question.correctAnswer) ? question.correctAnswer : [question.correctAnswer]
      const userAnswerArray = Array.isArray(userAnswer) ? userAnswer : [userAnswer]

      if (!userAnswer || userAnswerArray.length === 0) return 0

      const correctCount = userAnswerArray.filter((ans: string) =>
        correctAnswerArray.some(correct => String(ans).trim() === String(correct).trim())
      ).length

      const incorrectCount = userAnswerArray.length - correctCount

      if (incorrectCount > 0) return 0
      if (correctCount === correctAnswerArray.length) return maxPoints
      return maxPoints * 0.5
    } else {
      // For 1A
      if (detailedResult) {
        return detailedResult.partialScore * maxPoints
      }
      // Fallback
      const isCorrect = String(userAnswer).trim() === String(question.correctAnswer).trim()
      return isCorrect ? maxPoints : 0
    }
  }

  const getAnswerStatus = (question: Question, userAnswer: string) => {
    // Lấy đáp án đúng - đã có sẵn trong shuffledQuestions
    const correctAnswerContent = question.correctAnswer

    return {
      isCorrect: userAnswer && correctAnswerContent &&
        String(userAnswer).trim() === String(correctAnswerContent).trim(),
      correctAnswer: correctAnswerContent
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-600"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className='h-screen flex flex-row'>
        <main className='flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 md:mr-3 overflow-auto rounded-4xl shadow-lg'>
          <div className="text-center py-12">
            <MdWarning size={64} className="mx-auto text-red-400 mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">Không thể tải kết quả</h3>
            <p className="text-gray-500 mb-4">{error}</p>
            <button
              onClick={() => router.push('/test-history')}
              className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition"
            >
              Quay lại lịch sử
            </button>
          </div>
        </main>
      </div>
    )
  }

  if (!result) {
    return (
      <div className='h-screen flex flex-row'>
        <main className='flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 md:mr-3 overflow-auto rounded-4xl shadow-lg'>
          <div className="text-center py-12">
            <h3 className="text-xl font-semibold text-gray-600">Không tìm thấy kết quả</h3>
            <button
              onClick={() => router.push('/test-history')}
              className="mt-4 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition"
            >
              Quay lại lịch sử
            </button>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className='h-screen flex flex-row'>
      {imageModal && (
        <ImageModal
          src={imageModal.src}
          alt={imageModal.alt}
          onClose={() => setImageModal(null)}
        />
      )}

      <main className='flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 md:mr-3 overflow-auto rounded-4xl shadow-lg'>
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <button
            onClick={() => handleNavigateWithExitFullscreen('/test-history')}
            className="flex items-center gap-2 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition"
          >
            <MdArrowBack size={20} />
            Quay lại
          </button>

          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-800">Chi tiết kết quả bài kiểm tra</h1>
            <p className="text-gray-600">{result.studentName}</p>
          </div>

          {(canRetake || hasActiveSession) && (
            <button
              onClick={handleRetake}
              disabled={retakeLoading}
              className={`flex items-center gap-2 px-6 py-2.5 ${hasActiveSession
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700'
                  : 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700'
                } text-white rounded-lg font-medium transition-all shadow-md hover:shadow-lg ${retakeLoading ? 'opacity-50 cursor-not-allowed' : ''
                }`}
            >
              {retakeLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Đang tải...
                </>
              ) : hasActiveSession ? (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Tiếp tục làm bài
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Làm lại
                </>
              )}
            </button>
          )}
        </div>

        {/* Summary Card - REDESIGNED with Icons */}
        <div className="bg-white rounded-4xl shadow-md border border-gray-200 p-8 mb-6">
          {/* Tên bài kiểm tra - Tăng kích thước */}
          <h2 className="text-3xl font-bold text-gray-800 mb-8 pb-4 border-b border-gray-200">
            {result.testTitle}
          </h2>

          {/* Thông tin tổng quan - Grid 3 cột cân đối */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Tổng số câu */}
            <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-xl">
              <div className="flex-shrink-0 w-12 h-12 bg-blue-500 rounded-lg flex items-center justify-center">
                <MdScore className="text-white" size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-blue-600 font-medium mb-1">Tổng số câu</p>
                <p className="text-2xl font-bold text-blue-800">{result.totalQuestions}</p>
              </div>
            </div>

            {/* Thời gian làm bài */}
            <div className="flex items-center gap-4 p-4 bg-orange-50 rounded-xl">
              <div className="flex-shrink-0 w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center">
                <MdAccessTime className="text-white" size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-orange-600 font-medium mb-1">Thời gian làm bài</p>
                <p className="text-2xl font-bold text-orange-800">{formatDuration(result.timeSpent || result.timeTaken)}</p>
              </div>
            </div>

            {/* Điểm số */}
            <div className="flex items-center gap-4 p-4 bg-green-50 rounded-xl">
              <div className="flex-shrink-0 w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center">
                <MdCheckCircle className="text-white" size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-green-600 font-medium mb-1">Điểm số</p>
                <p className="text-2xl font-bold text-green-800">
                  {canShowScore ? result.score.toFixed(3) : 'Chưa chấm'}
                </p>
              </div>
            </div>

            {/* Vi phạm */}
            <div className="flex items-center gap-4 p-4 bg-red-50 rounded-xl">
              <div className="flex-shrink-0 w-12 h-12 bg-red-500 rounded-lg flex items-center justify-center">
                <MdWarning className="text-white" size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-red-600 font-medium mb-1">Vi phạm</p>
                <p className="text-2xl font-bold text-red-800">{result.warningCount}</p>
              </div>
            </div>

            {/* Thời gian bắt đầu */}
            <div className="flex items-center gap-4 p-4 bg-purple-50 rounded-xl">
              <div className="flex-shrink-0 w-12 h-12 bg-purple-500 rounded-lg flex items-center justify-center">
                <MdAccessTime className="text-white" size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-purple-600 font-medium mb-1">Thời gian bắt đầu</p>
                <p className="text-base font-bold text-purple-800 break-words">
                  {result.startTime ? formatDate(result.startTime) : 'Không giới hạn'}
                </p>
              </div>
            </div>

            {/* Thời gian kết thúc */}
            <div className="flex items-center gap-4 p-4 bg-indigo-50 rounded-xl">
              <div className="flex-shrink-0 w-12 h-12 bg-indigo-500 rounded-lg flex items-center justify-center">
                <MdAccessTime className="text-white" size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-indigo-600 font-medium mb-1">Thời gian kết thúc</p>
                <p className="text-base font-bold text-indigo-800 break-words">
                  {result.endTime ? formatDate(result.endTime) : 'Không giới hạn'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Lịch sử các lần làm bài - NEW SECTION */}
        {attemptHistory.length > 1 && (
          <div className="bg-white rounded-4xl shadow-md border border-gray-200 p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                Lịch sử các lần làm ({attemptHistory.length} lần)
              </h2>
              <button
                onClick={() => setShowAttemptHistory(!showAttemptHistory)}
                className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition font-medium"
              >
                {showAttemptHistory ? (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                    Ẩn
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                    Hiển thị
                  </>
                )}
              </button>
            </div>

            {showAttemptHistory && (
              <>
                <div className="space-y-3">
                  {attemptHistory
                    .slice((historyPage - 1) * historyPerPage, historyPage * historyPerPage)
                    .map((attempt) => (
                      <div
                        key={attempt.attemptNumber}
                        className={`p-4 rounded-xl border-2 transition ${attempt.isCurrentAttempt
                            ? 'border-blue-400 bg-blue-50'
                            : 'border-gray-200 bg-gray-50'
                          }`}
                      >
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                          {/* Lần làm */}
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-white ${attempt.isCurrentAttempt ? 'bg-blue-500' : 'bg-gray-400'
                              }`}>
                              #{attempt.attemptNumber}
                            </div>
                            <div>
                              <p className="text-xs text-gray-600">Lần làm</p>
                              <p className="font-semibold text-gray-800">{attempt.attemptNumber}</p>
                            </div>
                          </div>

                          {/* Điểm số */}
                          <div>
                            <p className="text-xs text-gray-600 mb-1">Điểm số</p>
                            <p className="text-lg font-bold text-green-600">{attempt.score.toFixed(3)}</p>
                            <p className="text-xs text-gray-500">{attempt.correctAnswers}/{attempt.totalQuestions} đúng</p>
                          </div>

                          {/* Thời gian làm */}
                          <div>
                            <p className="text-xs text-gray-600 mb-1">Thời gian</p>
                            <p className="font-semibold text-orange-600">{formatDuration(attempt.timeSpent)}</p>
                          </div>

                          {/* Ngày làm */}
                          <div>
                            <p className="text-xs text-gray-600 mb-1">Ngày làm</p>
                            <p className="text-sm font-medium text-gray-700">
                              {new Date(attempt.startTime).toLocaleDateString('vi-VN')}
                            </p>
                            <p className="text-xs text-gray-500">
                              {new Date(attempt.startTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>

                          {/* Trạng thái */}

                        </div>

                        {attempt.isCurrentAttempt && (
                          <div className="mt-2 pt-2 border-t border-blue-200">
                            <p className="text-xs text-blue-600 font-medium flex items-center gap-1">
                              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                              </svg>
                              Đang xem lần làm này
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                </div>

                {/* Pagination cho lịch sử */}
                {attemptHistory.length > historyPerPage && (
                  <div className="flex items-center justify-center gap-2 mt-4 pt-4 border-t border-gray-200">
                    <button
                      onClick={() => setHistoryPage(prev => Math.max(1, prev - 1))}
                      disabled={historyPage === 1}
                      className={`px-3 py-2 rounded-lg transition ${historyPage === 1
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                        }`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.ceil(attemptHistory.length / historyPerPage) }, (_, i) => i + 1).map(page => (
                        <button
                          key={page}
                          onClick={() => setHistoryPage(page)}
                          className={`w-10 h-10 rounded-lg transition ${historyPage === page
                              ? 'bg-blue-600 text-white font-bold'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                          {page}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={() => setHistoryPage(prev => Math.min(Math.ceil(attemptHistory.length / historyPerPage), prev + 1))}
                      disabled={historyPage === Math.ceil(attemptHistory.length / historyPerPage)}
                      className={`px-3 py-2 rounded-lg transition ${historyPage === Math.ceil(attemptHistory.length / historyPerPage)
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                        }`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Questions Review - REDESIGNED */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-gray-800">Đáp án chi tiết từng câu hỏi</h2>
            <div className="flex items-center gap-3">
              <div className="text-sm text-gray-600 bg-blue-50 px-3 py-1 rounded-lg">
                Trang {currentPage} / {Math.ceil((result.questions?.length || 0) / questionsPerPage)}
              </div>
              <div className="text-sm text-gray-600 bg-blue-50 px-3 py-1 rounded-lg">
                {result.questions?.length || 0} / {result.totalQuestions} câu
              </div>
            </div>
          </div>

          {(!result.questions || result.questions.length === 0) ? (
            <div className="bg-white rounded-4xl shadow-md border border-gray-200 p-12 text-center">
              <MdWarning size={48} className="mx-auto text-yellow-500 mb-4" />
              <h3 className="text-lg font-medium text-gray-800 mb-2">Chưa có câu trả lời</h3>
              <p className="text-gray-600">Bạn chưa trả lời câu hỏi nào trong bài kiểm tra này.</p>
            </div>
          ) : (
            <>
              {(result.questions || [])
                .slice((currentPage - 1) * questionsPerPage, currentPage * questionsPerPage)
                .map((question, idx) => {
                  const index = (currentPage - 1) * questionsPerPage + idx
                  const userAnswer = result.answers?.find(a => a.questionId === question._id)
                  const answerStatus = getAnswerStatus(question, userAnswer?.selectedAnswer || '')
                  const isEssayQuestion = question.type?.toUpperCase() === 'WRITING'
                  const questionType = (question.type || '1A').toUpperCase()
                  const questionScore = getQuestionScore(question, userAnswer?.selectedAnswer, index)
                  const maxScore = question.points || 10 / result.totalQuestions
                  const answerFilesForQuestion = result.answerFiles?.[index] || []

                  return (
                    <div key={question._id} className="bg-white rounded-4xl shadow-md border border-gray-200 p-6">
                      {/* Question Header */}
                      <div className="flex items-start gap-4 mb-4">
                        <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg ${isEssayQuestion ? 'bg-purple-600' :
                            hasEssayQuestions ? 'bg-gray-400' :
                              answerStatus.isCorrect ? 'bg-green-600' : 'bg-red-600'
                          }`}>
                          {index + 1}
                        </div>

                        <div className="flex-1">
                          <div className="flex items-center gap-3 flex-wrap">
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-gray-800 text-lg mb-1">
                                {renderContentWithImages(question.questionText || question.question, (src, alt) => setImageModal({ src, alt }))}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {/* Score Display - Hiển thị 3 số thập phân */}
                              <div className={`px-3 py-1 rounded-lg font-bold text-sm ${questionScore === null ? 'bg-gray-100 text-gray-600' :
                                  questionScore === maxScore ? 'bg-green-100 text-green-700' :
                                    questionScore > 0 ? 'bg-yellow-100 text-yellow-700' :
                                      'bg-red-100 text-red-700'
                                }`}>
                                {questionScore === null ? 'Chưa chấm' : `${questionScore.toFixed(3)}/${maxScore.toFixed(3)}`}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Question Content */}
                      {isEssayQuestion ? (
                        /* Câu tự luận - đồng nhất với FORM */
                        <div className="space-y-4">
                          <div className="bg-gray-50 border border-gray-300 rounded-lg p-4">
                            <div className="bg-white p-3 rounded border min-h-[80px] text-gray-700 whitespace-pre-wrap">
                              {userAnswer?.selectedAnswer?.text ?
                                renderContentWithImages(userAnswer.selectedAnswer.text, (src, alt) => setImageModal({ src, alt })) :
                                typeof userAnswer?.selectedAnswer === 'string' ?
                                  renderContentWithImages(userAnswer.selectedAnswer, (src, alt) => setImageModal({ src, alt })) :
                                  <span className="text-gray-400 italic">Chưa có câu trả lời</span>
                              }
                            </div>

                            {/* Display attached files */}
                            {answerFilesForQuestion.length > 0 && (
                              <div className="mt-3">
                                <p className="text-sm text-gray-600 font-medium mb-2">📎 File đính kèm:</p>
                                <div className="space-y-2">
                                  {answerFilesForQuestion.map((file, fileIdx) => (
                                    <div key={fileIdx} className="flex items-center gap-2 bg-white p-2 rounded border">
                                      <MdImage className="text-blue-500" size={20} />
                                      <button
                                        onClick={() => {
                                          console.log('File clicked:', file)
                                          if (file.data) {
                                            setImageModal({ src: file.data, alt: file.filename })
                                          } else if (file.fileId) {
                                            // Open GridFS image
                                            const gridfsUrl = `/api/gridfs/${file.fileId}`
                                            console.log('Opening GridFS image:', gridfsUrl)
                                            setImageModal({
                                              src: gridfsUrl,
                                              alt: file.filename
                                            })
                                          }
                                        }}
                                        className="text-blue-600 hover:text-blue-800 hover:underline text-sm font-medium"
                                      >
                                        {file.filename}
                                      </button>
                                      <span className="text-xs text-gray-500">({file.type})</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          {questionScore === null && (
                            <div className="text-sm text-gray-600 bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                              ⏳ Câu tự luận đang chờ giáo viên chấm điểm
                            </div>
                          )}
                        </div>
                      ) : questionType === '2A' ? (
                        /* Câu trắc nghiệm nhiều đáp án */
                        <div className="space-y-2">
                          {(question.answers || question.answer || []).map((answer, ansIndex) => {
                            const userSelectedAnswer = userAnswer?.selectedAnswer
                            const isUserAnswer = Array.isArray(userSelectedAnswer)
                              ? userSelectedAnswer.includes(answer)
                              : false

                            const correctAnswerValue = answerStatus.correctAnswer
                            const isCorrectAnswer = Array.isArray(correctAnswerValue)
                              ? correctAnswerValue.includes(answer)
                              : answer === correctAnswerValue

                            let bgColor = 'bg-gray-50'
                            let borderColor = 'border-gray-200'
                            let textColor = 'text-gray-700'
                            let icon = null
                            let badge = null

                            if (isCorrectAnswer && isUserAnswer) {
                              bgColor = 'bg-green-50'
                              borderColor = 'border-green-400'
                              textColor = 'text-green-900'
                              icon = <MdCheckCircle className="text-green-600" size={20} />
                              badge = <span className="ml-2 px-2 py-0.5 bg-green-600 text-white text-xs rounded-full font-semibold">Đã chọn ✓</span>
                            } else if (isCorrectAnswer) {
                              bgColor = 'bg-green-50'
                              borderColor = 'border-green-300'
                              textColor = 'text-green-800'
                              icon = <MdCheckCircle className="text-green-500" size={18} />
                              badge = <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-semibold">Đáp án đúng</span>
                            } else if (isUserAnswer) {
                              bgColor = 'bg-red-50'
                              borderColor = 'border-red-400'
                              textColor = 'text-red-900'
                              icon = <MdCancel className="text-red-600" size={20} />
                              badge = <span className="ml-2 px-2 py-0.5 bg-red-600 text-white text-xs rounded-full font-semibold">Đã chọn ✗</span>
                            }

                            return (
                              <div
                                key={ansIndex}
                                className={`px-4 py-3 rounded-lg border-2 transition-colors ${bgColor} ${borderColor} ${textColor}`}
                              >
                                <div className="flex items-start gap-3">
                                  <div className="w-6 flex-shrink-0 flex items-center justify-center mt-1">
                                    {icon}
                                  </div>
                                  <span className="font-bold flex-shrink-0 text-lg">
                                    {String.fromCharCode(65 + ansIndex)}.
                                  </span>
                                  <div className="flex-1">
                                    {renderContentWithImages(answer, (src, alt) => setImageModal({ src, alt }))}
                                  </div>
                                  {badge && <div className="flex-shrink-0">{badge}</div>}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      ) : questionType === 'FORM' ? (
                        /* Câu điền khuyết - chỉ hiển thị đáp án học sinh */
                        <div className="bg-gray-50 border border-gray-300 rounded-lg p-4">
                          <div className="bg-white p-3 rounded border min-h-[60px] text-gray-700">
                            {userAnswer?.selectedAnswer?.text ?
                              renderContentWithImages(userAnswer.selectedAnswer.text, (src, alt) => setImageModal({ src, alt })) :
                              typeof userAnswer?.selectedAnswer === 'string' ?
                                renderContentWithImages(userAnswer.selectedAnswer, (src, alt) => setImageModal({ src, alt })) :
                                <span className="text-gray-400 italic">Chưa có câu trả lời</span>
                            }
                          </div>
                        </div>
                      ) : (
                        /* Trắc nghiệm 1 đáp án - hiển thị đầy đủ 4 đáp án */
                        <div className="space-y-2">
                          {(question.answers || question.answer || []).map((answer, ansIndex) => {
                            const userSelectedAnswer = userAnswer?.selectedAnswer
                            const isUserAnswer = userSelectedAnswer === answer

                            const correctAnswerValue = answerStatus.correctAnswer
                            const isCorrectAnswer = answer === correctAnswerValue

                            let bgColor = 'bg-gray-50'
                            let borderColor = 'border-gray-200'
                            let textColor = 'text-gray-700'
                            let icon = null
                            let badge = null

                            if (isCorrectAnswer && isUserAnswer) {
                              bgColor = 'bg-green-50'
                              borderColor = 'border-green-400'
                              textColor = 'text-green-900'
                              icon = <MdCheckCircle className="text-green-600" size={20} />
                              badge = <span className="ml-2 px-2 py-0.5 bg-green-600 text-white text-xs rounded-full font-semibold">Đã chọn ✓</span>
                            } else if (isCorrectAnswer) {
                              bgColor = 'bg-green-50'
                              borderColor = 'border-green-300'
                              textColor = 'text-green-800'
                              icon = <MdCheckCircle className="text-green-500" size={18} />
                              badge = <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-semibold">Đáp án đúng</span>
                            } else if (isUserAnswer) {
                              bgColor = 'bg-red-50'
                              borderColor = 'border-red-400'
                              textColor = 'text-red-900'
                              icon = <MdCancel className="text-red-600" size={20} />
                              badge = <span className="ml-2 px-2 py-0.5 bg-red-600 text-white text-xs rounded-full font-semibold">Đã chọn ✗</span>
                            }

                            return (
                              <div
                                key={ansIndex}
                                className={`px-4 py-3 rounded-lg border-2 transition-colors ${bgColor} ${borderColor} ${textColor}`}
                              >
                                <div className="flex items-start gap-3">
                                  <div className="w-6 flex-shrink-0 flex items-center justify-center mt-1">
                                    {icon}
                                  </div>
                                  <span className="font-bold flex-shrink-0 text-lg">
                                    {String.fromCharCode(65 + ansIndex)}.
                                  </span>
                                  <div className="flex-1">
                                    {renderContentWithImages(answer, (src, alt) => setImageModal({ src, alt }))}
                                  </div>
                                  {badge && <div className="flex-shrink-0">{badge}</div>}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })
              }

              {/* Pagination */}
              {result.questions && result.questions.length > questionsPerPage && (
                <div className="flex flex-col sm:flex-row justify-center items-center gap-2 sm:gap-3 mt-8">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="w-full sm:w-auto px-3 sm:px-4 py-2 text-sm sm:text-base bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
                  >
                    ← <span className="hidden sm:inline">Trang trước</span><span className="sm:hidden">Trước</span>
                  </button>

                  <div className="flex gap-1 flex-wrap justify-center">
                    {Array.from({ length: Math.ceil(result.questions.length / questionsPerPage) }, (_, i) => i + 1)
                      .filter(page => {
                        const totalPages = Math.ceil(result.questions!.length / questionsPerPage)
                        if (totalPages <= 7) return true
                        if (page === 1 || page === totalPages) return true
                        if (page >= currentPage - 1 && page <= currentPage + 1) return true
                        return false
                      })
                      .map((page, idx, arr) => (
                        <React.Fragment key={page}>
                          {idx > 0 && arr[idx - 1] !== page - 1 && (
                            <span className="px-1 sm:px-2 py-2 text-gray-400 text-sm">...</span>
                          )}
                          <button
                            onClick={() => setCurrentPage(page)}
                            className={`px-2 sm:px-3 py-1.5 sm:py-2 text-sm rounded-lg transition ${currentPage === page
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }`}
                          >
                            {page}
                          </button>
                        </React.Fragment>
                      ))}
                  </div>

                  <button
                    onClick={() => setCurrentPage(p => Math.min(Math.ceil(result.questions!.length / questionsPerPage), p + 1))}
                    disabled={currentPage === Math.ceil(result.questions!.length / questionsPerPage)}
                    className="w-full sm:w-auto px-3 sm:px-4 py-2 text-sm sm:text-base bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
                  >
                    <span className="hidden sm:inline">Trang sau</span><span className="sm:hidden">Sau</span> →
                  </button>
                </div>
              )}
            </>
          )
          }
        </div>
      </main>
    </div>
  )
}
