'use client'

import React, { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from '../../../contexts/authContext'
import { MdArrowBack, MdCheckCircle, MdCancel, MdAccessTime, MdScore, MdWarning } from 'react-icons/md'

// 🖼️ Utility function to render content with GridFS images
const renderContentWithImages = (content: string | any) => {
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
          className="inline-block max-w-full sm:max-w-xs h-auto rounded border shadow-sm my-1 mr-2"
          style={{ maxHeight: '120px' }}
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
    selectedAnswer: string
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
          
          <div>
            <h1 className="text-2xl font-bold text-gray-800">{result.testTitle}</h1>
            <p className="text-gray-600">Chi tiết kết quả bài kiểm tra</p>
          </div>
        </div>

        {/* Summary Card */}
        <div className="bg-white rounded-4xl shadow-md border border-gray-200 p-6 mb-6">
          {hasEssayQuestions && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-blue-700 text-sm font-medium">
                📝 Bài kiểm tra có câu tự luận - Điểm số sẽ được công bố sau khi giáo viên chấm bài
              </p>
            </div>
          )}
          
          <div className={`grid gap-6 ${hasEssayQuestions ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-2 md:grid-cols-4'}`}>
            {!hasEssayQuestions && (
              <div className="text-center">
                <div className="flex items-center justify-center mb-2">
                  <MdScore className="text-blue-600" size={24} />
                </div>
                <p className="text-sm text-gray-500">Điểm số</p>
                <p className="text-2xl font-bold text-gray-800">{result.score.toFixed(1)}/10</p>
              </div>
            )}
            
            {!hasEssayQuestions && (
              <div className="text-center">
                <div className="flex items-center justify-center mb-2">
                  <MdCheckCircle className="text-green-600" size={24} />
                </div>
                <p className="text-sm text-gray-500">Câu đúng</p>
                <p className="text-2xl font-bold text-gray-800">{Math.ceil(result.correctAnswers)}/{result.questions.length}</p>
                <p className="text-xs text-gray-400">({result.questions.length}/{result.totalQuestions} câu đã làm)</p>
              </div>
            )}
            
            {hasEssayQuestions && (
              <div className="text-center">
                <div className="flex items-center justify-center mb-2">
                  <MdCheckCircle className="text-gray-400" size={24} />
                </div>
                <p className="text-sm text-gray-500">Số câu đã làm</p>
                <p className="text-2xl font-bold text-gray-800">{result.questions.length}/{result.totalQuestions}</p>
                <p className="text-xs text-gray-400">Chờ giáo viên chấm bài</p>
              </div>
            )}
            
            <div className="text-center">
              <div className="flex items-center justify-center mb-2">
                <MdAccessTime className="text-orange-600" size={24} />
              </div>
              <p className="text-sm text-gray-500">Thời gian</p>
              <p className="text-2xl font-bold text-gray-800">{formatDuration(result.timeTaken)}</p>
            </div>
            
            <div className="text-center">
              <div className="flex items-center justify-center mb-2">
                <MdWarning className="text-red-600" size={24} />
              </div>
              <p className="text-sm text-gray-500">Cảnh báo</p>
              <p className="text-2xl font-bold text-gray-800">{result.warningCount}</p>
            </div>
          </div>
          
          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
              <div>
                <span className="font-medium">Thời gian bắt đầu:</span>
                <div>{formatDate(result.startTime)}</div>
              </div>
              <div>
                <span className="font-medium">Thời gian kết thúc:</span>
                <div>{formatDate(result.endTime)}</div>
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <div>
                    <span className="font-medium">Lần làm thứ:</span>
                    <div>{result.attemptNumber}</div>
                  </div>
                  <button
                    onClick={() => router.push(`/take-test/${result.testId}`)}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium shadow-md"
                  >
                    Làm lại lần
                    {result.maxAttempts > 0 && (
                      <span className="bg-blue-500 px-2 py-1 rounded">
                        {result.attemptCount}/{result.maxAttempts}
                      </span>
                    )}
                    {result.maxAttempts === -1 && (
                      <span className="bg-blue-500 px-2 py-1 rounded">
                        ∞
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Questions Review */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-gray-800">Chi tiết từng câu hỏi</h2>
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
              
              return (
                <div key={question._id} className="bg-white rounded-4xl shadow-md border border-gray-200 p-6">
                  <div className="flex items-start gap-4">
                    <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white font-medium ${
                      isEssayQuestion ? 'bg-purple-600' : 
                      hasEssayQuestions ? 'bg-gray-400' : 
                      answerStatus.isCorrect ? 'bg-green-600' : 'bg-red-600'
                    }`}>
                      {index + 1}
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="font-medium text-gray-800 flex-1">
                          {renderContentWithImages(question.questionText || question.question)}
                        </div>
                        {isEssayQuestion && (
                          <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded font-medium">
                            Câu tự luận
                          </span>
                        )}
                      </div>
                      
                      {isEssayQuestion ? (
                        /* Hiển thị cho câu tự luận */
                        <div className="space-y-3">
                          <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                            <p className="text-purple-700 text-sm font-medium mb-2">📝 Câu trả lời tự luận của bạn:</p>
                            <div className="bg-white p-3 rounded border min-h-[80px]">
                              <div className="text-gray-700">
                                {renderContentWithImages(userAnswer?.selectedAnswer)}
                              </div>
                            </div>
                          </div>
                          <div className="text-sm text-gray-600 bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                            ⏳ Câu tự luận đang chờ giáo viên chấm điểm
                          </div>
                        </div>
                      ) : (
                        /* Hiển thị cho câu trắc nghiệm */
                        <div className="space-y-2">
                        {!userAnswer ? (
                          /* Chưa trả lời */
                          <div className="p-4 bg-yellow-50 border-2 border-yellow-300 rounded-lg">
                            <p className="text-yellow-700 font-medium">⚠️ Bạn chưa trả lời câu này</p>
                          </div>
                        ) : hasEssayQuestions ? (
                          /* Khi có câu tự luận - chỉ hiển thị đáp án đã chọn */
                          <div className="space-y-2">
                            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                              <p className="text-blue-700 text-sm font-medium mb-2">📝 Đáp án bạn đã chọn:</p>
                              <div className="bg-white p-3 rounded border">
                                <div className="text-gray-700">
                                  {renderContentWithImages(userAnswer?.selectedAnswer)}
                                </div>
                              </div>
                            </div>
                            <div className="text-sm text-gray-600 bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                              ℹ️ Đáp án đúng sẽ được công bố sau khi tất cả bài tự luận được chấm
                            </div>
                          </div>
                        ) : (
                          /* Khi không có câu tự luận - hiển thị đầy đủ đáp án */
                          (question.answers || question.answer || []).map((answer, ansIndex) => {
                            // Handle both 1A (string) and 2A (array) question types
                            const userSelectedAnswer = userAnswer?.selectedAnswer
                            const isUserAnswer = Array.isArray(userSelectedAnswer)
                              ? userSelectedAnswer.includes(answer) // 2A: check if answer is in array
                              : userSelectedAnswer === answer // 1A: direct comparison
                            
                            // For correctAnswer, handle both array and string
                            const correctAnswerValue = answerStatus.correctAnswer
                            const isCorrectAnswer = Array.isArray(correctAnswerValue)
                              ? correctAnswerValue.includes(answer) // 2A: check if answer is in correct array
                              : answer === correctAnswerValue // 1A: direct comparison
                            
                            return (
                              <div
                                key={ansIndex}
                                className={`px-3 py-2.5 rounded-lg border-2 transition-colors ${
                                  isCorrectAnswer
                                    ? 'bg-green-50 border-green-200 text-green-800'
                                    : isUserAnswer && !isCorrectAnswer
                                    ? 'bg-red-50 border-red-200 text-red-800'
                                    : 'bg-gray-50 border-gray-200 text-gray-700'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-2 flex-1 min-w-0">
                                    <span className="font-medium flex-shrink-0">
                                      {String.fromCharCode(65 + ansIndex)}.
                                    </span>
                                    <div className="flex-1">{renderContentWithImages(answer)}</div>
                                  </div>
                                  
                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    {isCorrectAnswer && (
                                      <MdCheckCircle className="text-green-600" size={20} />
                                    )}
                                    {isUserAnswer && !isCorrectAnswer && (
                                      <MdCancel className="text-red-600" size={20} />
                                    )}
                                    {isUserAnswer && (
                                      <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded whitespace-nowrap">
                                        Bạn chọn
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )
                          })
                        )}
                        </div>
                      )}
                    </div>
                  </div>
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
