import React, { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import MathEditor from './MathEditor'
import TestSubmissionResult from './TestSubmissionResult'
import GlassModal from '../app/components/common/GlassModal'
import ExamSecurityMonitor from './ExamSecurityMonitor'

// 🖼️ Utility function to render HTML content with images (GridFS + Base64 support) and formatting (superscript, subscript)
const renderHTMLContent = (content: string, imageMap?: Record<string, string>) => {
  if (!content) return null;

  let processedContent = content;

  // Process [IMG:uuid] markers using imageMap
  if (imageMap && Object.keys(imageMap).length > 0) {
    const markerRegex = /\[IMG:([^\]]+)\]/g;
    processedContent = processedContent.replace(markerRegex, (match, imageId) => {
      const imageSrc = imageMap[imageId];
      if (!imageSrc) return match;
      return `<img src="${imageSrc}" alt="Embedded Image" data-image-id="${imageId}" class="rounded-lg border shadow-sm my-2" style="max-width:100%; max-height:200px; height:auto; display:block;" />`;
    });
  }

  // If content contains HTML tags (img, sup, sub), use dangerouslySetInnerHTML for proper rendering
  if (processedContent.includes('<img') || processedContent.includes('<sup>') || processedContent.includes('<sub>')) {
    // Add responsive classes to images
    processedContent = processedContent.replace(
      /<img([^>]*)>/gi,
      (match, attrs) => {
        // Check if it already has style
        if (!attrs.includes('style=')) {
          return `<img${attrs} style="max-width:100%; max-height:200px; height:auto;" class="rounded-lg border shadow-sm my-2">`;
        }
        return match;
      }
    );

    return (
      <span
        className="inline-block"
        dangerouslySetInnerHTML={{ __html: processedContent }}
      />
    );
  }

  // For plain text content, return as-is
  return <span>{processedContent}</span>;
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
  points?: number // Điểm số của câu hỏi
  formFields?: Array<{
    id: string
    label: string
    type: 'text' | 'number' | 'email'
    required?: boolean
  }>
  maxFileSize?: number // For WRITING questions (in MB)
  allowedFileTypes?: string[] // For WRITING questions
  imageMap?: Record<string, string>
}

export default function TakeTestComponent({ testId, sessionData }: TakeTestProps) {
  const router = useRouter()
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [selectedAnswers, setSelectedAnswers] = useState<{ [key: number]: any }>({}) // Support various answer types
  const [timeRemaining, setTimeRemaining] = useState(sessionData.remainingTime || 0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState<{ [key: number]: File[] }>({}) // Store uploaded files
  const [writingTexts, setWritingTexts] = useState<{ [key: number]: string }>({}) // Store essay texts
  const [isForceLoggedOut, setIsForceLoggedOut] = useState(false) // Track force logout state

  // 🎨 New UI states
  const [viewMode, setViewMode] = useState<'single' | 'multiple'>('single') // View mode toggle
  const [questionsPerPage] = useState(5) // Number of questions in multiple view
  const [currentPageIndex, setCurrentPageIndex] = useState(0) // For multiple view pagination

  // 📊 Submission result state
  const [submissionResult, setSubmissionResult] = useState<{
    attemptId: string
    hasEssayQuestions: boolean
    score?: number
    correctAnswers?: number
    totalQuestions: number
    timeSpent: number
  } | null>(null)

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

  const [isOffline, setIsOffline] = useState(false)

  // Bắt sự kiện mất/có mạng
  useEffect(() => {
    const handleOnline = () => setIsOffline(false)
    const handleOffline = () => setIsOffline(true)

    // Set initial state
    setIsOffline(!navigator.onLine)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const questions: Question[] = sessionData.shuffledQuestions || []
  const currentQuestion = questions[currentQuestionIndex]
  const totalQuestions = questions.length

  // Debug: Check if points are loaded
  useEffect(() => {
    if (currentQuestion) {
      console.log('📊 Current question debug:', {
        index: currentQuestionIndex,
        hasPoints: currentQuestion.points !== undefined,
        points: currentQuestion.points,
        question: currentQuestion.question?.substring(0, 50)
      })
    }
  }, [currentQuestionIndex, currentQuestion])

  // 🔄 Khôi phục câu trả lời đã chọn từ session
  const [prevSessionAnswers, setPrevSessionAnswers] = useState(sessionData.selectedAnswers)
  if (sessionData.selectedAnswers !== prevSessionAnswers) {
    setPrevSessionAnswers(sessionData.selectedAnswers)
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

      // 🔧 CRITICAL FIX: Parse JSON strings back to objects/arrays before setting state
      const parsedAnswers: { [key: number]: any } = {}
      Object.entries(sessionData.selectedAnswers).forEach(([key, value]) => {
        let parsedValue = value

        // Parse JSON strings
        if (typeof value === 'string') {
          try {
            parsedValue = JSON.parse(value)
            console.log(` Parsed answer ${key}:`, { from: typeof value, to: typeof parsedValue, isArray: Array.isArray(parsedValue) })
          } catch {
            // Not a JSON string, keep as is
            parsedValue = value
          }
        }

        parsedAnswers[parseInt(key)] = parsedValue
      })

      console.log('📦 Setting parsed answers:', parsedAnswers)
      setSelectedAnswers(parsedAnswers)

      // 🔧 Khôi phục writingTexts từ selectedAnswers
      const restoredWritingTexts: { [key: number]: string } = {}
      Object.entries(sessionData.selectedAnswers).forEach(([key, value]) => {
        const questionIndex = parseInt(key)
        const question = questions[questionIndex]

        // Chỉ xử lý câu WRITING
        if (question?.type?.toUpperCase() === 'WRITING') {
          let answerData = value

          // Parse nếu là string
          if (typeof value === 'string') {
            try {
              answerData = JSON.parse(value)
            } catch {
              answerData = value
            }
          }

          // Lấy text nếu có
          if (typeof answerData === 'object' && answerData !== null && 'text' in answerData) {
            restoredWritingTexts[questionIndex] = (answerData as any).text
          }
        }
      })

      if (Object.keys(restoredWritingTexts).length > 0) {
        console.log('📝 Restored writing texts:', Object.keys(restoredWritingTexts))
        setWritingTexts(restoredWritingTexts)
      }
    }
  }

  // 🆕 Lắng nghe sự kiện force logout - lưu tất cả đáp án trước khi bị đăng xuất
  useEffect(() => {
    const handleForceLogout = async () => {
      console.warn(' TakeTestComponent: Force logout - saving all answers now and disabling security monitor...')
      setIsForceLoggedOut(true) // Disable security monitor immediately

      const savePromises = Object.entries(selectedAnswers)
        .filter(([, answer]) => answer !== null && answer !== undefined)
        .map(([qIndex, answer]) =>
          fetch('/api/test-session/save-answer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId: sessionData.sessionId,
              studentId: sessionData.studentId,
              testId,
              questionIndex: parseInt(qIndex),
              selectedAnswer: JSON.stringify(answer),
              currentQuestionIndex,
              timestamp: new Date().toISOString()
            })
          }).catch(err => console.error(`Failed to save Q${qIndex}:`, err))
        )

      await Promise.allSettled(savePromises)
      console.log(' All answers saved before force logout')
    }

    window.addEventListener('forceLogout', handleForceLogout)
    return () => window.removeEventListener('forceLogout', handleForceLogout)
  }, [selectedAnswers, sessionData, testId, currentQuestionIndex])

  // 🖥️ REMOVED: Auto fullscreen handled by ExamSecurityMonitor now
  // ExamSecurityMonitor will restore fullscreen state from session

  // 🔄 Sync thời gian với server khi component mount và định kỳ
  useEffect(() => {
    const syncTimeWithServer = async () => {
      try {
        const response = await fetch(
          `/api/test-session/save-answer?sessionId=${sessionData.sessionId}&studentId=${sessionData.studentId}&testId=${testId}`
        )
        const result = await response.json()

        if (result.success && result.session) {
          const serverRemainingTime = result.session.remainingTime || 0

          setTimeRemaining((currentTime: number) => {
            console.log(' Server time sync:', {
              serverTime: serverRemainingTime,
              clientTime: currentTime,
              diff: Math.abs(serverRemainingTime - currentTime)
            })

            // Cập nhật thời gian từ server nếu chênh lệch > 5 giây
            if (Math.abs(serverRemainingTime - currentTime) > 5) {
              console.log(' Time difference detected, syncing with server')
              return serverRemainingTime
            }
            return currentTime
          })

          // Nếu server báo hết giờ, tự động submit
          if (serverRemainingTime <= 0) {
            console.log(' Time is up from server - auto submitting')
            if (!isSubmitting) {
              setIsSubmitting(true)
              try {
                const submitResponse = await fetch('/api/auto-submit', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    sessionId: sessionData.sessionId,
                    studentId: sessionData.studentId,
                    testId: testId,
                    reason: 'TIME_EXPIRED'
                  })
                })
                const submitResult = await submitResponse.json()
                if (submitResult.success) {
                  setSubmissionResult({
                    attemptId: submitResult.resultId || 'auto',
                    hasEssayQuestions: submitResult.result?.hasEssayQuestions || false,
                    score: submitResult.result?.score,
                    correctAnswers: submitResult.result?.correctAnswers,
                    totalQuestions: submitResult.result?.totalQuestions || (sessionData.shuffledQuestions?.length || 0),
                    timeSpent: submitResult.result?.timeSpent || (sessionData.testDuration * 60)
                  })
                }
              } catch (error) {
                console.error('Auto submit error:', error)
              }
            }
            return
          }
        }
      } catch (error) {
        console.error('Failed to sync time with server:', error)
      }
    }

    // Sync ngay khi mount
    syncTimeWithServer()

    // Sync mỗi 30 giây
    const syncInterval = setInterval(syncTimeWithServer, 30000)

    return () => clearInterval(syncInterval)
  }, [sessionData.sessionId, sessionData.studentId, sessionData.testDuration, testId, isSubmitting])

  //  Timer countdown
  useEffect(() => {
    if (timeRemaining <= 0) {
      handleAutoSubmit()
      return
    }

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
        console.log(' Answer saved:', { questionIndex, answer: safeAnswer })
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

    console.log(' handleAnswerSelect called:', {
      answerValue,
      questionType,
      normalizedType,
      questionIndex,
      currentSelectedAnswer: selectedAnswers[questionIndex]
    })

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
          console.log(' Maximum 2 answers reached for 2A question')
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
      // Form fields - nếu answerValue là object (structured form), merge; nếu là string (simple input), dùng trực tiếp
      if (typeof answerValue === 'object' && !Array.isArray(answerValue)) {
        const currentForm = selectedAnswers[questionIndex] || {}
        finalAnswer = { ...currentForm, ...answerValue }
      } else {
        // Simple string answer
        finalAnswer = answerValue
      }
    } else if (normalizedType === 'WRITING') {
      // Writing - combine text and files
      const currentWriting = selectedAnswers[questionIndex] || {}
      finalAnswer = { ...currentWriting, ...answerValue }
    } else {
      // 1A or default - single selection
      console.log(' Single choice (1A):', {
        questionIndex,
        answerValue,
        finalAnswer
      })
    }

    console.log('💾 Final answer to save:', {
      questionIndex,
      finalAnswer,
      type: typeof finalAnswer,
      isArray: Array.isArray(finalAnswer)
    })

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
            console.log(' File uploaded:', result.data)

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

        // 🔧 FIX: Merge files with existing text instead of replacing
        const currentAnswer = selectedAnswers[questionIndex] || {}
        let parsedAnswer = currentAnswer

        // Parse nếu là string
        if (typeof currentAnswer === 'string') {
          try {
            parsedAnswer = JSON.parse(currentAnswer)
          } catch {
            parsedAnswer = {}
          }
        }

        // Merge files với text hiện có
        const mergedAnswer = {
          ...parsedAnswer,
          files: uploadedFileData,
          totalFiles: uploadedFileData.length,
          totalSize: validFiles.reduce((sum, file) => sum + file.size, 0)
        }

        // Update answer with merged data
        const question = questions[questionIndex]
        handleAnswerSelect(mergedAnswer, question?.type || 'WRITING', questionIndex)

        // Update local file state for UI display
        setUploadedFiles(prev => ({
          ...prev,
          [questionIndex]: validFiles
        }))

        console.log(' All files uploaded successfully:', uploadedFileData.length)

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

    // 🔧 FIX: Merge text with existing files instead of replacing
    const currentAnswer = selectedAnswers[questionIndex] || {}
    let parsedAnswer = currentAnswer

    // Parse nếu là string
    if (typeof currentAnswer === 'string') {
      try {
        parsedAnswer = JSON.parse(currentAnswer)
      } catch {
        parsedAnswer = {}
      }
    }

    // Merge text với files hiện có
    const mergedAnswer = {
      ...parsedAnswer,
      text: text
    }

    // Update answer with merged data
    const question = questions[questionIndex]
    handleAnswerSelect(mergedAnswer, question?.type || 'WRITING', questionIndex)
  }, [currentQuestionIndex, handleAnswerSelect, questions, selectedAnswers])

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
              ).filter((answerIndex: number) => {
                const content = question.answers[answerIndex]
                return content && typeof content === 'string' && content.trim() !== ''
              }).map((answerIndex: number, displayIndex: number) => {
                const answerContent = question.answers[answerIndex]
                const isSelected = String(currentAnswer) === String(answerContent)
                const hasHTML = answerContent && (answerContent.includes('<img') || answerContent.includes('<sup>') || answerContent.includes('<sub>'))

                return (
                  <div
                    key={answerIndex}
                    onClick={() => handleAnswerSelect(question.answers[answerIndex], question.type || '1A', questionIndex)}
                    className={`flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-all hover:bg-gray-50 ${isSelected
                      ? 'bg-blue-50 border-blue-400 shadow-sm'
                      : 'border-gray-200'
                      }`}
                  >
                    <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all flex-shrink-0 ${isSelected
                      ? 'border-blue-500 bg-blue-500'
                      : 'border-gray-300'
                      }`}>
                      {isSelected && (
                        <div className="w-2.5 h-2.5 bg-white rounded-full"></div>
                      )}
                    </div>
                    {hasHTML ? (
                      <div
                        className="flex-1 text-gray-800"
                        dangerouslySetInnerHTML={{ __html: `${String.fromCharCode(65 + displayIndex)}. ${answerContent}` }}
                      />
                    ) : (
                      <div className="flex-1 text-gray-800">
                        {String.fromCharCode(65 + displayIndex)}. {answerContent}
                      </div>
                    )}
                  </div>
                )
              })}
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

            <div className="mb-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-300 rounded-xl shadow-sm">
              <div className="flex items-center gap-2">
                <span className="text-2xl">📋</span>
                <span className="text-blue-700 text-sm font-bold">
                  Câu hỏi nhiều đáp án - Bạn có thể chọn nhiều đáp án (tối đa 2)
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {(sessionData.answerOrders?.[questionIndex] ||
                question.answers?.map((_: any, idx: number) => idx) || []
              ).filter((answerIndex: number) => {
                const content = question.answers[answerIndex]
                return content && typeof content === 'string' && content.trim() !== ''
              }).map((answerIndex: number, displayIndex: number) => {
                const answerContent = question.answers[answerIndex]
                const isSelected = Array.isArray(currentAnswer) && currentAnswer.some(ans => String(ans) === String(answerContent))
                const hasHTML = answerContent && (answerContent.includes('<img') || answerContent.includes('<sup>') || answerContent.includes('<sub>'))

                return (
                  <div
                    key={answerIndex}
                    onClick={() => handleAnswerSelect(question.answers[answerIndex], question.type || '2A', questionIndex)}
                    className={`flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-all hover:bg-gray-50 ${isSelected
                      ? 'bg-green-50 border-green-400 shadow-sm'
                      : 'border-gray-200'
                      }`}
                  >
                    <div className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center transition-all flex-shrink-0 ${isSelected
                      ? 'border-green-500 bg-green-500'
                      : 'border-gray-300'
                      }`}>
                      {isSelected && (
                        <svg className="w-3.5 h-3.5 text-white" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" viewBox="0 0 24 24" stroke="currentColor">
                          <path d="M5 13l4 4L19 7"></path>
                        </svg>
                      )}
                    </div>
                    {hasHTML ? (
                      <div
                        className="flex-1 text-gray-800"
                        dangerouslySetInnerHTML={{ __html: `${String.fromCharCode(65 + displayIndex)}. ${answerContent}` }}
                      />
                    ) : (
                      <div className="flex-1 text-gray-800">
                        {String.fromCharCode(65 + displayIndex)}. {answerContent}
                      </div>
                    )}
                  </div>
                )
              })}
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

            <div className="mb-4 p-4 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-300 rounded-xl shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">📝</span>
                <span className="text-green-700 text-sm font-bold">
                  Nhập câu trả lời ngắn gọn (hỗ trợ ký tự toán học)
                </span>
              </div>
              <p className="text-xs text-green-600 ml-8">
                Bạn có thể nhập: số, chữ, ký hiệu toán học. Nhấn nút "Ký tự toán học" để chèn ký hiệu đặc biệt.
              </p>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">
                Câu trả lời của bạn:
              </label>
              <MathEditor
                value={typeof currentAnswer === 'string' ? currentAnswer : (currentAnswer || '')}
                onChange={(value) => {
                  handleAnswerSelect(value, question.type || 'FORM', questionIndex);
                }}
                placeholder="Nhập câu trả lời (số, chữ hoặc ký hiệu toán học)... VD: 0, 08, 42, x²+2x+1, π/2, √2, ..."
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

  //  Auto submit when time expires
  const handleAutoSubmit = useCallback(async () => {
    if (isSubmitting) return

    console.log(' Time expired - Auto submitting...')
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
        //  Show submission result component
        setSubmissionResult({
          attemptId: result.resultId || result.result?.attemptId || 'auto',
          hasEssayQuestions: result.result?.hasEssayQuestions || false,
          score: result.result?.score,
          correctAnswers: result.result?.correctAnswers,
          totalQuestions: result.result?.totalQuestions || totalQuestions,
          timeSpent: result.result?.timeSpent || (sessionData.testDuration * 60)
        })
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
  }, [isSubmitting, sessionData, testId, totalQuestions])

  //  Handle security violations
  const handleViolation = useCallback((type: 'TAB_SWITCH' | 'SCREENSHOT' | 'BROWSER_CLOSE', count: number) => {
    console.log(` Security violation detected: ${type}, count: ${count}`)
  }, [])

  // 📤 Manual submit
  const handleManualSubmit = useCallback(async () => {
    if (isSubmitting) return

    setIsSubmitting(true)
    setShowSubmitConfirm(false)

    try {
      // Clean answers before sending (remove circular references and large objects)
      const cleanedAnswers: any = {}
      for (const [key, value] of Object.entries(selectedAnswers)) {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          // For object answers (WRITING/FORM), only keep essential data
          const objValue = value as any
          cleanedAnswers[key] = {
            text: objValue.text || '',
            files: objValue.files || [],
            totalFiles: objValue.totalFiles || 0,
            totalSize: objValue.totalSize || 0
          }
        } else {
          // For primitive values or arrays, keep as is
          cleanedAnswers[key] = value
        }
      }

      console.log('📤 Submitting with cleaned answers:', {
        totalAnswers: Object.keys(cleanedAnswers).length,
        answerTypes: Object.entries(cleanedAnswers).map(([key, val]) => ({
          question: key,
          type: typeof val,
          isArray: Array.isArray(val),
          hasText: val && typeof val === 'object' && 'text' in val
        }))
      })

      const response = await fetch('/api/test-session/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionData.sessionId,
          studentId: sessionData.studentId,
          testId: testId,
          finalAnswers: cleanedAnswers,
          submissionType: 'manual'
        })
      })

      const result = await response.json()

      console.log('📤 Submit response:', result)

      if (!response.ok) {
        throw new Error(result.message || result.error || 'Lỗi khi nộp bài')
      }

      if (result.success) {
        //  Show submission result component instead of redirecting
        setSubmissionResult({
          attemptId: result.result.attemptId,
          hasEssayQuestions: result.result.hasEssayQuestions,
          score: result.result.score,
          correctAnswers: result.result.correctAnswers,
          totalQuestions: result.result.totalQuestions,
          timeSpent: result.result.timeSpent
        })
        console.log(' Submission successful, showing result component')
      } else {
        throw new Error(result.message || 'Lỗi khi nộp bài')
      }
    } catch (error) {
      console.error('❌ Submit error:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi nộp bài',
        message: error instanceof Error ? error.message : 'Lỗi khi nộp bài. Vui lòng thử lại.'
      })
      setIsSubmitting(false)
    }
  }, [isSubmitting, selectedAnswers, sessionData, testId, router])

  //  Force submit due to violations
  const handleForceSubmit = useCallback(async () => {
    console.log(' Force submitting due to violations...')
    await handleManualSubmit()
  }, [handleManualSubmit])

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
        const parsed = JSON.parse(answer)
        // Nếu parse thành object rỗng, trả về empty string
        if (typeof parsed === 'object' && parsed !== null && Object.keys(parsed).length === 0 && !Array.isArray(parsed)) {
          return ''
        }
        return parsed
      } catch {
        // If parsing fails, return as string
        return answer
      }
    }
    // Nếu là object rỗng, trả về empty string
    if (typeof answer === 'object' && answer !== null && Object.keys(answer).length === 0 && !Array.isArray(answer)) {
      return ''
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

    console.log('🎨 Render question debug:', {
      questionIndex: currentQuestionIndex,
      questionType,
      questionText: currentQuestion.questionText || currentQuestion.question,
      answers: currentQuestion.answers,
      answersDetail: currentQuestion.answers?.map((ans: string, idx: number) => ({
        index: idx,
        content: ans,
        hasHTML: ans && (ans.includes('<sup>') || ans.includes('<sub>') || ans.includes('<img'))
      })),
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
              ).filter((answerIndex: number) => {
                const content = currentQuestion.answers[answerIndex]
                return content && typeof content === 'string' && content.trim() !== ''
              }).map((answerIndex: number, displayIndex: number) => {
                // Convert both to string for comparison to avoid type mismatch
                const answerContent = currentQuestion.answers[answerIndex]
                const isSelected = String(currentAnswer) === String(answerContent)
                const hasHTML = answerContent && (answerContent.includes('<img') || answerContent.includes('<sup>') || answerContent.includes('<sub>'))

                return (
                  <div
                    key={answerIndex}
                    onClick={() => {
                      handleAnswerSelect(currentQuestion.answers[answerIndex], currentQuestion.type || '1A')
                    }}
                    className={`flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-all hover:bg-gray-50 ${isSelected
                      ? 'bg-blue-50 border-blue-400 shadow-sm'
                      : 'border-gray-200'
                      }`}
                  >
                    <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all flex-shrink-0 ${isSelected
                      ? 'border-blue-500 bg-blue-500'
                      : 'border-gray-300'
                      }`}>
                      {isSelected && (
                        <div className="w-2.5 h-2.5 bg-white rounded-full"></div>
                      )}
                    </div>
                    {hasHTML ? (
                      <div
                        className="flex-1 text-gray-800"
                        dangerouslySetInnerHTML={{ __html: `${String.fromCharCode(65 + displayIndex)}. ${answerContent}` }}
                      />
                    ) : (
                      <div className="flex-1 text-gray-800">
                        {String.fromCharCode(65 + displayIndex)}. {answerContent}
                      </div>
                    )}
                  </div>
                )
              })}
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
              ).filter((answerIndex: number) => {
                const content = currentQuestion.answers[answerIndex]
                return content && typeof content === 'string' && content.trim() !== ''
              }).map((answerIndex: number, displayIndex: number) => {
                // Convert to string for comparison to handle type mismatch
                const answerContent = currentQuestion.answers[answerIndex]
                const isSelected = Array.isArray(currentAnswer) && currentAnswer.some(ans => String(ans) === String(answerContent))
                const hasHTML = answerContent && (answerContent.includes('<img') || answerContent.includes('<sup>') || answerContent.includes('<sub>'))

                return (
                  <div
                    key={answerIndex}
                    onClick={() => {
                      handleAnswerSelect(currentQuestion.answers[answerIndex], currentQuestion.type || '2A')
                    }}
                    className={`flex items-start gap-3 p-4 border-2 rounded-lg cursor-pointer transition-all hover:bg-gray-50 ${isSelected
                      ? 'bg-green-50 border-green-400 shadow-sm'
                      : 'border-gray-200'
                      }`}
                  >
                    <div className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center transition-all flex-shrink-0 ${isSelected
                      ? 'border-green-500 bg-green-500'
                      : 'border-gray-300'
                      }`}>
                      {isSelected && (
                        <svg className="w-3.5 h-3.5 text-white" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" viewBox="0 0 24 24" stroke="currentColor">
                          <path d="M5 13l4 4L19 7"></path>
                        </svg>
                      )}
                    </div>
                    {hasHTML ? (
                      <div
                        className="flex-1 text-gray-800"
                        dangerouslySetInnerHTML={{ __html: `${String.fromCharCode(65 + displayIndex)}. ${answerContent}` }}
                      />
                    ) : (
                      <div className="flex-1 text-gray-800">
                        {String.fromCharCode(65 + displayIndex)}. {answerContent}
                      </div>
                    )}
                  </div>
                )
              })}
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
                📝 Nhập câu trả lời vào ô bên dưới (hỗ trợ ký tự toán học)
              </span>
            </div>

            {/* If formFields exist, render structured form */}
            {currentQuestion.formFields && currentQuestion.formFields.length > 0 ? (
              currentQuestion.formFields.map((field) => (
                <div key={field.id} className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  <MathEditor
                    value={(typeof currentAnswer === 'object' && currentAnswer?.[field.id]) || ''}
                    onChange={(value) => handleAnswerSelect({ [field.id]: value }, currentQuestion.type || 'FORM')}
                    placeholder={`Nhập ${field.label.toLowerCase()}... (số, chữ, ký tự toán học)`}
                  />
                </div>
              ))
            ) : (
              /* Simple fill-in-the-blank with MathEditor */
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Câu trả lời của bạn:
                </label>
                <MathEditor
                  value={typeof currentAnswer === 'string' ? currentAnswer : (currentAnswer || '')}
                  onChange={(value) => handleAnswerSelect(value, currentQuestion.type || 'FORM')}
                  placeholder="Nhập câu trả lời (số, chữ, ký tự toán học)... VD: 0, 08, π, x², √2, ..."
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
          <div className="w-16 h-16 mx-auto mb-4 text-red-500 text-6xl"></div>
          <h2 className="text-xl font-semibold mb-2">Không tìm thấy câu hỏi</h2>
          <p className="text-gray-600">Vui lòng liên hệ giám thị để được hỗ trợ.</p>
        </div>
      </div>
    )
  }

  //  Show submission result if available
  if (submissionResult) {
    return (
      <TestSubmissionResult
        testId={testId}
        attemptId={submissionResult.attemptId}
        hasEssayQuestions={submissionResult.hasEssayQuestions}
        score={submissionResult.score}
        correctAnswers={submissionResult.correctAnswers}
        totalQuestions={submissionResult.totalQuestions}
        timeSpent={submissionResult.timeSpent}
        studentName={sessionData.studentName}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="max-w-7xl mx-auto p-4 sm:p-6">
        {/* Header với thông tin timer và progress */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6 bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-blue-100">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-md">
                📝
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">{sessionData.testTitle}</h1>
                <span className="text-xs text-gray-500">Bài kiểm tra trực tuyến</span>
              </div>
            </div>
            <span className="px-3 py-1.5 text-sm bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-lg shadow-sm font-medium">
              {viewMode === 'single'
                ? `Câu ${currentQuestionIndex + 1}/${totalQuestions}`
                : `Trang ${currentPageIndex + 1}/${Math.ceil(totalQuestions / questionsPerPage)}`
              }
            </span>

            {/* 🎨 View Mode Toggle */}
            <div className="flex items-center gap-1 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-1 shadow-md border border-gray-200">
              <button
                onClick={() => {
                  setViewMode('single')
                  // Giữ nguyên vị trí câu hiện tại
                }}
                className={`px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all duration-300 ${viewMode === 'single'
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-lg scale-105'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-white/50'
                  }`}
              >
                📄 1 câu
              </button>
              <button
                onClick={() => {
                  setViewMode('multiple')
                  // Scroll đến câu hiện tại sau khi chuyển mode
                  setTimeout(() => {
                    const currentQuestionElement = document.getElementById(`question-${currentQuestionIndex}`)
                    if (currentQuestionElement) {
                      currentQuestionElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    }
                  }, 100)
                }}
                className={`px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all duration-300 ${viewMode === 'multiple'
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-lg scale-105'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-white/50'
                  }`}
              >
                📋 5 câu
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Progress */}
            <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200 shadow-sm">
              <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">
                {progressPercent}%
              </div>
              <div className="text-xs sm:text-sm font-medium text-gray-700">
                <div>{answeredCount}/{totalQuestions} câu</div>
              </div>
            </div>

            {/* Timer */}
            <div className={`px-4 py-2 rounded-xl font-mono text-base sm:text-lg font-bold shadow-lg border-2 ${timeRemaining <= 300
              ? 'bg-gradient-to-r from-red-500 to-pink-500 text-white border-red-300 animate-pulse'
              : 'bg-gradient-to-r from-green-500 to-emerald-500 text-white border-green-300'
              }`}>
              {formatTime(timeRemaining)}
            </div>
          </div>
        </div>



        {saveError && (
          <div className="mb-4 p-4 bg-gradient-to-r from-red-50 to-pink-50 border border-red-300 rounded-xl shadow-md">
            <div className="flex items-center gap-3 text-red-700">
              <div className="w-8 h-8 bg-red-500 rounded-lg flex items-center justify-center text-white text-lg animate-bounce">⚠</div>
              <span className="font-medium">Lỗi lưu đáp án: {saveError}. Hệ thống đang thử lại...</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Question navigation sidebar - Sticky on all screen sizes */}
          <div className="lg:col-span-1">
            <div className="sticky top-2 z-10 bg-white/90 backdrop-blur-sm border border-blue-100 rounded-2xl shadow-lg">
              {/* Collapsible header for mobile */}
              <button
                onClick={() => {
                  const sidebar = document.getElementById('question-sidebar-content');
                  if (sidebar) {
                    sidebar.classList.toggle('hidden');
                  }
                }}
                className="w-full p-4 border-b border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-2xl lg:cursor-default"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                    <span className="text-lg">📋</span>
                    Danh sách câu hỏi
                  </h3>
                  <span className="lg:hidden text-gray-600">
                    <svg className="w-5 h-5 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </div>
              </button>
              <div id="question-sidebar-content" className="hidden lg:block p-4">
                <div className="grid grid-cols-5 lg:grid-cols-3 gap-3 max-h-[50vh] lg:max-h-96 overflow-y-auto p-1">
                  {questions.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => {
                        goToQuestion(index);
                        // Auto collapse on mobile after selection
                        if (window.innerWidth < 1024) {
                          const sidebar = document.getElementById('question-sidebar-content');
                          if (sidebar) {
                            sidebar.classList.add('hidden');
                          }
                        }
                      }}
                      className={`w-11 h-11 rounded-lg text-sm font-bold transition-all duration-300 transform hover:scale-105 shadow-sm flex items-center justify-center ${index === currentQuestionIndex
                        ? 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg ring-2 ring-blue-300 scale-105'
                        : selectedAnswers[index]
                          ? 'bg-gradient-to-br from-green-400 to-emerald-500 text-white shadow-md'
                          : 'bg-gradient-to-br from-gray-100 to-gray-200 text-gray-600 hover:from-gray-200 hover:to-gray-300'
                        }`}
                    >
                      {index + 1}
                    </button>
                  ))}
                </div>

                <div className="mt-4 p-3 space-y-2.5 text-xs bg-gradient-to-br from-gray-50 to-blue-50 rounded-xl border border-blue-100">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg shadow-sm"></div>
                    <span className="font-medium text-gray-700">Câu hiện tại</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-gradient-to-br from-green-400 to-emerald-500 rounded-lg shadow-sm"></div>
                    <span className="font-medium text-gray-700">Đã làm</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg shadow-sm"></div>
                    <span className="font-medium text-gray-700">Chưa làm</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main question area */}
          <div className="lg:col-span-3">
            {viewMode === 'single' ? (
              /* Single Question View */
              <div className="bg-white/80 backdrop-blur-sm border border-blue-100 rounded-2xl shadow-xl overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-blue-100 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <h3 className="text-lg sm:text-xl font-bold text-gray-800">
                      Câu {currentQuestionIndex + 1}
                      {currentQuestion.points !== undefined && currentQuestion.points !== null && (
                        <span className="text-lg sm:text-xl font-bold text-gray-800">
                          {' '}({currentQuestion.points}đ)
                        </span>
                      )}
                    </h3>
                  </div>
                  <div className="text-gray-800 text-base leading-relaxed">
                    {renderHTMLContent(currentQuestion.questionText || currentQuestion.question || '', currentQuestion.imageMap)}
                  </div>
                </div>
                <div className="p-5 sm:p-6 bg-gradient-to-br from-white to-blue-50/30">
                  {renderQuestionContent()}

                  {/* Navigation buttons - Single question view with mobile responsive */}
                  <div className="flex flex-col gap-3 mt-6 pt-6 border-t border-blue-100">
                    <div className="flex justify-between items-center gap-2">
                      <button
                        onClick={() => goToQuestion(currentQuestionIndex - 1)}
                        disabled={currentQuestionIndex === 0}
                        className={`w-[110px] sm:w-[130px] px-3 sm:px-4 py-2.5 text-sm sm:text-base rounded-xl font-medium flex items-center justify-center gap-1 transition-all duration-300 shadow-md ${currentQuestionIndex === 0
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 hover:shadow-lg transform hover:-translate-x-1'
                          }`}
                      >
                        <span className="text-lg">←</span> <span className="hidden sm:inline">Câu trước</span><span className="sm:hidden">Trước</span>
                      </button>

                      <span className="text-sm sm:text-base font-medium text-gray-600 bg-white px-4 py-2 rounded-lg shadow-sm whitespace-nowrap">
                        {currentQuestionIndex + 1} / {totalQuestions}
                      </span>

                      <button
                        onClick={() => goToQuestion(currentQuestionIndex + 1)}
                        disabled={currentQuestionIndex === totalQuestions - 1}
                        className={`w-[110px] sm:w-[130px] px-3 sm:px-4 py-2.5 text-sm sm:text-base rounded-xl font-medium flex items-center justify-center gap-1 transition-all duration-300 shadow-md ${currentQuestionIndex === totalQuestions - 1
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 hover:shadow-lg transform hover:translate-x-1'
                          }`}
                      >
                        <span className="hidden sm:inline">Câu sau</span><span className="sm:hidden">Sau</span> <span className="text-lg">→</span>
                      </button>
                    </div>

                    <div className="flex justify-center">
                      <button
                        onClick={() => setShowSubmitConfirm(true)}
                        disabled={isSubmitting}
                        className={`px-6 sm:px-8 py-2.5 text-sm sm:text-base rounded-xl shadow-lg transition-all duration-300 font-bold ${isSubmitting
                          ? 'bg-gray-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-green-500 via-emerald-500 to-green-600 text-white hover:from-green-600 hover:via-emerald-600 hover:to-green-700 hover:shadow-xl transform hover:scale-105'
                          }`}
                      >
                        📤 Nộp bài
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Multiple Questions View */
              <div className="space-y-6">
                {getCurrentPageQuestions().map((question) => (
                  <div key={question.absoluteIndex} id={`question-${question.absoluteIndex}`} className="bg-white/80 backdrop-blur-sm border border-blue-100 rounded-2xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow duration-300">
                    <div className="p-4 sm:p-5 border-b border-blue-100 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50">
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <h3 className="text-base sm:text-lg font-bold text-gray-800">
                          Câu {question.absoluteIndex + 1}
                          {question.points !== undefined && question.points !== null && (
                            <span className="text-base sm:text-lg font-bold text-gray-800">
                              {' '}({question.points}đ)
                            </span>
                          )}
                        </h3>
                      </div>
                      <div className="text-sm sm:text-base text-gray-800 leading-relaxed">
                        {renderHTMLContent(question.questionText || question.question || '', question.imageMap)}
                      </div>
                    </div>
                    <div className="p-4 sm:p-5 bg-gradient-to-br from-white to-blue-50/30">
                      {renderQuestionContentForIndex(question.absoluteIndex)}
                    </div>
                  </div>
                ))}

                {/* Page navigation and submit - Multiple questions view with mobile responsive */}
                <div className="bg-white/80 backdrop-blur-sm border border-blue-100 rounded-2xl p-4 sm:p-5 shadow-lg">
                  <div className="flex flex-col gap-3">
                    <div className="flex justify-between items-center gap-2">
                      <button
                        onClick={() => goToPage(currentPageIndex - 1)}
                        disabled={currentPageIndex === 0}
                        className={`w-[110px] sm:w-[130px] px-3 sm:px-4 py-2.5 text-sm sm:text-base rounded-xl font-medium flex items-center justify-center gap-1 transition-all duration-300 shadow-md ${currentPageIndex === 0
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 hover:shadow-lg transform hover:-translate-x-1'
                          }`}
                      >
                        <span className="text-lg">←</span> <span className="hidden sm:inline">Trang trước</span><span className="sm:hidden">Trước</span>
                      </button>

                      <span className="text-sm sm:text-base font-medium text-gray-600 bg-white px-4 py-2 rounded-lg shadow-sm whitespace-nowrap">
                        Trang {currentPageIndex + 1}/{Math.ceil(totalQuestions / questionsPerPage)}
                      </span>

                      <button
                        onClick={() => goToPage(currentPageIndex + 1)}
                        disabled={currentPageIndex === Math.ceil(totalQuestions / questionsPerPage) - 1}
                        className={`w-[110px] sm:w-[130px] px-3 sm:px-4 py-2.5 text-sm sm:text-base rounded-xl font-medium flex items-center justify-center gap-1 transition-all duration-300 shadow-md ${currentPageIndex === Math.ceil(totalQuestions / questionsPerPage) - 1
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 hover:shadow-lg transform hover:translate-x-1'
                          }`}
                      >
                        <span className="hidden sm:inline">Trang sau</span>
                        <span className="sm:hidden">Sau</span> <span className="text-lg">→</span>
                      </button>
                    </div>

                    <div className="flex justify-center">
                      <button
                        onClick={() => setShowSubmitConfirm(true)}
                        disabled={isSubmitting}
                        className={`px-6 sm:px-8 py-2.5 text-sm sm:text-base rounded-xl shadow-lg transition-all duration-300 font-bold ${isSubmitting
                          ? 'bg-gray-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-green-500 via-emerald-500 to-green-600 text-white hover:from-green-600 hover:via-emerald-600 hover:to-green-700 hover:shadow-xl transform hover:scale-105'
                          }`}
                      >
                        📤 Nộp bài
                      </button>
                    </div>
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
              className="absolute inset-0 bg-gradient-to-br from-slate-500/30 via-blue-500/20 to-indigo-500/30 backdrop-blur-md"
              onClick={() => setShowSubmitConfirm(false)}
            />

            {/* Modal content with glassmorphism */}
            <div className="relative bg-white/90 backdrop-blur-xl border border-blue-200/50 rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
              {/* Gradient background overlay */}
              <div className="absolute inset-0 bg-gradient-to-br from-blue-50/40 via-indigo-50/20 to-transparent" />

              {/* Content */}
              <div className="relative z-10">
                {/* Header with gradient */}
                <div className="p-6 border-b border-blue-200/30 bg-gradient-to-r from-blue-500/10 to-indigo-500/10">
                  <div className="flex items-center gap-3">

                    <h3 className="text-xl font-bold text-gray-800">
                      Xác nhận nộp bài
                    </h3>
                  </div>
                </div>

                {/* Body */}
                <div className="p-6">
                  {/* Stats card */}
                  <div className="mb-6 p-4 bg-white/50 backdrop-blur-sm rounded-xl border border-blue-200/30">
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
                      className="flex-1 px-6 py-3 bg-white/60 backdrop-blur-sm border border-blue-200/40 text-gray-700 rounded-xl hover:bg-white/70 transition-all duration-200 font-medium"
                    >
                      ❌ Hủy
                    </button>
                    <button
                      onClick={handleManualSubmit}
                      disabled={isSubmitting}
                      className={`flex-1 px-6 py-3 rounded-xl font-medium transition-all duration-200 ${isSubmitting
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
                        ' Nộp bài'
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

        {/* Loading overlay when submitting */}
        {isSubmitting && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl p-8 shadow-2xl max-w-md mx-4 text-center">
              <div className="mb-4 flex justify-center">
                <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Đang nộp bài...</h3>
              <p className="text-gray-600 text-sm">
                Vui lòng đợi trong giây lát. Không tắt trang này.
              </p>
            </div>
          </div>
        )}

        {/* Security Monitor */}
        <ExamSecurityMonitor
          testId={testId}
          sessionId={sessionData.sessionId}
          studentId={sessionData.studentId}
          isActive={!submissionResult && !isForceLoggedOut}
          onViolation={handleViolation}
          onForceSubmit={handleForceSubmit}
          initialViolationCount={sessionData.violationCount || 0}
        />

        {/* Offline Modal Overlay */}
        {isOffline && (
          <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center shadow-2xl animate-pulse">
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-3">Mất kết nối mạng</h2>
              <p className="text-gray-600 mb-6">
                Vui lòng kiểm tra lại kết nối internet của bạn. Bạn không thể thao tác khi mất mạng để đảm bảo tính toàn vẹn của bài kiểm tra.
              </p>
              <div className="flex justify-center gap-2">
                <div className="w-2.5 h-2.5 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2.5 h-2.5 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2.5 h-2.5 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}