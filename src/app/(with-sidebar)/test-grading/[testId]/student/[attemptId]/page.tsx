'use client'

import { use, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MdArrowBack, MdCheckCircle, MdClose, MdImage, MdSave, MdScore } from 'react-icons/md'
import GlassmorphismModal from '@/app/components/GlassmorphismModal'

interface QuestionAnswer {
  questionIndex: number
  questionText: string
  questionType: string
  questionPoints: number
  correctAnswer: string | string[]
  answers?: string[] // All possible answers for multiple choice
  studentAnswer: any
  isCorrect?: boolean
  autoScore?: number
  manualScore?: number
  teacherComment?: string
  answerFiles?: Array<{
    filename: string
    fileId?: string  // GridFS file ID
    data?: string    // Base64 data (legacy)
    type: string
  }>
}

interface StudentSubmission {
  studentName: string
  testTitle: string
  totalQuestions: number
  autoGradedScore: number
  manualGradedScore: number
  totalRawScore?: number
  maxRawScore?: number
  totalScore: number
  timeSpent?: number
  questions: QuestionAnswer[]
  violations?: any[]
  warningCount?: number
}

interface AISuggestion {
  matchPercentage: number
  reason: string
  suggestion: 'full' | 'partial' | 'none'
  suggestedScore: string
}

export default function GradeStudentPage({ params }: { params: Promise<{ testId: string; attemptId: string }> }) {
  const { testId, attemptId } = use(params)
  const router = useRouter()
  const [submission, setSubmission] = useState<StudentSubmission | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [scores, setScores] = useState<{ [key: number]: number | string }>({})
  const [comments, setComments] = useState<{ [key: number]: string }>({})
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'all' | 'essay' | 'choice'>('essay') // Default to essay for grading
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [modalMessage, setModalMessage] = useState('')
  const [aiSuggestions, setAiSuggestions] = useState<{ [key: number]: AISuggestion | null }>({})
  const [loadingAI, setLoadingAI] = useState<{ [key: number]: boolean }>({})

  useEffect(() => {
    fetchSubmission()
  }, [testId, attemptId])

  const fetchSubmission = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/test-grading/${testId}/student/${attemptId}`)

      if (response.ok) {
        const data = await response.json()
        setSubmission(data)

        // Initialize scores and comments
        const initialScores: { [key: number]: number } = {}
        const initialComments: { [key: number]: string } = {}

        data.questions.forEach((q: QuestionAnswer) => {
          if (q.questionType.toUpperCase() === 'WRITING' || q.questionType.toUpperCase() === 'FORM') {
            initialScores[q.questionIndex] = q.manualScore || 0
            initialComments[q.questionIndex] = q.teacherComment || ''
          }
        })

        setScores(initialScores)
        setComments(initialComments)
      } else {
        alert('Không thể tải bài làm của sinh viên')
      }
    } catch (error) {
      console.error('Error fetching submission:', error)
      alert('Có lỗi xảy ra khi tải dữ liệu')
    } finally {
      setLoading(false)
    }
  }

  const handleScoreChange = (questionIndex: number, value: string) => {
    // Cho phép xóa hoàn toàn (empty string)
    if (value === '') {
      setScores(prev => ({ ...prev, [questionIndex]: 0 }))
      return
    }

    const numValue = parseFloat(value)
    const question = submission?.questions.find(q => q.questionIndex === questionIndex)

    // Chỉ chặn số âm và số vượt quá max points
    if (question && !isNaN(numValue) && numValue >= 0 && numValue <= question.questionPoints) {
      setScores(prev => ({ ...prev, [questionIndex]: numValue }))
    }
  }

  const handleCommentChange = (questionIndex: number, value: string) => {
    setComments(prev => ({ ...prev, [questionIndex]: value }))
  }

  const handleSaveGrades = async () => {
    if (!submission) return

    try {
      setSaving(true)

      const gradingData = submission.questions
        .filter(q => q.questionType.toUpperCase() === 'WRITING' || q.questionType.toUpperCase() === 'FORM')
        .map(q => ({
          questionIndex: q.questionIndex,
          manualScore: scores[q.questionIndex] || 0,
          teacherComment: comments[q.questionIndex] || ''
        }))

      const response = await fetch(`/api/test-grading/${testId}/student/${attemptId}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grades: gradingData })
      })

      if (response.ok) {
        const result = await response.json()
        setModalMessage(`Đã lưu điểm thành công! Tổng điểm chính thức: ${result.totalScore?.toFixed(2) || calculateTotalScore().toFixed(2)}/10`)
        setShowSuccessModal(true)
        // Auto redirect after modal closes
        setTimeout(() => {
          router.push(`/test-grading/${testId}`)
        }, 2000)
      } else {
        const error = await response.json()
        alert('Lỗi khi lưu điểm: ' + error.message)
      }
    } catch (error) {
      console.error('Error saving grades:', error)
      alert('Có lỗi xảy ra khi lưu điểm')
    } finally {
      setSaving(false)
    }
  }

  const calculateTotalScore = () => {
    if (!submission) return 0

    let totalRaw = submission.autoGradedScore || 0
    const maxRawScore = submission.maxRawScore || 10 // Fallback to 10 if not available

    submission.questions.forEach(q => {
      if (q.questionType.toUpperCase() === 'WRITING' || q.questionType.toUpperCase() === 'FORM') {
        const score = scores[q.questionIndex]
        totalRaw += (typeof score === 'number' ? score : parseFloat(score) || 0)
      }
    })

    const rawPercentage = totalRaw / maxRawScore
    return Math.round(rawPercentage * 10 * 100) / 100
  }

  // Helper function to extract and display images from text
  const extractImagesFromText = (text: string) => {
    const imgRegex = /<img[^>]+src="([^"]+)"[^>]*>/g
    const images: string[] = []
    let match
    while ((match = imgRegex.exec(text)) !== null) {
      images.push(match[1])
    }
    return images
  }

  // Fetch AI suggestion for Form answers
  const fetchAISuggestion = async (questionIndex: number, questionText: string, studentAnswer: string) => {
    if (!studentAnswer || studentAnswer.trim() === '') {
      alert('Sinh viên chưa trả lời câu này')
      return
    }

    setLoadingAI(prev => ({ ...prev, [questionIndex]: true }))

    try {
      console.log('=== Fetching AI Suggestion ===')
      console.log('Question Index:', questionIndex)
      console.log('Question Text:', questionText)
      console.log('Student Answer:', studentAnswer)

      // Bước 1 & 2: Lấy đáp án mẫu từ test collection
      const formAnswerResponse = await fetch(`/api/test-grading/${testId}/question/${questionIndex}/form-answer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          questionText: questionText
        })
      })

      if (!formAnswerResponse.ok) {
        const error = await formAnswerResponse.json()
        console.error('Form answer API error:', error)
        alert('Không tìm thấy đáp án mẫu: ' + (error.error || 'Unknown error'))
        return
      }

      const formAnswerData = await formAnswerResponse.json()
      const correctAnswers = formAnswerData.formAnswer

      console.log(' Form answer from test:', correctAnswers)

      // Bước 3: Gửi đến AI để phân tích
      const aiResponse = await fetch('/api/ai/suggest-answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          correctAnswers,
          studentAnswer
        })
      })

      if (aiResponse.ok) {
        const data = await aiResponse.json()
        console.log(' AI response:', data)
        // Bước 4: Hiển thị kết quả AI
        setAiSuggestions(prev => ({ ...prev, [questionIndex]: data.data }))
      } else {
        const error = await aiResponse.json()
        console.error('AI API error:', error)
        alert('Lỗi AI: ' + (error.error || 'Unknown error'))
      }
    } catch (error) {
      console.error('❌ Error fetching AI suggestion:', error)
      alert('Có lỗi xảy ra khi phân tích đáp án')
    } finally {
      setLoadingAI(prev => ({ ...prev, [questionIndex]: false }))
    }
  }

  // Helper function to render text with images
  const renderTextWithImages = (text: string, title?: string) => {
    if (!text) return null

    const images = extractImagesFromText(text)
    const textWithoutImages = text.replace(/<img[^>]*>/g, '')

    return (
      <div className="space-y-3">
        {textWithoutImages && (
          <div
            className="text-gray-800 leading-relaxed"
            dangerouslySetInnerHTML={{ __html: textWithoutImages }}
          />
        )}
        {images.length > 0 && (
          <div className="space-y-2">
            {title && <p className="text-sm font-semibold text-gray-600">{title}:</p>}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {images.map((imgSrc, idx) => (
                <div key={idx} className="relative group">
                  <div
                    onClick={() => setSelectedImage(imgSrc)}
                    className="cursor-pointer rounded-lg overflow-hidden border-2 border-gray-200 hover:border-blue-500 hover:shadow-lg transition-all duration-200"
                  >
                    <img
                      src={imgSrc}
                      alt={`Hình ${idx + 1}`}
                      className="w-full h-32 object-cover"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all duration-200 flex items-center justify-center">
                      <div className="bg-white rounded-full p-2 opacity-0 group-hover:opacity-100 transition-all duration-200">
                        <MdImage className="text-blue-600" size={20} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  const renderAnswer = (question: QuestionAnswer) => {
    const answer = question.studentAnswer
    const questionType = question.questionType.toUpperCase()

    // Debug log for Form questions
    console.log('Question debug:', {
      questionIndex: question.questionIndex,
      questionType: questionType,
      hasCorrectAnswer: !!question.correctAnswer,
      correctAnswer: question.correctAnswer,
      studentAnswer: answer
    })

    // Render for WRITING and FORM questions
    if (questionType === 'WRITING' || questionType === 'FORM') {
      let answerText = ''
      let answerImages: string[] = []

      // Extract text and images
      if (typeof answer === 'object' && answer?.text) {
        answerText = answer.text
        answerImages = extractImagesFromText(answerText)
        // Remove img tags from text for display
        answerText = answerText.replace(/<img[^>]*>/g, '')
      } else if (typeof answer === 'string') {
        answerText = answer
        answerImages = extractImagesFromText(answerText)
        answerText = answerText.replace(/<img[^>]*>/g, '')
      }

      return (
        <div className="space-y-4">
          {/* Text answer */}
          {answerText && (
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <p className="text-sm font-semibold text-gray-700 mb-2">Câu trả lời văn bản:</p>
              <div className="text-gray-800 whitespace-pre-wrap leading-relaxed">{answerText}</div>
            </div>
          )}

          {/* Images from text content */}
          {answerImages.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-gray-700">Hình ảnh trong câu trả lời:</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {answerImages.map((imgSrc, idx) => (
                  <div key={idx} className="relative group">
                    <div
                      onClick={() => setSelectedImage(imgSrc)}
                      className="cursor-pointer rounded-lg overflow-hidden border-2 border-gray-200 hover:border-blue-500 hover:shadow-lg transition-all duration-200"
                    >
                      <img
                        src={imgSrc}
                        alt={`Hình ${idx + 1}`}
                        className="w-full h-40 object-cover"
                      />
                      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all duration-200 flex items-center justify-center">
                        <div className="bg-white rounded-full p-2 opacity-0 group-hover:opacity-100 transition-all duration-200">
                          <MdImage className="text-blue-600" size={24} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* File attachments */}
          {question.answerFiles && question.answerFiles.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-gray-700">File đính kèm ({question.answerFiles.length}):</p>
              <div className="flex flex-wrap gap-2">
                {question.answerFiles.map((file, idx) => {
                  const handleFileClick = async () => {
                    try {
                      // Nếu có fileId (GridFS), fetch file từ API
                      if (file?.fileId) {
                        const response = await fetch(`/api/upload/file/${file.fileId}`)
                        if (response.ok) {
                          const result = await response.json()
                          setSelectedImage(result.data.dataUrl)
                        } else {
                          console.error('Failed to load file from GridFS:', await response.text())
                          alert('Không thể tải file từ server')
                        }
                      }
                      // Nếu có data trực tiếp (Base64 cũ)
                      else if (file?.data) {
                        setSelectedImage(file.data)
                      } else {
                        console.warn('File data is empty:', file)
                        alert('Không thể mở file: Dữ liệu file không hợp lệ')
                      }
                    } catch (error) {
                      console.error('Error loading file:', error)
                      alert('Lỗi khi tải file')
                    }
                  }

                  return (
                    <button
                      key={idx}
                      onClick={handleFileClick}
                      className="flex items-center gap-2 px-3 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded-lg transition-colors"
                      title={`Click để xem ${file?.filename || 'file'}`}
                    >
                      <MdImage className="text-blue-600" size={18} />
                      <span className="text-sm text-blue-800 font-medium">{file?.filename || `File ${idx + 1}`}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* AI Suggestion for Form questions */}
          {question.questionType.toUpperCase() === 'FORM' && (
            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-blue-800">🤖 Gợi ý AI</span>
                  {!aiSuggestions[question.questionIndex] && (
                    <button
                      onClick={() => fetchAISuggestion(
                        question.questionIndex,
                        question.questionText,
                        String(answer || '')
                      )}
                      disabled={loadingAI[question.questionIndex] || !answer}
                      className={`px-3 py-1 text-xs rounded-lg font-medium transition ${loadingAI[question.questionIndex]
                        ? 'bg-gray-300 text-gray-500 cursor-wait'
                        : !answer
                          ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                    >
                      {loadingAI[question.questionIndex] ? 'Đang phân tích...' : 'Phân tích đáp án'}
                    </button>
                  )}
                </div>
                {aiSuggestions[question.questionIndex] && (
                  <button
                    onClick={() => setAiSuggestions(prev => ({ ...prev, [question.questionIndex]: null }))}
                    className="text-xs text-gray-500 hover:text-gray-700"
                  >
                    ✕ Ẩn
                  </button>
                )}
              </div>

              {/* AI Suggestion Result */}
              {aiSuggestions[question.questionIndex] && (
                <div className="space-y-2 animate-fadeIn">
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-gray-700">Độ tương đồng với đáp án mẫu:</span>
                        <div className="flex-1 bg-gray-200 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ${aiSuggestions[question.questionIndex]!.matchPercentage >= 80 ? 'bg-green-500' :
                              aiSuggestions[question.questionIndex]!.matchPercentage >= 50 ? 'bg-yellow-500' :
                                'bg-red-500'
                              }`}
                            style={{ width: `${aiSuggestions[question.questionIndex]!.matchPercentage}%` }}
                          />
                        </div>
                        <span className={`text-sm font-bold ${aiSuggestions[question.questionIndex]!.matchPercentage >= 80 ? 'text-green-700' :
                          aiSuggestions[question.questionIndex]!.matchPercentage >= 50 ? 'text-yellow-700' :
                            'text-red-700'
                          }`}>
                          {aiSuggestions[question.questionIndex]!.matchPercentage}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded p-2 text-xs text-gray-700">
                    <span className="font-semibold">Phân tích: </span>
                    {aiSuggestions[question.questionIndex]!.reason}
                  </div>

                  <div className={`flex items-center gap-2 p-2 rounded ${aiSuggestions[question.questionIndex]!.suggestion === 'full' ? 'bg-green-100 border border-green-300' :
                    aiSuggestions[question.questionIndex]!.suggestion === 'partial' ? 'bg-yellow-100 border border-yellow-300' :
                      'bg-red-100 border border-red-300'
                    }`}>
                    <span className="text-xs font-semibold text-gray-700">Đề xuất:</span>
                    <span className={`text-xs font-bold ${aiSuggestions[question.questionIndex]!.suggestion === 'full' ? 'text-green-700' :
                      aiSuggestions[question.questionIndex]!.suggestion === 'partial' ? 'text-yellow-700' :
                        'text-red-700'
                      }`}>
                      {aiSuggestions[question.questionIndex]!.suggestion === 'full' ? '✓ Cho điểm đầy đủ' :
                        aiSuggestions[question.questionIndex]!.suggestion === 'partial' ? '◐ Cho điểm một phần' :
                          '✗ Không nên cho điểm'}
                    </span>
                    <span className="text-xs text-gray-600">
                      ({aiSuggestions[question.questionIndex]!.suggestedScore})
                    </span>
                    {aiSuggestions[question.questionIndex]!.suggestion !== 'none' && (
                      <button
                        onClick={() => {
                          const percentage = parseInt(aiSuggestions[question.questionIndex]!.suggestedScore) / 100
                          const suggestedPoints = question.questionPoints * percentage
                          setScores(prev => ({ ...prev, [question.questionIndex]: suggestedPoints }))
                        }}
                        className="ml-auto px-2 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition"
                      >
                        Áp dụng
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Grading section */}
          <div className="bg-orange-50 rounded-lg p-3 border border-orange-200">
            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-gray-700">
                Điểm:
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={scores[question.questionIndex] ?? ''}
                onChange={(e) => {
                  const value = e.target.value

                  // Cho phép xóa hoàn toàn
                  if (value === '') {
                    setScores(prev => ({ ...prev, [question.questionIndex]: '' }))
                    return
                  }

                  // Thay dấu phẩy thành dấu chấm
                  const cleanValue = value.replace(',', '.')

                  // Kiểm tra max điểm có phải số nguyên không
                  const isIntegerMax = Number.isInteger(question.questionPoints)

                  // Nếu max là số nguyên, chỉ cho nhập số nguyên
                  // Nếu max là số thập phân, cho nhập số thập phân
                  const pattern = isIntegerMax ? /^\d*$/ : /^\d*\.?\d*$/

                  if (!pattern.test(cleanValue)) {
                    return // Không update nếu không hợp lệ
                  }

                  // Update giá trị text ngay lập tức
                  setScores(prev => ({ ...prev, [question.questionIndex]: cleanValue }))
                }}
                onBlur={(e) => {
                  // Khi blur, validate và chuyển về số
                  const value = e.target.value.replace(',', '.')
                  const numValue = parseFloat(value)

                  if (value === '' || isNaN(numValue) || numValue < 0) {
                    setScores(prev => ({ ...prev, [question.questionIndex]: 0 }))
                  } else if (numValue > question.questionPoints) {
                    setScores(prev => ({ ...prev, [question.questionIndex]: question.questionPoints }))
                  } else {
                    // Làm tròn nếu max là số nguyên
                    const finalValue = Number.isInteger(question.questionPoints)
                      ? Math.round(numValue)
                      : numValue
                    setScores(prev => ({ ...prev, [question.questionIndex]: finalValue }))
                  }
                }}
                className="w-20 px-2 py-1 border border-orange-300 rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-semibold text-center"
                placeholder="0"
              />
              <span className="text-sm text-gray-500">/</span>
              <span className="text-sm font-semibold text-gray-700">{question.questionPoints}đ</span>
            </div>
          </div>
        </div>
      )
    }

    // Multiple choice - compact view with clear highlighting
    const allAnswers = question.answers || []
    const correctAnswers = Array.isArray(question.correctAnswer)
      ? question.correctAnswer
      : [question.correctAnswer]
    const studentAnswers = Array.isArray(answer) ? answer : [answer]

    if (allAnswers.length > 0) {
      return (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-gray-600">Các đáp án:</p>
          <div className="grid grid-cols-1 gap-2">
            {allAnswers.map((ans, idx) => {
              const isCorrectAnswer = correctAnswers.includes(ans)
              const isStudentChoice = studentAnswers.includes(ans)

              let bgColor = 'bg-white'
              let borderColor = 'border-gray-200'
              let textColor = 'text-gray-700'
              let icon = null
              let badge = null

              if (isCorrectAnswer && isStudentChoice) {
                // Student chose correct answer
                bgColor = 'bg-green-50'
                borderColor = 'border-green-400'
                textColor = 'text-green-900'
                icon = <MdCheckCircle className="text-green-600" size={20} />
                badge = <span className="ml-2 px-2 py-0.5 bg-green-600 text-white text-xs rounded-full font-semibold">Đã chọn ✓</span>
              } else if (isCorrectAnswer) {
                // Correct answer not chosen
                bgColor = 'bg-green-50'
                borderColor = 'border-green-300'
                textColor = 'text-green-800'
                icon = <MdCheckCircle className="text-green-500" size={18} />
              } else if (isStudentChoice) {
                // Wrong answer chosen by student
                bgColor = 'bg-red-50'
                borderColor = 'border-red-400'
                textColor = 'text-red-900'
                icon = <MdClose className="text-red-600" size={20} />
                badge = <span className="ml-2 px-2 py-0.5 bg-red-600 text-white text-xs rounded-full font-semibold">Đã chọn ✗</span>
              }

              // Extract images and text from answer
              const images = extractImagesFromText(String(ans))
              const textWithoutImages = String(ans).replace(/<img[^>]*>/g, '')

              return (
                <div
                  key={idx}
                  className={`px-4 py-3 rounded-lg border-2 ${bgColor} ${borderColor} ${textColor}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-6 flex-shrink-0 flex items-center justify-center mt-1">
                      {icon}
                    </div>
                    <div className="flex-1 space-y-2">
                      {/* Text content */}
                      {textWithoutImages && (
                        <div
                          className="leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: textWithoutImages }}
                        />
                      )}
                      {/* Images */}
                      {images.length > 0 && (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
                          {images.map((imgSrc, imgIdx) => (
                            <div key={imgIdx} className="relative group">
                              <div
                                onClick={() => setSelectedImage(imgSrc)}
                                className="cursor-pointer rounded-lg overflow-hidden border border-gray-300 hover:border-blue-500 hover:shadow-md transition-all"
                              >
                                <img
                                  src={imgSrc}
                                  alt={`Đáp án ${idx + 1} - Hình ${imgIdx + 1}`}
                                  className="w-full h-24 object-cover"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    {badge && <div className="flex-shrink-0">{badge}</div>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    // Fallback for old format
    return (
      <div className="flex items-center gap-2">
        <span
          className={`px-3 py-1 rounded-lg font-medium ${question.isCorrect
            ? 'bg-green-100 text-green-700'
            : 'bg-red-100 text-red-700'
            }`}
        >
          {String(answer)}
        </span>
        {!question.isCorrect && (
          <span className="text-sm text-gray-500">
            (Đúng: {correctAnswers.join(', ')})
          </span>
        )}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-r from-slate-100 to-blue-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải bài làm...</p>
        </div>
      </div>
    )
  }

  if (!submission) {
    return (
      <div className="min-h-screen bg-gradient-to-r from-slate-100 to-blue-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Không tìm thấy bài làm</p>
        </div>
      </div>
    )
  }

  // Filter questions based on active tab
  const essayQuestions = submission.questions.filter(q =>
    q.questionType.toUpperCase() === 'WRITING' || q.questionType.toUpperCase() === 'FORM'
  )
  const choiceQuestions = submission.questions.filter(q =>
    q.questionType.toUpperCase() !== 'WRITING' && q.questionType.toUpperCase() !== 'FORM'
  )
  const displayQuestions = activeTab === 'essay'
    ? essayQuestions
    : activeTab === 'choice'
      ? choiceQuestions
      : submission.questions

  return (
    <div className="h-screen flex">
      <main className="flex-1 bg-gradient-to-r from-slate-100 to-blue-100 p-4 md:p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg">
        <div className="pb-32">
          <div className="max-w-5xl mx-auto">
            {/* Header */}
            <div className="mb-6">
              <button
                onClick={() => router.push(`/test-grading/${testId}`)}
                className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-4 transition"
              >
                <MdArrowBack size={20} />
                <span>Quay lại danh sách</span>
              </button>

              <div className="bg-white rounded-2xl shadow-xl p-6">
                <h1 className="text-2xl font-bold text-gray-800 mb-2">
                  Chấm bài: {submission.studentName}
                </h1>
                <p className="text-gray-600 mb-4">{submission.testTitle}</p>

                {/* Display violations if any */}
                {submission.warningCount && submission.warningCount > 0 && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-center gap-2 text-red-800 font-semibold">
                      Sinh viên có {submission.warningCount} lần vi phạm
                    </div>
                    {submission.violations && submission.violations.length > 0 && (
                      <div className="mt-2 text-sm text-red-700">
                        <p className="font-medium mb-1">Chi tiết vi phạm:</p>
                        <ul className="list-disc list-inside space-y-1 ml-2">
                          {submission.violations.map((violation: any, idx: number) => (
                            <li key={idx}>
                              {typeof violation === 'string' ? violation : violation.type || 'Vi phạm không xác định'}
                              {typeof violation === 'object' && violation.timestamp && (
                                <span className="text-xs ml-2">
                                  ({new Date(violation.timestamp).toLocaleString('vi-VN')})
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div className="bg-blue-50 rounded-lg p-3">
                    <p className="text-xs text-blue-600">Trắc nghiệm (Gốc)</p>
                    <p className="text-xl font-bold text-blue-700">{submission.autoGradedScore.toFixed(2)}đ</p>
                  </div>
                  <div className="bg-orange-50 rounded-lg p-3">
                    <p className="text-xs text-orange-600">Tự luận (Gốc)</p>
                    <p className="text-xl font-bold text-orange-700">
                      {Object.values(scores).reduce((a: number, b) => a + (typeof b === 'number' ? b : parseFloat(b as string) || 0), 0).toFixed(2)}đ
                    </p>
                  </div>
                  <div className="bg-green-50 rounded-lg p-3 relative group">
                    <p className="text-xs text-green-600">Hệ số 10 (Chính thức)</p>
                    <p className="text-xl font-bold text-green-700">{calculateTotalScore().toFixed(2)}/10</p>
                    {submission.maxRawScore && (
                      <div className="absolute top-1 right-2 text-xs text-green-600/70 font-semibold" title="Tổng điểm gốc của đề">
                        Max: {submission.maxRawScore}đ
                      </div>
                    )}
                  </div>
                  <div className="bg-purple-50 rounded-lg p-3">
                    <p className="text-xs text-purple-600">Câu tự luận</p>
                    <p className="text-xl font-bold text-purple-700">{essayQuestions.length}/{submission.totalQuestions}</p>
                  </div>
                  <div className="bg-indigo-50 rounded-lg p-3">
                    <p className="text-xs text-indigo-600">Thời gian</p>
                    <p className="text-xl font-bold text-indigo-700">
                      {submission.timeSpent ? `${Math.floor(submission.timeSpent / 60)}:${String(submission.timeSpent % 60).padStart(2, '0')}` : '-'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="bg-white rounded-xl shadow-lg p-4 mb-6">
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => setActiveTab('essay')}
                  className={`px-4 py-2 rounded-lg font-medium transition ${activeTab === 'essay'
                    ? 'bg-orange-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                >
                  Câu tự luận ({essayQuestions.length})
                </button>
                <button
                  onClick={() => setActiveTab('choice')}
                  className={`px-4 py-2 rounded-lg font-medium transition ${activeTab === 'choice'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                >
                  Câu trắc nghiệm ({choiceQuestions.length})
                </button>
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-4 py-2 rounded-lg font-medium transition ${activeTab === 'all'
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                >
                  Tất cả ({submission.totalQuestions})
                </button>
              </div>
            </div>

            {/* Questions */}
            <div className="space-y-4">
              {displayQuestions.map((question, index) => (
                <div key={question.questionIndex} className="bg-white rounded-xl shadow-lg overflow-hidden">
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4 border-b-2 border-blue-100">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-bold text-gray-800">
                            Câu {question.questionIndex + 1}
                          </h3>
                          <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-bold">
                            {question.questionPoints}đ
                          </span>
                          {question.questionType.toUpperCase() === 'WRITING' || question.questionType.toUpperCase() === 'FORM' ? (
                            <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-medium">
                              Tự luận
                            </span>
                          ) : (
                            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                              Trắc nghiệm
                            </span>
                          )}
                        </div>
                        {/* Question text with images */}
                        <div className="mt-2">
                          {renderTextWithImages(question.questionText, 'Hình ảnh trong câu hỏi')}
                        </div>
                      </div>
                      {question.questionType.toUpperCase() !== 'WRITING' && question.questionType.toUpperCase() !== 'FORM' && (
                        <div className="ml-4">
                          <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-bold">
                            <MdScore size={16} />
                            {(question.autoScore ?? 0).toFixed(3)}đ
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-6">
                    {renderAnswer(question)}
                  </div>
                </div>
              ))}
            </div>

            {/* Save Button */}
            <div className="mt-8 flex justify-center">
              <button
                onClick={handleSaveGrades}
                disabled={saving}
                className={`flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold text-white transition-all transform hover:scale-105 shadow-lg ${saving
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700'
                  }`}
              >
                <MdSave size={24} />
                {saving ? 'Đang lưu...' : 'Lưu điểm'}
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Success Modal */}
      <GlassmorphismModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Lưu điểm thành công!"
        message={modalMessage}
        type="success"
        autoClose={2000}
      />

      {/* Image Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-4xl max-h-screen w-full flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center gap-3">
              <button
                onClick={() => setSelectedImage(null)}
                className="px-4 py-2 bg-white text-gray-800 hover:bg-gray-200 rounded-lg font-medium transition flex items-center gap-2"
              >
                <MdClose size={20} />
                Đóng
              </button>
              <a
                href={selectedImage || '#'}
                download
                className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg font-medium transition"
              >
                Tải xuống
              </a>
            </div>
            <div className="bg-white rounded-lg p-2 max-w-full max-h-[70vh] overflow-auto">
              <img
                src={selectedImage || ''}
                alt="Preview"
                className="max-w-full h-auto"
                style={{ maxHeight: '65vh' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
