// Example: Cách integrate SessionManager vào component làm bài
// src/app/components/test/TestTaking.tsx

'use client'

import React, { useState, useEffect, useRef } from 'react'
import SessionManager, { useSessionManager } from '@/lib/sessionManager'

interface TestTakingProps {
  testId: string
  studentId: string
  questions: any[]
  duration: number // minutes
}

export default function TestTaking({ testId, studentId, questions, duration }: TestTakingProps) {
  const sessionManager = useSessionManager()
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, any>>({})
  const [remainingTime, setRemainingTime] = useState(duration * 60) // seconds
  const [violations, setViolations] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [shuffledQuestions, setShuffledQuestions] = useState<any[]>([])
  const sessionIdRef = useRef<string>(`session_${Date.now()}_${Math.random()}`)

  // 🔄 Initialize hoặc restore session với shuffled questions
  useEffect(() => {
    const initSession = async () => {
      console.log('🔍 Initializing test session...')
      
      try {
        // Call API để start test hoặc restore session
        const response = await fetch(`/api/test/${testId}/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ studentId })
        })

        const result = await response.json()
        
        if (!result.success) {
          throw new Error(result.error || 'Failed to start test')
        }

        const session = result.session
        sessionIdRef.current = session.sessionId

        if (result.action === 'RESTORE') {
          // Khôi phục session với shuffled questions y nguyên
          console.log('📱 Restoring session with original shuffled questions:', {
            questionsCount: session.shuffledQuestions?.length,
            questionSeed: session.questionSeed,
            answerSeed: session.answerShuffleSeed,
            currentQuestion: session.currentQuestionIndex + 1
          })
          
          setCurrentQuestionIndex(session.currentQuestionIndex || 0)
          setSelectedAnswers(session.selectedAnswers || {})
          setRemainingTime(session.remainingTime || duration * 60)
          setViolations(session.violations || [])
          
          // Set shuffled questions từ session
          setShuffledQuestions(session.shuffledQuestions || [])
          
          alert('Phiên làm bài trước đó đã được khôi phục với thứ tự câu hỏi y nguyên!')
          
        } else if (result.action === 'NEW') {
          // Session mới với shuffled questions
          console.log('🆕 New session created with shuffled questions:', {
            questionsCount: session.shuffledQuestions?.length,
            questionSeed: session.questionSeed,
            answerSeed: session.answerShuffleSeed
          })
          
          setCurrentQuestionIndex(0)
          setSelectedAnswers({})
          setRemainingTime(session.remainingTime || duration * 60)
          setViolations([])
          
          // Set shuffled questions cho session mới
          setShuffledQuestions(session.shuffledQuestions || [])
          
          console.log(`🎲 Bài test đã được tạo với ${session.shuffledQuestions?.length} câu hỏi xáo trộn`)
        }
        
        // Bắt đầu immediate save mode
        startImmediateSave()
        
      } catch (error) {
        console.error('Failed to initialize session:', error)
        alert('Không thể khởi tạo bài test. Vui lòng thử lại.')
      }
      
      setIsLoading(false)
    }

    initSession()
  }, [])

  // 💾 Start immediate save mode - lưu ngay khi có thay đổi
  const startImmediateSave = () => {
    // Session data đã được tạo từ API, chỉ cần start immediate mode
    console.log('⚡ Immediate save mode activated for existing session')
    
    // SessionManager sẽ lưu immediate trên mỗi update
    sessionManager.startImmediateSave({
      studentId,
      testId,
      sessionId: sessionIdRef.current,
      originalQuestionPool: [],
      selectedQuestionIds: [],
      shuffledQuestions,
      questionSeed: '',
      answerShuffleSeed: '',
      totalQuestionsInBank: 0,
      questionsPerTest: shuffledQuestions.length,
      currentQuestionIndex,
      remainingTime,
      startTime: new Date().toISOString(),
      selectedAnswers,
      violations,
      status: 'ACTIVE' as const,
      deviceFingerprint: navigator.userAgent
    })
  }

  // 🔄 Update session immediately khi có thay đổi
  useEffect(() => {
    if (!isLoading) {
      sessionManager.updateSessionImmediate({
        currentQuestionIndex,
        selectedAnswers,
        remainingTime,
        violations
      })
    }
  }, [currentQuestionIndex, selectedAnswers, remainingTime, violations])

  // ⏰ Timer countdown
  useEffect(() => {
    if (remainingTime <= 0) {
      handleSubmitTest()
      return
    }

    const timer = setInterval(() => {
      setRemainingTime(prev => {
        const newTime = prev - 1
        if (newTime <= 0) {
          handleSubmitTest()
          return 0
        }
        return newTime
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [remainingTime])

  // 🚨 Handle violations - lưu ngay lập tức
  const handleViolation = async (type: string, details?: string) => {
    const violation = {
      type,
      timestamp: new Date(),
      details
    }
    
    const newViolations = [...violations, violation]
    setViolations(newViolations)
    
    // Immediate save on violation
    console.log('🚨 Violation detected - immediate save triggered:', type)
    await sessionManager.updateSessionImmediate({
      violations: newViolations
    })
  }

  // 📝 Handle answer selection - lưu ngay lập tức
  const handleAnswerSelect = async (questionIndex: number, answer: any) => {
    const newSelectedAnswers = {
      ...selectedAnswers,
      [questionIndex]: answer
    }
    
    // Update state
    setSelectedAnswers(newSelectedAnswers)
    
    // Immediate save to database
    console.log('⚡ Answer selected - immediate save triggered')
    await sessionManager.updateSessionImmediate({
      selectedAnswers: newSelectedAnswers
    })
  }

  // ➡️ Next question - lưu ngay lập tức
  const handleNextQuestion = async () => {
    if (currentQuestionIndex < questions.length - 1) {
      const newIndex = currentQuestionIndex + 1
      setCurrentQuestionIndex(newIndex)
      
      // Immediate save current progress
      console.log('⚡ Next question - immediate save triggered')
      await sessionManager.updateSessionImmediate({
        currentQuestionIndex: newIndex
      })
    }
  }

  // ⬅️ Previous question - lưu ngay lập tức
  const handlePrevQuestion = async () => {
    if (currentQuestionIndex > 0) {
      const newIndex = currentQuestionIndex - 1
      setCurrentQuestionIndex(newIndex)
      
      // Immediate save current progress
      console.log('⚡ Previous question - immediate save triggered')
      await sessionManager.updateSessionImmediate({
        currentQuestionIndex: newIndex
      })
    }
  }

  // ✅ Submit test
  const handleSubmitTest = async () => {
    try {
      // Final save
      await sessionManager.emergencySave()
      
      // Submit answers to grading API
      const response = await fetch('/api/submit-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId,
          studentId,
          answers: selectedAnswers,
          violations,
          completedAt: new Date().toISOString()
        })
      })

      if (response.ok) {
        // Cleanup session after successful submission
        await sessionManager.cleanupSession(studentId, testId)
        
        // Redirect to results
        window.location.href = `/test-result/${testId}`
      }
    } catch (error) {
      console.error('Submit error:', error)
      alert('Lỗi khi nộp bài. Dữ liệu đã được lưu, vui lòng thử lại.')
    }
  }

  // 🚨 Emergency save on page unload
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if ((window as Window & { __skipBeforeUnload?: boolean }).__skipBeforeUnload) return
      sessionManager.emergencySave()
      e.preventDefault()
      e.returnValue = 'Bài làm sẽ được lưu tự động. Bạn có chắc muốn rời khỏi?'
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleViolation('TAB_SWITCH', 'Student switched tab/window')
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F5' || (e.ctrlKey && e.key === 'r')) {
        handleViolation('F5_REFRESH', 'Student pressed F5/Ctrl+R')
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  if (isLoading) {
    return <div className="flex justify-center items-center h-64">
      <div className="text-lg">Đang tải phiên làm bài...</div>
    </div>
  }

  const currentQuestion = shuffledQuestions[currentQuestionIndex]
  const progress = ((currentQuestionIndex + 1) / shuffledQuestions.length) * 100

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header với timer và progress */}
      <div className="flex justify-between items-center mb-6 p-4 bg-blue-50 rounded-lg">
        <div>
          <h1 className="text-xl font-bold">Bài kiểm tra</h1>
          <p className="text-sm text-gray-600">
            Câu {currentQuestionIndex + 1} / {shuffledQuestions.length}
          </p>
        </div>
        <div className="text-right">
          <div className="text-lg font-mono text-red-600">
            {Math.floor(remainingTime / 60)}:{(remainingTime % 60).toString().padStart(2, '0')}
          </div>
          <div className="text-sm text-gray-600">Thời gian còn lại</div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-6">
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Question */}
      {currentQuestion && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">
            {currentQuestion.questionText}
          </h2>

          {/* Question Image */}
          {currentQuestion.questionImage && (
            <div className="mb-4">
              <img 
                src={currentQuestion.questionImage} 
                alt="Question Image"
                className="max-w-full h-auto rounded border"
              />
            </div>
          )}

          {/* Shuffled Answers */}
          <div className="space-y-3">
            {currentQuestion.shuffledAnswers?.map((answer: any, index: number) => {
              const isSelected = selectedAnswers[currentQuestionIndex] === answer.text
              const letter = String.fromCharCode(65 + index)
              
              return (
                <label 
                  key={index}
                  className={`flex items-center space-x-3 p-3 rounded border cursor-pointer transition-all ${
                    isSelected ? 'bg-blue-50 border-blue-300' : 'hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="radio"
                    name={`question-${currentQuestionIndex}`}
                    checked={isSelected}
                    onChange={() => handleAnswerSelect(currentQuestionIndex, answer.text)}
                    className="text-blue-600"
                  />
                  <span className="font-medium">{letter}.</span>
                  <div className="flex-1">
                    {answer.image ? (
                      <div className="flex items-center space-x-2">
                        <span>{answer.text}</span>
                        <img 
                          src={answer.image} 
                          alt="Answer Image"
                          className="max-w-20 h-auto rounded border"
                        />
                      </div>
                    ) : (
                      <span>{answer.text}</span>
                    )}
                  </div>
                </label>
              )
            })}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex justify-between">
        <button
          onClick={handlePrevQuestion}
          disabled={currentQuestionIndex === 0}
          className="px-6 py-2 bg-gray-500 text-white rounded disabled:opacity-50"
        >
          Câu trước
        </button>
        
        <div className="space-x-4">
          {currentQuestionIndex === shuffledQuestions.length - 1 ? (
            <button
              onClick={handleSubmitTest}
              className="px-6 py-2 bg-green-600 text-white rounded hover:bg-green-700"
            >
              Nộp bài
            </button>
          ) : (
            <button
              onClick={handleNextQuestion}
              disabled={currentQuestionIndex >= shuffledQuestions.length - 1}
              className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              Câu tiếp
            </button>
          )}
        </div>
      </div>

      {/* Debug info (remove in production) */}
      {process.env.NODE_ENV === 'development' && (
        <div className="mt-8 p-4 bg-gray-100 rounded text-xs">
          <p>Violations: {violations.length}</p>
          <p>Session ID: {sessionIdRef.current}</p>
          <p>Selected: {Object.keys(selectedAnswers).length}/{shuffledQuestions.length}</p>
          <p>Shuffled Questions: {shuffledQuestions.length}</p>
          <p>Current Question ID: {currentQuestion?.originalId}</p>
        </div>
      )}
    </div>
  )
}
