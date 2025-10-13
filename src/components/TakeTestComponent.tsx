import React, { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'

interface TakeTestProps {
  testId: string
  sessionData: any
}

interface Question {
  question: string
  answers: string[]
  correctAnswer: string
  type: string
}

export default function TakeTestComponent({ testId, sessionData }: TakeTestProps) {
  const router = useRouter()
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [selectedAnswers, setSelectedAnswers] = useState<{[key: number]: string}>({})
  const [timeRemaining, setTimeRemaining] = useState(sessionData.remainingTime || 0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false)
  
  const questions: Question[] = sessionData.shuffledQuestions || []
  const currentQuestion = questions[currentQuestionIndex]
  const totalQuestions = questions.length

  // 🔄 Khôi phục câu trả lời đã chọn từ session
  useEffect(() => {
    if (sessionData.selectedAnswers && Object.keys(sessionData.selectedAnswers).length > 0) {
      console.log('🔄 Restoring selected answers:', sessionData.selectedAnswers)
      setSelectedAnswers(sessionData.selectedAnswers)
    }
  }, [sessionData.selectedAnswers])

  // Debug sessionData structure
  console.log('🔍 TakeTestComponent sessionData:', {
    hasShuffledQuestions: !!sessionData.shuffledQuestions,
    questionsCount: questions.length,
    hasAnswerOrders: !!sessionData.answerOrders,
    answerOrdersLength: sessionData.answerOrders?.length,
    hasSelectedAnswers: !!sessionData.selectedAnswers,
    selectedAnswersCount: Object.keys(sessionData.selectedAnswers || {}).length,
    currentQuestionIndex,
    currentQuestion: currentQuestion ? {
      hasAnswers: !!currentQuestion.answers,
      answersCount: currentQuestion.answers?.length
    } : null
  })

  // ⏰ Timer countdown
  useEffect(() => {
    if (timeRemaining <= 0) return

    const timer = setInterval(() => {
      setTimeRemaining((prev: number) => {
        const newTime = prev - 1
        if (newTime <= 0) {
          handleAutoSubmit()
          return 0
        }
        return newTime
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [timeRemaining])

  // 💾 Real-time answer saving
  const saveAnswerToServer = useCallback(async (questionIndex: number, answer: string) => {
    try {
      setSaveError(null)
      const response = await fetch('/api/test-session/save-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionData.sessionId,
          studentId: sessionData.studentId,
          testId: testId,
          questionIndex: questionIndex,
          selectedAnswer: answer,
          timestamp: new Date().toISOString()
        })
      })

      const result = await response.json()
      
      if (result.success) {
        setLastSaved(new Date())
        console.log('✅ Answer saved:', { questionIndex, answer })
      } else {
        throw new Error(result.message || 'Lỗi lưu đáp án')
      }
    } catch (error) {
      console.error('Save error:', error)
      setSaveError(error instanceof Error ? error.message : 'Lỗi khi lưu đáp án')
      
      // Retry sau 2 giây
      setTimeout(() => {
        saveAnswerToServer(questionIndex, answer)
      }, 2000)
    }
  }, [sessionData, testId])

  // 📝 Handle answer selection
  const handleAnswerSelect = useCallback((answerIndex: string) => {
    // Cập nhật local state
    setSelectedAnswers(prev => ({
      ...prev,
      [currentQuestionIndex]: answerIndex
    }))

    // Lưu real-time lên server
    saveAnswerToServer(currentQuestionIndex, answerIndex)
  }, [currentQuestionIndex, saveAnswerToServer])

  // 🔄 Navigation between questions
  const goToQuestion = (index: number) => {
    if (index >= 0 && index < totalQuestions) {
      setCurrentQuestionIndex(index)
    }
  }

  // ⏰ Auto submit when time expires
  const handleAutoSubmit = useCallback(async () => {
    if (isSubmitting) return

    console.log('⏰ Time expired - Auto submitting...')
    setIsSubmitting(true)

    try {
      const response = await fetch('/api/auto-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionData.sessionId,
          studentId: sessionData.studentId,
          testId: testId,
          reason: 'TIME_EXPIRED'
        })
      })

      const result = await response.json()
      
      if (result.success) {
        alert('⏰ Hết thời gian! Bài làm đã được nộp tự động.')
        router.push(`/test-result/${result.resultId || 'auto'}`)
      } else {
        throw new Error(result.message || 'Lỗi tự động nộp bài')
      }
    } catch (error) {
      console.error('Auto submit error:', error)
      alert('Lỗi khi tự động nộp bài. Vui lòng liên hệ giám thị.')
    }
  }, [isSubmitting, sessionData, testId, router])

  // 📤 Manual submit
  const handleManualSubmit = useCallback(async () => {
    if (isSubmitting) return

    setIsSubmitting(true)
    setShowSubmitConfirm(false)

    try {
      const response = await fetch('/api/test-session/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionData.sessionId,
          studentId: sessionData.studentId,
          testId: testId,
          finalAnswers: selectedAnswers,
          submissionType: 'manual'
        })
      })

      const result = await response.json()
      
      if (result.success) {
        alert(`✅ Nộp bài thành công!\nĐiểm: ${result.result.score}/10\nSố câu đúng: ${result.result.correctAnswers}/${result.result.totalQuestions}`)
        router.push(`/test-result/${result.result.attemptId}`)
      } else {
        throw new Error(result.message || 'Lỗi khi nộp bài')
      }
    } catch (error) {
      console.error('Submit error:', error)
      alert('Lỗi khi nộp bài. Vui lòng thử lại.')
      setIsSubmitting(false)
    }
  }, [isSubmitting, selectedAnswers, sessionData, testId, router])

  // 🎨 Format time display
  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  // 📊 Progress calculation
  const answeredCount = Object.keys(selectedAnswers).length
  const progressPercent = Math.round((answeredCount / totalQuestions) * 100)

  if (!currentQuestion) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 text-red-500 text-6xl">⚠️</div>
          <h2 className="text-xl font-semibold mb-2">Không tìm thấy câu hỏi</h2>
          <p className="text-gray-600">Vui lòng liên hệ giám thị để được hỗ trợ.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto p-4">
      {/* Header với thông tin timer và progress */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-gray-800">{sessionData.testTitle}</h1>
          <span className="px-2 py-1 text-sm border rounded">
            Câu {currentQuestionIndex + 1}/{totalQuestions}
          </span>
        </div>
        
        <div className="flex items-center gap-4">
          {/* Progress */}
          <div className="text-sm text-gray-600">
            <span className="font-medium">{answeredCount}/{totalQuestions}</span> câu đã làm 
            <span className="ml-2">({progressPercent}%)</span>
          </div>
          
          {/* Timer */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${
            timeRemaining > 300 ? 'bg-green-100 text-green-700' : 
            timeRemaining > 60 ? 'bg-yellow-100 text-yellow-700' : 
            'bg-red-100 text-red-700'
          }`}>
            <span>⏰</span>
            <span className="font-mono font-bold">{formatTime(timeRemaining)}</span>
          </div>
        </div>
      </div>

      {/* Save status */}
      {lastSaved && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center gap-2 text-green-700">
            <span>✅</span>
            <span>Đã lưu lúc {lastSaved.toLocaleTimeString('vi-VN')}</span>
          </div>
        </div>
      )}

      {saveError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center gap-2 text-red-700">
            <span>⚠️</span>
            <span>Lỗi lưu đáp án: {saveError}. Hệ thống đang thử lại...</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Question navigation sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-white border rounded-lg">
            <div className="p-4 border-b">
              <h3 className="text-sm font-medium">Danh sách câu hỏi</h3>
            </div>
            <div className="p-4">
              <div className="grid grid-cols-5 lg:grid-cols-3 gap-2">
                {questions.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => goToQuestion(index)}
                    className={`w-8 h-8 rounded text-sm font-medium transition-colors ${
                      index === currentQuestionIndex
                        ? 'bg-blue-600 text-white'
                        : selectedAnswers[index]
                        ? 'bg-green-100 text-green-700 border border-green-300'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
              
              <div className="mt-4 space-y-2 text-xs text-gray-600">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-blue-600 rounded"></div>
                  <span>Câu hiện tại</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-green-100 border border-green-300 rounded"></div>
                  <span>Đã làm</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-gray-100 rounded"></div>
                  <span>Chưa làm</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main question area */}
        <div className="lg:col-span-3">
          <div className="bg-white border rounded-lg">
            <div className="p-4 border-b">
              <h3 className="text-lg font-medium">
                Câu {currentQuestionIndex + 1}: {currentQuestion.question}
              </h3>
            </div>
            <div className="p-4">
              <div className="space-y-3">
                {(sessionData.answerOrders?.[currentQuestionIndex] || 
                  currentQuestion.answers?.map((_: any, idx: number) => idx) || []
                ).map((answerIndex: number) => (
                  <label
                    key={answerIndex}
                    className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-colors hover:bg-gray-50 ${
                      selectedAnswers[currentQuestionIndex] === answerIndex.toString()
                        ? 'bg-blue-50 border-blue-300'
                        : 'border-gray-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`question-${currentQuestionIndex}`}
                      value={answerIndex}
                      checked={selectedAnswers[currentQuestionIndex] === answerIndex.toString()}
                      onChange={() => handleAnswerSelect(answerIndex.toString())}
                      className="mt-1"
                    />
                    <span className="flex-1 text-gray-800">
                      {String.fromCharCode(65 + answerIndex)}. {currentQuestion.answers[answerIndex]}
                    </span>
                  </label>
                ))}
              </div>

              {/* Navigation buttons */}
              <div className="flex justify-between items-center mt-6 pt-4 border-t">
                <button
                  onClick={() => goToQuestion(currentQuestionIndex - 1)}
                  disabled={currentQuestionIndex === 0}
                  className={`px-4 py-2 rounded border ${
                    currentQuestionIndex === 0
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  Câu trước
                </button>

                <div className="flex gap-2">
                  {currentQuestionIndex < totalQuestions - 1 ? (
                    <button
                      onClick={() => goToQuestion(currentQuestionIndex + 1)}
                      className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                      Câu tiếp theo
                    </button>
                  ) : (
                    <button
                      onClick={() => setShowSubmitConfirm(true)}
                      disabled={isSubmitting}
                      className={`px-4 py-2 rounded flex items-center gap-2 ${
                        isSubmitting
                          ? 'bg-gray-400 text-white cursor-not-allowed'
                          : 'bg-green-600 text-white hover:bg-green-700'
                      }`}
                    >
                      <span>📤</span>
                      Nộp bài
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Submit confirmation modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-full max-w-md mx-4">
            <div className="p-4 border-b">
              <h3 className="text-lg font-medium">Xác nhận nộp bài</h3>
            </div>
            <div className="p-4">
              <p className="text-gray-600 mb-4">
                Bạn đã làm <strong>{answeredCount}/{totalQuestions}</strong> câu hỏi.
                Còn lại <strong>{totalQuestions - answeredCount}</strong> câu chưa làm.
              </p>
              <p className="text-gray-600 mb-6">
                Bạn có chắc chắn muốn nộp bài không?
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowSubmitConfirm(false)}
                  disabled={isSubmitting}
                  className={`flex-1 px-4 py-2 border border-gray-300 rounded ${
                    isSubmitting
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  Hủy
                </button>
                <button
                  onClick={handleManualSubmit}
                  disabled={isSubmitting}
                  className={`flex-1 px-4 py-2 rounded ${
                    isSubmitting
                      ? 'bg-gray-400 text-white cursor-not-allowed'
                      : 'bg-green-600 text-white hover:bg-green-700'
                  }`}
                >
                  {isSubmitting ? 'Đang nộp...' : 'Nộp bài'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}