import React, { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import MathEditor from './MathEditor'
import GlassModal from '../app/components/common/GlassModal'

// 🖼️ Utility function to render HTML content with images (GridFS + Base64 support)
const renderHTMLContent = (content: string) => {
  if (!content) return null;
  
  // Parse img tags and convert to React elements
  const imgRegex = /<img\s+([^>]*?)>/gi;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = imgRegex.exec(content)) !== null) {
    // Add text before the image
    if (match.index > lastIndex) {
      const textBefore = content.substring(lastIndex, match.index);
      if (textBefore.trim()) {
        parts.push(<span key={`text-${lastIndex}`}>{textBefore}</span>);
      }
    }

    // Parse img attributes
    const imgTag = match[0];
    const srcMatch = /src="([^"]*)"/.exec(imgTag);
    const altMatch = /alt="([^"]*)"/.exec(imgTag);

    if (srcMatch) {
      const src = srcMatch[1];
      
      // Determine image source type and handle accordingly
      let imageSrc = src;
      let loadingProps = {};
      
      if (src.startsWith('/api/images/')) {
        // GridFS image - add loading and error handling
        loadingProps = {
          loading: 'lazy' as const,
          onError: (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
            console.error('❌ Failed to load GridFS image:', src);
            // Optionally set a fallback image
            // (e.target as HTMLImageElement).src = '/placeholder-image.png';
          },
          onLoad: () => {
            console.log('✅ GridFS image loaded:', src);
          }
        };
      } else if (src.startsWith('data:image/')) {
        // Base64 image - no special handling needed
        console.log('📷 Rendering base64 image');
      } else {
        // Regular URL image
        loadingProps = {
          loading: 'lazy' as const
        };
      }

      parts.push(
        <img
          key={`img-${match.index}`}
          src={imageSrc}
          alt={altMatch ? altMatch[1] : 'Image'}
          className="max-w-full h-auto rounded-lg border shadow-sm my-2"
          style={{ maxHeight: '200px' }}
          {...loadingProps}
        />
      );
    }

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (lastIndex < content.length) {
    const remainingText = content.substring(lastIndex);
    if (remainingText.trim()) {
      parts.push(<span key={`text-${lastIndex}`}>{remainingText}</span>);
    }
  }

  // If no images found, return the original text
  if (parts.length === 0) {
    return <span>{content}</span>;
  }

  return <div className="space-y-2">{parts}</div>;
};

interface TakeTestProps {
  testId: string
  sessionData: any
}

interface Question {
  question: string // Keep for backward compatibility
  questionText?: string // Primary field from database
  answers: string[]
  correctAnswer: string | string[] // Support multiple correct answers
  type: string // '1A' = single choice, '2A' = multiple choice, 'FORM' = fill-in, 'WRITING' = essay
  formFields?: Array<{
    id: string
    label: string
    type: 'text' | 'number' | 'email'
    required?: boolean
  }>
  maxFileSize?: number // For WRITING questions (in MB)
  allowedFileTypes?: string[] // For WRITING questions
}

export default function TakeTestComponent({ testId, sessionData }: TakeTestProps) {
  const router = useRouter()
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [selectedAnswers, setSelectedAnswers] = useState<{[key: number]: any}>({}) // Support various answer types
  const [timeRemaining, setTimeRemaining] = useState(sessionData.remainingTime || 0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState<{[key: number]: File[]}>({}) // Store uploaded files
  const [writingTexts, setWritingTexts] = useState<{[key: number]: string}>({}) // Store essay texts
  
  // 🎨 New UI states
  const [viewMode, setViewMode] = useState<'single' | 'multiple'>('single') // View mode toggle
  const [questionsPerPage] = useState(5) // Number of questions in multiple view
  const [currentPageIndex, setCurrentPageIndex] = useState(0) // For multiple view pagination
  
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
  
  const questions: Question[] = sessionData.shuffledQuestions || []
  const currentQuestion = questions[currentQuestionIndex]
  const totalQuestions = questions.length

  // 🔄 Khôi phục câu trả lời đã chọn từ session
  useEffect(() => {
    if (sessionData.selectedAnswers && Object.keys(sessionData.selectedAnswers).length > 0) {
      // Safe logging without large base64 content
      const safelog = (obj: any) => {
        if (!obj) return obj
        const safe: any = {}
        for (const [key, value] of Object.entries(obj)) {
          if (typeof value === 'string' && value.includes('data:image/')) {
            safe[key] = `[BASE64_IMAGE:${value.length}chars]`
          } else if (typeof value === 'string' && value.length > 200) {
            safe[key] = `[LONG_STRING:${value.length}chars]`
          } else {
            safe[key] = value
          }
        }
        return safe
      }

      console.log('🔄 Restoring selected answers:', {
        raw: safelog(sessionData.selectedAnswers),
        keys: Object.keys(sessionData.selectedAnswers),
        types: Object.entries(sessionData.selectedAnswers).map(([k, v]) => [k, typeof v, Array.isArray(v)])
      })
      setSelectedAnswers(sessionData.selectedAnswers)
    }
  }, [sessionData.selectedAnswers])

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
  const saveAnswerToServer = useCallback(async (questionIndex: number, answer: any) => {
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
          selectedAnswer: answer, // Send raw data - will be serialized by JSON.stringify
          timestamp: new Date().toISOString()
        })
      })

      const result = await response.json()
      
      if (result.success) {
        setLastSaved(new Date())
        const safeAnswer = typeof answer === 'string' && answer.includes('data:image/') 
          ? `[BASE64_IMAGE:${answer.length}chars]`
          : typeof answer === 'string' && answer.length > 200
          ? `[LONG_STRING:${answer.length}chars]`
          : answer
        console.log('✅ Answer saved:', { questionIndex, answer: safeAnswer })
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

  // 📝 Handle different types of answer selection
  const handleAnswerSelect = useCallback((answerValue: any, questionType: string = '1A', targetQuestionIndex?: number) => {
    const normalizedType = questionType.toUpperCase() // Normalize case
    const questionIndex = targetQuestionIndex !== undefined ? targetQuestionIndex : currentQuestionIndex
    let finalAnswer = answerValue

    if (normalizedType === '2A') {
      // Multiple choice - toggle selection (ensure clean array)
      let currentAnswers = selectedAnswers[questionIndex] || []
      
      console.log('🔄 Multiple choice DEBUG - Before processing:', {
        currentAnswers,
        type: typeof currentAnswers,
        isArray: Array.isArray(currentAnswers),
        stringValue: typeof currentAnswers === 'string' ? currentAnswers : null
      })
      
      // Parse if string (from restore)
      if (typeof currentAnswers === 'string') {
        try {
          const parsed = JSON.parse(currentAnswers)
          console.log('🔧 Parsed string to:', parsed, 'Type:', typeof parsed, 'IsArray:', Array.isArray(parsed))
          currentAnswers = parsed
        } catch (e) {
          console.warn('❌ Failed to parse currentAnswers string:', currentAnswers, 'Error:', e)
          currentAnswers = []
        }
      }
      
      const answerArray = Array.isArray(currentAnswers) ? currentAnswers : []
      
      if (answerArray.includes(answerValue)) {
        // Uncheck - remove from array
        finalAnswer = answerArray.filter(a => a !== answerValue)
      } else {
        // Check - add to array (max 2 answers for 2A)
        if (answerArray.length >= 2) {
          // Already have 2 answers, don't add more
          console.log('⚠️ Maximum 2 answers reached for 2A question')
          return // Don't update if already at max
        }
        finalAnswer = [...answerArray, answerValue]
      }
      
      console.log('🔄 Multiple choice update:', {
        questionIndex: questionIndex,
        answerValue,
        currentAnswers: answerArray,
        finalAnswer,
        finalType: typeof finalAnswer,
        finalIsArray: Array.isArray(finalAnswer)
      })
    } else if (normalizedType === 'FORM') {
      // Form fields - merge with existing form data
      const currentForm = selectedAnswers[questionIndex] || {}
      finalAnswer = { ...currentForm, ...answerValue }
    } else if (normalizedType === 'WRITING') {
      // Writing - combine text and files
      const currentWriting = selectedAnswers[questionIndex] || {}
      finalAnswer = { ...currentWriting, ...answerValue }
    }

    // Cập nhật local state
    setSelectedAnswers(prev => ({
      ...prev,
      [questionIndex]: finalAnswer
    }))

    // Lưu real-time lên server
    saveAnswerToServer(questionIndex, finalAnswer)
  }, [currentQuestionIndex, selectedAnswers, saveAnswerToServer])

  // 🗂️ Handle file upload for WRITING questions
  const handleFileUpload = useCallback(async (files: FileList, targetQuestionIndex?: number) => {
    const questionIndex = targetQuestionIndex !== undefined ? targetQuestionIndex : currentQuestionIndex
    const maxSize = 5 * 1024 * 1024 // 5MB in bytes
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    
    let totalSize = 0
    const validFiles: File[] = []
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      
      // Check file type
      if (!allowedTypes.includes(file.type)) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'Định dạng không hợp lệ',
          message: `File "${file.name}" không được hỗ trợ. Chỉ chấp nhận: JPG, PNG, GIF, PDF, DOC, DOCX`
        })
        continue
      }
      
      // Check size
      totalSize += file.size
      if (totalSize > maxSize) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'File quá lớn',
          message: 'Tổng dung lượng file vượt quá 5MB. Vui lòng chọn file khác.'
        })
        return
      }
      
      validFiles.push(file)
    }

    if (validFiles.length > 0) {
      try {
        console.log('📤 Starting file upload to GridFS...', validFiles.length, 'files')
        
        // Upload files to GridFS one by one
        const uploadedFileData = await Promise.all(
          validFiles.map(async (file) => {
            const formData = new FormData()
            formData.append('file', file)
            formData.append('studentId', sessionData.studentId)
            formData.append('testId', testId)
            formData.append('questionIndex', questionIndex.toString())
            formData.append('sessionId', sessionData.sessionId)

            const response = await fetch('/api/upload/file', {
              method: 'POST',
              body: formData
            })

            if (!response.ok) {
              const error = await response.json()
              throw new Error(error.message || 'Lỗi upload file')
            }

            const result = await response.json()
            console.log('✅ File uploaded:', result.data)
            
            return {
              fileId: result.data.fileId,
              filename: result.data.filename,
              size: result.data.size,
              mimeType: result.data.mimeType,
              extractedText: result.data.extractedText, // For Word documents
              uploadedAt: result.data.uploadedAt
            }
          })
        )

        // Update answer with GridFS file references instead of Base64
        const question = questions[questionIndex]
        handleAnswerSelect({ 
          files: uploadedFileData,
          totalFiles: uploadedFileData.length,
          totalSize: validFiles.reduce((sum, file) => sum + file.size, 0)
        }, question?.type || 'WRITING', questionIndex)

        // Update local file state for UI display
        setUploadedFiles(prev => ({
          ...prev,
          [questionIndex]: validFiles
        }))

        console.log('🎯 All files uploaded successfully:', uploadedFileData.length)
        
      } catch (error) {
        console.error('❌ Error uploading files:', error)
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi upload',
          message: `Lỗi upload file: ${error instanceof Error ? error.message : 'Lỗi không xác định'}`
        })
      }
    }
  }, [currentQuestionIndex, handleAnswerSelect, questions, sessionData, testId])

  // ✏️ Handle writing text change
  const handleWritingTextChange = useCallback((text: string, targetQuestionIndex?: number) => {
    const questionIndex = targetQuestionIndex !== undefined ? targetQuestionIndex : currentQuestionIndex
    setWritingTexts(prev => ({
      ...prev,
      [questionIndex]: text
    }))

    // Update answer with text using normalized type
    const question = questions[questionIndex]
    handleAnswerSelect({ text }, question?.type || 'WRITING', questionIndex)
  }, [currentQuestionIndex, handleAnswerSelect, questions])

  // 🔄 Navigation between questions
  const goToQuestion = (index: number) => {
    if (index >= 0 && index < totalQuestions) {
      setCurrentQuestionIndex(index)
      // Update page index for multiple view
      if (viewMode === 'multiple') {
        setCurrentPageIndex(Math.floor(index / questionsPerPage))
      }
    }
  }

  // 🎨 Helper function for multiple questions view
  const getCurrentPageQuestions = () => {
    const startIndex = currentPageIndex * questionsPerPage
    const endIndex = Math.min(startIndex + questionsPerPage, totalQuestions)
    return questions.slice(startIndex, endIndex).map((question, relativeIndex) => ({
      ...question,
      absoluteIndex: startIndex + relativeIndex
    }))
  }

  // 🎨 Navigate pages in multiple view
  const goToPage = (pageIndex: number) => {
    const maxPage = Math.ceil(totalQuestions / questionsPerPage) - 1
    if (pageIndex >= 0 && pageIndex <= maxPage) {
      setCurrentPageIndex(pageIndex)
    }
  }

  // 🎨 Render question content for specific index
  const renderQuestionContentForIndex = (questionIndex: number) => {
    const question = questions[questionIndex];
    if (!question) return null;

    const questionType = (question.type || '1A').toUpperCase()
    const rawAnswer = selectedAnswers[questionIndex]
    const currentAnswer = parseAnswerForDisplay(rawAnswer)
    
    // 🖼️ Lấy ảnh câu hỏi từ session data cho multiple view
    const questionImage = sessionData.questionImages?.[questionIndex]

    switch (questionType) {
      case '1A': // Single choice
        return (
          <div className="space-y-4">
            {/* Hiển thị ảnh câu hỏi nếu có */}
            {questionImage && (
              <div className="mb-4">
                <img 
                  src={questionImage} 
                  alt="Hình ảnh câu hỏi"
                  className="max-w-full h-auto rounded-lg border shadow-sm"
                  style={{ maxHeight: '300px' }}
                />
              </div>
            )}
            
            <div className="space-y-3">
              {(sessionData.answerOrders?.[questionIndex] || 
                question.answers?.map((_: any, idx: number) => idx) || []
              ).map((answerIndex: number) => (
              <label
                key={answerIndex}
                className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors hover:bg-gray-50 ${
                  currentAnswer === question.answers[answerIndex]
                    ? 'bg-blue-50 border-blue-300'
                    : 'border-gray-200'
                }`}
              >
                <input
                  type="radio"
                  name={`question-${questionIndex}`}
                  value={answerIndex}
                  checked={currentAnswer === question.answers[answerIndex]}
                  onChange={() => {
                    handleAnswerSelect(question.answers[answerIndex], question.type || '1A', questionIndex);
                  }}
                  className="mt-1"
                />
                <div className="flex-1 text-gray-800 select-none">
                  {String.fromCharCode(65 + answerIndex)}. {renderHTMLContent(question.answers[answerIndex])}
                </div>
              </label>
            ))}
            </div>
          </div>
        )

      case '2A': // Multiple choice
        return (
          <div className="space-y-4">
            {/* Hiển thị ảnh câu hỏi nếu có */}
            {questionImage && (
              <div className="mb-4">
                <img 
                  src={questionImage} 
                  alt="Hình ảnh câu hỏi"
                  className="max-w-full h-auto rounded-lg border shadow-sm"
                  style={{ maxHeight: '300px' }}
                />
              </div>
            )}
            
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <span className="text-blue-700 text-sm font-medium">
                📝 Câu hỏi nhiều đáp án - Bạn có thể chọn nhiều đáp án
              </span>
            </div>
            
            <div className="space-y-3">
              {(sessionData.answerOrders?.[questionIndex] || 
                question.answers?.map((_: any, idx: number) => idx) || []
              ).map((answerIndex: number) => (
              <label
                key={answerIndex}
                className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors hover:bg-gray-50 ${
                  Array.isArray(currentAnswer) && currentAnswer.includes(question.answers[answerIndex])
                    ? 'bg-green-50 border-green-300'
                    : 'border-gray-200'
                }`}
              >
                <input
                  type="checkbox"
                  value={answerIndex}
                  checked={Array.isArray(currentAnswer) && currentAnswer.includes(question.answers[answerIndex])}
                  onChange={() => {
                    handleAnswerSelect(question.answers[answerIndex], question.type || '2A', questionIndex);
                  }}
                  className="mt-1"
                />
                <div className="flex-1 text-gray-800 select-none">
                  {String.fromCharCode(65 + answerIndex)}. {renderHTMLContent(question.answers[answerIndex])}
                </div>
              </label>
            ))}
            </div>
          </div>
        )

      case 'FORM': // Fill-in form
        return (
          <div className="space-y-4">
            {/* Hiển thị ảnh câu hỏi nếu có */}
            {questionImage && (
              <div className="mb-4">
                <img 
                  src={questionImage} 
                  alt="Hình ảnh câu hỏi"
                  className="max-w-full h-auto rounded-lg border shadow-sm"
                  style={{ maxHeight: '300px' }}
                />
              </div>
            )}
            
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <span className="text-green-700 text-sm font-medium">
                📝 Câu hỏi điền form - Vui lòng điền thông tin
              </span>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Câu trả lời của bạn:
              </label>
              <input
                type="text"
                placeholder="Nhập câu trả lời..."
                value={currentAnswer || ''}
                onChange={(e) => {
                  handleAnswerSelect(e.target.value, question.type || 'FORM', questionIndex);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
            </div>
          </div>
        )

      case 'WRITING': // Essay with file upload
        return (
          <div className="space-y-6">
            {/* Hiển thị ảnh câu hỏi nếu có */}
            {questionImage && (
              <div className="mb-4">
                <img 
                  src={questionImage} 
                  alt="Hình ảnh câu hỏi"
                  className="max-w-full h-auto rounded-lg border shadow-sm"
                  style={{ maxHeight: '300px' }}
                />
              </div>
            )}
            
            <div className="mb-4 p-3 bg-purple-50 border border-purple-200 rounded-lg">
              <span className="text-purple-700 text-sm font-medium">
                ✏️ Câu hỏi tự luận - Soạn thảo nội dung hoặc nộp file (tối đa 5MB)
              </span>
            </div>
            
            {/* Math-enabled text editor */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Nội dung bài làm:</label>
              <MathEditor
                value={writingTexts[questionIndex] || currentAnswer?.text || ''}
                onChange={(value) => {
                  handleWritingTextChange(value, questionIndex);
                }}
                placeholder="Nhập nội dung bài làm... Sử dụng $công thức$ cho toán học"
              />
            </div>

            {/* File upload */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Nộp file (tùy chọn):</label>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.gif,.pdf,.doc,.docx"
                onChange={(e) => {
                  if (e.target.files) {
                    handleFileUpload(e.target.files, questionIndex);
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
              <div className="text-xs text-gray-500">
                Hỗ trợ: JPG, PNG, GIF, PDF, DOC, DOCX. Tối đa 5MB tổng cộng.
              </div>

              {/* Show uploaded files */}
              {uploadedFiles[questionIndex]?.length > 0 && (
                <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                  <div className="text-sm font-medium text-gray-700 mb-2">File đã tải lên:</div>
                  <div className="space-y-2">
                    {uploadedFiles[questionIndex].map((file, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-white border border-gray-200 rounded">
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                          <span>📎</span>
                          <span className="font-medium">{file.name}</span>
                          <span className="text-xs text-gray-500">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                        </div>
                        <span className="text-xs text-green-600 font-medium">✓ Đã lưu</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )

      default:
        return null;
    }
  };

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
        // Chuyển thẳng đến trang kết quả khi hết thời gian
        router.push(`/test-result/${result.resultId || 'auto'}`)
      } else {
        throw new Error(result.message || 'Lỗi tự động nộp bài')
      }
    } catch (error) {
      console.error('Auto submit error:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi nộp bài',
        message: 'Lỗi khi tự động nộp bài. Vui lòng liên hệ giám thị.'
      })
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
      
      console.log('📤 Submit response:', result)
      console.log('📄 attemptId:', result.result?.attemptId)
      
      if (result.success) {
        // Chuyển thẳng đến trang kết quả, không hiển thị alert
        const redirectUrl = `/test-result/${result.result.attemptId}`
        console.log('🔗 Redirecting to:', redirectUrl)
        router.push(redirectUrl)
      } else {
        throw new Error(result.message || 'Lỗi khi nộp bài')
      }
    } catch (error) {
      console.error('Submit error:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi nộp bài',
        message: 'Lỗi khi nộp bài. Vui lòng thử lại.'
      })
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

  // 🔧 Helper function to parse answer correctly for display
  const parseAnswerForDisplay = (answer: any) => {
    if (typeof answer === 'string') {
      try {
        // Try to parse if it's a JSON string
        return JSON.parse(answer)
      } catch {
        // If parsing fails, return as string
        return answer
      }
    }
    return answer
  }

  // 🎨 Render question content based on type
  const renderQuestionContent = () => {
    const questionType = (currentQuestion.type || '1A').toUpperCase() // Normalize to uppercase
    const rawAnswer = selectedAnswers[currentQuestionIndex]
    const currentAnswer = parseAnswerForDisplay(rawAnswer)
    
    // 🖼️ Lấy ảnh câu hỏi từ session data
    const questionImage = sessionData.questionImages?.[currentQuestionIndex]

    console.log('🎨 Render answer debug:', {
      questionIndex: currentQuestionIndex,
      questionType,
      rawAnswer,
      currentAnswer,
      rawType: typeof rawAnswer,
      parsedType: typeof currentAnswer,
      isArray: Array.isArray(currentAnswer),
      hasImage: !!questionImage
    })

    switch (questionType) {
      case '1A': // Single choice
        return (
          <div className="space-y-4">
            {/* Hiển thị ảnh câu hỏi nếu có */}
            {questionImage && (
              <div className="mb-4">
                <img 
                  src={questionImage} 
                  alt="Hình ảnh câu hỏi"
                  className="max-w-full h-auto rounded-lg border shadow-sm"
                  style={{ maxHeight: '400px' }}
                />
              </div>
            )}
            
            {/* Danh sách đáp án */}
            <div className="space-y-3">
              {(sessionData.answerOrders?.[currentQuestionIndex] || 
                currentQuestion.answers?.map((_: any, idx: number) => idx) || []
              ).map((answerIndex: number) => (
                <label
                  key={answerIndex}
                  className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-colors hover:bg-gray-50 ${
                    currentAnswer === answerIndex.toString()
                      ? 'bg-blue-50 border-blue-300'
                      : 'border-gray-200'
                  }`}
                >
                  <input
                    type="radio"
                    name={`question-${currentQuestionIndex}`}
                    value={answerIndex}
                    checked={currentAnswer === currentQuestion.answers[answerIndex]}
                    onChange={() => handleAnswerSelect(currentQuestion.answers[answerIndex], currentQuestion.type || '1A')}
                    className="mt-1"
                  />
                  <div className="flex-1 text-gray-800">
                    {String.fromCharCode(65 + answerIndex)}. {renderHTMLContent(currentQuestion.answers[answerIndex])}
                  </div>
                </label>
              ))}
            </div>
          </div>
        )

      case '2A': // Multiple choice
        return (
          <div className="space-y-4">
            {/* Hiển thị ảnh câu hỏi nếu có */}
            {questionImage && (
              <div className="mb-4">
                <img 
                  src={questionImage} 
                  alt="Hình ảnh câu hỏi"
                  className="max-w-full h-auto rounded-lg border shadow-sm"
                  style={{ maxHeight: '400px' }}
                />
              </div>
            )}
            
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <span className="text-blue-700 text-sm font-medium">
                📝 Câu hỏi nhiều đáp án đúng - Chọn tối đa 2 đáp án
              </span>
            </div>
            
            <div className="space-y-3">
              {(sessionData.answerOrders?.[currentQuestionIndex] || 
                currentQuestion.answers?.map((_: any, idx: number) => idx) || []
              ).map((answerIndex: number) => (
                <label
                  key={answerIndex}
                  className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-colors hover:bg-gray-50 ${
                    Array.isArray(currentAnswer) && currentAnswer.includes(currentQuestion.answers[answerIndex])
                      ? 'bg-green-50 border-green-300'
                      : 'border-gray-200'
                  }`}
                >
                  <input
                    type="checkbox"
                    value={answerIndex}
                    checked={Array.isArray(currentAnswer) && currentAnswer.includes(currentQuestion.answers[answerIndex])}
                    onChange={() => handleAnswerSelect(currentQuestion.answers[answerIndex], currentQuestion.type || '2A')}
                    className="mt-1"
                  />
                  <div className="flex-1 text-gray-800">
                    {String.fromCharCode(65 + answerIndex)}. {renderHTMLContent(currentQuestion.answers[answerIndex])}
                  </div>
                </label>
              ))}
            </div>
          </div>
        )

      case 'FORM': // Fill-in form (also handles "Form")
        return (
          <div className="space-y-4">
            {/* Hiển thị ảnh câu hỏi nếu có */}
            {questionImage && (
              <div className="mb-4">
                <img 
                  src={questionImage} 
                  alt="Hình ảnh câu hỏi"
                  className="max-w-full h-auto rounded-lg border shadow-sm"
                  style={{ maxHeight: '400px' }}
                />
              </div>
            )}
            
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <span className="text-green-700 text-sm font-medium">
                📝 Câu hỏi điền form - Vui lòng điền thông tin vào các ô bên dưới
              </span>
            </div>
            
            {/* If formFields exist, render structured form */}
            {currentQuestion.formFields && currentQuestion.formFields.length > 0 ? (
              currentQuestion.formFields.map((field) => (
                <div key={field.id} className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  <input
                    type={field.type}
                    placeholder={`Nhập ${field.label.toLowerCase()}`}
                    value={currentAnswer?.[field.id] || ''}
                    onChange={(e) => handleAnswerSelect({ [field.id]: e.target.value }, currentQuestion.type || 'FORM')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    required={field.required}
                  />
                </div>
              ))
            ) : (
              /* Simple fill-in-the-blank */
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Câu trả lời của bạn:
                </label>
                <input
                  type="text"
                  placeholder="Nhập câu trả lời..."
                  value={currentAnswer || ''}
                  onChange={(e) => handleAnswerSelect(e.target.value, currentQuestion.type || 'FORM')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>
            )}
          </div>
        )

      case 'WRITING': // Essay with file upload (also handles "Writing")
        return (
          <div className="space-y-6">
            {/* Hiển thị ảnh câu hỏi nếu có */}
            {questionImage && (
              <div className="mb-4">
                <img 
                  src={questionImage} 
                  alt="Hình ảnh câu hỏi"
                  className="max-w-full h-auto rounded-lg border shadow-sm"
                  style={{ maxHeight: '400px' }}
                />
              </div>
            )}
            
            <div className="mb-4 p-3 bg-purple-50 border border-purple-200 rounded-lg">
              <span className="text-purple-700 text-sm font-medium">
                ✏️ Câu hỏi tự luận - Soạn thảo nội dung hoặc nộp file (tối đa 5MB)
              </span>
            </div>
            
            {/* Math-enabled text editor */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Nội dung bài làm:</label>
              <MathEditor
                value={writingTexts[currentQuestionIndex] || currentAnswer?.text || ''}
                onChange={(value) => handleWritingTextChange(value)}
                placeholder="Nhập nội dung bài làm... Sử dụng $công thức$ cho toán học"
              />
            </div>

            {/* File upload */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Nộp file (tùy chọn):</label>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.gif,.pdf,.doc,.docx"
                onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
              <div className="text-xs text-gray-500">
                Hỗ trợ: JPG, PNG, GIF, PDF, DOC, DOCX. Tối đa 5MB tổng cộng.
              </div>

              {/* Show uploaded files */}
              {uploadedFiles[currentQuestionIndex]?.length > 0 && (
                <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                  <div className="text-sm font-medium text-gray-700 mb-2">File đã tải lên:</div>
                  <div className="space-y-2">
                    {uploadedFiles[currentQuestionIndex].map((file, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-white border border-gray-200 rounded">
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                          <span>📎</span>
                          <span className="font-medium">{file.name}</span>
                          <span className="text-xs text-gray-500">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                        </div>
                        <span className="text-xs text-green-600 font-medium">✓ Đã lưu</span>
                      </div>
                    ))}
                  </div>
                  
                  {/* Show extracted text preview for Word documents */}
                  {currentAnswer?.files?.some((f: any) => f.extractedText) && (
                    <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded">
                      <div className="text-sm font-medium text-blue-700 mb-2">📄 Nội dung text trích xuất từ Word:</div>
                      <div className="text-xs text-blue-600 max-h-24 overflow-y-auto">
                        {currentAnswer.files
                          .filter((f: any) => f.extractedText)
                          .map((f: any, idx: number) => (
                            <div key={idx} className="mb-2">
                              <strong>{f.filename}:</strong> {f.extractedText.slice(0, 200)}
                              {f.extractedText.length > 200 && '...'}
                            </div>
                          ))
                        }
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )

      default:
        return (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <span className="text-red-700">Loại câu hỏi không được hỗ trợ: {questionType}</span>
          </div>
        )
    }
  }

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
            {viewMode === 'single' 
              ? `Câu ${currentQuestionIndex + 1}/${totalQuestions}`
              : `Trang ${currentPageIndex + 1}/${Math.ceil(totalQuestions / questionsPerPage)}`
            }
          </span>
          
          {/* 🎨 View Mode Toggle */}
          <div className="flex items-center gap-1 bg-white rounded-lg p-1 shadow-sm border">
            <button
              onClick={() => setViewMode('single')}
              className={`px-3 py-1 rounded text-sm font-medium transition-all duration-200 ${
                viewMode === 'single' 
                  ? 'bg-blue-500 text-white shadow-sm' 
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              📄 1 câu
            </button>
            <button
              onClick={() => setViewMode('multiple')}
              className={`px-3 py-1 rounded text-sm font-medium transition-all duration-200 ${
                viewMode === 'multiple' 
                  ? 'bg-blue-500 text-white shadow-sm' 
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              📋 5 câu
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {/* Progress */}
          <div className="text-sm text-gray-600">
            {answeredCount}/{totalQuestions} câu đã làm ({progressPercent}%)
          </div>
          
          {/* Timer */}
          <div className={`px-3 py-1 rounded-lg font-mono text-lg ${
            timeRemaining <= 300 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
          }`}>
            ⏰ {formatTime(timeRemaining)}
          </div>
        </div>
      </div>

      {/* Save status indicators */}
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
        {/* Question navigation sidebar - Sticky when in multiple view */}
        <div className="lg:col-span-1">
          <div className={`bg-white border rounded-lg ${viewMode === 'multiple' ? 'lg:sticky lg:top-4' : ''}`}>
            <div className="p-4 border-b">
              <h3 className="text-sm font-medium">Danh sách câu hỏi</h3>
            </div>
            <div className="p-4">
              <div className="grid grid-cols-5 lg:grid-cols-3 gap-2 max-h-96 overflow-y-auto">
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
          {viewMode === 'single' ? (
            /* Single Question View */
            <div className="bg-white border rounded-lg">
              <div className="p-4 border-b">
                <h3 className="text-lg font-medium mb-3">
                  Câu {currentQuestionIndex + 1}: 
                </h3>
                <div className="text-gray-800">
                  {renderHTMLContent(currentQuestion.question)}
                </div>
              </div>
              <div className="p-4">
                {renderQuestionContent()}

                {/* Navigation buttons */}
                <div className="flex justify-between items-center mt-6 pt-4 border-t">
                  <button
                    onClick={() => goToQuestion(currentQuestionIndex - 1)}
                    disabled={currentQuestionIndex === 0}
                    className={`px-4 py-2 rounded flex items-center gap-2 ${
                      currentQuestionIndex === 0
                        ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    ← Câu trước
                  </button>

                  <div className="flex items-center gap-4">
                    <span className="text-sm text-gray-600">
                      {currentQuestionIndex + 1} / {totalQuestions}
                    </span>
                    
                    <button
                      onClick={() => setShowSubmitConfirm(true)}
                      className="px-6 py-2 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg hover:from-green-600 hover:to-green-700 shadow-md transition-all duration-200"
                    >
                      📤 Nộp bài
                    </button>
                  </div>

                  <button
                    onClick={() => goToQuestion(currentQuestionIndex + 1)}
                    disabled={currentQuestionIndex === totalQuestions - 1}
                    className={`px-4 py-2 rounded flex items-center gap-2 ${
                      currentQuestionIndex === totalQuestions - 1
                        ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    Câu sau →
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Multiple Questions View */
            <div className="space-y-6">
              {getCurrentPageQuestions().map((question) => (
                <div key={question.absoluteIndex} className="bg-white border rounded-lg shadow-sm">
                  <div className="p-4 border-b bg-gray-50">
                    <h3 className="text-lg font-medium mb-3">
                      Câu {question.absoluteIndex + 1}: 
                    </h3>
                    <div className="text-gray-800">
                      {renderHTMLContent(question.question)}
                    </div>
                  </div>
                  <div className="p-4">
                    {renderQuestionContentForIndex(question.absoluteIndex)}
                  </div>
                </div>
              ))}
              
              {/* Page navigation and submit */}
              <div className="bg-white border rounded-lg p-4">
                <div className="flex justify-between items-center">
                  <button
                    onClick={() => goToPage(currentPageIndex - 1)}
                    disabled={currentPageIndex === 0}
                    className={`px-4 py-2 rounded flex items-center gap-2 ${
                      currentPageIndex === 0
                        ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    ← Trang trước
                  </button>
                  
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-gray-600">
                      Trang {currentPageIndex + 1}/{Math.ceil(totalQuestions / questionsPerPage)}
                    </span>
                    
                    <button
                      onClick={() => setShowSubmitConfirm(true)}
                      className="px-6 py-2 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg hover:from-green-600 hover:to-green-700 shadow-md transition-all duration-200"
                    >
                      📤 Nộp bài
                    </button>
                  </div>
                  
                  <button
                    onClick={() => goToPage(currentPageIndex + 1)}
                    disabled={currentPageIndex === Math.ceil(totalQuestions / questionsPerPage) - 1}
                    className={`px-4 py-2 rounded flex items-center gap-2 ${
                      currentPageIndex === Math.ceil(totalQuestions / questionsPerPage) - 1
                        ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    Trang sau →
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Submit confirmation modal with Glassmorphism */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Glassmorphism background overlay */}
          <div 
            className="absolute inset-0 bg-gradient-to-br from-blue-400/30 via-purple-500/20 to-pink-500/30 backdrop-blur-md"
            onClick={() => setShowSubmitConfirm(false)}
          />
          
          {/* Modal content with glassmorphism */}
          <div className="relative bg-white/20 backdrop-blur-xl border border-white/30 rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
            {/* Gradient background overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/20 to-transparent" />
            
            {/* Content */}
            <div className="relative z-10">
              {/* Header with gradient */}
              <div className="p-6 border-b border-white/20 bg-gradient-to-r from-blue-500/10 to-purple-500/10">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-500/20 rounded-full">
                    <span className="text-2xl">📤</span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-800">
                    Xác nhận nộp bài
                  </h3>
                </div>
              </div>
              
              {/* Body */}
              <div className="p-6">
                {/* Stats card */}
                <div className="mb-6 p-4 bg-white/30 backdrop-blur-sm rounded-xl border border-white/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">📊</span>
                      <div>
                        <div className="text-sm text-gray-600">Tiến độ làm bài</div>
                        <div className="text-lg font-bold text-gray-800">
                          {answeredCount}/{totalQuestions} câu
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-green-600">
                        {Math.round((answeredCount / totalQuestions) * 100)}%
                      </div>
                      <div className="text-xs text-gray-500">hoàn thành</div>
                    </div>
                  </div>
                  
                  {/* Progress bar */}
                  <div className="mt-3 w-full bg-white/20 rounded-full h-2 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-green-400 to-green-600 transition-all duration-300"
                      style={{ width: `${(answeredCount / totalQuestions) * 100}%` }}
                    />
                  </div>
                </div>
                
                <div className="text-center mb-6">
                  <p className="text-gray-700 text-lg">
                    {answeredCount === totalQuestions ? (
                      <>
                        <span className="text-green-600 font-semibold">🎉 Hoàn thành!</span>
                        <br />
                        Bạn đã trả lời tất cả câu hỏi.
                      </>
                    ) : (
                      <>
                        Còn <span className="font-bold text-orange-600">{totalQuestions - answeredCount}</span> câu chưa làm.
                        <br />
                        Bạn có chắc muốn nộp bài?
                      </>
                    )}
                  </p>
                </div>
                
                {/* Action buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowSubmitConfirm(false)}
                    className="flex-1 px-6 py-3 bg-white/30 backdrop-blur-sm border border-white/40 text-gray-700 rounded-xl hover:bg-white/40 transition-all duration-200 font-medium"
                  >
                    ❌ Hủy
                  </button>
                  <button
                    onClick={handleManualSubmit}
                    disabled={isSubmitting}
                    className={`flex-1 px-6 py-3 rounded-xl font-medium transition-all duration-200 ${
                      isSubmitting
                        ? 'bg-gray-400/50 text-gray-600 cursor-not-allowed backdrop-blur-sm'
                        : 'bg-gradient-to-r from-green-500 to-green-600 text-white shadow-lg hover:shadow-xl hover:from-green-600 hover:to-green-700 transform hover:scale-105'
                    }`}
                  >
                    {isSubmitting ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        Đang nộp...
                      </span>
                    ) : (
                      '✅ Nộp bài'
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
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