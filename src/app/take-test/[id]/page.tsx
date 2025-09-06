'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { useAuth } from '../../contexts/authContext'
import SubmitConfirmModal from '../../components/test/submitConfirmModal'
import AttemptLimitModal from '../../components/test/attemptLimitModal'
import ViolationModal from '../../components/test/violationModal'

interface Question {
  _id: string
  question: string
  answer: string[] // Answer1, Answer2, Answer3, Answer4 gốc
  correctAnswer?: string // Đáp án đúng (nội dung)
  image?: string
  level?: string
  displayAnswers?: string[] // Đáp án để hiển thị (đã xáo trộn)
  shuffledIndices?: number[] // Thứ tự indices đã xáo trộn
}

interface TestData {
  _id: string
  title: string
  description: string
  duration: number
  totalQuestions: number
  questions: Question[]
  allowReview: boolean
  showResults: boolean
  passingScore?: number
  maxAttempts?: number
  randomizeAnswers?: boolean
}

interface TestAttempt {
  questionId: string
  selectedAnswer: string
}

export default function TakeTestPage() {
  const { id } = useParams()
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const [testData, setTestData] = useState<TestData | null>(null)
  const [password, setPassword] = useState('')
  const [studentName, setStudentName] = useState('')
  const [showPasswordForm, setShowPasswordForm] = useState(true)
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState<TestAttempt[]>([])
  const [timeLeft, setTimeLeft] = useState(0)
  const [isStarted, setIsStarted] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [warningCount, setWarningCount] = useState(0)
  const [isBlocked, setIsBlocked] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const [correctAnswers, setCorrectAnswers] = useState<number | null>(null)
  const [totalQuestions, setTotalQuestions] = useState<number | null>(null)
  const [resultQuestions, setResultQuestions] = useState<Question[] | null>(null)
  const [userAnswers, setUserAnswers] = useState<TestAttempt[] | null>(null)
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [shuffledQuestions, setShuffledQuestions] = useState<Question[]>([])
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [timeRestriction, setTimeRestriction] = useState<{startDate?: string, endDate?: string} | null>(null)
  const [isTeacherPreview, setIsTeacherPreview] = useState<boolean>(false)
  const [isCheatingBlocked, setIsCheatingBlocked] = useState(false) // Bị chặn vĩnh viễn do gian lận
  const [isProcessingViolation, setIsProcessingViolation] = useState(false) // Đang xử lý vi phạm để tránh spam
  const [isSubmitting, setIsSubmitting] = useState(false) // Đang trong quá trình nộp bài
  const [isRecovering, setIsRecovering] = useState(false) // Đang khôi phục session
  const [showSubmitModal, setShowSubmitModal] = useState(false) // Modal xác nhận nộp bài
  const [currentAttemptCount, setCurrentAttemptCount] = useState(0) // Số lần đã làm bài hiện tại
  const [showAttemptLimitModal, setShowAttemptLimitModal] = useState(false) // Modal thông báo hết lượt làm bài
  const [attemptLimitInfo, setAttemptLimitInfo] = useState<{attemptCount: number, maxAttempts: number} | null>(null) // Thông tin giới hạn lượt làm bài
  const [isCheckingBlockStatus, setIsCheckingBlockStatus] = useState(true) // Đang kiểm tra trạng thái chặn - BLOCK mọi thao tác
  
  // *** VIOLATION MODAL STATES ***
  const [showViolationModal, setShowViolationModal] = useState(false)
  const [violationModalData, setViolationModalData] = useState<{
    title: string
    message: string
    type: 'warning' | 'danger' | 'block' | 'critical'
  } | null>(null)
  
  // *** PAGE VISIBILITY VIOLATION TRACKING ***
  const [pendingViolationModal, setPendingViolationModal] = useState<{
    title: string
    message: string
    type: 'warning' | 'danger' | 'block' | 'critical'
  } | null>(null)
  
  // *** REF ĐỂ TRACK TRẠNG THÁI NGAY LẬP TỨC - TRÁNH RACE CONDITION ***
  const isSubmittedRef = useRef(false)
  const isSubmittingRef = useRef(false)
  const isInitialBlockCheckDone = useRef(false) // Đảm bảo chỉ check block 1 lần khi mount
  
  const pageRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  // *** IMAGE OPTIMIZATION FUNCTIONS ***
  const compressImage = (imageUrl: string, quality: number = 0.3): Promise<string> => {
    return new Promise((resolve, reject) => {
      // Nếu là URL HTTP/HTTPS thì giữ nguyên
      if (imageUrl.startsWith('http')) {
        resolve(imageUrl)
        return
      }
      
      // Chỉ nén nếu là base64
      if (!imageUrl.startsWith('data:image')) {
        resolve(imageUrl)
        return
      }
      
      try {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        const img = new Image()
        
        img.onload = () => {
          try {
            // Tính toán kích thước mới (max width/height = 400px để giảm size)
            const maxSize = 400
            let { width, height } = img
            
            if (width > height) {
              if (width > maxSize) {
                height = (height * maxSize) / width
                width = maxSize
              }
            } else {
              if (height > maxSize) {
                width = (width * maxSize) / height
                height = maxSize
              }
            }
            
            canvas.width = width
            canvas.height = height
            
            // Vẽ ảnh với kích thước mới
            ctx?.drawImage(img, 0, 0, width, height)
            
            // Nén ảnh với quality thấp
            const compressedDataUrl = canvas.toDataURL('image/jpeg', quality)
            
            const originalSize = imageUrl.length
            const compressedSize = compressedDataUrl.length
            const compressionRatio = ((originalSize - compressedSize) / originalSize * 100).toFixed(1)
            
            console.log(`🗜️ Nén ảnh: ${originalSize} → ${compressedSize} bytes (giảm ${compressionRatio}%)`)
            
            resolve(compressedDataUrl)
          } catch (error) {
            console.warn('⚠️ Lỗi khi nén ảnh:', error)
            resolve(imageUrl) // Fallback về ảnh gốc
          }
        }
        
        img.onerror = () => {
          console.warn('⚠️ Không thể load ảnh để nén')
          resolve(imageUrl) // Fallback về ảnh gốc
        }
        
        img.src = imageUrl
      } catch (error) {
        console.warn('⚠️ Lỗi khi tạo canvas:', error)
        resolve(imageUrl) // Fallback về ảnh gốc
      }
    })
  }

  const optimizeQuestionsForStorage = async (questions: Question[]): Promise<any[]> => {
    const optimizedQuestions = []
    
    for (const q of questions) {
      const optimizedQ: any = {
        _id: q._id,
        question: q.question,
        answer: q.answer,
        correctAnswer: q.correctAnswer,
        displayAnswers: q.displayAnswers,
        level: q.level,
        shuffledIndices: q.shuffledIndices
      }
      
      // Nén ảnh nếu có
      if (q.image) {
        try {
          const compressedImage = await compressImage(q.image, 0.3)
          
          // Chỉ lưu ảnh nén nếu < 50KB
          if (compressedImage.length < 50000) {
            optimizedQ.compressedImage = compressedImage
            console.log(`✅ Lưu ảnh nén cho câu ${q._id.slice(-4)}: ${compressedImage.length} bytes`)
          } else {
            console.log(`⚠️ Ảnh nén vẫn quá lớn (${compressedImage.length} bytes), chỉ lưu flag`)
            optimizedQ.hasImage = true
          }
        } catch (error) {
          console.warn('⚠️ Lỗi khi nén ảnh, chỉ lưu flag:', error)
          optimizedQ.hasImage = true
        }
      }
      
      optimizedQuestions.push(optimizedQ)
    }
    
    return optimizedQuestions
  }

  // Auto-fill password from URL params
  useEffect(() => {
    const urlPassword = searchParams.get('password')
    if (urlPassword) {
      setPassword(decodeURIComponent(urlPassword))
    }
  }, [searchParams])

  // Auto-fill student name from user context
  useEffect(() => {
    if (user?.fullName && !studentName) {
      setStudentName(user.fullName)
    }
  }, [user, studentName])

  // *** LƯU VÀ KHÔI PHỤC THÔNG TIN NGƯỜI DÙNG KHI F5 ***
  useEffect(() => {
    // *** BƯỚC 1: KIỂM TRA SESSION RECOVERY TRƯỚC TIÊN ***
    const checkSessionRecovery = () => {
      const sessionKey = `test_session_${id}`
      const existingSession = sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey)
      
      if (existingSession) {
        try {
          const sessionInfo = JSON.parse(existingSession)
          const now = new Date().getTime()
          const lastUpdate = new Date(sessionInfo.lastUpdate).getTime()
          const timeElapsed = Math.floor((now - lastUpdate) / 1000)
          
          console.log('🔄 PHÁT HIỆN SESSION CŨ - Bắt đầu khôi phục im lặng')
          console.log('Session info:', {
            attemptId: sessionInfo.attemptId,
            isStarted: sessionInfo.isStarted,
            isSubmitted: sessionInfo.isSubmitted,
            currentQuestion: sessionInfo.currentQuestion,
            timeLeft: sessionInfo.timeLeft,
            timeElapsed: timeElapsed,
            hasTestData: !!sessionInfo.testData,
            hasShuffledQuestions: !!sessionInfo.shuffledQuestions
          })
          
          if (sessionInfo.isStarted && !sessionInfo.isSubmitted) {
            // Tính toán thời gian còn lại chính xác
            const remainingTime = Math.max(0, sessionInfo.timeLeft - timeElapsed)
            
            console.log('⏰ TIMER CALCULATION DETAILS:', {
              savedTimeLeft: sessionInfo.timeLeft,
              lastUpdate: sessionInfo.lastUpdate,
              currentTime: new Date().toISOString(),
              timeElapsed: timeElapsed,
              remainingTime: remainingTime,
              remainingMinutes: Math.floor(remainingTime / 60)
            })
            
            if (remainingTime > 0) {
              // KHÔI PHỤC IM LẶNG - KHÔNG HIỂN THỊ POPUP
              setIsRecovering(true)
              setShowPasswordForm(false) // Ẩn form password
              
              // Khôi phục tất cả state
              setAttemptId(sessionInfo.attemptId)
              setIsStarted(true)
              
              // *** QUAN TRỌNG: KHÔI PHỤC ANSWERS ***
              if (sessionInfo.answers && Array.isArray(sessionInfo.answers)) {
                console.log('📝 Khôi phục answers:', sessionInfo.answers.length, 'câu trả lời')
                setAnswers(sessionInfo.answers)
                
                // Debug: Log chi tiết các đáp án đã chọn
                const answeredQuestions = sessionInfo.answers.filter((a: any) => a.selectedAnswer && a.selectedAnswer.trim() !== '')
                console.log('✅ Số câu đã trả lời trước đó:', answeredQuestions.length)
                answeredQuestions.forEach((answer: any, index: number) => {
                  console.log(`  ${index + 1}. Question ${answer.questionId.slice(-4)}: "${answer.selectedAnswer}"`)
                })
              }
              
              setCurrentQuestion(sessionInfo.currentQuestion || 0)
              setTimeLeft(remainingTime)
              setStudentName(sessionInfo.studentName || 'Học sinh khôi phục')
              
              // *** KHÔI PHỤC TESTDATA VÀ SHUFFLED QUESTIONS ***
              if (sessionInfo.testData) {
                console.log('📋 Khôi phục testData:', sessionInfo.testData.title)
                setTestData(sessionInfo.testData)
              }
              
              if (sessionInfo.shuffledQuestions) {
                console.log('🔀 Khôi phục shuffledQuestions:', sessionInfo.shuffledQuestions.length, 'câu')
                setShuffledQuestions(sessionInfo.shuffledQuestions)
              }
              
              // Khôi phục password để gọi API
              const storedPassword = sessionStorage.getItem(`test_password_${id}`) || 
                                    localStorage.getItem(`test_password_${id}`)
              if (storedPassword) {
                setPassword(storedPassword)
              }
              
              setTimeout(() => setIsRecovering(false), 1000) // Clear recovery flag sau 1s
              
              // *** CẬP NHẬT ATTEMPT COUNT TỪ API SAU KHI KHÔI PHỤC SESSION ***
              setTimeout(async () => {
                try {
                  const deviceId = getDeviceFingerprint()
                  const checkResponse = await fetch(`/api/test/${id}/check-attempts?deviceId=${encodeURIComponent(deviceId)}`)
                  const checkData = await checkResponse.json()
                  
                  if (checkResponse.ok) {
                    // Cập nhật attempt count với dữ liệu mới nhất từ API
                    const updatedAttemptCount = checkData.currentAttemptNumber || checkData.attemptCount + 1
                    setCurrentAttemptCount(updatedAttemptCount)
                    
                    // Cập nhật maxAttempts trong testData nếu khác nhau
                    if (sessionInfo.testData && sessionInfo.testData.maxAttempts !== checkData.maxAttempts) {
                      const updatedTestData = { ...sessionInfo.testData, maxAttempts: checkData.maxAttempts }
                      setTestData(updatedTestData)
                      
                      // Cập nhật lại session với thông tin mới
                      const updatedSessionInfo = { ...sessionInfo, testData: updatedTestData }
                      sessionStorage.setItem(sessionKey, JSON.stringify(updatedSessionInfo))
                      localStorage.setItem(sessionKey, JSON.stringify(updatedSessionInfo))
                    }
                    
                    console.log(`📊 Session recovery - Cập nhật attempt count: ${updatedAttemptCount}/${checkData.maxAttempts === -1 ? '∞' : checkData.maxAttempts ?? '∞'}`)
                  }
                } catch (error) {
                  console.error('Error updating attempt count after session recovery:', error)
                }
              }, 1500) // Đợi 1.5s để session recovery hoàn tất
              
              // *** LOAD LẠI HÌNH ẢNH SAU KHI KHÔI PHỤC SESSION ***
              setTimeout(async () => {
                if (sessionInfo.shuffledQuestions) {
                  console.log('🖼️ Loading images after session recovery...')
                  await loadImagesFromAPI(sessionInfo.shuffledQuestions)
                }
              }, 2000) // Đợi 2s để session recovery hoàn tất
              
              console.log('✅ KHÔI PHỤC SESSION THÀNH CÔNG')
              return true // Đã khôi phục thành công
            } else {
              // Hết thời gian - tự động nộp bài
              // Xóa session cũ
              sessionStorage.removeItem(sessionKey)
              localStorage.removeItem(sessionKey)
            }
          }
        } catch (error) {
          console.error('Error parsing session:', error)
          // Xóa session lỗi
          sessionStorage.removeItem(sessionKey)
          localStorage.removeItem(sessionKey)
        }
      }
      
      return false // Không có session để khôi phục
    }
    
    // Chạy session recovery
    const sessionRecovered = checkSessionRecovery()
    
    // Nếu không khôi phục được session, thì load thông tin đã lưu bình thường
    if (!sessionRecovered) {
      // Khôi phục thông tin đã lưu khi mount
      const savedStudentName = localStorage.getItem(`test_studentName_${id}`)
      const savedPassword = localStorage.getItem(`test_password_${id}`)
      
      if (savedStudentName && !studentName && !user?.fullName) {
        setStudentName(savedStudentName)
      }
      
      if (savedPassword && !password) {
        setPassword(savedPassword)
      }
    }
  }, [id, studentName, password, user])

  // Lưu thông tin khi thay đổi
  useEffect(() => {
    if (studentName) {
      localStorage.setItem(`test_studentName_${id}`, studentName)
    }
  }, [studentName, id])

  useEffect(() => {
    if (password) {
      localStorage.setItem(`test_password_${id}`, password)
    }
  }, [password, id])

  // *** LƯU VÀ KHÔI PHỤC ATTEMPT COUNT ĐỂ TRÁNH RESET KHI F5 ***
  useEffect(() => {
    // Khôi phục attempt count khi mount
    const savedAttemptCount = localStorage.getItem(`test_attemptCount_${id}`)
    if (savedAttemptCount) {
      const parsedCount = parseInt(savedAttemptCount, 10)
      if (!isNaN(parsedCount) && parsedCount >= 0) {
        setCurrentAttemptCount(parsedCount)
        console.log('🔄 Khôi phục attempt count từ localStorage:', parsedCount)
      }
    }
    // Giữ mặc định currentAttemptCount = 0 (chưa hoàn thành lần nào)
  }, [id])

  // Lưu attempt count khi thay đổi (bao gồm cả 0)
  useEffect(() => {
    if (currentAttemptCount >= 0) {
      localStorage.setItem(`test_attemptCount_${id}`, currentAttemptCount.toString())
    }
  }, [currentAttemptCount, id])

  // *** HELPER FUNCTION: SHOW VIOLATION MODAL ***
  const showViolationAlert = useCallback((title: string, message: string, type: 'warning' | 'danger' | 'block' | 'critical' = 'warning') => {
    setViolationModalData({ title, message, type })
    setShowViolationModal(true)
  }, [])

  // *** HELPER FUNCTION: QUEUE VIOLATION FOR LATER DISPLAY ***
  const queueViolationAlert = useCallback((title: string, message: string, type: 'warning' | 'danger' | 'block' | 'critical' = 'warning') => {
    setPendingViolationModal({ title, message, type })
    console.log('📋 Queued violation modal for when user returns:', { title, type })
  }, [])

  // *** PAGE VISIBILITY API: HANDLE TAB/WINDOW SWITCHING ***
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!isStarted || isSubmitted || isCheatingBlocked) return

      if (document.hidden) {
        // User switched away from tab/window
        console.log('👁️ Page hidden - user switched away')
        
        // Detect screenshot attempts during tab switch
        const handleScreenshotAttempt = () => {
          if (document.hidden) {
            console.log('📸 POTENTIAL SCREENSHOT ATTEMPT while tab hidden!')
            queueViolationAlert(
              'Phát hiện vi phạm nghiêm trọng!',
              'Hệ thống phát hiện khả năng chụp màn hình trong khi bạn chuyển ứng dụng.\n\nViệc chụp màn hình bài kiểm tra bị cấm nghiêm ngặt và có thể dẫn đến việc bị loại khỏi bài thi.',
              'danger'
            )
          }
        }

        // Listen for screenshot key combinations while hidden
        const screenshotKeyHandler = (e: KeyboardEvent) => {
          // Windows: PrtScn, Alt+PrtScn, Win+PrtScn, Win+Shift+S
          if (e.key === 'PrintScreen' || 
              (e.altKey && e.key === 'PrintScreen') ||
              (e.metaKey && e.key === 'PrintScreen') ||
              (e.metaKey && e.shiftKey && e.key === 's')) {
            handleScreenshotAttempt()
          }
        }

        // Add screenshot detection
        document.addEventListener('keydown', screenshotKeyHandler)
        
        // Clean up when page becomes visible again
        const cleanup = () => {
          document.removeEventListener('keydown', screenshotKeyHandler)
        }

        // Store cleanup function
        ;(window as any).screenshotCleanup = cleanup

      } else {
        // User returned to tab/window
        console.log('👁️ Page visible - user returned')
        
        // Clean up screenshot detection
        if ((window as any).screenshotCleanup) {
          ;(window as any).screenshotCleanup()
          delete (window as any).screenshotCleanup
        }

        // Show any pending violation modals
        if (pendingViolationModal) {
          console.log('🚨 Displaying queued violation modal')
          setTimeout(() => {
            setViolationModalData(pendingViolationModal)
            setShowViolationModal(true)
            setPendingViolationModal(null)
          }, 500) // Small delay to ensure UI is ready
        }
      }
    }

    // Add event listener
    document.addEventListener('visibilitychange', handleVisibilityChange)

    // Cleanup
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if ((window as any).screenshotCleanup) {
        ;(window as any).screenshotCleanup()
        delete (window as any).screenshotCleanup
      }
    }
  }, [isStarted, isSubmitted, isCheatingBlocked, pendingViolationModal, queueViolationAlert])

  // *** ANTI-CHEAT: CHẶN F5, ESC VÀ CÁC PHÍM SHORTCUT NGUY HIỂM ***
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Chỉ chặn khi đang làm bài
      if (!isStarted || isSubmitted || isCheatingBlocked) return
      
      // *** CHẶN F5 REFRESH - SILENT (KHÔNG THÔNG BÁO) ***
      if (e.key === 'F5' || (e.ctrlKey && e.key === 'r')) {
        e.preventDefault()
        e.stopPropagation()
        console.log('🚫 CHẶN F5: Không được refresh trong khi làm bài')
        // Không hiển thị thông báo - chặn im lặng
        return false
      }
      
      // *** CHẶN ESC ***
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        console.log('🚫 CHẶN ESC: Không được thoát trong khi làm bài')
        showViolationAlert(
          'Không được nhấn phím ESC!',
          'Vui lòng hoàn thành bài kiểm tra và nhấn nút "Nộp bài".',
          'warning'
        )
        return false
      }
      
      // *** CHẶN CÁC PHÍM SHORTCUT NGUY HIỂM ***
      // Ctrl+Shift+I (DevTools)
      if (e.ctrlKey && e.shiftKey && e.key === 'I') {
        e.preventDefault()
        console.log('🚫 CHẶN Ctrl+Shift+I: Không được mở DevTools')
        showViolationAlert(
          'Vi phạm quy định!',
          'Không được mở Developer Tools trong khi làm bài kiểm tra.',
          'danger'
        )
        return false
      }
      
      // F12 (DevTools)
      if (e.key === 'F12') {
        e.preventDefault()
        console.log('🚫 CHẶN F12: Không được mở DevTools')
        showViolationAlert(
          'Vi phạm quy định!',
          'Không được mở Developer Tools trong khi làm bài kiểm tra.',
          'danger'
        )
        return false
      }
      
      // Ctrl+U (View Source)
      if (e.ctrlKey && e.key === 'u') {
        e.preventDefault()
        console.log('🚫 CHẶN Ctrl+U: Không được xem source')
        showViolationAlert(
          'Vi phạm quy định!',
          'Không được xem mã nguồn trang trong khi làm bài kiểm tra.',
          'danger'
        )
        return false
      }
      
      // Alt+Tab (Switch apps)
      if (e.altKey && e.key === 'Tab') {
        e.preventDefault()
        console.log('🚫 CHẶN Alt+Tab: Không được chuyển ứng dụng')
        
        // Show immediate modal like screenshot detection
        showViolationAlert(
          'Vi phạm nghiêm trọng!',
          'Không được chuyển sang ứng dụng khác trong khi làm bài kiểm tra!\n\nViệc chuyển ứng dụng có thể được coi là hành vi gian lận.\n\nVui lòng tập trung hoàn thành bài kiểm tra.',
          'danger'
        )
        return false
      }
      
      // Ctrl+Tab (Switch tabs)
      if (e.ctrlKey && e.key === 'Tab') {
        e.preventDefault()
        console.log('🚫 CHẶN Ctrl+Tab: Không được chuyển tab')
        showViolationAlert(
          'Cảnh báo vi phạm!',
          'Không được chuyển tab trong khi làm bài kiểm tra.\n\nViệc mở tab khác có thể được coi là gian lận.',
          'warning'
        )
        return false
      }
      
      // Alt+F4 (Close window)
      if (e.altKey && e.key === 'F4') {
        e.preventDefault()
        console.log('🚫 CHẶN Alt+F4: Không được đóng cửa sổ')
        showViolationAlert(
          'Cảnh báo nghiêm trọng!',
          'Không được đóng cửa sổ trong khi làm bài kiểm tra!\n\nVui lòng hoàn thành bài kiểm tra và nhấn nút "Nộp bài" để thoát đúng cách.\n\nViệc thoát bằng Alt+F4 có thể được coi là vi phạm nghiêm trọng.',
          'danger'
        )
        return false
      }

      // *** CHẶN CÁC PHÍM CHỤP MÀN HÌNH ***
      // PrintScreen key
      if (e.key === 'PrintScreen') {
        e.preventDefault()
        console.log('🚫 CHẶN PrintScreen: Không được chụp màn hình')
        showViolationAlert(
          'Vi phạm nghiêm trọng!',
          'Chụp màn hình bài kiểm tra bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
          'danger'
        )
        return false
      }

      // Alt+PrintScreen (Chụp cửa sổ hiện tại)
      if (e.altKey && e.key === 'PrintScreen') {
        e.preventDefault()
        console.log('🚫 CHẶN Alt+PrintScreen: Không được chụp cửa sổ')
        showViolationAlert(
          'Vi phạm nghiêm trọng!',
          'Chụp màn hình bài kiểm tra bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
          'danger'
        )
        return false
      }

      // Windows+PrintScreen
      if (e.metaKey && e.key === 'PrintScreen') {
        e.preventDefault()
        console.log('🚫 CHẶN Win+PrintScreen: Không được chụp màn hình')
        showViolationAlert(
          'Vi phạm nghiêm trọng!',
          'Chụp màn hình bài kiểm tra bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
          'danger'
        )
        return false
      }

      // Windows+Shift+S (Snipping Tool)
      if (e.metaKey && e.shiftKey && e.key === 's') {
        e.preventDefault()
        console.log('🚫 CHẶN Win+Shift+S: Không được dùng Snipping Tool')
        showViolationAlert(
          'Vi phạm nghiêm trọng!',
          'Sử dụng công cụ chụp màn hình bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
          'danger'
        )
        return false
      }

      // Windows+Shift+S (Alternative detection)
      if (e.metaKey && e.shiftKey && e.code === 'KeyS') {
        e.preventDefault()
        console.log('🚫 CHẶN Win+Shift+S: Không được dùng Snipping Tool (KeyS)')
        showViolationAlert(
          'Vi phạm nghiêm trọng!',
          'Sử dụng công cụ chụp màn hình bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
          'danger'
        )
        return false
      }
    }
    
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Chỉ cảnh báo khi đang làm bài
      if (isStarted && !isSubmitted && !isCheatingBlocked) {
        const message = 'Bạn đang trong quá trình làm bài kiểm tra. Việc rời khỏi trang có thể làm mất dữ liệu. Bạn có chắc chắn muốn rời khỏi?'
        e.preventDefault()
        e.returnValue = message
        return message
      }
    }
    
    const handleContextMenu = (e: MouseEvent) => {
      // Chặn right-click khi đang làm bài
      if (isStarted && !isSubmitted && !isCheatingBlocked) {
        e.preventDefault()
        console.log('🚫 CHẶN Right-click: Không được sử dụng menu chuột phải')
        showViolationAlert(
          'Vi phạm quy định!',
          'Không được sử dụng menu chuột phải trong khi làm bài kiểm tra.',
          'warning'
        )
        return false
      }
    }
    
    // Thêm event listeners
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('contextmenu', handleContextMenu)
    
    // Cleanup
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('contextmenu', handleContextMenu)
    }
  }, [isStarted, isSubmitted, isCheatingBlocked, showViolationAlert, queueViolationAlert])

  // *** INSTANT BLOCK CHECK: KIỂM TRA CHẶN NGAY LẬP TỨC TỪ MULTIPLE SOURCES ***
  const checkInstantBlockStatus = useCallback(() => {
    try {
      const deviceId = getDeviceFingerprint()
      
      // *** STRATEGY 1: KIỂM TRA LOCALSTORAGE (MAIN) ***
      const blockedTests = JSON.parse(localStorage.getItem('blocked_tests') || '{}')
      const testBlockKey = `test_${id}`
      
      if (blockedTests[testBlockKey]) {
        const blockInfo = blockedTests[testBlockKey]
        
        // CHẶN NGAY LẬP TỨC
        setIsBlocked(true)
        setIsCheatingBlocked(true)
        setIsSubmitted(true)
        
        return {
          isBlocked: true,
          blockInfo: blockInfo,
          source: 'localStorage'
        }
      }
      
      // *** STRATEGY 2: KIỂM TRA SESSIONSTORAGE (BACKUP) ***
      const sessionBlockKey = `blocked_${testBlockKey}`
      const sessionBlockInfo = sessionStorage.getItem(sessionBlockKey)
      
      if (sessionBlockInfo) {
        const blockInfo = JSON.parse(sessionBlockInfo)
        
        // Sync lại localStorage nếu mất
        blockedTests[testBlockKey] = blockInfo
        localStorage.setItem('blocked_tests', JSON.stringify(blockedTests))
        
        // CHẶN NGAY LẬP TỨC
        setIsBlocked(true)
        setIsCheatingBlocked(true)
        setIsSubmitted(true)
        
        return {
          isBlocked: true,
          blockInfo: blockInfo,
          source: 'sessionStorage'
        }
      }
      
      // *** STRATEGY 3: KIỂM TRA DEVICE-SPECIFIC KEY ***
      const deviceBlockKey = `device_block_${deviceId.substring(0, 16)}_${id}`
      const deviceBlockInfo = localStorage.getItem(deviceBlockKey)
      
      if (deviceBlockInfo) {
        const blockInfo = JSON.parse(deviceBlockInfo)
        console.log('🚫 INSTANT BLOCK DETECTED (device-specific):', blockInfo)
        
        // Sync lại main keys
        blockedTests[testBlockKey] = blockInfo
        localStorage.setItem('blocked_tests', JSON.stringify(blockedTests))
        sessionStorage.setItem(sessionBlockKey, JSON.stringify(blockInfo))
        
        // CHẶN NGAY LẬP TỨC
        setIsBlocked(true)
        setIsCheatingBlocked(true)
        setIsSubmitted(true)
        
        return {
          isBlocked: true,
          blockInfo: blockInfo,
          source: 'device-specific'
        }
      }
      
      return {
        isBlocked: false,
        blockInfo: null,
        source: 'none'
      }
    } catch (error) {
      console.error('Error checking instant block status:', error)
      return {
        isBlocked: false,
        blockInfo: null,
        source: 'error'
      }
    }
  }, [id])

  // *** CHẶN GIAN LẬN: KIỂM TRA TRẠNG THÁI BỊ CHẶN TRƯỚC KHI LOAD ***
  const checkBlockedStatus = useCallback(async () => {
    try {
      const deviceId = getDeviceFingerprint()
      
      // Kiểm tra trạng thái chặn từ server (persistent)
      const serverResponse = await fetch(`/api/test-attempt/block-device?testId=${id}&deviceFingerprint=${deviceId}`)
      if (serverResponse.ok) {
        const serverData = await serverResponse.json()
        if (serverData.isBlocked) {
          console.log('🚫 Device is blocked on server:', serverData.blockRecord)
          setIsBlocked(true)
          setIsCheatingBlocked(true)
          setIsSubmitted(true)
          
          return {
            isBlocked: true,
            blockInfo: serverData.blockRecord,
            source: 'server'
          }
        }
      }
      
      // Fallback: Kiểm tra localStorage để xem device này có bị chặn không
      const blockedTests = JSON.parse(localStorage.getItem('blocked_tests') || '{}')
      const testBlockKey = `test_${id}`
      
      if (blockedTests[testBlockKey]) {
        const blockInfo = blockedTests[testBlockKey]
        // Kiểm tra thời gian chặn (có thể set thời hạn chặn)
        const blockedTime = new Date(blockInfo.blockedAt)
        const now = new Date()
        const hoursBlocked = (now.getTime() - blockedTime.getTime()) / (1000 * 60 * 60)
        
        // Chặn vĩnh viễn hoặc theo thời gian (ví dụ: 24h)
        const BLOCK_DURATION_HOURS = 24 // Có thể thay đổi hoặc set vĩnh viễn
        
        if (hoursBlocked < BLOCK_DURATION_HOURS) {
          return {
            isBlocked: true,
            blockInfo: blockInfo,
            source: 'localStorage'
          }
        } else {
          // Hết thời hạn chặn, xóa khỏi localStorage
          delete blockedTests[testBlockKey]
          localStorage.setItem('blocked_tests', JSON.stringify(blockedTests))
          return {
            isBlocked: false,
            blockInfo: null,
            source: 'localStorage'
          }
        }
      }
      
      return {
        isBlocked: false,
        blockInfo: null,
        source: 'server'
      }
    } catch (error) {
      console.error('Error checking blocked status:', error)
      
      // Nếu không kết nối được server, chỉ kiểm tra localStorage
      const blockedTests = JSON.parse(localStorage.getItem('blocked_tests') || '{}')
      const testBlockKey = `test_${id}`
      
      if (blockedTests[testBlockKey]) {
        const blockInfo = blockedTests[testBlockKey]
        return {
          isBlocked: true,
          blockInfo: blockInfo,
          source: 'localStorage-offline'
        }
      }
      
      return {
        isBlocked: false,
        blockInfo: null,
        source: 'localStorage-offline'
      }
    }
  }, [id])

  // Auto-submit form when both password and student name are available
  useEffect(() => {
    const urlPassword = searchParams.get('password')
    const hasPassword = password || urlPassword
    const hasStudentName = studentName || user?.fullName
    
    if (hasPassword && hasStudentName && showPasswordForm && !isRecovering) {
      // Auto-submit after a short delay to ensure state is updated
      setTimeout(() => {
        if (showPasswordForm && !errorMessage) {
          console.log('🚀 Auto-submitting form with provided credentials')
          loadTestData()
        }
      }, 500)
    }
  }, [password, studentName, user?.fullName, showPasswordForm, searchParams, isRecovering, errorMessage])

  // *** KIỂM TRA CHẶN NGAY LẬP TỨC KHI COMPONENT MOUNT - NO DELAY ***
  useEffect(() => {
    if (id && !isInitialBlockCheckDone.current) {
      isInitialBlockCheckDone.current = true
      
      // BƯỚC 1: KIỂM TRA INSTANT TỪ LOCALSTORAGE (NO DELAY)
      const instantResult = checkInstantBlockStatus()
      
      if (instantResult.isBlocked && instantResult.blockInfo) {
        const blockInfo = instantResult.blockInfo
        console.log('🚫 INSTANT BLOCK: Device blocked immediately on load:', blockInfo)
        
        const blockedTime = new Date(blockInfo.blockedAt || blockInfo.createdAt)
        const alertMessage = `🚫 THIẾT BỊ ĐÃ BỊ CHẶN VĨNH VIỄN!\n\nThiết bị này đã bị chặn khỏi bài kiểm tra do vi phạm ${blockInfo.violationCount || 3} lần.\n\nLý do: ${blockInfo.reason || blockInfo.lastViolation || 'Vi phạm quá nhiều lần'}\nThời gian chặn: ${blockedTime.toLocaleString('vi-VN')}`
        
        alert(alertMessage)
        setErrorMessage(alertMessage)
        setIsCheckingBlockStatus(false) // Xong việc check
        return // DỪNG NGAY, KHÔNG CHO THAO TÁC
      }
      
      // BƯỚC 2: KIỂM TRA TỪNG SERVER (ASYNC) ĐỂ SYNC TRẠNG THÁI
      const checkServerStatus = async () => {
        try {
          const serverResult = await checkBlockedStatus()
          if (serverResult.isBlocked && serverResult.blockInfo && serverResult.source === 'server') {
            const blockInfo = serverResult.blockInfo
            console.log('🚫 SERVER CONFIRM: Device blocked confirmed by server:', blockInfo)
            
            // Sync lại TẤT CẢ storages với dữ liệu từ server
            const deviceId = getDeviceFingerprint()
            const testBlockKey = `test_${id}`
            const sessionBlockKey = `blocked_${testBlockKey}`
            const deviceBlockKey = `device_block_${deviceId.substring(0, 16)}_${id}`
            
            // Update main localStorage
            const blockedTests = JSON.parse(localStorage.getItem('blocked_tests') || '{}')
            blockedTests[testBlockKey] = blockInfo
            localStorage.setItem('blocked_tests', JSON.stringify(blockedTests))
            
            // Update sessionStorage
            sessionStorage.setItem(sessionBlockKey, JSON.stringify(blockInfo))
            
            // Update device-specific storage
            localStorage.setItem(deviceBlockKey, JSON.stringify(blockInfo))
            
            // Update global blocked devices
            const globalBlockedDevices = JSON.parse(localStorage.getItem('globally_blocked_devices') || '{}')
            globalBlockedDevices[deviceId] = {
              ...blockInfo,
              testIds: [...(globalBlockedDevices[deviceId]?.testIds || []), id]
            }
            localStorage.setItem('globally_blocked_devices', JSON.stringify(globalBlockedDevices))
            
            console.log('📝 Synced server block status to ALL storages')
            
            // Hiển thị thông báo nếu chưa bị chặn trước đó
            if (!isBlocked) {
              const blockedTime = new Date(blockInfo.blockedAt || blockInfo.createdAt)
              const alertMessage = `🚫 THIẾT BỊ ĐÃ BỊ CHẶN VĨNH VIỄN!\n\nThiết bị này đã bị chặn khỏi bài kiểm tra do vi phạm ${blockInfo.violationCount || 3} lần.\n\nLý do: ${blockInfo.reason || 'Vi phạm quá nhiều lần'}\nThời gian chặn: ${blockedTime.toLocaleString('vi-VN')}`
              
              alert(alertMessage)
              setErrorMessage(alertMessage)
            }
          }
        } catch (error) {
          console.error('Error checking server block status:', error)
        } finally {
          // LUÔN SET XONG VIỆC CHECK, CHO PHÉP LOAD TIẾP
          setIsCheckingBlockStatus(false)
        }
      }
      
      // Chạy check server không đồng bộ
      checkServerStatus()
    } else if (id && isInitialBlockCheckDone.current) {
      // Nếu đã check rồi, cho phép load tiếp
      setIsCheckingBlockStatus(false)
    }
  }, [id, checkInstantBlockStatus, checkBlockedStatus, isBlocked])

  // *** UTILITY: HÀM XÁO TRỘN THỨ TỰ CÂU HỎI ***
  const shuffleQuestionsOrder = useCallback((questions: Question[], logContext: string = '') => {
    console.log(`📋 ${logContext} - Thứ tự câu hỏi trước khi xáo trộn:`, questions.map((q, i) => `${i+1}. ID:${q._id.slice(-4)}`))
    
    const shuffled = [...questions].sort(() => Math.random() - 0.5)
    
    console.log(`🔀 ${logContext} - Thứ tự câu hỏi sau khi xáo trộn:`, shuffled.map((q, i) => `${i+1}. ID:${q._id.slice(-4)}`))
    
    return shuffled
  }, [])

  // *** UTILITY: HÀM XÁO TRỘN ĐÁP ÁN TRONG CÂU HỎI ***
  const shuffleAnswersInQuestions = useCallback((questions: Question[], logContext: string = '') => {
    console.log(`🔀 ${logContext} - Bắt đầu xáo trộn đáp án`)
    
    return questions.map((q: Question, qIndex: number) => {
      if (!q.answer || q.answer.length === 0) {
        console.error(`❌ KHÔNG CÓ ĐÁP ÁN cho câu ${qIndex + 1}! Question:`, q.question)
        console.error('- q.answer:', q.answer)
        return {
          ...q,
          answer: [],
          displayAnswers: [],
          shuffledIndices: []
        }
      }
      
      const originalAnswers = [...q.answer] // [Answer1, Answer2, Answer3, Answer4]
      
      // Tạo mảng các index và random chúng
      const indices = [0, 1, 2, 3] // Indices của Answer1, Answer2, Answer3, Answer4
      const shuffledIndices = indices.sort(() => Math.random() - 0.5) // Random indices
      
      // Tạo mảng đáp án đã xáo trộn theo indices mới
      const shuffledAnswers = shuffledIndices.map(index => originalAnswers[index]).filter(Boolean)
      
      return {
        ...q,
        answer: originalAnswers, // GIỮ NGUYÊN ĐÁP ÁN GỐC CHO BACKEND
        displayAnswers: shuffledAnswers, // ĐÁP ÁN ĐỂ HIỂN THỊ (ĐÃ XÁO TRỘN)
        shuffledIndices: shuffledIndices // LUU LẠI THỨ TỰ ĐÃ XÁO TRỘN
      }
    })
  }, [])

  // *** KIỂM TRA SỐ LẦN ĐÃ LÀM BÀI TRƯỚC KHI CHO PHÉP NHẬP THÔNG TIN ***
  const checkAttemptCount = useCallback(async () => {
    if (!id) return { canTake: false, message: 'ID bài kiểm tra không hợp lệ' }
    
    try {
      // Tạo session ID unique cho mỗi lần vào trang
      const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      
      // Gửi device fingerprint + session ID để kiểm tra attempts
      const deviceId = getDeviceFingerprint()
      const response = await fetch(`/api/test/${id}/check-attempts?deviceId=${encodeURIComponent(deviceId)}&sessionId=${encodeURIComponent(sessionId)}`)
      const data = await response.json()
      
      if (response.ok) {
        const { attemptCount, maxAttempts, canTake } = data
        setCurrentAttemptCount(attemptCount)
        
        if (!canTake) {
          return {
            canTake: false,
            message: `🚫 ĐÃ HẾT LƯỢT LÀM BÀI\n\nBạn đã làm bài ${attemptCount} lần.\nGiới hạn tối đa: ${maxAttempts === -1 ? 'Không giới hạn' : maxAttempts} lần.\n\nVui lòng liên hệ giáo viên nếu cần hỗ trợ.`,
            attemptCount,
            maxAttempts
          }
        }
        
        return { canTake: true }
      } else {
        console.error('Error checking attempt count:', data.message)
        return { canTake: true } // Cho phép thử nếu không kiểm tra được
      }
    } catch (error) {
      console.error('Error checking attempt count:', error)
      return { canTake: true } // Cho phép thử nếu có lỗi
    }
  }, [id])

  // Load test data
  const loadTestData = useCallback(async () => {
    try {
      // *** BƯỚC 1: KIỂM TRA TRẠNG THÁI CHẶN TRƯỚC KHI LOAD ***
      const blockResult = await checkBlockedStatus()
      if (blockResult.isBlocked && blockResult.blockInfo) {
        const blockInfo = blockResult.blockInfo
        const hoursRemaining = 24 - Math.floor((new Date().getTime() - new Date(blockInfo.blockedAt || blockInfo.createdAt).getTime()) / (1000 * 60 * 60))
        setErrorMessage(`🚫 THIẾT BỊ NÀY ĐÃ BỊ CHẶN\n\nBạn đã vi phạm quy định ${blockInfo.violationCount || 3} lần và bị chặn khỏi bài kiểm tra này.\n\nThời gian chặn còn lại: ${Math.max(hoursRemaining, 0)} giờ\n\nLý do: ${blockInfo.reason || blockInfo.lastViolation || 'Vi phạm quá nhiều lần'}`)
        return
      }

      // *** BƯỚC 2: KIỂM TRA SỐ LẦN ĐÃ LÀM BÀI (TRỪ TEACHER PREVIEW) ***
      const urlParams = new URLSearchParams(window.location.search)
      const teacherOverride = urlParams.get('teacherOverride') === 'true'
      const urlUserId = urlParams.get('userId')
      const isTeacherMode = teacherOverride || (user && user.role === 'teacher')
      
      if (!isTeacherMode) {
        const attemptCheck = await checkAttemptCount()
        console.log('🔍 loadTestData attemptCheck result:', attemptCheck)
        if (!attemptCheck.canTake) {
          console.log('🚫 Showing attempt limit modal from loadTestData')
          // Hiển thị modal thay vì error message
          setAttemptLimitInfo({
            attemptCount: attemptCheck.attemptCount || 0,
            maxAttempts: attemptCheck.maxAttempts ?? 1
          })
          setShowAttemptLimitModal(true)
          return
        }
      }

      // Auto-detect teacher mode nếu user đã đăng nhập và có role teacher
      let isTeacher = false
      
      if (teacherOverride && urlUserId) {
        setIsTeacherPreview(true)
        isTeacher = true
        console.log('🎓 TEACHER OVERRIDE MODE được kích hoạt từ URL')
      } else if (user && user.role === 'teacher') {
        // Nếu user hiện tại là giáo viên/admin, kiểm tra xem có phải chủ sở hữu bài test không
        try {
          const checkResponse = await fetch(`/api/test/${id}?password=${password}&includeQuestions=false`)
          const checkData = await checkResponse.json()
          
          if (checkResponse.ok && checkData.createdBy === user.id) {
            setIsTeacherPreview(true)
            isTeacher = true
            console.log('🎓 AUTO TEACHER MODE: Giáo viên tạo bài đang xem thử')
          }
        } catch (error) {
          console.log('Không thể kiểm tra quyền sở hữu bài test:', error)
        }
      }
      
      let apiUrl = `/api/test/${id}?password=${password}&includeQuestions=true`
      if (teacherOverride && urlUserId) {
        apiUrl += `&teacherOverride=true&userId=${urlUserId}`
      } else if (isTeacher && user?.id) {
        apiUrl += `&teacherOverride=true&userId=${user.id}`
      }

      const response = await fetch(apiUrl)
      const data = await response.json()

      if (response.ok) {
        console.log('🎯 LOAD BÀI KIỂM TRA LẦN ĐẦU - XÁO TRỘN TOÀN BỘ')
        
        // *** KIỂM TRA SỐ LẦN ĐÃ LÀM BÀI - SỬ DỤNG currentAttemptNumber TỪ API ***
        if (data.currentAttemptNumber !== undefined) {
          setCurrentAttemptCount(data.currentAttemptNumber)
          console.log(`📊 Load lần đầu - Current attempt number: ${data.currentAttemptNumber}/${data.maxAttempts === -1 ? '∞' : data.maxAttempts}`)
        } else if (data.attemptCount !== undefined) {
          // Fallback nếu không có currentAttemptNumber
          setCurrentAttemptCount(data.attemptCount + 1)
          console.log(`📊 Load lần đầu - Fallback attempt count: ${data.attemptCount} + 1 = ${data.attemptCount + 1}/${data.maxAttempts === -1 ? '∞' : data.maxAttempts}`)
        }
        
        // *** LƯU PASSWORD VÀO CẢ SESSION VÀ LOCAL STORAGE ĐỂ SỬ DỤNG KHI KHÔI PHỤC ***
        sessionStorage.setItem(`test_password_${id}`, password)
        localStorage.setItem(`test_password_${id}`, password) // Backup cho trường hợp browser đóng hoàn toàn
        
        // *** BƯỚC 1: XÁO TRỘN THỨ TỰ CÂU HỎI ***
        const shuffledQuestionOrder = shuffleQuestionsOrder(data.questions, 'Load lần đầu')
        
        // *** BƯỚC 2: XÁO TRỘN ĐÁP ÁN TRONG TỪNG CÂU HỎI ***
        const processedQuestions = shuffleAnswersInQuestions(shuffledQuestionOrder, 'Load lần đầu')
        
        setTestData({...data, questions: processedQuestions})
        setShuffledQuestions(processedQuestions)
        setTimeLeft(data.duration * 60) // Convert to seconds
        setShowPasswordForm(false)
        
        // Initialize answers array
        const initialAnswers = processedQuestions.map((q: Question) => ({
          questionId: q._id,
          selectedAnswer: ''
        }))
        setAnswers(initialAnswers)
      } else {
        setErrorMessage(data.message || 'Không thể tải bài kiểm tra')
        if (data.startDate || data.endDate) {
          setTimeRestriction({
            startDate: data.startDate,
            endDate: data.endDate
          })
        }
      }
    } catch (error) {
      console.error('Error loading test:', error)
      setErrorMessage('Có lỗi xảy ra khi tải bài kiểm tra')
    }
  }, [checkBlockedStatus, password, user, id, shuffleQuestionsOrder, shuffleAnswersInQuestions, checkAttemptCount])

  // *** KIỂM TRA TRẠNG THÁI CHẶN VÀ KHÔI PHỤC SESSION KHI COMPONENT MOUNT ***
  useEffect(() => {
    // *** BƯỚC 1: KIỂM TRA SỐ LẦN ĐÃ LÀM BÀI TRƯỚC KHI HIỂN THỊ FORM ***
    const initializeComponent = async () => {
      // Kiểm tra teacher mode
      const urlParams = new URLSearchParams(window.location.search)
      const teacherOverride = urlParams.get('teacherOverride') === 'true'
      const isTeacherMode = teacherOverride || (user && user.role === 'teacher')
      
      // Nếu không phải teacher mode, kiểm tra attempt count
      if (!isTeacherMode) {
        const attemptCheck = await checkAttemptCount()
        console.log('🔍 initializeComponent attemptCheck result:', attemptCheck)
        if (!attemptCheck.canTake) {
          console.log('🚫 Showing attempt limit modal from initializeComponent')
          // Hiển thị modal thay vì error message
          setAttemptLimitInfo({
            attemptCount: attemptCheck.attemptCount || 0,
            maxAttempts: attemptCheck.maxAttempts || 1
          })
          setShowAttemptLimitModal(true)
          setShowPasswordForm(false) // Ẩn form
          return
        }
      }
      
      // Nếu có thể làm bài, tiếp tục check session recovery
      checkSessionRecovery()
    }
    
    const checkSessionRecovery = () => {
      // *** TẠM THỜI VÔ HIỆU HÓA CHECK BLOCKED ĐỂ TEST ***
      // const blockInfo = checkBlockedStatus()
      // if (blockInfo && !isTeacherPreview) {
      //   console.log('🚫 PHÁT HIỆN THIẾT BỊ ĐÃ BỊ CHẶN KHI MOUNT COMPONENT')
      //   setIsCheatingBlocked(true)
      //   setIsBlocked(true)
      //   
      //   const hoursRemaining = 24 - Math.floor((new Date().getTime() - new Date(blockInfo.blockedAt).getTime()) / (1000 * 60 * 60))
      //   setErrorMessage(`🚫 THIẾT BỊ NÀY ĐÃ BỊ CHẶN\n\nBạn đã vi phạm quy định ${blockInfo.violationCount} lần và bị chặn khỏi bài kiểm tra này.\n\nThời gian chặn còn lại: ${Math.max(hoursRemaining, 0)} giờ\n\nLý do: ${blockInfo.lastViolation}`)
      //   return
      // }
      
      console.log('🧪 DEBUG MODE: Bỏ qua check blocked để test session recovery')
      
      // *** DEBUG: XÓA BLOCKED STATUS ĐỂ TEST ***
      try {
        const blockedTests = localStorage.getItem('blocked_tests')
        if (blockedTests) {
          console.log('🧹 DEBUG: Tìm thấy blocked tests data:', blockedTests)
          localStorage.removeItem('blocked_tests')
          console.log('🧹 DEBUG: Đã xóa blocked tests data')
        }
      } catch (error) {
        console.error('Error clearing blocked status:', error)
      }

      // *** KIỂM TRA VÀ KHÔI PHỤC SESSION TỰ ĐỘNG ***
      const sessionKey = `test_session_${id}`
      const existingSession = sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey)
      
      if (existingSession) {
        try {
          const sessionInfo = JSON.parse(existingSession)
          const now = new Date().getTime()
          const lastUpdate = new Date(sessionInfo.lastUpdate).getTime()
          const timeElapsed = Math.floor((now - lastUpdate) / 1000)
          
          console.log('🔄 PHÁT HIỆN SESSION CŨ - Bắt đầu khôi phục im lặng')
          console.log('Session info:', {
            attemptId: sessionInfo.attemptId,
            isStarted: sessionInfo.isStarted,
            isSubmitted: sessionInfo.isSubmitted,
            currentQuestion: sessionInfo.currentQuestion,
            timeLeft: sessionInfo.timeLeft,
            timeElapsed: timeElapsed,
            hasTestData: !!sessionInfo.testData,
            hasShuffledQuestions: !!sessionInfo.shuffledQuestions
          })
          
          if (sessionInfo.isStarted && !sessionInfo.isSubmitted) {
            // Tính toán thời gian còn lại chính xác
            const remainingTime = Math.max(0, sessionInfo.timeLeft - timeElapsed)
            
            if (remainingTime > 0) {
              // KHÔI PHỤC IM LẶNG - KHÔNG HIỂN THỊ POPUP
              setIsRecovering(true)
              setShowPasswordForm(false) // Ẩn form password
              
              // Khôi phục tất cả state
              setAttemptId(sessionInfo.attemptId)
              setIsStarted(true)
              setAnswers(sessionInfo.answers || [])
              setCurrentQuestion(sessionInfo.currentQuestion || 0)
              setTimeLeft(remainingTime)
              setStudentName(sessionInfo.studentName || 'Học sinh khôi phục')
              
              // *** KHÔI PHỤC WARNINGCOUNT - QUAN TRỌNG ĐỂ GIỮ SỐ LẦN VI PHẠM ***
              const savedWarningCount = sessionInfo.warningCount || 0
              setWarningCount(savedWarningCount)
              console.log('⚠️ Khôi phục warningCount:', savedWarningCount)
            
            // *** KHÔI PHỤC TESTDATA VÀ SHUFFLED QUESTIONS ***
            if (sessionInfo.testData) {
              console.log('📋 Khôi phục testData:', sessionInfo.testData.title)
              setTestData(sessionInfo.testData)
            }
            
            if (sessionInfo.shuffledQuestions) {
              console.log('🔀 Khôi phục shuffledQuestions:', sessionInfo.shuffledQuestions.length, 'câu')
              
              // *** KIỂM TRA CHẤT LƯỢNG DỮ LIỆU SHUFFLED QUESTIONS ***
              const hasValidQuestions = sessionInfo.shuffledQuestions.every((q: any) => 
                q.question && 
                q.question !== 'Câu hỏi (khôi phục)' && 
                q.answer && 
                Array.isArray(q.answer) && 
                q.answer.length > 0 &&
                !q.answer.every((ans: string) => ans.includes('Đáp án'))
              )
              
              if (hasValidQuestions) {
                console.log('✅ Session có dữ liệu questions chất lượng cao - sử dụng trực tiếp')
                setShuffledQuestions(sessionInfo.shuffledQuestions)
              } else {
                console.warn('⚠️ Session có dữ liệu questions kém chất lượng - cần load từ API')
                // Xóa dữ liệu kém chất lượng để trigger load từ API
                sessionInfo.shuffledQuestions = null
              }
            }
            
            // *** CHỈ LOAD API KHI THẬT SỰ THIẾU DỮ LIỆU HOẶC DỮ LIỆU KÉM CHẤT LƯỢNG ***
            if (!sessionInfo.testData || !sessionInfo.shuffledQuestions) {
              
              // Load dữ liệu thật từ API NHƯNG KHÔNG XÁO TRỘN LẠI
              const loadRealDataWithoutShuffle = async () => {
                try {
                  console.log('🌐 Đang load testData từ API để bổ sung dữ liệu thiếu...')
                  
                  // Khôi phục password để gọi API
                  const storedPassword = sessionStorage.getItem(`test_password_${id}`) || 
                                        localStorage.getItem(`test_password_${id}`)
                  
                  let apiUrl = `/api/test/${id}?includeQuestions=true`
                  if (storedPassword) {
                    apiUrl += `&password=${storedPassword}`
                  }
                  
                  const response = await fetch(apiUrl)
                  
                  if (response.ok) {
                    const apiData = await response.json()
                    console.log('✅ Load data từ API thành công')
                    
                    // Kiểm tra nếu API data có dữ liệu hợp lệ
                    if (!apiData || !apiData.questions || apiData.questions.length === 0) {
                      console.error('❌ API trả về dữ liệu không hợp lệ hoặc không có questions')
                      throw new Error('API data invalid or no questions')
                    }
                    
                    // *** CHỈ SỬ DỤNG DỮ LIỆU API ĐỂ BỔ SUNG, KHÔNG XÁO TRỘN ***
                    if (!sessionInfo.testData && apiData) {
                      console.log('📋 Bổ sung testData từ API')
                      setTestData(apiData)
                      // Cập nhật session
                      sessionInfo.testData = apiData
                    }
                    
                    if (!sessionInfo.shuffledQuestions && apiData.questions) {
                      console.log('🔀 Tạo shuffledQuestions từ API questions với thứ tự từ answers đã lưu')
                      
                      // *** STRATEGY 1: TÁI TẠO THEO THỨ TỰ ANSWERS ĐÃ LƯU ***
                      if (sessionInfo.answers && sessionInfo.answers.length > 0) {
                        const questionsFromAnswers = sessionInfo.answers.map((answer: any) => {
                          const originalQ = apiData.questions.find((q: any) => q._id === answer.questionId)
                          if (originalQ) {
                            const hasImage = originalQ.image ? '🖼️' : '📝'
                            console.log(`✅ Tìm thấy câu hỏi API cho ${answer.questionId.slice(-4)} ${hasImage}:`, originalQ.question.substring(0, 50) + '...')
                            if (originalQ.image) {
                              console.log(`📸 Khôi phục ảnh: ${originalQ.image.substring(0, 80)}...`)
                            }
                            return {
                              ...originalQ,
                              // Sử dụng dữ liệu thật từ API, ưu tiên ảnh nén đã lưu
                              _id: originalQ._id,
                              question: originalQ.question,
                              image: originalQ.image, // Ảnh gốc từ API (sẽ được hiển thị)
                              displayAnswers: originalQ.displayAnswers || originalQ.answer,
                              answer: originalQ.answer,
                              correctAnswer: originalQ.correctAnswer, // *** QUAN TRỌNG: ĐẢM BẢO CORRECT ANSWER ĐƯỢC BẢO TOÀN ***
                              level: originalQ.level,
                              explanation: originalQ.explanation
                            }
                          } else {
                            console.warn(`⚠️ Không tìm thấy câu hỏi API cho ${answer.questionId} - sẽ bỏ qua câu này`)
                            // Trả về null thay vì tạo object lỗi để filter ra sau
                            return null
                          }
                        }).filter(Boolean) // Filter out null values
                        
                        // Log summary của quá trình matching
                        const totalAnswers = sessionInfo.answers.length
                        const validQuestions = questionsFromAnswers.length
                        const missingQuestions = totalAnswers - validQuestions
                        
                        if (missingQuestions > 0) {
                          console.warn(`📊 Tổng kết matching: ${validQuestions}/${totalAnswers} câu hỏi tìm thấy, ${missingQuestions} câu bị thiếu`)
                        }
                        
                        // Kiểm tra nếu có ít nhất một số câu hỏi hợp lệ
                        if (questionsFromAnswers.length > 0) {
                          setShuffledQuestions(questionsFromAnswers)
                          sessionInfo.shuffledQuestions = questionsFromAnswers
                          console.log(`✅ Đã tái tạo ${questionsFromAnswers.length} câu hỏi từ API theo thứ tự answers`)
                          
                          // Nếu có câu hỏi bị thiếu, sync lại answers để loại bỏ các câu không còn tồn tại
                          if (missingQuestions > 0) {
                            console.log('🔄 Đồng bộ lại answers để loại bỏ câu hỏi không tồn tại')
                            const validAnswers = sessionInfo.answers.filter((answer: any) => 
                              questionsFromAnswers.some((q: any) => q._id === answer.questionId)
                            )
                            sessionInfo.answers = validAnswers
                            setAnswers(validAnswers)
                            console.log(`✅ Đã sync answers: ${validAnswers.length}/${totalAnswers} câu hợp lệ`)
                          }
                        } else {
                          console.warn('⚠️ Không tìm thấy câu hỏi nào từ answers đã lưu, fallback sang questions từ API')
                          if (apiData.questions && apiData.questions.length > 0) {
                            setShuffledQuestions(apiData.questions)
                            sessionInfo.shuffledQuestions = apiData.questions
                            // Reset answers để khớp với questions mới
                            console.log('🔄 Reset answers để khớp với questions từ API')
                            const newAnswers = apiData.questions.map((q: any, index: number) => ({
                              questionId: q._id,
                              selectedAnswer: '',
                              timeSpent: 0,
                              questionIndex: index
                            }))
                            sessionInfo.answers = newAnswers
                            setAnswers(newAnswers)
                          } else {
                            throw new Error('Không có dữ liệu câu hỏi từ API')
                          }
                        }
                      } else {
                        // *** STRATEGY 2: KHÔNG CÓ ANSWERS - SỬ DỤNG QUESTIONS THEO THỨ TỰ API ***
                        console.log('⚠️ Không có answers đã lưu - sử dụng questions từ API theo thứ tự gốc')
                        setShuffledQuestions(apiData.questions)
                        // Lưu vào sessionInfo nhưng sẽ được tối ưu khi lưu vào storage
                        sessionInfo.shuffledQuestions = apiData.questions
                      }
                    }
                    
                    // *** STORAGE OPTIMIZATION: Nén ảnh và chỉ lưu thông tin cần thiết ***
                    try {
                      const optimizedQuestions = sessionInfo.shuffledQuestions ? 
                        await optimizeQuestionsForStorage(sessionInfo.shuffledQuestions) : null
                      
                      const optimizedSessionInfo = {
                        ...sessionInfo,
                        // Lưu shuffledQuestions đã được tối ưu (có ảnh nén nếu đủ nhỏ)
                        shuffledQuestions: optimizedQuestions,
                        // Lưu testData nhưng không lưu questions array để tiết kiệm dung lượng
                        testData: sessionInfo.testData ? {
                          ...sessionInfo.testData,
                          questions: [] // Không lưu questions array vào storage
                        } : sessionInfo.testData
                      }
                    
                      try {
                        const sessionString = JSON.stringify(optimizedSessionInfo)
                        sessionStorage.setItem(sessionKey, sessionString)
                        localStorage.setItem(sessionKey, sessionString)
                        console.log('💾 Đã lưu session tối ưu (không bao gồm ảnh)')
                      } catch (storageError) {
                        console.warn('⚠️ Không thể lưu session vào storage (có thể do dung lượng quá lớn):', storageError)
                        // Fallback: lưu session tối thiểu
                        const minimalSessionInfo = {
                          attemptId: sessionInfo.attemptId,
                          isStarted: sessionInfo.isStarted,
                          isSubmitted: sessionInfo.isSubmitted,
                          answers: sessionInfo.answers,
                          currentQuestion: sessionInfo.currentQuestion,
                          timeLeft: sessionInfo.timeLeft,
                          studentName: sessionInfo.studentName,
                          lastUpdate: sessionInfo.lastUpdate,
                          deviceFingerprint: sessionInfo.deviceFingerprint,
                          warningCount: sessionInfo.warningCount
                        }
                        try {
                          const minimalSessionString = JSON.stringify(minimalSessionInfo)
                          sessionStorage.setItem(sessionKey, minimalSessionString)
                          localStorage.setItem(sessionKey, minimalSessionString)
                          console.log('💾 Đã lưu session tối thiểu do lỗi dung lượng')
                        } catch (finalError) {
                          console.error('❌ Không thể lưu session ngay cả ở dạng tối thiểu:', finalError)
                        }
                      }
                    } catch (optimizationError) {
                      console.error('❌ Lỗi khi tối ưu session:', optimizationError)
                    }
                    
                  } else {
                    const errorText = await response.text()
                    console.warn(`❌ API call failed with status ${response.status}: ${errorText}`)
                    
                    if (response.status === 404) {
                      console.error('📋 Bài kiểm tra không tồn tại hoặc đã bị xóa')
                      alert('⚠️ Bài kiểm tra không tồn tại hoặc đã bị xóa!\n\nVui lòng liên hệ giáo viên để được hỗ trợ.')
                    } else if (response.status === 403) {
                      console.error('🔒 Không có quyền truy cập bài kiểm tra')
                      alert('⚠️ Không có quyền truy cập bài kiểm tra!\n\nVui lòng kiểm tra mật khẩu hoặc liên hệ giáo viên.')
                    }
                    
                    throw new Error(`API call failed: ${response.status}`)
                  }
                } catch (error) {
                  console.error('❌ Error in loadRealDataWithoutShuffle:', error)
                  createMinimalFallback()
                }
              }
              
              // Fallback tối thiểu chỉ khi thật sự cần - NHƯNG ƯU TIÊN LOAD TỪ API
              const createMinimalFallback = () => {
                console.error('🚨 FALLBACK ĐƯỢC KÍCH HOẠT - Điều này không nên xảy ra trong session recovery')
                
                if (!sessionInfo.testData) {
                  const fallbackTestData: TestData = {
                    _id: String(id),
                    title: 'Bài kiểm tra (đang khôi phục)',
                    description: 'Đang khôi phục dữ liệu bài kiểm tra...',
                    duration: sessionInfo.timeLeft ? Math.ceil(sessionInfo.timeLeft / 60) : 60,
                    totalQuestions: sessionInfo.answers?.length || 10,
                    questions: [],
                    allowReview: false,
                    showResults: false
                  }
                  setTestData(fallbackTestData)
                  console.log('📋 Tạo minimal fallback testData')
                }
                
                if (!sessionInfo.shuffledQuestions) {
                  if (sessionInfo.answers && sessionInfo.answers.length > 0) {
                    console.error('🚨 CRITICAL: Phải tạo fallback questions từ answers - có thể mất dữ liệu!')
                    // Thay vì tạo "Đáp án A, B, C, D", báo lỗi rõ ràng
                    const fallbackQuestions: Question[] = sessionInfo.answers.map((answer: any, index: number) => ({
                      _id: answer.questionId,
                      question: `[KHÔI PHỤC THẤT BẠI] Câu ${index + 1}: Không thể tải được nội dung câu hỏi từ server. ID: ${answer.questionId}`,
                      answer: ['⚠️ Lỗi tải dữ liệu', '🔄 Vui lòng refresh trang', '👨‍🏫 Liên hệ giáo viên', '📞 Báo cáo lỗi kỹ thuật'],
                      displayAnswers: ['⚠️ Lỗi tải dữ liệu', '🔄 Vui lòng refresh trang', '👨‍🏫 Liên hệ giáo viên', '📞 Báo cáo lỗi kỹ thuật'],
                      level: 'error'
                    }))
                    setShuffledQuestions(fallbackQuestions)
                    console.log('🔀 Tạo error fallback shuffledQuestions từ answers:', fallbackQuestions.length, 'câu')
                  } else {
                    console.error('🚨 CRITICAL: Không có answers và không có questions - session bị hỏng hoàn toàn!')
                    // Trường hợp tệ nhất - không có gì cả
                    const emergencyQuestion: Question[] = [{
                      _id: 'emergency-fallback',
                      question: '⚠️ LỖI NGHIÊM TRỌNG: Phiên làm bài bị hỏng hoàn toàn. Vui lòng thoát và bắt đầu lại bài kiểm tra.',
                      answer: ['Thoát bài kiểm tra', 'Liên hệ giáo viên', 'Báo cáo lỗi', 'Thử lại'],
                      displayAnswers: ['Thoát bài kiểm tra', 'Liên hệ giáo viên', 'Báo cáo lỗi', 'Thử lại'],
                      level: 'emergency'
                    }]
                    setShuffledQuestions(emergencyQuestion)
                    console.log('🆘 Tạo emergency fallback question')
                  }
                  
                  // Hiển thị cảnh báo cho user và cho phép clear session
                  setTimeout(() => {
                    const userChoice = confirm('⚠️ CẢNH BÁO: Có lỗi khi khôi phục dữ liệu câu hỏi!\n\nBạn có muốn:\n- OK: Xóa dữ liệu lỗi và bắt đầu lại\n- Cancel: Giữ dữ liệu và thử refresh trang (Ctrl+F5)\n\nLưu ý: Đáp án của bạn đã được lưu an toàn.')
                    
                    if (userChoice) {
                      // Clear corrupted session data
                      console.log('🗑️ Clearing corrupted session data per user request')
                      sessionStorage.removeItem(sessionKey)
                      localStorage.removeItem(sessionKey)
                      sessionStorage.removeItem(`test_password_${id}`)
                      localStorage.removeItem(`test_password_${id}`)
                      
                      // Redirect to start fresh
                      window.location.reload()
                    }
                  }, 1000)
                }
              }
              
              // Gọi function load data
              loadRealDataWithoutShuffle()
            } else {
              console.log('✅ Session có đầy đủ dữ liệu - không cần load thêm từ API')
            }
            
            // Khôi phục password để gọi API
            const storedPassword = sessionStorage.getItem(`test_password_${id}`) || 
                                  localStorage.getItem(`test_password_${id}`)
            if (storedPassword) {
              setPassword(storedPassword)
            }
            
            setTimeout(() => setIsRecovering(false), 1000) // Clear recovery flag sau 1s
            } else {
              // Hết thời gian - tự động nộp bài
              // Xóa session cũ
              sessionStorage.removeItem(sessionKey)
              localStorage.removeItem(sessionKey)
            }
          }
        } catch (error) {
          // Xóa session lỗi
          sessionStorage.removeItem(sessionKey)
          localStorage.removeItem(sessionKey)
        }
      }
    } // End checkSessionRecovery function
    
    // Khởi tạo component
    initializeComponent()
  }, [id, checkAttemptCount, user])

  // *** TIMER COUNTDOWN VÀ AUTO-SAVE ***
  useEffect(() => {
    if (isStarted && !isSubmitted && timeLeft > 0) {
      const timerInterval = setInterval(() => {
        setTimeLeft(prev => {
          const newTimeLeft = prev - 1
          
          // Auto-save session every 5 seconds
          if (newTimeLeft % 5 === 0 && isStarted && !isSubmitted && attemptId) {
            try {
              saveTestSession() // *** SỬ DỤNG FUNCTION TỐI ƯU ***
            } catch (error) {
              console.error('Error auto-saving session:', error)
            }
          }
          
          if (newTimeLeft <= 0) {
            // Hết thời gian - tự động nộp bài
            console.log('⏰ HẾT THỜI GIAN - Auto submit')
            return 0
          }
          
          return newTimeLeft
        })
      }, 1000)

      return () => clearInterval(timerInterval)
    }
  }, [isStarted, isSubmitted, timeLeft, attemptId, answers, currentQuestion, studentName, testData, shuffledQuestions, id])

  // *** ĐỒNG BỘ THỜI GIAN TỪ DATABASE ***
  useEffect(() => {
    if (isStarted && !isSubmitted && attemptId && testData) {
      console.log('🔄 Khởi tạo đồng bộ thời gian với testData:', testData.title, '-', testData.duration, 'phút')
      
      const syncTimeInterval = setInterval(async () => {
        try {
          console.log('🔄 Kiểm tra cập nhật thời gian từ database...')
          const response = await fetch(`/api/test/${id}/sync-time`)
          
          if (response.ok) {
            const data = await response.json()
            const newDurationMinutes = data.duration
            const newDurationSeconds = newDurationMinutes * 60
            
            // Kiểm tra nếu thời gian thay đổi so với testData hiện tại
            if (testData && testData.duration !== newDurationMinutes) {
              console.log(`⏰ PHÁT HIỆN THAY ĐổI THỜI GIAN:`)
              console.log(`- Thời gian cũ: ${testData.duration} phút`)
              console.log(`- Thời gian mới: ${newDurationMinutes} phút`)
              
              // Cập nhật testData với thời gian mới
              setTestData(prev => prev ? { ...prev, duration: newDurationMinutes } : null)
              
              // Tính thời gian đã trôi qua từ khi bắt đầu
              const sessionKey = `test_session_${id}`
              const sessionData = sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey)
              
              if (sessionData) {
                const sessionInfo = JSON.parse(sessionData)
                const startTime = new Date(sessionInfo.startTime || sessionInfo.lastUpdate).getTime()
                const currentTime = new Date().getTime()
                const elapsedSeconds = Math.floor((currentTime - startTime) / 1000)
                
                // Tính thời gian còn lại với duration mới
                const newTimeLeft = Math.max(0, newDurationSeconds - elapsedSeconds)
                
                console.log(`⏰ CÂP NHẬT THỜI GIAN:`)
                console.log(`- Thời gian bắt đầu: ${new Date(startTime).toLocaleString()}`)
                console.log(`- Thời gian đã trôi qua: ${Math.floor(elapsedSeconds / 60)} phút ${elapsedSeconds % 60} giây`)
                console.log(`- Thời gian còn lại cũ: ${Math.floor(timeLeft / 60)} phút ${timeLeft % 60} giây`)
                console.log(`- Thời gian còn lại mới: ${Math.floor(newTimeLeft / 60)} phút ${newTimeLeft % 60} giây`)
                
                // Cập nhật timeLeft và lưu session
                setTimeLeft(newTimeLeft)
                
                // Cập nhật session với startTime (giữ nguyên startTime gốc)
                saveTestSession({ 
                  startTime: sessionInfo.startTime || new Date(startTime).toISOString(),
                  timeLeft: newTimeLeft 
                })
                
                // Hiển thị thông báo cho học sinh
                if (newTimeLeft > timeLeft) {
                  alert(`⏰ THỜI GIAN BÀI KIỂM TRA ĐÃ ĐƯỢC ĐIỀU CHỈNH!\n\nGiáo viên đã tăng thời gian làm bài lên ${newDurationMinutes} phút.\nBạn có thêm ${Math.floor((newTimeLeft - timeLeft) / 60)} phút để hoàn thành bài kiểm tra.`)
                }
              }
            }
          }
        } catch (error) {
          console.error('Error syncing time:', error)
        }
      }, 15000) // Kiểm tra mỗi 15 giây để responsive hơn

      return () => clearInterval(syncTimeInterval)
    }
  }, [isStarted, isSubmitted, attemptId, id, testData, timeLeft])

  // Function to reset test for retake
  const resetTest = async () => {
    // KIỂM TRA CHẶN GIAN LẬN - KHÔNG CHO LÀM LẠI NẾU ĐÃ BỊ CHẶN
    if (isCheatingBlocked) {
      alert('⚠️ Bạn đã bị chặn vĩnh viễn do vi phạm quy định quá nhiều lần.\n\nBạn KHÔNG THỂ làm lại bài kiểm tra này.\n\nVui lòng liên hệ giáo viên để được hỗ trợ.')
      return
    }

    // *** KIỂM TRA SỐ LẦN LÀM BÀI TRƯỚC KHI CHO PHÉP RESET ***
    if (testData && testData.maxAttempts !== -1) {
      if (currentAttemptCount >= (testData.maxAttempts || 1)) {
        // Hiển thị modal thay vì alert
        setAttemptLimitInfo({
          attemptCount: currentAttemptCount,
          maxAttempts: testData.maxAttempts || 1
        })
        setShowAttemptLimitModal(true)
        return
      }
    }

    // *** KIỂM TRA LẠI VỚI SERVER ĐỂ ĐẢM BẢO CHÍNH XÁC ***
    try {
      const deviceId = getDeviceFingerprint()
      const checkResponse = await fetch(`/api/test/${id}/check-attempts?deviceId=${encodeURIComponent(deviceId)}`, {
        method: 'GET'
      })

      if (!checkResponse.ok) {
        const errorData = await checkResponse.json()
        alert(`❌ ${errorData.message || 'Không thể kiểm tra số lần làm bài'}`)
        return
      }

      const checkData = await checkResponse.json()
      if (!checkData.canTake) {
        // Hiển thị modal thay vì alert
        setAttemptLimitInfo({
          attemptCount: checkData.attemptCount || 0,
          maxAttempts: checkData.maxAttempts ?? 1
        })
        setShowAttemptLimitModal(true)
        return
      }

      // Cập nhật attemptCount từ server - SỬ DỤNG currentAttemptNumber
      setCurrentAttemptCount(checkData.currentAttemptNumber || checkData.attemptCount + 1)
      console.log(`📊 Cập nhật currentAttemptCount: ${checkData.currentAttemptNumber || checkData.attemptCount + 1}`)
      
    } catch (error) {
      console.error('Error checking attempts:', error)
      alert('❌ Có lỗi xảy ra khi kiểm tra số lần làm bài. Vui lòng thử lại.')
      return
    }

    // Reset tất cả state trừ isCheatingBlocked
    setCurrentQuestion(0)
    setAnswers([])
    setTimeLeft(0)
    setIsStarted(false)
    setIsSubmitted(false)
    setIsFullscreen(false)
    setWarningCount(0)
    setIsBlocked(false)
    setScore(null)
    setCorrectAnswers(null)
    setTotalQuestions(null)
    setResultQuestions(null)
    setUserAnswers(null)
    setAttemptId(null)
    setIsProcessingViolation(false) // Reset processing flag
    setIsSubmitting(false) // Reset submitting state
    
    // Reset timer
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    
    // Exit fullscreen if active
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    }
    
    // *** QUAN TRỌNG: GỌI LẠI API ĐỂ LẤY TOÀN BỘ CÂU HỎI GỐC MỚI ***
    console.log('🎯 BẮT ĐẦU LÀM LẠI BÀI - LẤY NGẪU NHIÊN BỘ CÂU HỎI MỚI TỪ API')
    
    try {
      // Lấy password đã lưu để gọi API
      const savedPassword = sessionStorage.getItem(`test_password_${id}`) || 
                          localStorage.getItem(`test_password_${id}`) || 
                          password

      if (!savedPassword) {
        alert('❌ Không tìm thấy mật khẩu đã lưu. Vui lòng refresh trang và nhập lại mật khẩu.')
        return
      }

      // Gọi API để lấy TOÀN BỘ câu hỏi gốc từ database  
      console.log('🌐 Đang gọi API để lấy toàn bộ câu hỏi gốc...')
      const apiUrl = `/api/test/${id}?password=${savedPassword}&includeAllQuestions=true`
      const response = await fetch(apiUrl)
      const apiData = await response.json()

      if (!response.ok) {
        console.error('API error:', apiData)
        alert(`❌ Không thể tải lại câu hỏi: ${apiData.message || 'Lỗi API'}`)
        return
      }

      console.log(`✅ API trả về ${apiData.questions.length} câu hỏi gốc từ database`)
      console.log('🔍 API questions IDs (first 10):', apiData.questions.slice(0, 10).map((q: any) => q._id.slice(-4)))
      
      // *** DEBUG: KIỂM TRA HÌNH ẢNH TRONG RESPONSE ***
      const questionsWithImages = apiData.questions.filter((q: any) => q.image)
      console.log(`🖼️ Số câu hỏi có hình ảnh từ API: ${questionsWithImages.length}/${apiData.questions.length}`)
      if (questionsWithImages.length > 0) {
        console.log('🖼️ Sample images from API:', questionsWithImages.slice(0, 3).map((q: any) => ({
          id: q._id.slice(-4),
          hasImage: !!q.image,
          imageType: q.image?.startsWith('data:') ? 'base64' : 'url',
          imageLength: q.image?.length
        })))
      }

      // *** SỬ DỤNG THÔNG TIN TỪ API RESPONSE MỚI ***
      const totalAvailableQuestions = apiData.isFullQuestionPool ? apiData.originalPoolSize : apiData.questions.length
      const requiredQuestionCount = apiData.requiredQuestionCount || testData?.totalQuestions || apiData.totalQuestions
      
      console.log(`📊 Tổng số câu hỏi có sẵn trong pool: ${totalAvailableQuestions}`)
      console.log(`📊 Số câu hỏi cần lấy: ${requiredQuestionCount}`)
      console.log(`📊 API trả về full pool: ${apiData.isFullQuestionPool ? '✅ YES' : '❌ NO'}`)
      
      // *** BẮT BUỘC: PHẢI LẤY TOÀN BỘ POOL TỪ API ***
      if (!apiData.isFullQuestionPool) {
        console.warn('⚠️ API không trả về full question pool! Fallback to old logic...')
        throw new Error('API không trả về toàn bộ câu hỏi gốc')
      }
      
      // *** TĂNG CƯỜNG RANDOMNESS VỚI TIMESTAMP ***
      const randomSeed = Date.now() + Math.random() * 1000000
      console.log(`� Random seed: ${randomSeed}`)
      
      // *** BƯỚC 1: LẤY NGẪU NHIÊN SỐ LƯỢNG CÂU HỎI THEO YÊU CẦU TỪ TOÀN BỘ BỘ CÂU HỎI ***
      let selectedQuestions: Question[] = []
      
      if (requiredQuestionCount >= totalAvailableQuestions) {
        // Nếu yêu cầu >= tổng số câu hỏi có sẵn, lấy tất cả
        selectedQuestions = [...apiData.questions]
        console.log('📋 Lấy tất cả câu hỏi có sẵn (yêu cầu >= tổng số câu)')
      } else {
        // *** CẢI THIỆN THUẬT TOÁN RANDOM - FISHER-YATES SHUFFLE ***
        const availableQuestions = [...apiData.questions]
        
        // Fisher-Yates shuffle để đảm bảo random tốt hơn
        for (let i = availableQuestions.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [availableQuestions[i], availableQuestions[j]] = [availableQuestions[j], availableQuestions[i]]
        }
        
        // Lấy n câu đầu tiên sau khi shuffle
        selectedQuestions = availableQuestions.slice(0, requiredQuestionCount)
        
        console.log(`🎲 Đã chọn ngẫu nhiên ${selectedQuestions.length} câu hỏi từ ${totalAvailableQuestions} câu`)
        console.log('🔍 Danh sách câu hỏi được chọn:', selectedQuestions.map((q, i) => `${i+1}. ID:${q._id.slice(-4)}`))
        
        // *** DEBUG: Kiểm tra xem có câu hỏi trùng với lần trước không ***
        const currentQuestionIds = shuffledQuestions.map(q => q._id)
        const newQuestionIds = selectedQuestions.map(q => q._id)
        const duplicateCount = newQuestionIds.filter(id => currentQuestionIds.includes(id)).length
        console.log(`🔍 Số câu hỏi trùng với lần trước: ${duplicateCount}/${selectedQuestions.length}`)
        
        if (duplicateCount === selectedQuestions.length && totalAvailableQuestions > requiredQuestionCount) {
          console.warn('⚠️ CẢNH BÁO: Tất cả câu hỏi đều trùng với lần trước! Sẽ shuffle lại...')
          // Shuffle lại một lần nữa
          for (let i = availableQuestions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [availableQuestions[i], availableQuestions[j]] = [availableQuestions[j], availableQuestions[i]]
          }
          selectedQuestions = availableQuestions.slice(0, requiredQuestionCount)
          console.log('🔄 Đã shuffle lại, danh sách mới:', selectedQuestions.map((q, i) => `${i+1}. ID:${q._id.slice(-4)}`))
        }
      }
      
      // *** BƯỚC 2: XÁO TRỘN THỨ TỰ CÂU HỎI ĐÃ CHỌN ***
      const shuffledQuestionOrder = shuffleQuestionsOrder(selectedQuestions, 'Làm lại bài - Fresh random selection từ API')
      
      // *** BƯỚC 3: XÁO TRỘN ĐÁP ÁN TRONG TỪNG CÂU HỎI ***
      const processedQuestions = shuffleAnswersInQuestions(shuffledQuestionOrder, 'Làm lại bài - Fresh answer shuffle')
      
      // *** CẬP NHẬT TESTDATA VỚI DỮ LIỆU MỚI TỪ API ***
      const updatedTestData = {
        ...apiData,
        questions: processedQuestions,
        originalQuestions: apiData.questions // Lưu toàn bộ câu hỏi gốc từ API
      }
      setTestData(updatedTestData)
      setShuffledQuestions(processedQuestions)
      setTimeLeft((testData?.duration || apiData.duration) * 60) // Reset timer
      
      // Initialize answers array cho bộ câu hỏi mới
      const initialAnswers = processedQuestions.map((q: Question) => ({
        questionId: q._id,
        selectedAnswer: ''
      }))
      setAnswers(initialAnswers)
      
      console.log(`✅ ĐÃ TẠO BỘ CÂU HỎI MỚI TỪ API: ${processedQuestions.length} câu`)
      console.log('🔀 Thứ tự câu hỏi cuối cùng:', processedQuestions.map((q, i) => `${i+1}. ID:${q._id.slice(-4)}`))
      
      // *** THỐNG KÊ SỰ KHÁC BIỆT ***
      console.log('📊 THỐNG KÊ SỰ KHÁC BIỆT:')
      console.log(`- Tổng câu hỏi có sẵn trong database: ${totalAvailableQuestions}`)
      console.log(`- Câu hỏi được chọn cho lần làm mới: ${selectedQuestions.length}`)
      const duplicateCount = selectedQuestions.filter(q => shuffledQuestions.map(sq => sq._id).includes(q._id)).length
      console.log(`- Tỷ lệ câu hỏi trùng với lần trước: ${Math.round((duplicateCount / selectedQuestions.length) * 100)}%`)
      console.log(`- Đảm bảo ngẫu nhiên: ${totalAvailableQuestions > requiredQuestionCount ? '✅ CÓ' : '⚠️ GIỚI HẠN'}`)

    } catch (error) {
      console.error('Error during reset test:', error)
      alert('❌ Có lỗi xảy ra khi tải lại bài kiểm tra. Vui lòng thử lại.')
      
      // Fallback: Sử dụng logic cũ nếu API thất bại
      console.log('⚠️ FALLBACK: Sử dụng logic cũ với dữ liệu có sẵn')
      if (testData) {
        const shuffledQuestionOrder = shuffleQuestionsOrder(testData.questions, 'Làm lại bài - Fallback mode')
        const processedQuestions = shuffleAnswersInQuestions(shuffledQuestionOrder, 'Làm lại bài - Fallback shuffle')
        
        const updatedTestData = { ...testData, questions: processedQuestions }
        setTestData(updatedTestData)
        setShuffledQuestions(processedQuestions)
        setTimeLeft(testData.duration * 60)
        
        const initialAnswers = processedQuestions.map((q: Question) => ({
          questionId: q._id,
          selectedAnswer: ''
        }))
        setAnswers(initialAnswers)
        
        console.log('✅ Fallback hoàn tất')
      }
    }
  }

  // *** CHẶN GIAN LẬN: LUU TRẠNG THÁI CHẶN VÀO MULTIPLE STORAGES ***
  const saveBlockedStatus = (violationType: string, violationCount: number) => {
    try {
      const deviceId = getDeviceFingerprint()
      
      const blockInfo = {
        testId: id,
        testTitle: testData?.title || 'Unknown Test',
        violationCount: violationCount,
        lastViolation: violationType,
        blockedAt: new Date().toISOString(),
        deviceFingerprint: deviceId,
        userAgent: navigator.userAgent,
        screenInfo: {
          width: screen.width,
          height: screen.height,
          colorDepth: screen.colorDepth,
          pixelDepth: screen.pixelDepth
        },
        blockId: `block_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`, // Unique block ID
        reason: 'Exceeded 3 violations limit'
      }
      
      // *** STRATEGY 1: LUU VÀO MAIN LOCALSTORAGE ***
      const blockedTests = JSON.parse(localStorage.getItem('blocked_tests') || '{}')
      const testBlockKey = `test_${id}`
      blockedTests[testBlockKey] = blockInfo
      localStorage.setItem('blocked_tests', JSON.stringify(blockedTests))
      
      // *** STRATEGY 2: LUU VÀO SESSIONSTORAGE (BACKUP) ***
      const sessionBlockKey = `blocked_${testBlockKey}`
      sessionStorage.setItem(sessionBlockKey, JSON.stringify(blockInfo))
      
      // *** STRATEGY 3: LUU VÀO DEVICE-SPECIFIC KEY (PERSISTENT) ***
      const deviceBlockKey = `device_block_${deviceId.substring(0, 16)}_${id}`
      localStorage.setItem(deviceBlockKey, JSON.stringify(blockInfo))
      
      // *** STRATEGY 4: LUU VÀO GLOBAL DEVICE BLOCK LIST ***
      const globalBlockedDevices = JSON.parse(localStorage.getItem('globally_blocked_devices') || '{}')
      globalBlockedDevices[deviceId] = {
        ...blockInfo,
        testIds: [...(globalBlockedDevices[deviceId]?.testIds || []), id]
      }
      localStorage.setItem('globally_blocked_devices', JSON.stringify(globalBlockedDevices))
      
      console.log('💾 ĐÃ LUU TRẠNG THÁI CHẶN VÀO MULTIPLE STORAGES:', {
        main: testBlockKey,
        session: sessionBlockKey, 
        device: deviceBlockKey,
        global: 'globally_blocked_devices',
        blockInfo
      })
      
    } catch (error) {
      console.error('Error saving blocked status:', error)
    }
  }

  // *** DEVICE FINGERPRINTING NÂNG CAO: CONSISTENT VÀ STABLE ***
  const getDeviceFingerprint = () => {
    try {
      // *** STRATEGY 1: CHECK CACHED FINGERPRINT FIRST ***
      const cachedFingerprint = localStorage.getItem('device_fingerprint_cache')
      if (cachedFingerprint) {
        console.log('🔒 Using cached device fingerprint')
        return cachedFingerprint
      }
      
      // Canvas fingerprinting - CONSISTENT
      const canvas = document.createElement('canvas')
      canvas.width = 200
      canvas.height = 50
      const ctx = canvas.getContext('2d')
      let canvasFingerprint = ''
      
      if (ctx) {
        ctx.textBaseline = 'top'
        ctx.font = '14px Arial'
        ctx.fillStyle = '#f60'
        ctx.fillRect(125, 1, 62, 20)
        ctx.fillStyle = '#069'
        ctx.fillText('CTUT Device ID 🔒', 2, 15)
        ctx.fillStyle = 'rgba(102, 204, 0, 0.7)'
        ctx.fillText('Device fingerprint test', 4, 45)
        canvasFingerprint = canvas.toDataURL()
      }

      // WebGL fingerprinting - CONSISTENT
      let webglFingerprint = ''
      try {
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl') as WebGLRenderingContext
        if (gl) {
          const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
          if (debugInfo) {
            const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL)
            const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
            webglFingerprint = `${vendor}|${renderer}`
          }
        }
      } catch (e) {
        webglFingerprint = 'no-webgl'
      }

      // Audio context fingerprinting - SIMPLIFIED FOR CONSISTENCY
      let audioFingerprint = 'no-audio'
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)()
        audioFingerprint = audioCtx.sampleRate.toString() + '_' + audioCtx.destination.maxChannelCount.toString()
        audioCtx.close()
      } catch (e) {
        // Audio context không available
      }

      // *** CORE STABLE PROPERTIES - SẮP XẾP THEO THỨ TỰ CỐ ĐỊNH ***
      const stableProperties = [
        navigator.userAgent || '',
        navigator.language || '',
        (navigator.languages || []).slice().sort().join(','), // SORT để consistent
        `${screen.width}x${screen.height}`,
        screen.colorDepth.toString(),
        screen.pixelDepth.toString(),
        new Date().getTimezoneOffset().toString(),
        navigator.platform || '',
        (navigator.cookieEnabled || false).toString(),
        (navigator.doNotTrack || '').toString(),
        (navigator.hardwareConcurrency || 0).toString(),
        (window.devicePixelRatio || 1).toString(),
        canvasFingerprint.slice(-50), // Chỉ lấy 50 ký tự cuối
        webglFingerprint,
        audioFingerprint
      ]
      
      // *** HASH ALGORITHM CONSISTENT ***
      const fingerprint = stableProperties.join('|')
      let hash = 0
      for (let i = 0; i < fingerprint.length; i++) {
        const char = fingerprint.charCodeAt(i)
        hash = ((hash << 5) - hash) + char
        hash = hash & hash // Convert to 32-bit integer
      }
      
      const deviceId = `device_${Math.abs(hash).toString(36)}_${fingerprint.length}`
      
      // *** CACHE FINGERPRINT FOR CONSISTENCY ***
      try {
        localStorage.setItem('device_fingerprint_cache', deviceId)
        console.log('💾 Cached device fingerprint for consistency')
      } catch (e) {
        console.warn('Cannot cache fingerprint:', e)
      }
      
      console.log('🔒 Generated Device Fingerprint:')
      console.log('- Canvas:', canvasFingerprint ? 'YES' : 'NO')
      console.log('- WebGL:', webglFingerprint !== 'no-webgl' ? 'YES' : 'NO') 
      console.log('- Audio:', audioFingerprint !== 'no-audio' ? 'YES' : 'NO')
      console.log('- Device ID:', deviceId)
      console.log('- Properties count:', stableProperties.length)
      
      return deviceId
    } catch (error) {
      console.error('Error generating device fingerprint:', error)
      // FALLBACK: Generate simple but consistent ID
      const fallbackId = `fallback_${navigator.userAgent.length}_${screen.width}_${screen.height}`
      return fallbackId
    }  
  }

  // *** CHỐNG GIAN LẬN: XỬ LÝ VI PHẠM ***
  const handleCheatingViolation = useCallback(async (violationType: string, isSerious: boolean = true) => {
    // Không áp dụng anti-cheat cho teacher preview
    if (isTeacherPreview) {
      console.log('🎓 TEACHER PREVIEW MODE - Bỏ qua vi phạm:', violationType)
      return
    }

    if (!isStarted || isSubmitted || isCheatingBlocked || isProcessingViolation || isSubmitting) return
    
    // Đánh dấu đang xử lý để tránh spam
    setIsProcessingViolation(true)

    const newWarningCount = warningCount + 1
    console.log(`🚨 VI PHẠM ${newWarningCount}/3: ${violationType} (Current count: ${warningCount})`)
    
    // *** KIỂM TRA NGHIÊM NGẶT: KHÔNG CHO PHÉP VƯỢT QUÁ 3 VI PHẠM ***
    if (newWarningCount > 3) {
      console.log('🚫 ĐÃ VƯỢT QUÁ 3 VI PHẠM - BỎ QUA VI PHẠM MỚI')
      setIsProcessingViolation(false)
      return
    }
    
    // Cập nhật state ngay lập tức để tránh race condition
    setWarningCount(newWarningCount)

    // Ghi log vi phạm lên server (nếu có attemptId)
    if (attemptId) {
      try {
        console.log(`📡 Gọi API violation với attemptId: ${attemptId}`)
        const response = await fetch(`/api/test-attempt/violation`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            attemptId,
            violationType,
            timestamp: new Date().toISOString(),
            warningCount: newWarningCount,
            userAgent: navigator.userAgent,
            deviceFingerprint: getDeviceFingerprint(),
            screenInfo: {
              width: screen.width,
              height: screen.height,
              orientation: screen.orientation?.angle || 0
            }
          })
        })
        
        const result = await response.json()
        console.log(`📡 Kết quả API violation:`, result)
        
        if (!response.ok) {
          console.error(`❌ API violation failed:`, response.status, result)
        }
      } catch (error) {
        console.error('Error logging violation:', error)
      }
    } else {
      console.warn('⚠️ Không có attemptId để log vi phạm')
    }

    if (newWarningCount >= 3) {
      // VI PHẠM ĐỦ 3 LẦN - CHẤM DỨT VÀ CHẶN THIẾT BỊ PERSISTENT
      console.log('🚫 CHẤM DỨT BÀI LÀM DO VI PHẠM QUÁ NHIỀU - CHẶN THIẾT BỊ PERSISTENT')
      
      setIsBlocked(true)
      setIsCheatingBlocked(true) // Đánh dấu bị chặn vĩnh viễn
      setIsSubmitted(true) // Đánh dấu đã nộp bài để ngăn xử lý tiếp
      
      // *** LUU TRẠNG THÁI CHẶN VÀO LOCALSTORAGE (BACKUP) ***
      saveBlockedStatus(violationType, newWarningCount)
      
      // *** LUU TRẠNG THÁI CHẶN LÊN SERVER (PERSISTENT) ***
      try {
        const deviceId = getDeviceFingerprint()
        const blockResponse = await fetch(`/api/test-attempt/block-device`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            testId: id,
            deviceFingerprint: deviceId,
            attemptId: attemptId,
            violationType: violationType,
            violationCount: newWarningCount,
            blockedAt: new Date().toISOString(),
            userAgent: navigator.userAgent,
            reason: 'Exceeded 3 violations limit'
          })
        })
        
        if (blockResponse.ok) {
          console.log('✅ Device blocked on server successfully')
        } else {
          console.error('❌ Failed to block device on server')
        }
      } catch (error) {
        console.error('Error blocking device on server:', error)
      }
      
      // Nộp bài ngay lập tức
      setTimeout(async () => {
        try {
          const response = await fetch(`/api/test-attempt/${id}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              attemptId,
              answers,
              endTime: new Date().toISOString(),
              status: 'terminated-cheating',
              clientDeviceFingerprint: getDeviceFingerprint()
            })
          })

          if (response.ok) {
            const result = await response.json()
            console.log('✅ Auto-submitted due to cheating violations')
            
            // Hiển thị thông báo chặn bằng modal
            showViolationAlert(
              'Bài làm đã bị chấm dứt!',
              `Bạn đã vi phạm quy định ${newWarningCount} lần:\n- ${violationType}\n\nBài làm đã được nộp tự động và thiết bị này đã bị chặn vĩnh viễn khỏi bài kiểm tra.`,
              'block'
            )
          }
        } catch (error) {
          console.error('Error auto-submitting:', error)
        }
        
        setIsProcessingViolation(false)
      }, 100)
    } else {
      // *** HIỂN THỊ CẢNH BÁO CHO NGƯỜI DÙNG ***
      const remainingWarnings = 3 - newWarningCount
      console.log(`⚠️ CẢNH BÁO ${newWarningCount}/3 - Vi phạm: ${violationType} - Còn ${remainingWarnings} cảnh báo`)
      
      // Thay alert bằng modal glass morphism
      showViolationAlert(
        `Cảnh báo vi phạm ${newWarningCount}/3`,
        `Vi phạm: ${violationType}\n\nCòn ${remainingWarnings} cảnh báo nữa sẽ bị chấm dứt bài làm!\n\nVui lòng tuân thủ quy định thi cử.`,
        newWarningCount >= 2 ? 'danger' : 'warning'
      )
      
      // Reset processing flag sau 1 giây để tránh spam
      setTimeout(() => {
        setIsProcessingViolation(false)
      }, 1000)
    }
  }, [warningCount, isStarted, isSubmitted, isCheatingBlocked, attemptId, isProcessingViolation, answers, id, isTeacherPreview, testData, isSubmitting])

  // Anti-cheat measures
  useEffect(() => {
    // Chỉ kích hoạt anti-cheat khi đã bắt đầu, chưa nộp bài và chưa bị chặn
    if (!isStarted || isSubmitted || isCheatingBlocked || isProcessingViolation || isSubmitting) {
      return
    }

    const handleVisibilityChange = () => {
      if (document.hidden && isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        console.log('🚨 PHÁT HIỆN VI PHẠM: Chuyển tab/app')
        handleCheatingViolation('Chuyển tab hoặc rời khỏi ứng dụng trong khi làm bài')
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        // CHO PHÉP F5 VÀ CTRL+R (REFRESH) - KHÔNG TÍNH VI PHẠM
        if (e.key === 'F5' || (e.ctrlKey && e.key === 'r') || (e.ctrlKey && e.key === 'R')) {
          console.log('🔄 CHO PHÉP: F5/Refresh - Không tính vi phạm')
          return // Cho phép refresh, không chặn
        }
        
        // *** CHẶN F11 ĐỂ KHÔNG CHO USER THOÁT FULLSCREEN ***
        if (e.key === 'F11') {
          e.preventDefault()
          console.log('🚫 CHẶN F11 - Khôi phục fullscreen sau 1 giây')
          // Khôi phục fullscreen một cách an toàn
          setTimeout(async () => {
            try {
              if (pageRef.current && !document.fullscreenElement) {
                await pageRef.current.requestFullscreen()
                setIsFullscreen(true)
                console.log('✅ Đã khôi phục fullscreen thành công sau F11')
              }
            } catch (error) {
              console.warn('⚠️ Không thể khôi phục fullscreen sau F11:', error)
            }
          }, 1000)
          return
        }
        
        // *** CHẶN ESC ĐỂ KHÔNG CHO USER THOÁT FULLSCREEN ***
        if (e.key === 'Escape') {
          e.preventDefault()
          console.log('🚫 CHẶN ESC - Khôi phục fullscreen sau 1 giây')
          // Khôi phục fullscreen sau 1 giây một cách an toàn
          setTimeout(async () => {
            try {
              if (pageRef.current && !document.fullscreenElement) {
                await pageRef.current.requestFullscreen()
                setIsFullscreen(true)
                console.log('✅ Đã khôi phục fullscreen thành công sau ESC')
              }
            } catch (error) {
              console.warn('⚠️ Không thể khôi phục fullscreen sau ESC:', error)
            }
          }, 1000)
          return false
        }
        
        // *** CHẶN PRINTSCREEN VÀ WINDOWS + PRINTSCREEN - NÂNG CAO ***
        if (e.key === 'PrintScreen') {
          e.preventDefault()
          
          // *** WINDOWS + PRINTSCREEN DETECTION - NÂNG CAO ***
          if (e.metaKey || e.getModifierState('Meta') || e.getModifierState('OS')) {
            console.log('🚨 PHÁT HIỆN WINDOWS + PRINTSCREEN - CHỤP TOÀN MÀN HÌNH')
            showViolationAlert(
              'Vi phạm nghiêm trọng!',
              'Chụp màn hình toàn màn hình bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
              'danger'
            )
            // Mark for enhanced keyup detection
            sessionStorage.setItem('windowsPrintScreenAttempt', JSON.stringify({
              timestamp: Date.now(),
              type: 'windows_printscreen',
              detected: true
            }))
            return
          } else {
            console.log('🚨 CHẶN PRINTSCREEN THƯỜNG')
            showViolationAlert(
              'Vi phạm nghiêm trọng!',
              'Chụp màn hình bài kiểm tra bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
              'danger'
            )
          }
          return
        }

        // *** CHẶN WINDOWS KEY + SHIFT + S (Snipping Tool) ***
        if ((e.metaKey || e.getModifierState('Meta')) && e.shiftKey && e.key === 's') {
          e.preventDefault()
          console.log('🚨 CHẶN WINDOWS + SHIFT + S (Snipping Tool)')
          showViolationAlert(
            'Vi phạm nghiêm trọng!',
            'Sử dụng công cụ chụp màn hình bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
            'danger'
          )
          return
        }

        // *** CHẶN ALT + PRINTSCREEN (Chụ cửa sổ hiện tại) ***
        if (e.altKey && e.key === 'PrintScreen') {
          e.preventDefault()
          console.log('🚨 CHẶN ALT + PRINTSCREEN NGAY LẬP TỨC')
          showViolationAlert(
            'Vi phạm nghiêm trọng!',
            'Chụp màn hình cửa sổ bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
            'danger'
          )
          return
        }
        
        // Chặn các phím tắt khác
        if (
          e.key === 'F12' ||
          (e.ctrlKey && e.shiftKey && e.key === 'I') ||
          (e.ctrlKey && e.key === 'u') ||
          (e.ctrlKey && e.key === 's') ||
          (e.ctrlKey && e.key === 'p') ||
          (e.ctrlKey && e.key === 'a') ||
          (e.ctrlKey && e.key === 'c') ||
          (e.ctrlKey && e.key === 'v')
        ) {
          e.preventDefault()
          console.log('🚨 PHÁT HIỆN VI PHẠM: Sử dụng phím tắt -', e.key)
          showViolationAlert(
            'Vi phạm!',
            'Sử dụng phím tắt không được phép trong khi làm bài!\n\nVui lòng tuân thủ quy định thi cử.',
            'warning'
          )
        }
      }
    }

    const handleContextMenu = (e: MouseEvent) => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        e.preventDefault()
        console.log('🚨 PHÁT HIỆN VI PHẠM: Nhấp chuột phải')
        showViolationAlert(
          'Vi phạm!',
          'Nhấp chuột phải không được phép trong khi làm bài!\n\nVui lòng tuân thủ quy định thi cử.',
          'warning'
        )
      }
    }

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // *** TĂNG WARNINGCOUNT KHI THOÁT BROWSER - TÍNH LÀ VI PHẠM ***
      if (isStarted && !isSubmitted && !isCheatingBlocked && attemptId) {
        const newWarningCount = warningCount + 1
        
        // Cập nhật warningCount ngay lập tức
        setWarningCount(newWarningCount)
        
        // *** LƯU SESSION VỚI WARNINGCOUNT MỚI ***
        try {
          saveTestSession({ warningCount: newWarningCount })
          console.log('💾 AUTO-SAVE SESSION với warningCount mới:', newWarningCount)
        } catch (error) {
          console.error('Error saving session before unload:', error)
        }
        
        // *** GỬI VI PHẠM LÊN SERVER BẰNG SENDBEACON (KHÔNG CHẶN BROWSER) ***
        if (attemptId) {
          try {
            const violationData = {
              attemptId,
              violationType: 'Thoát trình duyệt trong khi làm bài',
              timestamp: new Date().toISOString(),
              warningCount: newWarningCount,
              userAgent: navigator.userAgent,
              deviceFingerprint: getDeviceFingerprint(),
              screenInfo: {
                width: screen.width,
                height: screen.height,
                orientation: screen.orientation?.angle || 0
              }
            }
            
            // Sử dụng sendBeacon để đảm bảo request được gửi ngay cả khi browser đóng
            const success = navigator.sendBeacon(
              `/api/test-attempt/violation`, 
              JSON.stringify(violationData)
            )
            
            console.log('📡 Gửi vi phạm thoát browser qua sendBeacon:', success ? 'thành công' : 'thất bại')
          } catch (error) {
            console.error('Error logging browser exit violation:', error)
          }
        }
      }
      // KHÔNG return string để tránh popup "Leave site?"
    }

    // *** MOBILE ANTI-CHEAT: CHỤP MÀN HÌNH ***
    const handleScreenshotAttempt = () => {
      console.log('📸 Screenshot key detected - checking conditions:', {
        isStarted,
        isSubmitted, 
        isCheatingBlocked,
        isSubmitting,
        isSubmittedRef: isSubmittedRef.current,
        isSubmittingRef: isSubmittingRef.current
      })
      
      // *** SỬ DỤNG REF ĐỂ KIỂM TRA TRẠNG THÁI NGAY LẬP TỨC ***
      if (isStarted && !isSubmittedRef.current && !isCheatingBlocked && !isSubmittingRef.current) {
        console.log('🚨 PHÁT HIỆN VI PHẠM: Cố gắng chụp màn hình')
        handleCheatingViolation('Cố gắng chụp màn hình trong khi làm bài')
      } else {
        console.log('✅ Screenshot bị chặn - không tính vi phạm do đã nộp bài hoặc đang nộp bài')
      }
    }

    // *** MOBILE ANTI-CHEAT: KÉO THANH THÔNG BÁO ***
    let touchStartY = 0
    const handleTouchStart = (e: TouchEvent) => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        touchStartY = e.touches[0].clientY
      }
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        const touchCurrentY = e.touches[0].clientY
        const touchDiff = touchCurrentY - touchStartY
        
        // Phát hiện kéo từ trên xuống (pull-down) ở đầu trang
        if (touchDiff > 50 && window.scrollY === 0) {
          console.log('🚨 PHÁT HIỆN VI PHẠM: Kéo thanh thông báo')
          handleCheatingViolation('Kéo thanh thông báo trong khi làm bài')
        }
      }
    }

    // *** MOBILE ANTI-CHEAT: PHÁT HIỆN BLUR/FOCUS ***
    const handleWindowBlur = () => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        console.log('🚨 PHÁT HIỆN VI PHẠM: Mất focus (có thể do switch app)')
        handleCheatingViolation('Chuyển sang ứng dụng khác trong khi làm bài')
      }
    }

    // *** MOBILE ANTI-CHEAT: ORIENTATION CHANGE (Xoay màn hình) ***
    const handleOrientationChange = () => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        console.log('🚨 PHÁT HIỆN VI PHẠM: Xoay màn hình')
        // Cho phép xoay màn hình nhưng cảnh báo
        handleCheatingViolation('Xoay màn hình trong khi làm bài', false)
      }
    }

    // *** FULLSCREEN CHANGE HANDLER - XỬ LÝ KHI USER THOÁT FULLSCREEN ***
    const handleFullscreenChange = () => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        if (!document.fullscreenElement && isFullscreen) {
          // User đã thoát fullscreen, khôi phục lại
          console.log('🔄 Phát hiện thoát fullscreen - Khôi phục sau 1 giây')
          setTimeout(async () => {
            try {
              if (pageRef.current && !document.fullscreenElement) {
                await pageRef.current.requestFullscreen()
                setIsFullscreen(true)
                console.log('✅ Đã khôi phục fullscreen thành công')
              }
            } catch (error) {
              console.warn('⚠️ Không thể khôi phục fullscreen:', error)
            }
          }, 1000)
        } else if (document.fullscreenElement) {
          setIsFullscreen(true)
        } else {
          setIsFullscreen(false)
        }
      }
    }

    // *** KEYUP HANDLER - BẮT WINDOWS + PRINTSCREEN COMBINATIONS - NÂNG CAO ***
    const handleKeyUp = (e: KeyboardEvent) => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        // *** ENHANCED WINDOWS + PRINTSCREEN DETECTION ***
        if (e.key === 'Meta' || e.code === 'MetaLeft' || e.code === 'MetaRight' || e.key === 'OS') {
          // Check if PrintScreen was pressed recently with Windows key
          const recentAttempt = sessionStorage.getItem('windowsPrintScreenAttempt')
          if (recentAttempt) {
            try {
              const attemptData = JSON.parse(recentAttempt)
              if (attemptData.detected && Date.now() - attemptData.timestamp < 1000) {
                console.log('🚨 XÁC NHẬN WINDOWS + PRINTSCREEN COMBINATION DETECTED')
                handleCheatingViolation('Xác nhận chụ màn hình toàn màn hình bằng Windows + PrtSc')
                sessionStorage.removeItem('windowsPrintScreenAttempt')
                return
              }
            } catch (e) {
              console.warn('Error parsing windowsPrintScreenAttempt:', e)
            }
          }
          
          // Fallback for legacy detection
          const legacyRecentPrintScreen = sessionStorage.getItem('recentPrintScreenWithMeta')
          if (legacyRecentPrintScreen && Date.now() - parseInt(legacyRecentPrintScreen) < 500) {
            console.log('🚨 LEGACY WINDOWS + PRINTSCREEN DETECTION')
            showViolationAlert(
              'Vi phạm nghiêm trọng!',
              'Chụp màn hình toàn màn hình bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
              'danger'
            )
            sessionStorage.removeItem('recentPrintScreenWithMeta')
          }
        }
        
        // *** ADDITIONAL SCREENSHOT KEY DETECTION ***
        if (e.key === 'PrintScreen') {
          console.log('🚨 PRINTSCREEN KEY RELEASED - POTENTIAL SCREENSHOT')
          showViolationAlert(
            'Vi phạm nghiêm trọng!',
            'Phím PrintScreen được thả - nghi ngờ chụp màn hình!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
            'danger'
          )
        }
      }
    }

    // *** MOBILE SCREENSHOT GESTURE DETECTION (VOLUME UP + POWER) ***
    let volumeUpPressed = false
    let powerButtonPressed = false
    let lastVolumeUpTime = 0
    let lastPowerButtonTime = 0

    const detectMobileScreenshotGesture = () => {
      const timeDiff = Math.abs(lastVolumeUpTime - lastPowerButtonTime)
      if (volumeUpPressed && powerButtonPressed && timeDiff < 500) {
        console.log('🚨 PHÁT HIỆN MOBILE SCREENSHOT GESTURE: VOLUME UP + POWER')
        showViolationAlert(
          'Vi phạm nghiêm trọng!',
          'Chụp màn hình bằng Volume + Power bị cấm nghiêm ngặt!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
          'danger'
        )
        // Reset flags
        volumeUpPressed = false
        powerButtonPressed = false
        lastVolumeUpTime = 0
        lastPowerButtonTime = 0
      }
    }

    // *** ENHANCED VOLUME BUTTON DETECTION FOR MOBILE ***
    const handleVolumeChange = () => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        // Detect volume up (potential screenshot gesture)
        lastVolumeUpTime = Date.now()
        volumeUpPressed = true
        console.log('📱 Volume change detected - checking for screenshot gesture')
        
        // Reset volume flag after timeout
        setTimeout(() => {
          volumeUpPressed = false
        }, 1000)
        
        // Check for screenshot gesture
        detectMobileScreenshotGesture()
      }
    }

    // *** MOBILE VOLUME KEY DETECTION VIA KEYDOWN ***
    const handleMobileVolumeKeys = (e: KeyboardEvent) => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        // Volume up/down keys on mobile devices
        if (e.code === 'AudioVolumeUp' || e.code === 'VolumeUp' || e.key === 'AudioVolumeUp') {
          console.log('📱 Volume Up key detected')
          handleVolumeChange()
        }
        
        if (e.code === 'AudioVolumeDown' || e.code === 'VolumeDown' || e.key === 'AudioVolumeDown') {
          console.log('📱 Volume Down key detected')
          // Volume down could also be part of screenshot gesture on some devices
          lastVolumeUpTime = Date.now()
          volumeUpPressed = true
          setTimeout(() => { volumeUpPressed = false }, 1000)
          detectMobileScreenshotGesture()
        }
      }
    }

    const handlePowerButton = () => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        // Detect power button (potential screenshot gesture)
        lastPowerButtonTime = Date.now()
        powerButtonPressed = true
        console.log('📱 Power button detected - checking for screenshot gesture')
        
        // Reset power flag after timeout  
        setTimeout(() => {
          powerButtonPressed = false
        }, 1000)
        
        // Check for screenshot gesture
        detectMobileScreenshotGesture()
      }
    }

    // *** ENHANCED MOBILE SCREENSHOT DETECTION VIA VISIBILITY CHANGES ***
    let lastVisibilityChangeTime = 0
    let visibilityChangeCount = 0
    let shortVisibilityChanges = 0

    const handleEnhancedVisibilityChange = () => {
      if (!isStarted || isSubmitted || isCheatingBlocked || isSubmitting) return
      
      const now = Date.now()
      
      if (document.hidden) {
        // App went to background
        lastVisibilityChangeTime = now
        visibilityChangeCount++
        
        // Check for rapid visibility changes (possible screenshot)
        if (visibilityChangeCount > 2 && (now - lastVisibilityChangeTime) < 2000) {
          console.log('🚨 RAPID VISIBILITY CHANGES - POSSIBLE MOBILE SCREENSHOT')
          handleCheatingViolation('Nghi ngờ chụp màn hình do chuyển đổi ứng dụng nhanh (Mobile)')
          visibilityChangeCount = 0
        }
        
        console.log('🚨 PHÁT HIỆN VI PHẠM: Chuyển tab/app - chỉ log, không modal')
        // Bỏ modal cảnh báo Alt+Tab theo yêu cầu
        // queueViolationAlert(
        //   'Vi phạm!',
        //   'Chuyển tab hoặc rời khỏi ứng dụng trong khi làm bài!\n\nVui lòng tuân thủ quy định thi cử.',
        //   'warning'
        // )
      } else {
        // App came back to foreground
        const backgroundTime = now - lastVisibilityChangeTime
        
        // Very short background time might indicate screenshot
        if (backgroundTime < 500 && backgroundTime > 50) {
          shortVisibilityChanges++
          console.log('🚨 SHORT BACKGROUND TIME - POSSIBLE SCREENSHOT', backgroundTime, 'ms')
          
          // Multiple short visibility changes indicate screenshot attempts
          if (shortVisibilityChanges >= 2) {
            queueViolationAlert(
              'Vi phạm nghiêm trọng!',
              'Nghi ngờ chụp màn hình do rời ứng dụng thời gian ngắn nhiều lần!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi.',
              'critical'
            )
            shortVisibilityChanges = 0
          } else {
            queueViolationAlert(
              'Vi phạm nghiêm trọng!',
              'Nghi ngờ chụp màn hình do rời ứng dụng thời gian ngắn!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi.',
              'danger'
            )
          }
        }
        
        // Reset counters after successful return
        setTimeout(() => {
          visibilityChangeCount = Math.max(0, visibilityChangeCount - 1)
          shortVisibilityChanges = Math.max(0, shortVisibilityChanges - 1)
        }, 3000)
      }
    }

    // *** MOBILE SCREENSHOT DETECTION VIA PAGE FREEZE/UNFREEZE ***
    const handlePageFreeze = () => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        console.log('🚨 PAGE FREEZE DETECTED - POSSIBLE MOBILE SCREENSHOT')
        showViolationAlert(
          'Vi phạm nghiêm trọng!',
          'Nghi ngờ chụp màn hình do page freeze!\n\nViệc chụp màn hình có thể dẫn đến việc bị loại khỏi bài thi và xử lý kỷ luật.',
          'danger'
        )
      }
    }

    const handlePageResume = () => {
      if (isStarted && !isSubmitted && !isCheatingBlocked && !isSubmitting) {
        console.log('📱 Page resumed after freeze')
        // Additional screenshot detection logic could go here
      }
    }

    document.addEventListener('visibilitychange', handleEnhancedVisibilityChange)
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('keydown', handleMobileVolumeKeys) // Additional volume key detection
    document.addEventListener('keyup', handleKeyUp)
    document.addEventListener('contextmenu', handleContextMenu)
    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    
    // Mobile specific events
    document.addEventListener('touchstart', handleTouchStart)
    document.addEventListener('touchmove', handleTouchMove)
    window.addEventListener('blur', handleWindowBlur)
    window.addEventListener('orientationchange', handleOrientationChange)
    
    // *** MOBILE SCREENSHOT GESTURE DETECTION ***
    // Listen for volume changes (approximation for mobile screenshot detection)
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('seekforward', handleVolumeChange)
        navigator.mediaSession.setActionHandler('seekbackward', handleVolumeChange)
      } catch (e) {
        console.log('Media session API not fully supported')
      }
    }
    
    // *** PAGE FREEZE/RESUME DETECTION FOR MOBILE SCREENSHOTS ***
    if ('onfreeze' in document) {
      document.addEventListener('freeze', handlePageFreeze)
      document.addEventListener('resume', handlePageResume)
    }
    
    // *** POWER BUTTON DETECTION VIA PAGE VISIBILITY ***
    // Power button often triggers visibility changes on mobile
    let powerButtonListenerAdded = false
    try {
      // Add enhanced power button detection for mobile devices
      if (/Mobi|Android/i.test(navigator.userAgent)) {
        const handleMobilePowerButton = () => {
          if (document.hidden) {
            handlePowerButton()
          }
        }
        document.addEventListener('visibilitychange', handleMobilePowerButton)
        powerButtonListenerAdded = true
        console.log('📱 Mobile power button detection enabled')
      }
    } catch (e) {
      console.log('Power button detection setup failed:', e)
    }

    return () => {
      document.removeEventListener('visibilitychange', handleEnhancedVisibilityChange)
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('keydown', handleMobileVolumeKeys)
      document.removeEventListener('keyup', handleKeyUp)
      document.removeEventListener('contextmenu', handleContextMenu)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('touchstart', handleTouchStart)
      document.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('blur', handleWindowBlur)
      window.removeEventListener('orientationchange', handleOrientationChange)
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      
      // *** CLEANUP MOBILE SCREENSHOT DETECTION ***
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.setActionHandler('seekforward', null)
          navigator.mediaSession.setActionHandler('seekbackward', null)
        } catch (e) {
          console.log('Media session cleanup failed')
        }
      }
      
      // *** CLEANUP PAGE FREEZE/RESUME DETECTION ***
      if ('onfreeze' in document) {
        document.removeEventListener('freeze', handlePageFreeze)
        document.removeEventListener('resume', handlePageResume)
      }
      
      // Clear any screenshot attempt flags
      sessionStorage.removeItem('windowsPrintScreenAttempt')
      sessionStorage.removeItem('recentPrintScreenWithMeta')
    }
  }, [isStarted, isSubmitted, isCheatingBlocked, isProcessingViolation, isSubmitting, handleCheatingViolation])

  // Timer
  useEffect(() => {
    if (isStarted && timeLeft > 0 && !isSubmitted) {
      timerRef.current = setTimeout(() => {
        setTimeLeft(prev => {
          const newTimeLeft = prev <= 1 ? 0 : prev - 1
          
          // *** AUTO-SAVE SESSION MỖI 10 GIÂY - OPTIMIZED ***
          if (newTimeLeft > 0 && newTimeLeft % 10 === 0 && attemptId) {
            try {
              const sessionInfo = {
                attemptId,
                isStarted: true,
                isSubmitted: false,
                answers,
                currentQuestion,
                timeLeft: newTimeLeft,
                studentName,
                testTitle: testData?.title || 'Test',
                lastUpdate: new Date().toISOString(),
                deviceFingerprint: getDeviceFingerprint(),
                warningCount // *** THÊM WARNINGCOUNT VÀO SESSION ***
              }
              
              const sessionKey = `test_session_${id}`
              try {
                const sessionString = JSON.stringify(sessionInfo)
                sessionStorage.setItem(sessionKey, sessionString)
                localStorage.setItem(sessionKey, sessionString)
                console.log('💾 AUTO-SAVE SESSION (Timer):', newTimeLeft)
              } catch (storageError) {
                console.warn('⚠️ AUTO-SAVE: Không thể lưu session vào storage (timer):', storageError)
              }
            } catch (error) {
              console.error('Error auto-saving session:', error)
            }
          }
          
          if (newTimeLeft <= 0) {
            // Auto submit sẽ được xử lý bởi useEffect khác
          }
          
          return newTimeLeft
        })
      }, 1000)
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [timeLeft, isStarted, isSubmitted, attemptId, answers, currentQuestion, studentName, testData, id])

  // *** AUTO-SUBMIT LOGIC - DEFINED AFTER submitTest FUNCTION ***

  // Load test data sau khi khôi phục session (không cần mật khẩu vì đã verify trước đó)
  const loadTestDataAfterRecovery = async () => {
    try {
      // Sử dụng teacherOverride nếu có
      let apiUrl = `/api/test/${id}?includeQuestions=true`
      
      // Kiểm tra teacher override
      const urlParams = new URLSearchParams(window.location.search)
      const teacherOverride = urlParams.get('teacherOverride') === 'true'
      const urlUserId = urlParams.get('userId')
      
      if (teacherOverride && urlUserId) {
        apiUrl += `&teacherOverride=true&userId=${urlUserId}`
        console.log('🎓 TEACHER OVERRIDE MODE khi khôi phục')
      } else if (user?.role === 'teacher') {
        apiUrl += `&teacherOverride=true&userId=${user.id}`
        console.log('🎓 AUTO TEACHER MODE khi khôi phục')
      } else {
        // Thử dùng password từ sessionStorage hoặc localStorage
        const storedPassword = sessionStorage.getItem(`test_password_${id}`) || 
                              localStorage.getItem(`test_password_${id}`)
        if (storedPassword) {
          apiUrl += `&password=${storedPassword}`
          console.log('🔑 SỬ DỤNG PASSWORD ĐÃ LƯU TỪ STORAGE')
        } else {
          console.error('❌ KHÔNG TÌM THẤY PASSWORD ĐÃ LƯU')
          // Fallback: hiện lại form password
          setShowPasswordForm(true)
          setIsRecovering(false)
          return
        }
      }

      const response = await fetch(apiUrl)
      const data = await response.json()

      if (response.ok) {
        console.log('🔄 KHÔI PHỤC DỮ LIỆU TEST THÀNH CÔNG')
        
        // *** QUAN TRỌNG: KHÔNG XÁO TRỘN LẠI KHI KHÔI PHỤC ***
        // Chỉ sử dụng dữ liệu gốc từ API để bổ sung thông tin thiếu
        // shuffledQuestions đã được khôi phục từ session với thứ tự đúng
        
        setTestData(data)
        
        // *** KẾT THÚC KHÔI PHỤC IM LẶNG ***
        setTimeout(() => {
          setIsRecovering(false)
          console.log('🎯 KHÔI PHỤC HOÀN TẤT - Người dùng có thể tiếp tục làm bài')
        }, 500) // Loading ngắn để UX mượt mà
        
        console.log('✅ ĐÃ KHÔI PHỤC HOÀN TẤT - QUESTIONS READY')
      } else {
        console.error('Lỗi khi khôi phục dữ liệu test:', data.message)
        // Fallback: hiện lại form password
        setShowPasswordForm(true)
        setIsRecovering(false)
      }
    } catch (error) {
      console.error('Error loading test after recovery:', error)
      // Fallback: hiện lại form password  
      setShowPasswordForm(true)
      setIsRecovering(false)
    }
  }

  // Start test
  const startTest = async () => {
    try {
      // Enter fullscreen
      if (pageRef.current && pageRef.current.requestFullscreen) {
        await pageRef.current.requestFullscreen()
        setIsFullscreen(true)
      }

      // Tạo hoặc lấy guest ID đã lưu cho test này
      const getGuestIdForTest = (testId: string) => {
        const storageKey = `guest_id_${testId}`
        const existingGuestId = localStorage.getItem(storageKey)
        
        if (existingGuestId) {
          console.log('🔄 Reusing existing guest ID for this test:', existingGuestId)
          return existingGuestId
        }
        
        // Tạo guest ID mới và lưu vào localStorage
        const newGuestId = `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        localStorage.setItem(storageKey, newGuestId)
        console.log('🆕 Created new guest ID for this test:', newGuestId)
        return newGuestId
      }

      // Sử dụng guest ID ổn định cho test này
      const uniqueStudentId = user 
        ? user.id 
        : getGuestIdForTest(id as string)
      
      const finalStudentName = user?.fullName || studentName || 'Học sinh khách'
      const deviceId = getDeviceFingerprint()

      const studentData = {
        studentId: uniqueStudentId,
        studentName: finalStudentName,
        isRegistered: !!user,
        registeredUserId: user?.id || null,
        deviceFingerprint: deviceId
      }

      console.log('🚀 Bắt đầu làm bài với Device ID:', deviceId.substring(0, 10) + '...')

      const response = await fetch(`/api/test-attempt/${id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...studentData,
          startTime: new Date().toISOString(),
          status: 'in-progress',
          ipAddress: await getClientIP(),
          userAgent: navigator.userAgent
        })
      })

      const result = await response.json()
      if (response.ok) {
        if (result.isExisting) {
          console.log('♻️ REUSING EXISTING ATTEMPT - attemptId:', result.attemptId)
        } else {
          console.log('✅ NEW ATTEMPT CREATED - attemptId:', result.attemptId)
        }
        setAttemptId(result.attemptId)
        setIsStarted(true)
      } else {
        alert(result.message)
      }
    } catch (error) {
      console.error('Error starting test:', error)
      alert('Có lỗi xảy ra khi bắt đầu bài kiểm tra')
    }
  }

  // Hàm lấy IP client (đơn giản)
  const getClientIP = async () => {
    try {
      const response = await fetch('https://api.ipify.org?format=json')
      const data = await response.json()
      return data.ip
    } catch {
      return 'unknown'
    }
  }

  // Get count of answered questions
  const getAnsweredCount = useCallback(() => {
    return answers.filter(answer => answer.selectedAnswer && answer.selectedAnswer.trim() !== '').length
  }, [answers])

  // Submit test
  const submitTest = useCallback(async (autoSubmit = false) => {
    // *** PROTECTION: CHẶN NỘP BÀI NẾU ĐANG CHECK BLOCK STATUS ***
    if (isCheckingBlockStatus) {
      console.log('🚫 BLOCKED: Đang kiểm tra trạng thái chặn, không cho phép nộp bài')
      return
    }
    
    // *** PROTECTION: CHẶN NỘP BÀI NẾU ĐÃ BỊ CHẶN - NHƯNG CHO PHÉP AUTO-SUBMIT ***
    if (!autoSubmit && (isBlocked || isCheatingBlocked)) {
      console.log('🚫 BLOCKED: Device đã bị chặn, không cho phép nộp bài thủ công')
      return
    }
    
    if (!attemptId || isSubmitted || isSubmitting) return

    console.log('🔄 BẮT ĐẦU QUÁ TRÌNH NỘP BÀI - TẠM TẮT ANTI-CHEAT')
    setIsSubmitting(true) // Tắt anti-cheat khi đang nộp bài
    isSubmittingRef.current = true // *** UPDATE REF NGAY LẬP TỨC ***

    // *** NGAY LẬP TỨC XÓA EVENT LISTENERS ĐỂ TRÁNH RACE CONDITION ***
    document.removeEventListener('keyup', () => {})
    console.log('🔒 ĐÃ XÓA EVENT LISTENERS NGAY LẬP TỨC')

    try {
      const response = await fetch(`/api/test-attempt/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          attemptId,
          answers,
          endTime: new Date().toISOString(),
          status: autoSubmit ? 'time-up' : 'completed',
          clientDeviceFingerprint: getDeviceFingerprint(), // Gửi device fingerprint từ client
          shuffledQuestions: shuffledQuestions // *** GỬI SHUFFLED QUESTIONS ĐỂ CHẤM ĐIỂM ĐÚNG ***
        })
      })

      const result = await response.json()
      if (response.ok) {
        setScore(result.score)
        setCorrectAnswers(result.correctAnswers)
        setTotalQuestions(result.totalQuestions)
        // *** FIX: ĐẢM BẢO CÁC CÂU HỎI KẾT QUẢ CÓ ẢNH ĐẦY ĐỦ ***
        // Nếu shuffledQuestions không có ảnh đầy đủ (do session recovery), load lại từ API
        let questionsWithImages = shuffledQuestions
        
        // *** LUÔN LOAD ẢNH ĐẦY ĐỦ CHO REVIEW KẾT QUẢ ***
        console.log('🖼️ Loading full images for review results...')
        try {
          // Load full data từ API để đảm bảo có ảnh đầy đủ cho review
          const imageResponse = await fetch(`/api/test/${id}?includeQuestions=true&password=${password}`)
          if (imageResponse.ok) {
            const imageData = await imageResponse.json()
            
            // Merge ảnh từ API vào shuffledQuestions
            questionsWithImages = shuffledQuestions.map(q => {
              const apiQ = imageData.questions.find((apiQuestion: any) => apiQuestion._id === q._id)
              return {
                ...q,
                image: apiQ?.image || q.image // Lấy ảnh từ API, fallback về ảnh hiện tại
              }
            })
            console.log('✅ Đã load ảnh đầy đủ cho review results')
          } else {
            console.warn('⚠️ Không thể load ảnh từ API, sử dụng ảnh hiện có')
            questionsWithImages = shuffledQuestions
          }
        } catch (error) {
          console.warn('⚠️ Lỗi khi load ảnh cho review:', error)
          questionsWithImages = shuffledQuestions
        }
        
        setResultQuestions(questionsWithImages) // Sử dụng câu hỏi có ảnh đầy đủ
        setUserAnswers(result.userAnswers)
        setIsSubmitted(true)
        isSubmittedRef.current = true // *** UPDATE REF NGAY LẬP TỨC ***
        setIsSubmitting(false) // *** QUAN TRỌNG: Reset isSubmitting sau khi nộp thành công ***
        isSubmittingRef.current = false // *** UPDATE REF NGAY LẬP TỨC ***
        
        // *** CẬP NHẬT SỐ LẦN ĐÃ LÀM BÀI AFTER SUBMIT THÀNH CÔNG ***
        if (result.currentAttemptNumber !== undefined) {
          setCurrentAttemptCount(result.currentAttemptNumber)
          console.log(`📊 Cập nhật số lần đã làm bài (currentAttemptNumber): ${result.currentAttemptNumber}`)
        } else if (result.attemptCount !== undefined) {
          setCurrentAttemptCount(result.attemptCount + 1)
          console.log(`📊 Cập nhật số lần đã làm bài (attemptCount + 1): ${result.attemptCount + 1}`)
        } else {
          // Fallback: tăng count hiện tại lên 1
          setCurrentAttemptCount(prev => {
            const newCount = prev + 1
            console.log(`📊 Fallback - tăng count hiện tại: ${prev} → ${newCount}`)
            return newCount
          })
        }
        
        // *** XÓA SESSION SAU KHI NỘP BÀI THÀNH CÔNG ***
        const sessionKey = `test_session_${id}`
        sessionStorage.removeItem(sessionKey)
        localStorage.removeItem(sessionKey)
        console.log('🗑️ ĐÃ XÓA SESSION SAU KHI NỘP BÀI')
        
        // Exit fullscreen
        if (document.fullscreenElement) {
          document.exitFullscreen()
          setIsFullscreen(false)
        }

        // *** IM LẶNG: KHÔNG HIỂN THỊ ALERT NỘP BÀI ***
        console.log(autoSubmit ? '⏰ Hết thời gian! Bài làm đã được nộp tự động.' : '✅ Nộp bài thành công!')
        
        // *** DEBUG: Xác nhận trạng thái sau khi nộp bài ***
        console.log('🔒 ANTI-CHEAT HOÀN TOÀN TẮT - isSubmitted: true, isSubmitting: false')
      } else {
        console.error('Lỗi nộp bài:', result.message)
        setIsSubmitting(false) // Reset nếu có lỗi
      }
    } catch (error) {
      console.error('Error submitting test:', error)
      setIsSubmitting(false) // Reset nếu có lỗi
    }
  }, [attemptId, answers, id, isSubmitted, isSubmitting])

  // *** AUTO-SUBMIT KHI HẾT THỜI GIAN - ĐƯỢC DEFINE SAU submitTest ***
  useEffect(() => {
    if (timeLeft <= 0 && isStarted && !isSubmitted) {
      console.log('⏰ AUTO-SUBMIT TRIGGERED: timeLeft =', timeLeft)
      // Delay nhỏ để tránh race condition
      setTimeout(() => {
        if (!isSubmitted && !isSubmitting) {
          console.log('⏰ EXECUTING AUTO-SUBMIT')
          submitTest(true)
        } else {
          console.log('⏰ AUTO-SUBMIT SKIPPED: isSubmitted =', isSubmitted, 'isSubmitting =', isSubmitting)
        }
      }, 100)
    }
  }, [timeLeft, isStarted, isSubmitted, isSubmitting, submitTest])

  // *** FUNCTION LOAD HÌNH ẢNH TỪ API CHO OPTIMIZED SESSION ***
  const loadImagesFromAPI = async (optimizedQuestions: any[]) => {
    try {
      console.log('🖼️ Đang load hình ảnh từ API...')
      
      const storedPassword = sessionStorage.getItem(`test_password_${id}`) || 
                            localStorage.getItem(`test_password_${id}`)
      
      let apiUrl = `/api/test/${id}?includeQuestions=true`
      if (storedPassword) {
        apiUrl += `&password=${storedPassword}`
      }
      
      const response = await fetch(apiUrl)
      if (response.ok) {
        const apiData = await response.json()
        
        // Merge hình ảnh từ API vào optimized questions
        const questionsWithImages = optimizedQuestions.map(optimizedQ => {
          const apiQ = apiData.questions.find((q: any) => q._id === optimizedQ._id)
          return {
            ...optimizedQ,
            image: apiQ?.image || undefined // Load hình ảnh từ API
          }
        })
        
        setShuffledQuestions(questionsWithImages)
        console.log('✅ Đã load hình ảnh thành công')
      } else {
        console.warn('⚠️ Không thể load hình ảnh từ API')
      }
    } catch (error) {
      console.error('❌ Lỗi khi load hình ảnh:', error)
    }
  }

  // *** FUNCTION XÓA SESSION CŨ ĐỂ TIẾT KIỆM DUNG LƯỢNG ***
  const clearOldSessions = () => {
    try {
      const keysToRemove: string[] = []
      
      // Tìm tất cả session keys
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && key.startsWith('test_session_') && key !== `test_session_${id}`) {
          keysToRemove.push(key)
        }
      }
      
      // Xóa session cũ
      keysToRemove.forEach(key => {
        localStorage.removeItem(key)
        sessionStorage.removeItem(key)
      })
      
      console.log(`🧹 Cleared ${keysToRemove.length} old sessions to free up space`)
    } catch (error) {
      console.error('Error clearing old sessions:', error)
    }
  }

  // *** HÀM LƯU SESSION TỰ ĐỘNG - TỐI ƯU KÍCH THƯỚC ***
  const saveTestSession = useCallback((sessionData?: any) => {
    if (!isStarted || isSubmitted || !attemptId) return
    
    try {
      // *** TỐI ƯU: CHỈ LƯU DỮ LIỆU QUAN TRỌNG, LOẠI BỎ HÌNH ẢNH ***
      const optimizedTestData = testData ? {
        _id: testData._id,
        title: testData.title,
        description: testData.description,
        duration: testData.duration,
        totalQuestions: testData.totalQuestions,
        allowReview: testData.allowReview,
        showResults: testData.showResults,
        // KHÔNG lưu questions array để tiết kiệm dung lượng
      } : null

      // *** TỐI ƯU: CHỈ LƯU THÔNG TIN CẦN THIẾT CỦA QUESTIONS ***
      const optimizedShuffledQuestions = shuffledQuestions ? shuffledQuestions.map(q => ({
        _id: q._id,
        question: q.question,
        answer: q.answer,
        correctAnswer: q.correctAnswer, // *** QUAN TRỌNG: LƯU CORRECT ANSWER ĐỂ CHẤM ĐIỂM ***
        displayAnswers: q.displayAnswers,
        shuffledIndices: q.shuffledIndices,
        level: q.level,
        // KHÔNG lưu image để tiết kiệm dung lượng - sẽ load lại từ API
        hasImage: !!q.image // Chỉ lưu flag có image hay không
      })) : null

      const sessionInfo = {
        attemptId,
        isStarted: true,
        isSubmitted: false,
        answers,
        currentQuestion,
        timeLeft,
        studentName,
        testTitle: testData?.title || 'Test',
        testData: optimizedTestData, // *** LƯU PHIÊN BẢN TỐI ƯU ***
        shuffledQuestions: optimizedShuffledQuestions, // *** LƯU PHIÊN BẢN TỐI ƯU ***
        lastUpdate: new Date().toISOString(),
        startTime: sessionData?.startTime || new Date().toISOString(), // *** LƯU THỜI ĐIỂM BẮT ĐẦU ***
        deviceFingerprint: getDeviceFingerprint(),
        warningCount, // *** QUAN TRỌNG: LƯU WARNINGCOUNT ĐỂ KHÔI PHỤC ***
        ...sessionData // Cho phép override
      }
      
      const sessionKey = `test_session_${id}`
      
      // Kiểm tra kích thước trước khi lưu
      const sessionString = JSON.stringify(sessionInfo)
      const sizeInMB = (sessionString.length * 2) / (1024 * 1024) // Ước tính size UTF-16
      
      console.log(`💾 AUTO-SAVE SESSION - Size: ${sizeInMB.toFixed(2)}MB:`, {
        currentQuestion: sessionInfo.currentQuestion,
        timeLeft: sessionInfo.timeLeft,
        answersCount: sessionInfo.answers.length,
        hasShuffledQuestions: !!sessionInfo.shuffledQuestions,
        questionsCount: sessionInfo.shuffledQuestions?.length || 0,
        optimized: true
      })

      if (sizeInMB > 4) { // Cảnh báo nếu > 4MB
        console.warn('⚠️ Session data lớn:', sizeInMB.toFixed(2), 'MB - có thể bị lỗi quota')
      }
      
      // Lưu vào cả sessionStorage và localStorage với error handling
      try {
        sessionStorage.setItem(sessionKey, sessionString)
      } catch (sessionError) {
        console.warn('⚠️ SessionStorage full, trying localStorage only:', sessionError)
      }
      
      try {
        localStorage.setItem(sessionKey, sessionString)
      } catch (localError) {
        console.error('❌ LocalStorage full - clearing old sessions:', localError)
        // Xóa session cũ để tạo chỗ trống
        clearOldSessions()
        // Thử lưu lại
        try {
          localStorage.setItem(sessionKey, sessionString)
          console.log('✅ Saved after clearing old sessions')
        } catch (retryError) {
          console.error('❌ Still cannot save session:', retryError)
        }
      }
      
    } catch (error) {
      console.error('Error saving session:', error)
    }
  }, [isStarted, isSubmitted, attemptId, answers, currentQuestion, timeLeft, studentName, testData, shuffledQuestions, warningCount, id])

  // *** HÀM HELPER: NAVIGATION VỚI AUTO-SAVE ***
  const handleQuestionNavigation = useCallback((newQuestionIndex: number) => {
    setCurrentQuestion(newQuestionIndex)
    
    // *** AUTO-SAVE SESSION KHI CHUYỂN CÂU HỎI ***
    setTimeout(() => {
      if (isStarted && !isSubmitted && attemptId) {
        try {
          // Sử dụng function saveTestSession tối ưu thay vì inline code
          saveTestSession({ currentQuestion: newQuestionIndex })
          console.log('💾 AUTO-SAVE SESSION (Navigation):', newQuestionIndex)
        } catch (error) {
          console.error('Error saving session on navigation:', error)
        }
      }
    }, 100)
  }, [isStarted, isSubmitted, attemptId, saveTestSession])

  // Handle answer selection
  const handleAnswerSelect = (questionId: string, selectedAnswer: string) => {
    // *** PROTECTION: CHẶN MỌI THAO TÁC NẾU ĐANG CHECK BLOCK STATUS ***
    if (isCheckingBlockStatus) {
      console.log('🚫 BLOCKED: Đang kiểm tra trạng thái chặn, không cho phép chọn đáp án')
      return
    }
    
    // *** PROTECTION: CHẶN MỌI THAO TÁC NẾU ĐÃ BỊ CHẶN ***
    if (isBlocked || isCheatingBlocked || isSubmitted || !isStarted) {
      console.log('🚫 BLOCKED: Device đã bị chặn hoặc bài đã nộp, không cho phép chọn đáp án')
      return
    }
    
    console.log('📝 CHỌN ĐÁP ÁN:', {
      questionId: questionId.slice(-4),
      selectedAnswer,
      timestamp: new Date().toISOString()
    })
    
    // *** INSTANT UPDATE STATE ***
    const updatedAnswers = answers.map(a => 
      a.questionId === questionId 
        ? { ...a, selectedAnswer }
        : a
    )
    
    setAnswers(updatedAnswers)
    
    // *** INSTANT SAVE TO STORAGE - KHÔNG ĐỢI STATE UPDATE ***
    const sessionKey = `test_session_${id}`
    try {
      // Lấy session hiện tại
      const existingSession = sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey)
      
      if (existingSession && isStarted && !isSubmitted && attemptId) {
        const sessionInfo = JSON.parse(existingSession)
        
        // Cập nhật answers trong session
        const updatedSessionInfo = {
          ...sessionInfo,
          answers: updatedAnswers,
          lastUpdate: new Date().toISOString(),
          lastAnswerSelected: {
            questionId,
            selectedAnswer,
            timestamp: new Date().toISOString()
          }
        }
        
        // Lưu ngay vào cả 2 storage với error handling
        try {
          const sessionString = JSON.stringify(updatedSessionInfo)
          sessionStorage.setItem(sessionKey, sessionString)
          localStorage.setItem(sessionKey, sessionString)
          
          console.log('💾 INSTANT SAVE ĐÁP ÁN:', {
            questionId: questionId.slice(-4),
            selectedAnswer,
            totalAnswered: updatedAnswers.filter(a => a.selectedAnswer && a.selectedAnswer.trim() !== '').length,
            storage: 'session + localStorage'
          })
        } catch (storageError) {
          console.warn('⚠️ INSTANT SAVE: Không thể lưu session vào storage (answer selection):', storageError)
          // Fallback: Chỉ lưu minimal info
          try {
            const minimalSession = {
              attemptId,
              answers: updatedAnswers,
              lastUpdate: new Date().toISOString()
            }
            const minimalSessionString = JSON.stringify(minimalSession)
            sessionStorage.setItem(sessionKey, minimalSessionString)
            localStorage.setItem(sessionKey, minimalSessionString)
            console.log('💾 FALLBACK SAVE: Đã lưu session tối thiểu')
          } catch (finalError) {
            console.error('❌ CRITICAL: Không thể lưu session ngay cả ở dạng tối thiểu:', finalError)
          }
        }
      }
    } catch (error) {
      console.error('❌ Error instant saving answer:', error)
    }
  }

  // Format time
  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  }

  // *** LOADING SCREEN KHI ĐANG CHECK BLOCK STATUS ***
  if (isCheckingBlockStatus) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 sm:p-8 max-w-md w-full text-center">
          <div className="relative mb-6">
            {/* Spinning Circle Animation */}
            <div className="w-16 h-16 mx-auto relative">
              <div className="absolute inset-0 border-4 border-blue-200 dark:border-blue-800 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-transparent border-t-blue-600 rounded-full animate-spin"></div>
              <div className="absolute inset-2 border-2 border-transparent border-t-purple-500 rounded-full animate-spin" style={{animationDirection: 'reverse', animationDuration: '1.5s'}}></div>
            </div>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Đang kiểm tra bảo mật...
          </h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm sm:text-base mb-4">
            Hệ thống đang xác minh trạng thái thiết bị và quyền truy cập bài kiểm tra.
          </p>
          <div className="mt-4 w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div className="bg-blue-600 h-2 rounded-full animate-pulse" style={{width: '80%'}}></div>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
            Đang kiểm tra chính sách anti-cheat...
          </p>
        </div>
      </div>
    )
  }

  if (isRecovering) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 max-w-md w-full text-center">
          <div className="animate-spin text-4xl sm:text-6xl mb-4">🔄</div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4">
            Đang khôi phục bài làm...
          </h1>
          <p className="text-gray-600 text-sm sm:text-base">
            Hệ thống đang tự động khôi phục tiến độ làm bài của bạn.
          </p>
          <div className="mt-4 w-full bg-gray-200 rounded-full h-2">
            <div className="bg-blue-600 h-2 rounded-full animate-pulse" style={{width: '60%'}}></div>
          </div>
        </div>
      </div>
    )
  }

  if (isBlocked) {
    return (
      <div className="min-h-screen bg-red-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 max-w-md w-full text-center">
          <div className="text-red-600 text-4xl sm:text-6xl mb-4">🚫</div>
          <h1 className="text-xl sm:text-2xl font-bold text-red-600 mb-4">
            {isCheatingBlocked ? 'Bị chặn vĩnh viễn' : 'Bị chặn'}
          </h1>
          <p className="text-gray-700 mb-4 text-sm sm:text-base">
            {isCheatingBlocked 
              ? 'Bạn đã vi phạm quy định bài kiểm tra quá nhiều lần và bị chặn vĩnh viễn khỏi bài kiểm tra này. Bạn không thể làm lại bài này.' 
              : 'Bạn đã vi phạm quy định bài kiểm tra quá nhiều lần. Bài làm đã được nộp và bạn không thể tiếp tục.'
            }
          </p>
          {isCheatingBlocked && (
            <div className="bg-red-100 border border-red-300 rounded-lg p-3 mb-4 text-xs text-red-800">
              <p className="font-semibold mb-1">⚠️ Lưu ý quan trọng:</p>
              <p>• Bài làm đã được lưu với số điểm hiện tại</p>
              <p>• Không thể làm lại bài kiểm tra này</p>
              <p>• Giáo viên đã được thông báo về vi phạm</p>
            </div>
          )}
          <button
            onClick={() => window.location.href = user ? '/dashboard' : '/'}
            className="mt-6 bg-blue-600 hover:bg-blue-700 text-white px-4 sm:px-6 py-2 rounded-lg transition text-sm sm:text-base"
          >
            {user ? 'Quay về Dashboard' : 'Về trang chủ'}
          </button>
        </div>
      </div>
    )
  }

  if (showPasswordForm) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 max-w-md w-full">
          <h1 className="text-xl sm:text-2xl font-bold text-center mb-6 text-gray-900">Thông tin bài kiểm tra</h1>
          
          {/* Hiển thị lỗi thời gian nếu có */}
          {errorMessage && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start space-x-3">
                <div className="text-red-500 text-xl">
                  {errorMessage.includes('BỊ CHẶN') ? '🚫' : '⏰'}
                </div>
                <div>
                  <h4 className="font-medium text-red-800 mb-2">
                    {errorMessage.includes('BỊ CHẶN') ? 'Thiết bị bị chặn' : 'Không thể truy cập bài kiểm tra'}
                  </h4>
                  <div className="text-sm text-red-700 mb-3">
                    {errorMessage.split('\n').map((line, index) => (
                      <div key={index} className={line.startsWith('Lý do:') || line.startsWith('Thời gian chặn:') ? 'font-semibold mt-2' : ''}>
                        {line}
                      </div>
                    ))}
                  </div>
                  
                  {errorMessage.includes('BỊ CHẶN') && (
                    <div className="text-xs text-red-600 space-y-1 bg-red-100 p-2 rounded border">
                      <div><strong>⚠️ Lưu ý quan trọng:</strong></div>
                      <div>• Trạng thái chặn được lưu trên thiết bị này</div>
                      <div>• Không thể bypass bằng cách dán link hoặc mở tab mới</div>
                      <div>• Chỉ có thể truy cập lại sau khi hết thời hạn chặn</div>
                      <div>• Liên hệ giáo viên nếu cần hỗ trợ</div>
                    </div>
                  )}
                  
                  {timeRestriction && (
                    <div className="text-xs text-red-600 space-y-1">
                      {timeRestriction.startDate && (
                        <div>
                          🕐 <strong>Bắt đầu:</strong> {new Date(timeRestriction.startDate).toLocaleString('vi-VN', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false
                          })}
                        </div>
                      )}
                      {timeRestriction.endDate && (
                        <div>
                          🕐 <strong>Kết thúc:</strong> {new Date(timeRestriction.endDate).toLocaleString('vi-VN', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false
                          })}
                        </div>
                      )}
                      <div className="mt-2 pt-2 border-t border-red-300">
                        📅 <strong>Hiện tại:</strong> {new Date().toLocaleString('vi-VN', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false
                        })}
                      </div>
                    </div>
                  )}
                  
                  {!errorMessage.includes('BỊ CHẶN') && (
                    <button
                      onClick={() => {
                        setErrorMessage('')
                        setTimeRestriction(null)
                      }}
                      className="mt-3 text-xs text-red-600 hover:text-red-800 underline"
                    >
                      Thử lại
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Họ và tên <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm sm:text-base"
                placeholder="Nhập họ và tên của bạn..."
                required
                disabled={!!errorMessage}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mật khẩu bài kiểm tra <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm sm:text-base"
                placeholder="Nhập mật khẩu..."
                required
                disabled={!!errorMessage}
              />
            </div>
            
            <button
              onClick={loadTestData}
              disabled={!password || !studentName.trim() || !!errorMessage}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg transition disabled:bg-gray-400 disabled:cursor-not-allowed text-sm sm:text-base"
            >
              {errorMessage ? 'Không thể truy cập' : 'Xác nhận'}
            </button>
            
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              <p className="font-medium mb-1">💡 Lưu ý quan trọng:</p>
              <ul className="text-xs space-y-1">
                <li>• Tất cả học sinh đều phải nhập đầy đủ họ tên</li>
                <li>• Vui lòng nhập chính xác để tránh trùng lặp</li>
                <li>• Mật khẩu do giáo viên cung cấp</li>
                {!user && (
                  <>
                    <li>• Bạn đang làm bài ở chế độ khách</li>
                    <li>• Kết quả sẽ không được lưu vào hệ thống</li>
                  </>
                )}
                {user && (
                  <li>• Kết quả sẽ được lưu vào tài khoản của bạn</li>
                )}
              </ul>
            </div>
            
            {user && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
                <p className="font-medium">👋 Xin chào, {user.fullName}!</p>
                <p className="text-xs">Bạn vẫn cần nhập lại tên để xác nhận danh tính.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (isSubmitted && score !== null && testData?.showResults) {
    const displayName = user ? user.fullName : (studentName || 'Học sinh khách')
    const isPassed = testData?.passingScore ? score >= (testData.passingScore / 10) : null
    const percentage = totalQuestions ? Math.round((correctAnswers || 0) / totalQuestions * 100) : 0
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 max-w-4xl w-full border">
          {/* Animated Score Circle */}
          <div className="text-center mb-8">
            <div className="relative inline-block">
              <div className="w-32 h-32 sm:w-40 sm:h-40 mx-auto mb-6">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
                  {/* Background circle */}
                  <circle 
                    cx="60" 
                    cy="60" 
                    r="54" 
                    fill="none" 
                    stroke="currentColor" 
                    strokeWidth="8" 
                    className="text-gray-200"
                  />
                  {/* Progress circle */}
                  <circle 
                    cx="60" 
                    cy="60" 
                    r="54" 
                    fill="none" 
                    stroke="currentColor" 
                    strokeWidth="8" 
                    strokeLinecap="round"
                    strokeDasharray="339.29"
                    strokeDashoffset={339.29 - (339.29 * (score / 10))}
                    className={`transition-all duration-1000 ease-out ${
                      isPassed === true ? 'text-green-500' : 
                      isPassed === false ? 'text-red-500' : 
                      'text-blue-500'
                    }`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <div className={`text-3xl sm:text-4xl font-bold ${
                      isPassed === true ? 'text-green-600' : 
                      isPassed === false ? 'text-red-600' : 
                      'text-blue-600'
                    }`}>
                      {score}<span className="text-lg">/10</span>
                    </div>
                    <div className="text-sm text-gray-500">{percentage}%</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Status Badge */}
            {isPassed !== null && (
              <div className={`inline-flex items-center px-4 py-2 rounded-full text-sm font-medium mb-4 ${
                isPassed ? 
                'bg-green-100 text-green-800' : 
                'bg-red-100 text-red-800'
              }`}>
                {isPassed ? '🎉 Đạt yêu cầu' : '📚 Cần cố gắng thêm'}
              </div>
            )}

            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
              Kết quả bài kiểm tra
            </h1>
            <p className="text-gray-600">
              <span className="font-medium text-blue-600">{displayName}</span>
              {!user && <span className="text-sm text-gray-500 ml-2">(Khách)</span>}
            </p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-4 rounded-xl text-center">
              <div className="text-2xl font-bold">{testData?.totalQuestions}</div>
              <div className="text-sm opacity-90">Tổng câu</div>
            </div>
            <div className="bg-gradient-to-r from-green-500 to-green-600 text-white p-4 rounded-xl text-center">
              <div className="text-2xl font-bold">{correctAnswers}</div>
              <div className="text-sm opacity-90">Câu đúng</div>
            </div>
            <div className="bg-gradient-to-r from-red-500 to-red-600 text-white p-4 rounded-xl text-center">
              <div className="text-2xl font-bold">{(totalQuestions || 0) - (correctAnswers || 0)}</div>
              <div className="text-sm opacity-90">Câu sai</div>
            </div>
            <div className="bg-gradient-to-r from-purple-500 to-purple-600 text-white p-4 rounded-xl text-center">
              <div className="text-2xl font-bold">{percentage}%</div>
              <div className="text-sm opacity-90">Tỷ lệ đúng</div>
            </div>
          </div>

         
          

          {/* Guest Notice */}
          {!user && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 mb-6">
              <div className="flex items-start space-x-3">
                <div className="text-amber-500 text-xl">⚠️</div>
                <div>
                  <h4 className="font-medium text-amber-800 mb-1">
                    Kết quả không được lưu trữ
                  </h4>
                  <p className="text-sm text-amber-700">
                    Bạn đang làm bài ở chế độ khách. Để lưu kết quả và theo dõi tiến độ học tập, 
                    hãy đăng ký tài khoản miễn phí.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Review Section - chỉ hiển thị khi được phép */}
          {testData?.allowReview && resultQuestions && userAnswers && (
            <div className="bg-gray-50 rounded-xl p-6 mb-6">
              <h3 className="font-semibold text-gray-900 mb-6 flex items-center">
                <span className="text-green-500 mr-2">📝</span>
                Chi tiết bài làm
              </h3>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {resultQuestions.map((question, index) => {
                  const userAnswer = userAnswers.find(a => a.questionId === question._id)
                  
                  // *** UPDATED: HỖ TRỢ 3 LOẠI CÂU HỎI TRONG HIỂN THỊ KẾT QUẢ ***
                  let isCorrect = false
                  const questionType = (question as any).questionType || (question as any).type || '1A'
                  
                  if (questionType === '1A') {
                    // Type 1A: Trắc nghiệm 1 đáp án đúng
                    if (question.correctAnswer && userAnswer?.selectedAnswer) {
                      isCorrect = userAnswer.selectedAnswer === question.correctAnswer
                    }
                  } else if (questionType === '2A') {
                    // Type 2A: Trắc nghiệm 2 đáp án đúng
                    const correctAnswer1 = question.correctAnswer
                    const correctAnswer2 = (question as any).correctAnswer2
                    const selectedAnswers = Array.isArray(userAnswer?.selectedAnswer) ? userAnswer.selectedAnswer : [userAnswer?.selectedAnswer]
                    
                    if (correctAnswer1 && correctAnswer2 && selectedAnswers.length === 2) {
                      const normalizedCorrect1 = String(correctAnswer1).trim().toLowerCase()
                      const normalizedCorrect2 = String(correctAnswer2).trim().toLowerCase()
                      const normalizedSelected1 = String(selectedAnswers[0]).trim().toLowerCase()
                      const normalizedSelected2 = String(selectedAnswers[1]).trim().toLowerCase()
                      
                      isCorrect = (
                        (normalizedSelected1 === normalizedCorrect1 && normalizedSelected2 === normalizedCorrect2) ||
                        (normalizedSelected1 === normalizedCorrect2 && normalizedSelected2 === normalizedCorrect1)
                      )
                    }
                  } else if (questionType === 'Form') {
                    // Type Form: Điền khuyết
                    if (question.correctAnswer && userAnswer?.selectedAnswer) {
                      isCorrect = userAnswer.selectedAnswer === question.correctAnswer
                    }
                  }
                  
                  return (
                    <div key={question._id} className="bg-white rounded-lg p-4 border">
                      <div className="flex items-start gap-3">
                        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                          isCorrect ? 'bg-green-500' : 'bg-red-500'
                        }`}>
                          {isCorrect ? '✓' : '✗'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium mb-3 text-gray-900 break-words">
                            Câu {index + 1}: {question.question}
                          </h4>
                          {question.image && (
                            <div className="mb-3 flex justify-center">
                              <img 
                                src={question.image} 
                                alt={`Câu ${index + 1}`}
                                className="max-w-xs sm:max-w-sm max-h-48 object-contain rounded-lg shadow-sm border"
                                style={{ 
                                  maxHeight: '200px', // Giới hạn chiều cao trong review
                                  width: 'auto' 
                                }}
                              />
                            </div>
                          )}
                          
                          <div className="space-y-2">
                            {question.answer.map((option, optionIndex) => {
                              const isUserChoice = userAnswer?.selectedAnswer === option
                              
                              // *** SỬA LOGIC XÁC ĐỊNH ĐÁP ÁN ĐÚNG ***
                              const isCorrectAnswer = option === question.correctAnswer
                              
                              return (
                                <div key={optionIndex} className={`p-3 rounded-lg border transition-colors ${
                                  isCorrectAnswer 
                                    ? 'bg-green-50 border-green-300' 
                                    : isUserChoice && !isCorrectAnswer 
                                      ? 'bg-red-50 border-red-300' 
                                      : 'bg-gray-50 border-gray-200'
                                }`}>
                                  <div className="flex items-start gap-3">
                                    <div className="flex-shrink-0 mt-0.5">
                                      {isCorrectAnswer ? (
                                        <span className="text-green-600 font-bold text-lg">✓</span>
                                      ) : isUserChoice ? (
                                        <span className="text-red-600 font-bold text-lg">✗</span>
                                      ) : (
                                        <span className="text-gray-400 font-bold">○</span>
                                      )}
                                    </div>
                                    <div className="flex-1">
                                      <span className={`text-sm ${
                                        isCorrectAnswer 
                                          ? 'text-green-700 font-medium' 
                                          : isUserChoice && !isCorrectAnswer
                                            ? 'text-red-700' 
                                            : 'text-gray-600'
                                      }`}>
                                        {option}
                                      </span>
                                      {isUserChoice && (
                                        <div className="text-xs text-gray-500 mt-1">
                                          {isCorrectAnswer ? '(Bạn đã chọn - Đúng)' : '(Bạn đã chọn - Sai)'}
                                        </div>
                                      )}
                                      {isCorrectAnswer && !isUserChoice && (
                                        <div className="text-xs text-green-600 mt-1">
                                          (Đáp án đúng)
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                          
                          <div className="mt-3 text-xs text-gray-500">
                            {userAnswer?.selectedAnswer ? (
                              <span>Bạn đã chọn: <strong>{userAnswer.selectedAnswer}</strong></span>
                            ) : (
                              <span className="text-red-600">❌ Chưa trả lời</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          
          {/* Teacher Preview Notice */}
          {isTeacherPreview && (
            <div className="mb-4 p-4 bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700">
              <div className="flex">
                <div className="mr-2">ℹ️</div>
                <div>
                  <p className="font-semibold">Chế độ xem trước dành cho giáo viên</p>
                  <p className="text-sm">Bạn đang xem trước bài kiểm tra này với tư cách là giáo viên tạo bài.</p>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 sticky bottom-4 sm:static bg-white p-4 sm:p-0 -mx-6 sm:mx-0 -mb-6 sm:mb-0 rounded-t-xl sm:rounded-none shadow-lg sm:shadow-none border-t sm:border-t-0">
            <button
              onClick={() => window.location.href = user ? '/dashboard' : '/'}
              className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-4 sm:px-6 py-3 sm:py-3 rounded-xl transition font-medium shadow-lg text-sm sm:text-base min-h-[48px] flex items-center justify-center"
            >
              {user ? '🏠 Quay về Dashboard' : '🏠 Về trang chủ'}
            </button>
            
            {/* Nút làm lại - hiển thị khi có thể làm lại */}
            {testData && (
              // Kiểm tra logic làm lại: maxAttempts = null/-1 (không giới hạn) HOẶC chưa đạt số lần tối đa
              (testData.maxAttempts === null || testData.maxAttempts === -1 || currentAttemptCount < (testData.maxAttempts ?? 1))
            ) && !isCheatingBlocked && (
              <button
                onClick={() => {
                  const maxAttempts = testData.maxAttempts === -1 ? '∞' : testData.maxAttempts ?? 1
                  const message = `Bạn có muốn làm lại bài kiểm tra này không?\n\nSố lần đã làm: ${currentAttemptCount}/${maxAttempts}`
                  
                  if (confirm(message)) {
                    resetTest()
                  }
                }}
                className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-4 sm:px-6 py-3 sm:py-3 rounded-xl transition font-medium shadow-lg text-sm sm:text-base min-h-[48px] flex items-center justify-center"
              >
                🔄 Làm lại bài kiểm tra ({currentAttemptCount}/{testData.maxAttempts === -1 ? '∞' : testData.maxAttempts ?? '∞'})
              </button>
            )}
            
            {/* Thông báo khi đã hết lần làm bài */}
            {testData && testData.maxAttempts && testData.maxAttempts !== -1 && currentAttemptCount >= testData.maxAttempts && !isCheatingBlocked && (
              <div className="flex-1 bg-orange-100 border-2 border-orange-300 text-orange-800 px-4 py-3 rounded-xl text-sm sm:text-base min-h-[48px] flex items-center justify-center">
                📝 Đã hết lần làm bài ({currentAttemptCount}/{testData.maxAttempts})
              </div>
            )}
            
            {/* Thông báo khi bị chặn gian lận */}
            {isCheatingBlocked && (
              <div className="flex-1 bg-red-100 border-2 border-red-300 text-red-800 px-4 py-3 rounded-xl text-sm sm:text-base min-h-[48px] flex items-center justify-center">
                🚫 Không thể làm lại do vi phạm
              </div>
            )}
            
            {!user && (
              <button
                onClick={() => window.location.href = '/register'}
                className="flex-1 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white px-4 sm:px-6 py-3 sm:py-3 rounded-xl transition font-medium shadow-lg text-sm sm:text-base min-h-[48px] flex items-center justify-center"
              >
                ✨ Đăng ký tài khoản
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Hiển thị thông báo hoàn thành khi showResults = false
  if (isSubmitted && score !== null && testData?.showResults === false) {
    const displayName = user ? user.fullName : (studentName || 'Học sinh khách')
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 max-w-2xl w-full border">
          {/* Success Icon */}
          <div className="text-center mb-8">
            <div className="w-24 h-24 sm:w-32 sm:h-32 mx-auto mb-6 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-12 h-12 sm:w-16 sm:h-16 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
              </svg>
            </div>
            
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 mb-2">
              Bài kiểm tra đã hoàn thành!
            </h1>
            
            <p className="text-gray-600 text-base sm:text-lg">
              Cảm ơn <strong>{displayName}</strong> đã hoàn thành bài kiểm tra
            </p>
            
            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-blue-800 text-sm">
                📋 Bài làm của bạn đã được nộp thành công. Kết quả sẽ được thông báo sau.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => window.location.href = user ? '/dashboard' : '/'}
              className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-4 sm:px-6 py-3 rounded-xl transition font-medium shadow-lg text-sm sm:text-base min-h-[48px] flex items-center justify-center"
            >
              {user ? '🏠 Quay về Dashboard' : '🏠 Về trang chủ'}
            </button>
            
            {/* Nút làm lại - hiển thị khi có thể làm lại */}
            {testData && (
              // Kiểm tra logic làm lại: maxAttempts = -1 (không giới hạn) HOẶC chưa đạt số lần tối đa
              (testData.maxAttempts === -1 || currentAttemptCount < (testData.maxAttempts || 1))
            ) && !isCheatingBlocked && (
              <button
                onClick={() => {
                  const maxAttempts = testData.maxAttempts === -1 ? '∞' : testData.maxAttempts || 1
                  const message = `Bạn có muốn làm lại bài kiểm tra này không?\n\nSố lần đã làm: ${currentAttemptCount}/${maxAttempts}`
                  
                  if (confirm(message)) {
                    resetTest()
                  }
                }}
                className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-4 sm:px-6 py-3 rounded-xl transition font-medium shadow-lg text-sm sm:text-base min-h-[48px] flex items-center justify-center"
              >
                🔄 Làm lại bài kiểm tra ({currentAttemptCount}/{testData.maxAttempts === -1 ? '∞' : testData.maxAttempts || '∞'})
              </button>
            )}
            
            {/* Thông báo khi đã hết lần làm bài */}
            {testData && testData.maxAttempts && testData.maxAttempts !== -1 && currentAttemptCount >= testData.maxAttempts && !isCheatingBlocked && (
              <div className="flex-1 bg-orange-100 border-2 border-orange-300 text-orange-800 px-4 py-3 rounded-xl text-sm sm:text-base min-h-[48px] flex items-center justify-center">
                📝 Đã hết lần làm bài ({currentAttemptCount}/{testData.maxAttempts})
              </div>
            )}
            
            {/* Thông báo khi bị chặn gian lận */}
            {isCheatingBlocked && (
              <div className="flex-1 bg-red-100 border-2 border-red-300 text-red-800 px-4 py-3 rounded-xl text-sm sm:text-base min-h-[48px] flex items-center justify-center">
                🚫 Không thể làm lại do vi phạm
              </div>
            )}
            
            {!user && (
              <button
                onClick={() => window.location.href = '/register'}
                className="flex-1 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white px-4 sm:px-6 py-3 rounded-xl transition font-medium shadow-lg text-sm sm:text-base min-h-[48px] flex items-center justify-center"
              >
                ✨ Đăng ký tài khoản
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (!testData) {
    console.log('❌ DEBUG: testData not found, showing loading...')
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-24 sm:h-32 w-24 sm:w-32 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-700 text-sm sm:text-base">Đang tải bài kiểm tra...</div>
          <div className="text-xs text-gray-500 mt-2">Debug: Đang chờ testData</div>
        </div>
      </div>
    )
  }

  if (!shuffledQuestions || shuffledQuestions.length === 0) {
    console.log('❌ DEBUG: shuffledQuestions not found or empty, showing loading...')
    console.log('shuffledQuestions:', shuffledQuestions)
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-24 sm:h-32 w-24 sm:w-32 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-700 text-sm sm:text-base">Đang tải câu hỏi...</div>
          <div className="text-xs text-gray-500 mt-2">Debug: Đang chờ shuffledQuestions</div>
        </div>
      </div>
    )
  }

  console.log('✅ DEBUG: testData và shuffledQuestions đã sẵn sàng')
  console.log('testData:', testData?.title)
  console.log('shuffledQuestions count:', shuffledQuestions.length)
  console.log('isStarted:', isStarted)
  console.log('currentQuestion:', currentQuestion)

  if (!isStarted) {
    const displayName = user ? user.fullName : (studentName || 'Học sinh khách')
    
    return (
      <div ref={pageRef} className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 max-w-2xl w-full">
          <h1 className="text-2xl sm:text-3xl font-bold text-center mb-4 text-gray-900 break-words">{testData.title}</h1>
          
          {/* Thông tin học sinh */}
          <div className="text-center mb-6">
            <p className="text-gray-600 text-sm sm:text-base">
              Học sinh: <span className="font-semibold text-blue-600">{displayName}</span>
            </p>
            {!user && (
              <p className="text-xs text-gray-500 mt-1">(Chế độ khách - không lưu kết quả)</p>
            )}
          </div>
          
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 sm:p-6 mb-6">
            <h2 className="font-bold text-yellow-800 mb-4 text-sm sm:text-base">⚠️ Quy định bài kiểm tra</h2>
            <ul className="space-y-2 text-xs sm:text-sm text-yellow-700">
              <li>• Không được chuyển tab hoặc rời khỏi trang</li>
              <li>• Không được sử dụng phím tắt (Copy, Paste, Print, v.v.)</li>
              <li>• Không được nhấp chuột phải</li>
              <li>• Không được chụp màn hình hoặc quay phim</li>
              <li>• Không được kéo thanh thông báo (mobile)</li>
              <li>• Không được chuyển sang app khác (mobile)</li>
              <li>• Bài kiểm tra sẽ chạy ở chế độ toàn màn hình</li>
              <li>• <strong className="text-red-600">Vi phạm 3 lần sẽ bị chấm dứt bài làm và không được làm lại</strong></li>
              <li>• Thời gian: {testData.duration} phút</li>
              <li>• Tổng câu hỏi: {testData.totalQuestions}</li>
            </ul>
          </div>

          {!user && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-blue-600 text-lg">ℹ️</span>
                <span className="font-medium text-blue-800 text-sm sm:text-base">Làm bài không cần đăng nhập</span>
              </div>
              <p className="text-blue-700 text-xs sm:text-sm">
                Bạn đang làm bài ở chế độ khách. Kết quả sẽ được hiển thị ngay sau khi hoàn thành.
              </p>
            </div>
          )}

          <div className="text-center">
            <button
              onClick={startTest}
              className="bg-green-600 hover:bg-green-700 text-white px-6 sm:px-8 py-3 rounded-lg text-base sm:text-lg font-bold transition"
            >
              Bắt đầu làm bài
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!shuffledQuestions || shuffledQuestions.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-24 sm:h-32 w-24 sm:w-32 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-700 text-sm sm:text-base">Đang tải bài kiểm tra...</div>
        </div>
      </div>
    )
  }

  const currentQ = shuffledQuestions[currentQuestion]
  const currentAnswer = answers.find(a => a.questionId === currentQ?._id)

  // Debug hiển thị đáp án và ảnh
  if (currentQ && currentQ.displayAnswers) {
    console.log(`🎯 Hiển thị câu ${currentQuestion + 1}:`)
    console.log('- Đáp án hiển thị (displayAnswers):', currentQ.displayAnswers)
    console.log('- Đáp án gốc (answer):', currentQ.answer)
    console.log('- Có ảnh:', currentQ.image ? '✅ Có' : '❌ Không có')
    if (currentQ.image) {
      console.log('- URL ảnh:', currentQ.image.substring(0, 80) + '...')
    }
  }

  // Kiểm tra nếu chưa có câu hỏi hiện tại
  if (!currentQ) {
    return <div>Loading...</div>
  }

  // *** HIỂN THỊ KẾT QUẢ SAU KHI NỘP BÀI ***
  if (isSubmitted && score !== null && resultQuestions) {
    return (
      <div className="min-h-screen bg-gray-50 p-2 sm:p-4">
        <div className="max-w-4xl mx-auto">
          {/* Header kết quả */}
          <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 mb-4">
            <div className="text-center">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
                {testData.title}
              </h1>
              {/* Hiển thị điểm số nếu không phải 10 điểm */}
              {score < 10 && (
                <div className="text-3xl sm:text-4xl font-bold text-red-600 mb-2">
                  {score}
                </div>
              )}
              <div className="text-lg text-gray-600">
                Điểm: <span className={`font-bold ${score >= 8 ? 'text-green-600' : score >= 5 ? 'text-yellow-600' : 'text-red-600'}`}>
                  {score}/10
                </span>
              </div>
              <div className="text-sm text-gray-500 mt-2">
                Đúng {correctAnswers}/{totalQuestions} câu
              </div>
              <div className="text-xs text-blue-600 mt-2">
                👤 {user ? user.fullName : (studentName || 'Học sinh khách')}
              </div>
            </div>
          </div>

          {/* Chi tiết bài làm */}
          <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-lg">📋</span>
              <h2 className="text-lg font-bold text-gray-900">Chi tiết bài làm</h2>
            </div>
            
            <div className="space-y-4">
              {resultQuestions.map((question, index) => {
                const userAnswer = userAnswers?.find(ua => ua.questionId === question._id)
                
                // *** UPDATED: HỖ TRỢ 3 LOẠI CÂU HỎI TRONG HIỂN THỊ KẾT QUẢ ***
                let isCorrect = false
                const questionType = (question as any).questionType || (question as any).type || '1A'
                
                if (questionType === '1A') {
                  // Type 1A: Trắc nghiệm 1 đáp án đúng
                  if (question.correctAnswer && userAnswer?.selectedAnswer) {
                    const normalizedCorrect = String(question.correctAnswer).trim().toLowerCase()
                    const normalizedSelected = String(userAnswer.selectedAnswer).trim().toLowerCase()
                    isCorrect = normalizedSelected === normalizedCorrect
                  }
                } else if (questionType === '2A') {
                  // Type 2A: Trắc nghiệm 2 đáp án đúng
                  const correctAnswer1 = question.correctAnswer
                  const correctAnswer2 = (question as any).correctAnswer2
                  const selectedAnswers = Array.isArray(userAnswer?.selectedAnswer) ? userAnswer.selectedAnswer : [userAnswer?.selectedAnswer]
                  
                  if (correctAnswer1 && correctAnswer2 && selectedAnswers.length === 2) {
                    const normalizedCorrect1 = String(correctAnswer1).trim().toLowerCase()
                    const normalizedCorrect2 = String(correctAnswer2).trim().toLowerCase()
                    const normalizedSelected1 = String(selectedAnswers[0]).trim().toLowerCase()
                    const normalizedSelected2 = String(selectedAnswers[1]).trim().toLowerCase()
                    
                    isCorrect = (
                      (normalizedSelected1 === normalizedCorrect1 && normalizedSelected2 === normalizedCorrect2) ||
                      (normalizedSelected1 === normalizedCorrect2 && normalizedSelected2 === normalizedCorrect1)
                    )
                  }
                } else if (questionType === 'Form') {
                  // Type Form: Điền khuyết
                  if (question.correctAnswer && userAnswer?.selectedAnswer) {
                    const normalizedCorrect = String(question.correctAnswer).trim().toLowerCase()
                    const normalizedSelected = String(userAnswer.selectedAnswer).trim().toLowerCase()
                    isCorrect = normalizedSelected === normalizedCorrect
                  }
                }
                
                return (
                  <div key={question._id} className="border rounded-lg p-4">
                    {/* Header câu hỏi với icon */}
                    <div className="flex items-start gap-3 mb-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                        isCorrect 
                          ? 'bg-green-100' 
                          : 'bg-red-100'
                      }`}>
                        {isCorrect ? (
                          <span className="text-green-600 text-lg font-bold">✓</span>
                        ) : (
                          <span className="text-red-600 text-lg font-bold">✗</span>
                        )}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900">
                          Câu {index + 1}: {question.question}
                        </h4>
                      </div>
                    </div>

                    {/* Hình ảnh nếu có */}
                    {question.image && (
                      <div className="mb-4 flex justify-center">
                        <img 
                          src={question.image} 
                          alt="Question" 
                          className="max-w-xs sm:max-w-sm object-contain rounded-lg border"
                          style={{ maxHeight: '200px' }}
                        />
                      </div>
                    )}

                    {/* Các đáp án */}
                    <div className="space-y-2">
                      {question.answer.map((option, optionIndex) => {
                        const isUserAnswer = userAnswer?.selectedAnswer === option
                        const isCorrectAnswer = option === question.correctAnswer
                        
                        let optionClass = 'p-3 rounded-lg border'
                        if (isCorrectAnswer) {
                          optionClass += ' bg-green-50 border-green-300'
                        } else if (isUserAnswer && !isCorrectAnswer) {
                          optionClass += ' bg-red-50 border-red-300'
                        } else {
                          optionClass += ' bg-gray-50 border-gray-200'
                        }
                        
                        return (
                          <div key={optionIndex} className={optionClass}>
                            <div className="flex items-start gap-3">
                              <div className="flex-shrink-0 mt-0.5">
                                {isCorrectAnswer ? (
                                  <span className="text-green-600 font-bold">✓</span>
                                ) : isUserAnswer ? (
                                  <span className="text-red-600 font-bold">✗</span>
                                ) : (
                                  <span className="text-gray-400">○</span>
                                )}
                              </div>
                              <span className={`text-sm ${
                                isCorrectAnswer 
                                  ? 'text-green-700 font-medium' 
                                  : isUserAnswer 
                                    ? 'text-red-700' 
                                    : 'text-gray-600'
                              }`}>
                                {option}
                              </span>
                              {isUserAnswer && (
                                <span className="text-xs text-gray-500 ml-2">
                                  (Bạn đã chọn)
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Nút quay lại */}
            <div className="mt-6 text-center">
              <button
                onClick={() => window.location.href = '/dashboard'}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition"
              >
                Quay lại Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div ref={pageRef} className="min-h-screen bg-gray-50 p-2 sm:p-4 pb-20 sm:pb-4" style={{ userSelect: 'none' }}>
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm p-3 sm:p-4 mb-3 sm:mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
        <div className="w-full sm:w-auto">
          <h1 className="text-lg sm:text-xl font-bold text-gray-900 break-words">{testData.title}</h1>
          <div className="text-sm text-gray-600">
            Câu {currentQuestion + 1} / {testData.totalQuestions}
          </div>
          <div className="text-xs text-blue-600 mt-1">
            👤 {user ? user.fullName : (studentName || 'Học sinh khách')}
            {!user && <span className="text-gray-500 ml-1">(Khách)</span>}
          </div>
        </div>
        
        {/* Thông báo cảnh báo giữa header */}
        {warningCount > 0 && (
          <div className="flex-1 flex justify-center items-center">
            <div className={`px-4 py-2 rounded-lg text-center ${
              warningCount >= 3 
                ? 'bg-red-100 border border-red-500'
                : warningCount >= 2 
                  ? 'bg-red-50 border border-red-400'
                  : 'bg-yellow-50 border border-yellow-400'
            }`}>
              <div className={`text-sm font-bold ${
                warningCount >= 3 
                  ? 'text-red-700'
                  : warningCount >= 2 
                    ? 'text-red-600'
                    : 'text-yellow-600'
              }`}>
                ⚠️ {warningCount >= 3 ? 'BỊ CHẶN' : `VI PHẠM ${warningCount}/3`}
              </div>
              <div className={`text-xs ${
                warningCount >= 3 
                  ? 'text-red-600'
                  : warningCount >= 2 
                    ? 'text-red-500'
                    : 'text-yellow-500'
              }`}>
                {warningCount >= 3 
                  ? 'Đã vi phạm quá nhiều'
                  : `Còn ${3 - warningCount} cảnh báo`
                }
              </div>
            </div>
          </div>
        )}
        
        <div className="text-left sm:text-right w-full sm:w-auto">
          <div className={`text-xl sm:text-2xl font-bold ${timeLeft <= 300 ? 'text-red-600' : 'text-blue-600'}`}>
            {formatTime(timeLeft)}
          </div>
          <div className="text-sm text-gray-600">
            Cảnh báo: {warningCount}/3
          </div>
        </div>
      </div>

      {/* Question với scroll container */}
      <div className="bg-white rounded-lg shadow-sm mb-3 sm:mb-4 flex flex-col" style={{ maxHeight: '70vh' }}>
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="mb-4 sm:mb-6">
            <h2 className="text-base sm:text-lg font-medium mb-3 sm:mb-4 text-gray-900 break-words">
              Câu {currentQuestion + 1}: {currentQ.question}
            </h2>
            {currentQ.image && (
              <div className="mb-3 sm:mb-4 flex justify-center">
                <div className="relative group">
                  <img 
                    src={currentQ.image} 
                    alt="Question" 
                    className="max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg object-contain rounded-lg shadow-sm border cursor-pointer transition-transform hover:scale-105"
                    onContextMenu={(e) => e.preventDefault()}
                    onDragStart={(e) => e.preventDefault()}
                    onClick={(e) => {
                      // Cho phép click để xem ảnh to hơn (optional)
                      const img = e.target as HTMLImageElement
                      if (document.fullscreenElement) {
                        // Nếu đang fullscreen, không làm gì để tránh thoát fullscreen
                        return
                      }
                    }}
                    style={{ 
                      maxHeight: '30vh', // Giới hạn chiều cao ảnh
                      width: 'auto' 
                    }}
                  />
                  <div className="absolute top-2 right-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                    📷 Hình ảnh câu hỏi
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Đáp án với layout cải tiến và click area lớn hơn */}
          <div className="space-y-3 sm:space-y-4">
            {(currentQ.displayAnswers || currentQ.answer).map((option, index) => {
              const isSelected = currentAnswer?.selectedAnswer === option
              return (
                <label 
                  key={index}
                  className={`block p-4 border-2 rounded-lg cursor-pointer transition-all duration-200 ${
                    isSelected 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-300 hover:border-gray-400 hover:bg-gray-50'
                  }`}
                  onClick={() => handleAnswerSelect(currentQ._id, option)}
                >
                  <div className="flex items-start gap-3">
                    {/* Custom radio button */}
                    <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center ${
                      isSelected 
                        ? 'border-blue-500 bg-blue-500' 
                        : 'border-gray-400'
                    }`}>
                      {isSelected && (
                        <div className="w-2 h-2 rounded-full bg-white"></div>
                      )}
                    </div>
                    {/* Hidden input để đảm bảo form validation */}
                    <input
                      type="radio"
                      name={`question-${currentQ._id}`}
                      value={option}
                      checked={isSelected}
                      onChange={() => {}} // Controlled bởi onClick ở label
                      className="absolute opacity-0 pointer-events-none"
                      tabIndex={-1}
                    />
                    <span className="text-sm sm:text-base text-gray-900 break-words leading-relaxed flex-1 select-none">
                      {option}
                    </span>
                  </div>
                </label>
              )
            })}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="bg-white rounded-lg shadow-sm p-3 sm:p-4 sticky bottom-2 z-10">
        <div className="flex flex-col gap-3">
          {/* Navigation buttons - Always on top for mobile */}
          <div className="flex justify-between items-center">
              <button
                onClick={() => handleQuestionNavigation(Math.max(0, currentQuestion - 1))}
                disabled={currentQuestion === 0}
                className="bg-gray-500 text-white px-3 sm:px-4 py-2 sm:py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-600 transition text-sm sm:text-base font-medium min-w-[80px] sm:min-w-[100px]"
              >
                ← Trước
              </button>

            {/* Progress indicator - mobile friendly */}
            <div className="flex items-center bg-gray-100 px-3 py-2 rounded-lg">
              <span className="text-sm font-medium text-gray-700">
                {currentQuestion + 1}/{shuffledQuestions.length}
              </span>
            </div>

            {currentQuestion === shuffledQuestions.length - 1 ? (
              <button
                onClick={() => setShowSubmitModal(true)}
                className="bg-red-600 text-white px-4 sm:px-6 py-2 sm:py-3 rounded-lg hover:bg-red-700 transition font-bold text-sm sm:text-base min-w-[80px] sm:min-w-[100px] shadow-lg"
              >
                Nộp bài
              </button>
            ) : (
              <button
                onClick={() => handleQuestionNavigation(Math.min(shuffledQuestions.length - 1, currentQuestion + 1))}
                className="bg-blue-600 text-white px-3 sm:px-4 py-2 sm:py-3 rounded-lg hover:bg-blue-700 transition text-sm sm:text-base font-medium min-w-[80px] sm:min-w-[100px]"
              >
                Tiếp →
              </button>
            )}
          </div>
          
          {/* Question numbers - Collapsible on mobile */}
          <div className="border-t pt-3">
            <div className="grid grid-cols-10 sm:grid-cols-12 md:grid-cols-15 lg:grid-cols-20 gap-1 sm:gap-2">
              {shuffledQuestions.map((_, index) => (
                <button
                  key={index}
                  onClick={() => handleQuestionNavigation(index)}
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded text-xs sm:text-sm font-bold transition ${
                    index === currentQuestion
                      ? 'bg-blue-600 text-white shadow-lg'
                      : answers[index]?.selectedAnswer
                      ? 'bg-green-200 text-green-800'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {index + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      
      {/* Submit Confirmation Modal */}
      <SubmitConfirmModal
        isOpen={showSubmitModal}
        onConfirm={() => {
          setShowSubmitModal(false)
          submitTest()
        }}
        onCancel={() => setShowSubmitModal(false)}
        testTitle={testData?.title || 'Bài kiểm tra'}
        answeredCount={getAnsweredCount()}
        totalQuestions={shuffledQuestions.length}
        timeLeft={timeLeft}
      />

      {/* Attempt Limit Modal */}
      <AttemptLimitModal
        isOpen={showAttemptLimitModal}
        onClose={() => {
          setShowAttemptLimitModal(false)
          // Có thể redirect về trang chủ hoặc trang danh sách bài kiểm tra
        }}
        attemptCount={attemptLimitInfo?.attemptCount || 0}
        maxAttempts={attemptLimitInfo?.maxAttempts || 1}
        testTitle={testData?.title}
      />

      {/* Violation Warning Modal with Glass Morphism */}
      <ViolationModal
        isOpen={showViolationModal}
        onClose={() => {
          setShowViolationModal(false)
          setViolationModalData(null)
        }}
        title={violationModalData?.title || ''}
        message={violationModalData?.message || ''}
        type={violationModalData?.type || 'warning'}
        showCloseButton={true}
      />
    </div>
  )
}