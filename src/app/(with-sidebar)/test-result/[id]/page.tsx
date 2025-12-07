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

// 🖼️ Utility function to render content with GridFS images
const renderContentWithImages = (content: string | any, onImageClick?: (src: string, alt: string) => void) => {
  if (!content) return 'Chưa có câu trả lời'
  
  // If it's not a string, convert to string
  const textContent = typeof content === 'string' ? content : JSON.stringify(content)
  
  // Check if content contains HTML img tags
  if (textContent.includes('<img')) {
    // Parse and render HTML content with images
    const imgRegex = /<img[^>]+src="([^"]*)"[^>]*>/gi
    const parts = []
    let lastIndex = 0
    let match

    while ((match = imgRegex.exec(textContent)) !== null) {
      // Add text before the image
      if (match.index > lastIndex) {
        const textBefore = textContent.substring(lastIndex, match.index)
        if (textBefore.trim()) {
          parts.push(
            <span key={`text-${lastIndex}`} className="mr-2">
              {textBefore}
            </span>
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
            ;(e.target as HTMLImageElement).style.display = 'none'
          }}
        />
      )

      lastIndex = match.index + match[0].length
    }

    // Add remaining text
    if (lastIndex < textContent.length) {
      const remainingText = textContent.substring(lastIndex)
      if (remainingText.trim()) {
        parts.push(<span key={`text-${lastIndex}`}>{remainingText}</span>)
      }
    }

    return parts.length > 0 ? <div className="flex flex-wrap items-center">{parts}</div> : textContent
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
  questions: Question[]
  allowReview: boolean
}

export default function TestResultPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const [result, setResult] = useState<TestResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [imageModal, setImageModal] = useState<{ src: string; alt: string } | null>(null)
  const questionsPerPage = 10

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
      console.log('✅ Loading test result for attemptId:', params.id)
      fetchTestResult(params.id as string)
    }
  }, [params.id, user, router])

  const fetchTestResult = async (attemptId: string) => {
    try {
      const userId = user?.id || (user as any)?._id
      const response = await fetch(`/api/test-attempt/result/${attemptId}?userId=${userId}`)
      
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

  console.log('📊 Score display logic:', {
    hasEssayQuestions,
    hasUngradedEssay,
    canShowScore,
    score: result?.score,
    detailedResults: result?.detailedResults
  })

  // 📊 Calculate score for each question
  const getQuestionScore = (question: Question, userAnswer: string | any, index: number) => {
    const questionType = (question.type || '1A').toUpperCase()
    const maxPoints = question.points || 10 / (result?.totalQuestions || 1) // Điểm tối đa mỗi câu
    
    // Get detailed result if available
    const detailedResult = result?.detailedResults?.find(r => r.questionIndex === index)
    
    if (questionType === 'WRITING') {
      // For WRITING, check if manually graded
      const answerData = result?.answers?.find(a => a.questionId === question._id)
      
      // If has manualScore, use it
      if (answerData && typeof answerData.selectedAnswer === 'object' && answerData.selectedAnswer.manualScore !== undefined) {
        return answerData.selectedAnswer.manualScore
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
      // For 1A and FORM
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
        <div className="mb-6 flex items-center gap-4">
          <button
            onClick={() => router.push('/test-history')}
            className="flex items-center gap-2 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition"
          >
            <MdArrowBack size={20} />
            Quay lại
          </button>
          
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-800">Chi tiết kết quả bài kiểm tra</h1>
            <p className="text-gray-600">{result.studentName}</p>
          </div>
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
                  {canShowScore ? result.score.toFixed(1) : 'Chưa chấm'}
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
                    <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg ${
                      isEssayQuestion ? 'bg-purple-600' : 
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
                          {/* Score Display - Không làm tròn */}
                          <div className={`px-3 py-1 rounded-lg font-bold text-sm ${
                            questionScore === null ? 'bg-gray-100 text-gray-600' :
                            questionScore === maxScore ? 'bg-green-100 text-green-700' :
                            questionScore > 0 ? 'bg-yellow-100 text-yellow-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                            {questionScore === null ? 'Chưa chấm' : `${questionScore.toFixed(2)}/${maxScore.toFixed(2)}`}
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
                        
                        return (
                          <div
                            key={ansIndex}
                            className={`px-4 py-3 rounded-lg border-2 transition-colors ${
                              isCorrectAnswer
                                ? 'bg-green-50 border-green-300 text-green-900'
                                : isUserAnswer && !isCorrectAnswer
                                ? 'bg-red-50 border-red-300 text-red-900'
                                : 'bg-gray-50 border-gray-200 text-gray-700'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span className="font-bold flex-shrink-0 text-lg">
                                {String.fromCharCode(65 + ansIndex)}.
                              </span>
                              <div className="flex-1">
                                {renderContentWithImages(answer, (src, alt) => setImageModal({ src, alt }))}
                              </div>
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
                        
                        return (
                          <div
                            key={ansIndex}
                            className={`px-4 py-3 rounded-lg border-2 transition-colors ${
                              isCorrectAnswer
                                ? 'bg-green-50 border-green-300 text-green-900'
                                : isUserAnswer && !isCorrectAnswer
                                ? 'bg-red-50 border-red-300 text-red-900'
                                : 'bg-gray-50 border-gray-200 text-gray-700'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span className="font-bold flex-shrink-0 text-lg">
                                {String.fromCharCode(65 + ansIndex)}.
                              </span>
                              <div className="flex-1">
                                {renderContentWithImages(answer, (src, alt) => setImageModal({ src, alt }))}
                              </div>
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
                        className={`px-2 sm:px-3 py-1.5 sm:py-2 text-sm rounded-lg transition ${
                          currentPage === page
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
