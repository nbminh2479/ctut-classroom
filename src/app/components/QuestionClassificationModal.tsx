'use client'

import React, { useState, useEffect } from 'react'
import { Question } from '../types'
import GlassModal from './common/GlassModal'
import { MdClose, MdDragIndicator, MdPreview, MdArrowForward, MdArrowBack } from 'react-icons/md'
import { convertIdFormatToImgTag } from '@/lib/answerImageId'
import MathEditor from '@/components/MathEditor'

interface QuestionClassificationModalProps {
  isOpen: boolean
  onClose: () => void
  questions: Question[]
  onSave: (classifiedQuestions: {
    easy: Question[]
    medium: Question[]
    hard: Question[]
  }, configType: 'simple' | 'advanced', hasWritingQuestions: boolean) => void
}

interface ClassifiedQuestions {
  easy: Question[]
  medium: Question[]
  hard: Question[]
}

// Helper function to render content with images and formatting (superscript, subscript)
const renderContentWithImages = (content: string, imageMap?: Record<string, string>) => {
  if (!content) return content

  // Check if content has [IMG:uuid] markers
  if (content.includes('[IMG:')) {
    const htmlContent = convertIdFormatToImgTag(content, imageMap || {})
    return <div dangerouslySetInnerHTML={{ __html: htmlContent }} />
  }

  // Check if content already has HTML tags (img, sup, sub)
  if (content.includes('<img') || content.includes('<sup>') || content.includes('<sub>')) {
    return <div dangerouslySetInnerHTML={{ __html: content }} />
  }

  return content
}

// Helper to get text-only version (strip images) for truncated displays
const getTextOnly = (content: string): string => {
  if (!content) return ''
  return content
    .replace(/\[IMG:[^\]]+\]/g, '[Ảnh]')  // Replace [IMG:uuid] with [Ảnh]
    .replace(/<img[^>]*>/g, '[Ảnh]')  // Replace <img> tags with [Ảnh]
}

export default function QuestionClassificationModal({
  isOpen,
  onClose,
  questions,
  onSave
}: QuestionClassificationModalProps) {
  const [allQuestions, setAllQuestions] = useState<Question[]>(() => isOpen && questions.length > 0 ? [...questions] : [])
  const [classifiedQuestions, setClassifiedQuestions] = useState<ClassifiedQuestions>({
    easy: [],
    medium: [],
    hard: []
  })
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentSearchQuery, setCurrentSearchQuery] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null)
  const [deletedQuestions, setDeletedQuestions] = useState<Question[]>([])

  // Modal state
  const [modal, setModal] = useState<{
    isOpen: boolean
    type: 'success' | 'error' | 'warning' | 'info' | 'confirm'
    title: string
    message: string
    onConfirm?: () => void
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: ''
  })

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  const [prevQuestions, setPrevQuestions] = useState(questions)

  if (isOpen !== prevIsOpen || questions !== prevQuestions) {
    setPrevIsOpen(isOpen)
    setPrevQuestions(questions)
    if (isOpen && questions.length > 0) {
      setAllQuestions([...questions])
      setClassifiedQuestions({ easy: [], medium: [], hard: [] })
      setCurrentQuestionIndex(0)
      setSearchQuery('')
    }
  }

  const currentQuestion = allQuestions[currentQuestionIndex]
  const totalQuestions = questions.length
  const remainingQuestions = allQuestions.length
  const classifiedCount = classifiedQuestions.easy.length + classifiedQuestions.medium.length + classifiedQuestions.hard.length

  // Add question to level and remove from main array
  const addQuestionToLevel = (level: 'easy' | 'medium' | 'hard') => {
    if (!currentQuestion) return

    const updatedClassified = {
      ...classifiedQuestions,
      [level]: [...classifiedQuestions[level], currentQuestion]
    }
    setClassifiedQuestions(updatedClassified)

    // Remove from main array
    const updatedAll = allQuestions.filter((_, index) => index !== currentQuestionIndex)
    setAllQuestions(updatedAll)

    // Adjust current index
    if (updatedAll.length === 0) {
      setCurrentQuestionIndex(0)
    } else if (currentQuestionIndex >= updatedAll.length) {
      setCurrentQuestionIndex(updatedAll.length - 1)
    }
  }

  // Add multiple questions to level
  const addMultipleToLevel = (level: 'easy' | 'medium' | 'hard', count: number) => {
    const questionsToMove = allQuestions.slice(0, Math.min(count, allQuestions.length))

    const updatedClassified = {
      ...classifiedQuestions,
      [level]: [...classifiedQuestions[level], ...questionsToMove]
    }
    setClassifiedQuestions(updatedClassified)

    // Remove from main array
    const updatedAll = allQuestions.slice(questionsToMove.length)
    setAllQuestions(updatedAll)
    setCurrentQuestionIndex(0)
  }

  // Remove question from level and add back to main array
  const removeFromLevel = (level: 'easy' | 'medium' | 'hard', questionIndex: number) => {
    const questionToMove = classifiedQuestions[level][questionIndex]

    const updatedClassified = {
      ...classifiedQuestions,
      [level]: classifiedQuestions[level].filter((_, index) => index !== questionIndex)
    }
    setClassifiedQuestions(updatedClassified)

    // Add back to main array
    setAllQuestions([...allQuestions, questionToMove])
  }

  // Navigation functions
  const goToNext = () => {
    if (currentQuestionIndex < allQuestions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1)
    }
  }

  const goToPrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1)
    }
  }

  // Helper to check if there are writing questions
  const checkHasWritingQuestions = (questions: { easy: Question[], medium: Question[], hard: Question[] }) => {
    const allQuestions = [...questions.easy, ...questions.medium, ...questions.hard]
    return allQuestions.some(q => q.type?.toLowerCase() === 'writing')
  }

  // Handle save (advanced configuration)
  const handleSave = () => {
    const hasWritingQuestions = checkHasWritingQuestions(classifiedQuestions)
    onSave(classifiedQuestions, 'advanced', hasWritingQuestions)
    onClose()
  }

  // Skip classification and use all remaining as medium (simple configuration)
  const skipClassification = () => {
    const finalClassified = {
      ...classifiedQuestions,
      medium: [...classifiedQuestions.medium, ...allQuestions]
    }
    const hasWritingQuestions = checkHasWritingQuestions(finalClassified)
    onSave(finalClassified, 'simple', hasWritingQuestions)
    onClose()
  }

  // New handlers for question management
  const handleAddQuestion = () => {
    setShowAddModal(true)
  }

  const handleEditQuestion = () => {
    if (currentQuestion) {
      setEditingQuestion(currentQuestion)
    }
  }

  const handleDeleteQuestion = () => {
    if (!currentQuestion) return

    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: 'Bạn có chắc muốn xóa câu hỏi này? (Có thể khôi phục sau)',
      onConfirm: () => {
        // Add to deleted questions
        setDeletedQuestions([...deletedQuestions, currentQuestion])

        const updatedQuestions = allQuestions.filter((_, index) => index !== currentQuestionIndex)
        setAllQuestions(updatedQuestions)

        // Adjust current index
        if (updatedQuestions.length === 0) {
          setCurrentQuestionIndex(0)
        } else if (currentQuestionIndex >= updatedQuestions.length) {
          setCurrentQuestionIndex(updatedQuestions.length - 1)
        }
      }
    })
  }

  // Restore deleted question
  const handleRestoreQuestion = (questionIndex: number) => {
    const questionToRestore = deletedQuestions[questionIndex]
    setAllQuestions([...allQuestions, questionToRestore])
    setDeletedQuestions(deletedQuestions.filter((_, index) => index !== questionIndex))
  }

  // Filter questions based on search
  const getFilteredCurrentQuestions = () => {
    if (!currentSearchQuery.trim()) return allQuestions
    return allQuestions.filter(q =>
      q.question.toLowerCase().includes(currentSearchQuery.toLowerCase()) ||
      q.answer.some(ans => ans.toLowerCase().includes(currentSearchQuery.toLowerCase()))
    )
  }

  // Get question type display
  const getQuestionTypeDisplay = (question: Question) => {
    const type = question.type || '1A'
    switch (type) {
      case '1A':
      case '1a':
        return { label: 'Trắc nghiệm 1 đáp án', color: 'bg-blue-100 text-blue-800' }
      case '2A':
      case '2a':
        return { label: 'Trắc nghiệm 2 đáp án', color: 'bg-green-100 text-green-800' }
      case 'Form':
      case 'form':
        return { label: 'Điền khuyết', color: 'bg-purple-100 text-purple-800' }
      case 'Writing':
      case 'writing':
        return { label: 'Tự luận', color: 'bg-orange-100 text-orange-800 border border-orange-300 font-semibold' }
      default:
        return { label: 'Trắc nghiệm', color: 'bg-gray-100 text-gray-800' }
    }
  }

  // Filtered questions for search
  const getFilteredQuestions = (questionsList: Question[]) => {
    if (!searchQuery.trim()) return questionsList
    return questionsList.filter(q =>
      q.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.answer.some(ans => ans.toLowerCase().includes(searchQuery.toLowerCase()))
    )
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50">
      {/* Full Screen Dark Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Full Screen Modal */}
      <div className="relative bg-white w-full h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-blue-600 to-indigo-600">
          <div>
            <h2 className="text-2xl font-semibold text-white">Phân loại câu hỏi theo mức độ</h2>
            <p className="text-blue-100 mt-1">
              Tổng số: {totalQuestions} | Đã phân loại: {classifiedCount} | Còn lại: {remainingQuestions}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition"
          >
            <MdClose size={24} className="text-white" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden bg-blue-50">
          {/* Left: Current Question */}
          <div className="w-1/2 p-6 border-r border-blue-200 flex flex-col bg-white">
            <div className="mb-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-gray-800">
                  Câu hỏi hiện tại ({currentQuestionIndex + 1}/{remainingQuestions})
                </h3>

                <div className="flex gap-2">
                  <button
                    onClick={goToPrevious}
                    disabled={currentQuestionIndex === 0}
                    className="px-3 py-1 bg-blue-100 hover:bg-blue-200 disabled:opacity-50 disabled:cursor-not-allowed rounded text-sm transition text-blue-700"
                  >
                    Trước
                  </button>
                  <button
                    onClick={goToNext}
                    disabled={currentQuestionIndex >= allQuestions.length - 1}
                    className="px-3 py-1 bg-blue-100 hover:bg-blue-200 disabled:opacity-50 disabled:cursor-not-allowed rounded text-sm transition text-blue-700"
                  >
                    Sau
                  </button>
                </div>
              </div>

              {/* Search and Management Bar */}
              <div className="flex items-center gap-2 mb-3">
                <input
                  type="text"
                  placeholder="Tìm kiếm câu hỏi..."
                  value={currentSearchQuery}
                  onChange={(e) => setCurrentSearchQuery(e.target.value)}
                  className="flex-1 px-3 py-2 border border-blue-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-sm transition"
                />
                <button
                  onClick={handleAddQuestion}
                  className="px-3 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm transition"
                >
                  Thêm
                </button>
                <button
                  onClick={handleEditQuestion}
                  disabled={!currentQuestion}
                  className="px-3 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-sm transition"
                >
                  Sửa
                </button>
                <button
                  onClick={handleDeleteQuestion}
                  disabled={!currentQuestion}
                  className="px-3 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-sm transition"
                >
                  Xóa
                </button>
              </div>
            </div>

            {currentQuestion ? (
              <div className="flex-1 overflow-y-auto">
                {currentSearchQuery && (
                  <div className="mb-2 text-sm text-gray-600">
                    Tìm thấy {getFilteredCurrentQuestions().length} câu hỏi
                  </div>
                )}

                {/* Question Type */}
                <div className="mb-3">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${getQuestionTypeDisplay(currentQuestion).color}`}>
                    {getQuestionTypeDisplay(currentQuestion).label}
                  </span>
                </div>

                {/* Question Content */}
                <div className="bg-blue-50 rounded-lg p-4 mb-4 border border-blue-100">
                  <h4 className="font-medium text-gray-800 mb-3">
                    {renderContentWithImages(currentQuestion.questionText || currentQuestion.question, currentQuestion.imageMap)}
                  </h4>

                  {/* Question Image */}
                  {currentQuestion.image && (
                    <div className="mb-3">
                      <img
                        src={currentQuestion.image}
                        alt="Question Image"
                        className="max-w-full h-auto rounded border"
                        style={{ maxHeight: '200px' }}
                      />
                    </div>
                  )}

                  {/* Answers */}
                  {currentQuestion.type === 'Form' || currentQuestion.type === 'form' ? (
                    <div className="space-y-2">
                      <p className="text-sm text-gray-600">Đáp án mẫu:</p>
                      <div className="bg-purple-50 p-3 rounded border border-purple-200">
                        {(() => {
                          const answer = currentQuestion.formAnswer || currentQuestion.correctAnswer
                          if (typeof answer === 'string' && answer.includes('[#]')) {
                            // Multiple answers separated by [#]
                            const answers = answer.split('[#]').map(ans => ans.trim()).filter(ans => ans !== '')
                            return (
                              <div className="space-y-2">
                                <p className="text-purple-800 font-medium">Các đáp án được chấp nhận:</p>
                                {answers.map((ans, idx) => (
                                  <div key={idx} className="bg-white p-2 rounded border flex items-center gap-2">
                                    <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs font-medium">
                                      {idx + 1}
                                    </span>
                                    <strong className="text-gray-800">{renderContentWithImages(ans, currentQuestion.imageMap)}</strong>
                                  </div>
                                ))}
                              </div>
                            )
                          } else {
                            // Single answer
                            return <strong className="text-purple-800">{renderContentWithImages(String(answer || ''), currentQuestion.imageMap)}</strong>
                          }
                        })()}
                      </div>
                    </div>
                  ) : currentQuestion.type === 'Writing' || currentQuestion.type === 'writing' ? (
                    <div className="space-y-2">
                      <p className="text-sm text-gray-600">Câu hỏi tự luận:</p>
                      <div className="bg-orange-50 p-4 rounded border border-orange-200">
                        <p className="text-orange-800 font-medium">📝 Đây là câu hỏi tự luận, học sinh sẽ trả lời bằng văn bản tự do</p>
                        {currentQuestion.formAnswer && (
                          <div className="mt-3">
                            <p className="text-sm text-gray-600 mb-1">Gợi ý đáp án:</p>
                            <div className="bg-white p-2 rounded border text-sm">
                              {currentQuestion.formAnswer}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {currentQuestion.answer && currentQuestion.answer.map((answer, index) => {
                        const letter = String.fromCharCode(65 + index)
                        const isCorrect = Array.isArray(currentQuestion.correctAnswer)
                          ? currentQuestion.correctAnswer.includes(answer)
                          : currentQuestion.correctAnswer === answer

                        return (
                          <div
                            key={index}
                            className={`p-3 rounded border ${isCorrect
                                ? 'bg-green-50 border-green-300'
                                : 'bg-white border-gray-200'
                              }`}
                          >
                            <div className="flex items-start gap-2">
                              <span className={`font-medium min-w-[24px] ${isCorrect ? 'text-green-700' : 'text-gray-600'
                                }`}>
                                {letter}.
                              </span>
                              <div className="flex-1">
                                {renderContentWithImages(answer, currentQuestion.imageMap)}
                              </div>
                              {isCorrect && (
                                <span className="text-green-600 font-bold">✓</span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Classification Buttons */}
                <div className="space-y-3">
                  <p className="font-semibold text-gray-800">Chọn mức độ cho câu hỏi này:</p>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => addQuestionToLevel('easy')}
                      className="p-3 bg-blue-700 hover:bg-blue-500 text-white rounded font-medium transition shadow-sm"
                    >
                      Dễ
                    </button>
                    <button
                      onClick={() => addQuestionToLevel('medium')}
                      className="p-3 bg-blue-700 hover:bg-blue-600 text-white rounded font-medium transition shadow-sm"
                    >
                      Trung bình
                    </button>
                    <button
                      onClick={() => addQuestionToLevel('hard')}
                      className="p-3 bg-blue-700 hover:bg-blue-800 text-white rounded font-medium transition shadow-sm"
                    >
                      Khó
                    </button>
                  </div>

                  {/* Bulk Add Buttons */}
                  <div className="pt-3 border-t border-gray-200">
                    <p className="text-sm text-gray-600 mb-2">Thêm nhiều câu:</p>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <input
                          type="number"
                          min="1"
                          max={allQuestions.length}
                          placeholder="Số lượng"
                          className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              const count = parseInt((e.target as HTMLInputElement).value)
                              if (count > 0) addMultipleToLevel('easy', count)
                            }
                          }}
                        />
                        <button
                          onClick={() => {
                            const input = document.querySelector('input[type="number"]') as HTMLInputElement
                            const count = parseInt(input?.value || '1')
                            if (count > 0) addMultipleToLevel('easy', count)
                          }}
                          className="w-full px-2 py-1 bg-blue-700 text-white rounded text-sm hover:bg-blue-500 transition"
                        >
                          → Dễ
                        </button>
                      </div>
                      <div className="space-y-1">
                        <input
                          type="number"
                          min="1"
                          max={allQuestions.length}
                          placeholder="Số lượng"
                          className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              const count = parseInt((e.target as HTMLInputElement).value)
                              if (count > 0) addMultipleToLevel('medium', count)
                            }
                          }}
                        />
                        <button
                          onClick={() => {
                            const inputs = document.querySelectorAll('input[type="number"]') as NodeListOf<HTMLInputElement>
                            const count = parseInt(inputs[1]?.value || '1')
                            if (count > 0) addMultipleToLevel('medium', count)
                          }}
                          className="w-full px-2 py-1 bg-blue-700 text-white rounded text-sm hover:bg-blue-600 transition"
                        >
                          → TB
                        </button>
                      </div>
                      <div className="space-y-1">
                        <input
                          type="number"
                          min="1"
                          max={allQuestions.length}
                          placeholder="Số lượng"
                          className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              const count = parseInt((e.target as HTMLInputElement).value)
                              if (count > 0) addMultipleToLevel('hard', count)
                            }
                          }}
                        />
                        <button
                          onClick={() => {
                            const inputs = document.querySelectorAll('input[type="number"]') as NodeListOf<HTMLInputElement>
                            const count = parseInt(inputs[2]?.value || '1')
                            if (count > 0) addMultipleToLevel('hard', count)
                          }}
                          className="w-full px-2 py-1 bg-blue-700 text-white rounded text-sm hover:bg-blue-800 transition"
                        >
                          → Khó
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-6xl mb-4">🎉</div>
                  <h3 className="text-xl font-semibold text-gray-800 mb-2">
                    Đã phân loại xong!
                  </h3>
                  <p className="text-gray-600">
                    Tất cả câu hỏi đã được phân loại theo mức độ.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right: Classified Questions */}
          <div className="w-1/2 p-6 flex flex-col bg-white">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Câu hỏi đã phân loại</h3>
              <input
                type="text"
                placeholder="Tìm kiếm..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="px-3 py-2 border border-blue-300 rounded-lg text-sm w-64 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-4">
              {/* Easy Questions */}
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-blue-700">
                    Dễ ({classifiedQuestions.easy.length})
                  </h4>
                </div>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {getFilteredQuestions(classifiedQuestions.easy).map((question, index) => (
                    <div key={index} className="bg-white p-2 rounded border flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800 truncate">
                          {getTextOnly(question.questionText || question.question)}
                        </p>
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs ${getQuestionTypeDisplay(question).color}`}>
                          {getQuestionTypeDisplay(question).label}
                        </span>
                      </div>
                      <button
                        onClick={() => removeFromLevel('easy', index)}
                        className="ml-2 text-slate-400 hover:text-slate-600 text-xs"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Medium Questions */}
              <div className="bg-blue-100 rounded-lg p-4 border border-blue-300">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-blue-800">
                    Trung bình ({classifiedQuestions.medium.length})
                  </h4>
                </div>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {getFilteredQuestions(classifiedQuestions.medium).map((question, index) => (
                    <div key={index} className="bg-white p-2 rounded border flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800 truncate">
                          {getTextOnly(question.questionText || question.question)}
                        </p>
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs ${getQuestionTypeDisplay(question).color}`}>
                          {getQuestionTypeDisplay(question).label}
                        </span>
                      </div>
                      <button
                        onClick={() => removeFromLevel('medium', index)}
                        className="ml-2 text-slate-400 hover:text-slate-600 text-xs"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hard Questions */}
              <div className="bg-blue-200 rounded-lg p-4 border border-blue-400">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-blue-900">
                    Khó ({classifiedQuestions.hard.length})
                  </h4>
                </div>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {getFilteredQuestions(classifiedQuestions.hard).map((question, index) => (
                    <div key={index} className="bg-white p-2 rounded border flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800 truncate">
                          {getTextOnly(question.questionText || question.question)}
                        </p>
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs ${getQuestionTypeDisplay(question).color}`}>
                          {getQuestionTypeDisplay(question).label}
                        </span>
                      </div>
                      <button
                        onClick={() => removeFromLevel('hard', index)}
                        className="ml-2 text-slate-400 hover:text-slate-600 text-xs"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Deleted Questions */}
              {deletedQuestions.length > 0 && (
                <div className="bg-slate-100 rounded-lg p-4 border border-slate-300">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-medium text-slate-700">
                      🗑️ Đã xóa ({deletedQuestions.length})
                    </h4>
                  </div>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {deletedQuestions.map((question, index) => (
                      <div key={index} className="bg-white p-2 rounded border border-slate-200 flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-600 truncate line-through">
                            {getTextOnly(question.questionText || question.question)}
                          </p>
                          <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs ${getQuestionTypeDisplay(question).color}`}>
                            {getQuestionTypeDisplay(question).label}
                          </span>
                        </div>
                        <button
                          onClick={() => handleRestoreQuestion(index)}
                          className="ml-2 text-blue-500 hover:text-blue-700 text-xs font-medium"
                          title="Khôi phục"
                        >
                          ↺
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-blue-200 bg-blue-50">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">
              Tiến độ: {classifiedCount}/{totalQuestions} câu hỏi đã phân loại
              {deletedQuestions.length > 0 && (
                <span className="ml-3 text-gray-500">
                  | {deletedQuestions.length} đã xóa
                </span>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={skipClassification}
                className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 transition"
              >
                Bỏ qua phân loại
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition"
              >
                Hủy
              </button>
              <button
                onClick={handleSave}
                disabled={classifiedCount === 0}
                className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
              >
                Lưu phân loại ({classifiedCount})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit Question Modal */}
      {(showAddModal || editingQuestion) && (
        <AddEditQuestionModal
          isOpen={showAddModal || !!editingQuestion}
          onClose={() => {
            setShowAddModal(false)
            setEditingQuestion(null)
          }}
          onSave={(newQuestion) => {
            if (editingQuestion) {
              // Edit existing question
              const updatedQuestions = allQuestions.map(q =>
                q.id === editingQuestion.id ? { ...newQuestion, id: editingQuestion.id } : q
              )
              setAllQuestions(updatedQuestions)
            } else {
              // Add new question
              const questionWithId = {
                ...newQuestion,
                id: `q_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
              }
              setAllQuestions([...allQuestions, questionWithId])
            }
            setShowAddModal(false)
            setEditingQuestion(null)
          }}
          initialQuestion={editingQuestion}
        />
      )}

      <GlassModal
        isOpen={modal.isOpen}
        onClose={() => setModal({ ...modal, isOpen: false })}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onConfirm={modal.onConfirm}
      />
    </div>
  )
}

// Add/Edit Question Modal Component
interface AddEditQuestionModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (question: Question) => void
  initialQuestion?: Question | null
}

function AddEditQuestionModal({ isOpen, onClose, onSave, initialQuestion }: AddEditQuestionModalProps) {
  const [formData, setFormData] = useState<{
    question: string
    type: Question['type']
    answer: string[]
    correctAnswer: string | string[]
    formAnswer: string
    image: string
  }>({
    question: '',
    type: '1A',
    answer: ['', '', '', ''],
    correctAnswer: '',
    formAnswer: '',
    image: ''
  })

  const [modal, setModal] = useState<{
    isOpen: boolean
    type: 'success' | 'error' | 'warning' | 'info' | 'confirm'
    title: string
    message: string
    onConfirm?: () => void
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: ''
  })

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  const [prevInitialQuestion, setPrevInitialQuestion] = useState(initialQuestion)

  if (isOpen !== prevIsOpen || initialQuestion !== prevInitialQuestion) {
    setPrevIsOpen(isOpen)
    setPrevInitialQuestion(initialQuestion)
    if (initialQuestion) {
      setFormData({
        question: initialQuestion.question || '',
        type: initialQuestion.type || '1A',
        answer: initialQuestion.answer || ['', '', '', ''],
        correctAnswer: initialQuestion.correctAnswer || '',
        formAnswer: initialQuestion.formAnswer || '',
        image: typeof initialQuestion.image === 'string' ? initialQuestion.image : ''
      })
    } else {
      setFormData({
        question: '',
        type: '1A',
        answer: ['', '', '', ''],
        correctAnswer: '',
        formAnswer: '',
        image: ''
      })
    }
  }

  const handleSave = () => {
    if (!formData.question?.trim()) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu thông tin',
        message: 'Vui lòng nhập nội dung câu hỏi'
      })
      return
    }

    // Validation based on question type
    if (formData.type === 'Writing') {
      // Writing questions don't need answers
      onSave({
        ...formData,
        answer: [],
        correctAnswer: ''
      } as Question)
    } else if (formData.type === 'Form') {
      if (!formData.formAnswer?.trim()) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'Thiếu thông tin',
          message: 'Vui lòng nhập đáp án cho câu hỏi điền khuyết'
        })
        return
      }
      onSave({
        ...formData,
        answer: [],
        correctAnswer: formData.formAnswer
      } as Question)
    } else {
      // Multiple choice questions
      const validAnswers = (formData.answer || []).filter(ans => ans.trim() !== '')
      if (validAnswers.length < 2) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'Thiếu thông tin',
          message: 'Vui lòng nhập ít nhất 2 lựa chọn cho câu hỏi trắc nghiệm'
        })
        return
      }
      if (!formData.correctAnswer || (typeof formData.correctAnswer === 'string' && !formData.correctAnswer.trim())) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'Thiếu thông tin',
          message: 'Vui lòng chọn đáp án đúng'
        })
        return
      }
      onSave({
        ...formData,
        answer: formData.answer
      } as Question)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative bg-white rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto m-4">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold">
              {initialQuestion ? 'Sửa câu hỏi' : 'Thêm câu hỏi mới'}
            </h3>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <MdClose size={20} />
            </button>
          </div>

          <div className="space-y-4">
            {/* Question Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Loại câu hỏi
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({
                  ...formData,
                  type: e.target.value as Question['type'],
                  // Reset answers when changing type
                  answer: e.target.value === 'Writing' || e.target.value === 'Form' ? [] : ['', '', '', ''],
                  correctAnswer: '',
                  formAnswer: ''
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
              >
                <option value="1A">Trắc nghiệm 1 đáp án</option>
                <option value="2A">Trắc nghiệm 2 đáp án</option>
                <option value="Form">Điền khuyết</option>
                <option value="Writing">Tự luận</option>
              </select>
            </div>

            {/* Question Content */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nội dung câu hỏi <span className="text-red-500">*</span>
              </label>
              <MathEditor
                value={formData.question}
                onChange={(value) => setFormData({ ...formData, question: value })}
                placeholder="Nhập nội dung câu hỏi... Sử dụng ký hiệu toán học từ bảng bên dưới"
              />
            </div>

            {/* Image Upload */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Hình ảnh
              </label>

              <div className="space-y-3">
                {/* File Upload */}
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        // Validate file size (max 5MB)
                        if (file.size > 5 * 1024 * 1024) {
                          setModal({
                            isOpen: true,
                            type: 'warning',
                            title: 'File quá lớn',
                            message: 'Kích thước file không được vượt quá 5MB'
                          })
                          return
                        }

                        // Convert to base64 for preview and storage
                        const reader = new FileReader()
                        reader.onload = () => {
                          setFormData({ ...formData, image: reader.result as string })
                        }
                        reader.readAsDataURL(file)
                      }
                    }}
                    className="hidden"
                    id="image-upload"
                  />
                  <label
                    htmlFor="image-upload"
                    className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 cursor-pointer transition flex items-center gap-2"
                  >
                    Chọn ảnh
                  </label>

                  {formData.image && (
                    <button
                      onClick={() => setFormData({ ...formData, image: '' })}
                      className="px-3 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition text-sm"
                    >
                      Xóa ảnh
                    </button>
                  )}
                </div>

                {/* URL Input Alternative */}
                <div>
                  <input
                    type="url"
                    value={typeof formData.image === 'string' && formData.image.startsWith('http') ? formData.image : ''}
                    onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-sm"
                    placeholder="Hoặc nhập URL ảnh: https://..."
                  />
                </div>

                {/* Image Preview */}
                {formData.image && (
                  <div className="border border-gray-200 rounded-lg p-3 bg-gray-50">
                    <p className="text-sm text-gray-600 mb-2">Xem trước:</p>
                    <img
                      src={typeof formData.image === 'string' ? formData.image : ''}
                      alt="Preview"
                      className="max-w-full max-h-48 rounded border object-contain mx-auto block"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement
                        target.style.display = 'none'
                        const errorDiv = document.createElement('div')
                        errorDiv.className = 'text-red-500 text-sm p-2'
                        errorDiv.textContent = 'Không thể tải ảnh'
                        target.parentNode?.appendChild(errorDiv)
                      }}
                    />
                  </div>
                )}

                <p className="text-xs text-gray-500">
                  Hỗ trợ: JPG, PNG, GIF. Tối đa 5MB
                </p>
              </div>
            </div>

            {/* Answers for Multiple Choice */}
            {formData.type !== 'Writing' && formData.type !== 'Form' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Các lựa chọn <span className="text-red-500">*</span>
                </label>
                <div className="space-y-2">
                  {['A', 'B', 'C', 'D'].map((letter, index) => (
                    <div key={letter} className="flex items-center gap-2">
                      <span className="font-medium w-6">{letter}.</span>
                      <input
                        type="text"
                        value={formData.answer?.[index] || ''}
                        onChange={(e) => {
                          const newAnswers = [...(formData.answer || ['', '', '', ''])]
                          newAnswers[index] = e.target.value
                          setFormData({ ...formData, answer: newAnswers })
                        }}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                        placeholder={`Lựa chọn ${letter}`}
                      />
                    </div>
                  ))}
                </div>

                {/* Correct Answer Selection */}
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Đáp án đúng <span className="text-red-500">*</span>
                  </label>
                  {formData.type === '1A' ? (
                    <select
                      value={formData.correctAnswer}
                      onChange={(e) => setFormData({ ...formData, correctAnswer: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    >
                      <option value="">Chọn đáp án đúng</option>
                      {(formData.answer || []).map((answer, index) =>
                        answer.trim() && (
                          <option key={index} value={answer}>
                            {String.fromCharCode(65 + index)}. {answer}
                          </option>
                        )
                      )}
                    </select>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-sm text-gray-600">Chọn 2 đáp án đúng:</p>
                      {(formData.answer || []).map((answer, index) =>
                        answer.trim() && (
                          <label key={index} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={Array.isArray(formData.correctAnswer) ?
                                formData.correctAnswer.includes(answer) :
                                formData.correctAnswer === answer
                              }
                              onChange={(e) => {
                                let newCorrect: string[] = Array.isArray(formData.correctAnswer) ?
                                  [...formData.correctAnswer] :
                                  formData.correctAnswer ? [formData.correctAnswer] : []

                                if (e.target.checked) {
                                  if (!newCorrect.includes(answer)) {
                                    newCorrect.push(answer)
                                  }
                                } else {
                                  newCorrect = newCorrect.filter(ans => ans !== answer)
                                }

                                setFormData({ ...formData, correctAnswer: newCorrect })
                              }}
                              className="w-4 h-4"
                            />
                            <span>{String.fromCharCode(65 + index)}. {answer}</span>
                          </label>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Form Answer */}
            {formData.type === 'Form' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Đáp án mẫu <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.formAnswer}
                  onChange={(e) => setFormData({ ...formData, formAnswer: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                  placeholder="Nhập đáp án mẫu cho câu hỏi điền khuyết..."
                />
                <p className="text-sm text-gray-600 mt-1">
                  Có thể nhập nhiều đáp án ngăn cách bằng [#]. Ví dụ: 34 [#] Ba mươi bốn
                </p>
              </div>
            )}

            {/* Writing Note */}
            {formData.type === 'Writing' && (
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                <p className="text-orange-800 font-medium">📝 Câu hỏi tự luận</p>
                <p className="text-orange-700 text-sm mt-1">
                  Câu hỏi này không cần đáp án trắc nghiệm. Học sinh sẽ trả lời bằng văn bản tự do.
                </p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
            >
              Hủy
            </button>
            <button
              onClick={handleSave}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              {initialQuestion ? 'Cập nhật' : 'Thêm câu hỏi'}
            </button>
          </div>
        </div>
      </div>

      <GlassModal
        isOpen={modal.isOpen}
        onClose={() => setModal({ ...modal, isOpen: false })}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onConfirm={modal.onConfirm}
      />
    </div>
  )
}
