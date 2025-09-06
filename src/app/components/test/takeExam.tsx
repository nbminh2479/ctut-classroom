'use client'

import React, { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import { MdTimer, MdSave, MdSend, MdWarning, MdCheck } from 'react-icons/md'
import type { TestConfig, Question, TestAttempt } from '../../types'

interface Props {
  testConfig: TestConfig
  questions: Question[]
  studentId: string
  onSubmit: (attempt: TestAttempt) => void
  existingAttempt?: TestAttempt
}

export default function TakeExam({ testConfig, questions, studentId, onSubmit, existingAttempt }: Props) {
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [timeLeft, setTimeLeft] = useState(testConfig.duration * 60) // Convert minutes to seconds
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false)
  const [autoSaveStatus, setAutoSaveStatus] = useState<'saving' | 'saved' | 'error'>('saved')
  const startTimeRef = useRef(new Date())

  // Shuffle questions if configured
  const [shuffledQuestions, setShuffledQuestions] = useState<Question[]>([])

  useEffect(() => {
    if (testConfig.randomizeQuestions) {
      const shuffled = [...questions].sort(() => Math.random() - 0.5)
      setShuffledQuestions(shuffled)
    } else {
      setShuffledQuestions(questions)
    }
  }, [questions, testConfig.randomizeQuestions])

  // Load existing attempt if available
  useEffect(() => {
    if (existingAttempt) {
      const answerMap: Record<string, string> = {}
      existingAttempt.answers.forEach(answer => {
        answerMap[answer.questionId] = answer.selectedAnswer
      })
      setAnswers(answerMap)
      
      // Calculate remaining time
      const elapsed = new Date().getTime() - existingAttempt.startTime.getTime()
      const remaining = Math.max(0, (testConfig.duration * 60 * 1000) - elapsed)
      setTimeLeft(Math.floor(remaining / 1000))
      
      startTimeRef.current = existingAttempt.startTime
    }
  }, [existingAttempt, testConfig.duration])

  // Timer countdown
  useEffect(() => {
    if (timeLeft <= 0 || isSubmitted) return

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          handleAutoSubmit()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [timeLeft, isSubmitted])

  // Auto-save every 30 seconds
  useEffect(() => {
    if (isSubmitted) return

    const autoSave = setInterval(() => {
      handleAutoSave()
    }, 30000)

    return () => clearInterval(autoSave)
  }, [answers, isSubmitted])

  const handleAutoSave = async () => {
    setAutoSaveStatus('saving')
    try {
      // In reality, this would save to the server
      await new Promise(resolve => setTimeout(resolve, 500)) // Simulate API call
      setAutoSaveStatus('saved')
    } catch {
      setAutoSaveStatus('error')
    }
  }

  const handleAnswerChange = (questionId: string, answer: string) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }))
  }

  const handleAutoSubmit = () => {
    submitExam(true)
  }

  const handleManualSubmit = () => {
    setShowConfirmSubmit(true)
  }

  const submitExam = (isAutoSubmit = false) => {
    setIsSubmitted(true)
    setShowConfirmSubmit(false)

    const attempt: TestAttempt = {
      id: Date.now().toString(),
      testId: testConfig.id!,
      studentId,
      studentName: studentId, // TODO: Replace with actual student name
      answers: shuffledQuestions.map(q => ({
        questionId: q.id!,
        selectedAnswer: answers[q.id!] || ''
      })),
      score: calculateScore(),
      startTime: startTimeRef.current,
      endTime: new Date(),
      status: isAutoSubmit ? 'time-up' : 'completed',
      attemptNumber: (existingAttempt?.attemptNumber || 0) + 1,
      isSubmitted: true
    }

    onSubmit(attempt)
  }

  const calculateScore = () => {
    let correctAnswers = 0
    shuffledQuestions.forEach(question => {
      const studentAnswer = answers[question.id!]
      // Assuming the first answer in the array is the correct one
      // In a real app, you'd have a separate correct answer field
      if (studentAnswer === 'A' && question.answer[0]) { // Simplified logic
        correctAnswers++
      }
    })
    return Math.round((correctAnswers / shuffledQuestions.length) * 100)
  }

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const getAnsweredCount = () => {
    return Object.keys(answers).filter(key => answers[key]).length
  }

  const getQuestionStatus = (questionIndex: number) => {
    const question = shuffledQuestions[questionIndex]
    if (!question?.id) return 'unanswered'
    return answers[question.id] ? 'answered' : 'unanswered'
  }

  if (isSubmitted) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-lg p-8 text-center">
        <div className="mb-6">
          <MdCheck className="mx-auto text-green-600" size={64} />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-4">
          Bài kiểm tra đã được nộp thành công!
        </h2>
        <p className="text-gray-600 mb-6">
          Cảm ơn bạn đã hoàn thành bài kiểm tra. Kết quả sẽ được thông báo sớm nhất có thể.
        </p>
        {testConfig.showResults && (
          <div className="bg-blue-50 rounded-lg p-4 mb-6">
            <p className="text-lg font-semibold text-blue-800">
              Điểm số của bạn: {calculateScore()}/100
            </p>
          </div>
        )}
        <div className="text-sm text-gray-500">
          Thời gian nộp bài: {new Date().toLocaleString('vi-VN')}
        </div>
      </div>
    )
  }

  if (shuffledQuestions.length === 0) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-lg p-8 text-center">
        <div className="text-gray-500">Đang tải câu hỏi...</div>
      </div>
    )
  }

  const currentQ = shuffledQuestions[currentQuestion]

  return (
    <div className="max-w-6xl mx-auto bg-white rounded-xl shadow-lg p-6">
      {/* Header with timer and progress */}
      <div className="flex items-center justify-between mb-6 p-4 bg-gray-50 rounded-lg">
        <div>
          <h1 className="text-xl font-bold text-gray-800">{testConfig.title}</h1>
          <p className="text-sm text-gray-600">
            Câu {currentQuestion + 1} / {shuffledQuestions.length} 
            <span className="ml-4">
              Đã trả lời: {getAnsweredCount()}/{shuffledQuestions.length}
            </span>
          </p>
        </div>
        
        <div className="flex items-center gap-4">
          {/* Auto-save status */}
          <div className="flex items-center gap-2 text-sm">
            {autoSaveStatus === 'saving' && (
              <>
                <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <span className="text-blue-600">Đang lưu...</span>
              </>
            )}
            {autoSaveStatus === 'saved' && (
              <>
                <MdCheck className="text-green-600" size={16} />
                <span className="text-green-600">Đã lưu</span>
              </>
            )}
            {autoSaveStatus === 'error' && (
              <>
                <MdWarning className="text-red-600" size={16} />
                <span className="text-red-600">Lỗi lưu</span>
              </>
            )}
          </div>

          {/* Timer */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${
            timeLeft < 300 ? 'bg-red-100 text-red-800' : 
            timeLeft < 600 ? 'bg-yellow-100 text-yellow-800' : 
            'bg-blue-100 text-blue-800'
          }`}>
            <MdTimer size={20} />
            <span className="font-mono font-bold">{formatTime(timeLeft)}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Question navigation */}
        <div className="lg:col-span-1">
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Danh sách câu hỏi</h3>
            <div className="grid grid-cols-5 lg:grid-cols-4 gap-2">
              {shuffledQuestions.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentQuestion(index)}
                  className={`w-10 h-10 rounded-lg text-sm font-medium transition ${
                    index === currentQuestion
                      ? 'bg-blue-600 text-white'
                      : getQuestionStatus(index) === 'answered'
                      ? 'bg-green-200 text-green-800 hover:bg-green-300'
                      : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                  }`}
                >
                  {index + 1}
                </button>
              ))}
            </div>
            
            <div className="mt-4 text-xs text-gray-600 space-y-1">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-600 rounded"></div>
                <span>Câu hiện tại</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-200 rounded"></div>
                <span>Đã trả lời</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gray-200 rounded"></div>
                <span>Chưa trả lời</span>
              </div>
            </div>
          </div>
        </div>

        {/* Current question */}
        <div className="lg:col-span-3">
          <div className="border border-gray-200 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800">
                Câu hỏi {currentQuestion + 1}
              </h2>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                currentQ.level === 'understand' ? 'bg-blue-100 text-blue-800' :
                currentQ.level === 'apply' ? 'bg-green-100 text-green-800' :
                'bg-red-100 text-red-800'
              }`}>
                {currentQ.level === 'understand' ? 'Thông hiểu' :
                 currentQ.level === 'apply' ? 'Vận dụng' : 'Vận dụng cao'}
              </span>
            </div>

            <div className="mb-6">
              <p className="text-gray-800 text-lg mb-4">{currentQ.question}</p>
              
              {currentQ.image && typeof currentQ.image === 'string' && (
                <div className="mb-4">
                  <Image
                    src={currentQ.image}
                    alt="Hình ảnh câu hỏi"
                    className="max-w-full h-auto rounded-lg border"
                    width={800}
                    height={600}
                    style={{ objectFit: 'contain' }}
                  />
                </div>
              )}
            </div>

            <div className="space-y-3">
              {currentQ.answer.map((option, index) => {
                const optionLetter = String.fromCharCode(65 + index)
                const isSelected = answers[currentQ.id!] === optionLetter

                return (
                  <label
                    key={index}
                    className={`block p-4 border-2 rounded-lg cursor-pointer transition ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center">
                      <input
                        type="radio"
                        name={`question-${currentQ.id}`}
                        value={optionLetter}
                        checked={isSelected}
                        onChange={(e) => handleAnswerChange(currentQ.id!, e.target.value)}
                        className="sr-only"
                      />
                      <div className={`w-5 h-5 rounded-full border-2 mr-3 flex items-center justify-center ${
                        isSelected ? 'border-blue-500 bg-blue-500' : 'border-gray-300'
                      }`}>
                        {isSelected && <div className="w-2 h-2 bg-white rounded-full"></div>}
                      </div>
                      <span className="font-medium text-gray-800 mr-2">{optionLetter}.</span>
                      <span className="text-gray-700">{option}</span>
                    </div>
                  </label>
                )
              })}
            </div>

            {/* Navigation buttons */}
            <div className="flex justify-between mt-8">
              <button
                onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
                disabled={currentQuestion === 0}
                className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                ← Câu trước
              </button>

              <div className="flex gap-3">
                <button
                  onClick={handleAutoSave}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
                >
                  <MdSave size={16} />
                  Lưu tạm
                </button>

                {currentQuestion === shuffledQuestions.length - 1 ? (
                  <button
                    onClick={handleManualSubmit}
                    className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center gap-2"
                  >
                    <MdSend size={16} />
                    Nộp bài
                  </button>
                ) : (
                  <button
                    onClick={() => setCurrentQuestion(Math.min(shuffledQuestions.length - 1, currentQuestion + 1))}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                  >
                    Câu tiếp →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirm submit modal */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <MdWarning className="text-yellow-600" size={24} />
              <h3 className="text-lg font-bold text-gray-800">Xác nhận nộp bài</h3>
            </div>
            
            <div className="mb-6">
              <p className="text-gray-700 mb-4">
                Bạn có chắc chắn muốn nộp bài? Sau khi nộp bài, bạn không thể thay đổi câu trả lời.
              </p>
              
              <div className="bg-gray-50 rounded-lg p-3 text-sm">
                <div className="flex justify-between mb-2">
                  <span>Tổng số câu hỏi:</span>
                  <span className="font-medium">{shuffledQuestions.length}</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span>Đã trả lời:</span>
                  <span className="font-medium">{getAnsweredCount()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Chưa trả lời:</span>
                  <span className="font-medium text-red-600">
                    {shuffledQuestions.length - getAnsweredCount()}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowConfirmSubmit(false)}
                className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
              >
                Hủy
              </button>
              <button
                onClick={() => submitExam(false)}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
              >
                Xác nhận nộp bài
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
