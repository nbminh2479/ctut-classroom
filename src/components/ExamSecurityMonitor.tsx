'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import GlassModal from '@/app/components/common/GlassModal'

export function cleanupExamSecurityState() {
  try {
    // 1. Clear inline styles
    document.body.style.userSelect = ''
    document.body.style.webkitUserSelect = ''
    document.body.style.overflow = ''
    document.body.style.pointerEvents = ''

    // 2. Remove CSS classes
    document.body.classList.remove('exam-no-select')

      // 3. Clear window properties
      ; (window as Window & { __skipBeforeUnload?: boolean }).__skipBeforeUnload = false

    // 4. Khôi phục event gốc nếu có (thường browser reload tự làm, nhưng đề phòng soft navigation)
    // Tự động giải phóng Focus
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }

    // 5. Exit fullscreen if active
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => { })
    }

    // 6. Remove any file picker overlay
    const overlay = document.getElementById('exam-file-picker-overlay')
    if (overlay) overlay.remove()
  } catch (err) {
    console.error('Error cleaning up exam security state:', err)
  }
}

interface ExamSecurityMonitorProps {
  testId: string
  sessionId: string
  studentId: string
  isActive: boolean
  onViolation: (type: 'TAB_SWITCH' | 'SCREENSHOT' | 'BROWSER_CLOSE', count: number) => void
  onForceSubmit: () => void
  initialViolationCount?: number // Load từ session restore
}

export default function ExamSecurityMonitor({
  testId,
  sessionId,
  studentId,
  isActive,
  onViolation,
  onForceSubmit,
  initialViolationCount = 0
}: ExamSecurityMonitorProps) {
  const [showScreenshotWarning, setShowScreenshotWarning] = useState(false)
  const [showTabSwitchWarning, setShowTabSwitchWarning] = useState(false)
  const [showAltF4Warning, setShowAltF4Warning] = useState(false)
  const [showAltTabWarning, setShowAltTabWarning] = useState(false)
  const [violationCount, setViolationCount] = useState(() => {
    if (typeof window !== 'undefined') {
      const savedCount = sessionStorage.getItem(`violations_${sessionId}`)
      if (savedCount) {
        return Math.max(initialViolationCount, parseInt(savedCount, 10))
      }
    }
    return initialViolationCount
  })

  const [prevInitialViolationCount, setPrevInitialViolationCount] = useState(initialViolationCount)
  if (initialViolationCount !== prevInitialViolationCount) {
    setPrevInitialViolationCount(initialViolationCount)
    if (initialViolationCount > violationCount) {
      setViolationCount(initialViolationCount)
    }
  }
  const [isFullscreen, setIsFullscreen] = useState(() => {
    if (typeof document !== 'undefined') {
      return !!document.fullscreenElement
    }
    return false
  })
  const visibilityTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const lastVisibilityChangeRef = useRef<number>(0)
  const lastViolationTimeRef = useRef<number>(0) // Debounce vi phạm
  const isFileDialogOpenRef = useRef<boolean>(false) // Track file dialog state
  const recentInternalClickRef = useRef<boolean>(false) // Click trong trang - không tính vi phạm
  const mountedAtRef = useRef<number>(Date.now()) // Track khi component mount, dùng cho grace period
  const blurTimeoutRef = useRef<NodeJS.Timeout | null>(null) // Delay cho blur handler
  const isReportingViolationRef = useRef<boolean>(false) // Prevent race condition with auto submit

  useEffect(() => {
    const isCurrentlyFullscreen = typeof document !== 'undefined' ? !!document.fullscreenElement : false

    if (isCurrentlyFullscreen) {
      console.log(' Already in fullscreen mode on mount')
      sessionStorage.setItem(`fullscreen_${sessionId}`, 'true')
    } else {
      // Request fullscreen if session expects it and we're active
      const savedFullscreen = sessionStorage.getItem(`fullscreen_${sessionId}`)
      if (savedFullscreen === 'true' && isActive) {
        // Delay slightly to allow page to fully load
        const timerId = setTimeout(() => {
          requestFullscreen()
        }, 300)
        return () => clearTimeout(timerId)
      }
    }
  }, [sessionId, isActive])

  // Save violation count to sessionStorage whenever it changes
  useEffect(() => {
    if (violationCount > 0) {
      sessionStorage.setItem(`violations_${sessionId}`, violationCount.toString())

    }
  }, [violationCount, sessionId])

  // Auto-submit when reaching 3 violations (only for reload cases, new violations handled directly)
  useEffect(() => {
    if (violationCount >= 3 && isActive && !isReportingViolationRef.current) {
      onForceSubmit()
    }
  }, [violationCount, isActive, onForceSubmit])

  // Request fullscreen helper
  const requestFullscreen = useCallback(() => {
    // Skip if already in fullscreen
    if (document.fullscreenElement) {
      setIsFullscreen(true)
      sessionStorage.setItem(`fullscreen_${sessionId}`, 'true')
      return
    }

    // Check if fullscreen is supported
    if (!document.documentElement.requestFullscreen) {
      console.warn(' Fullscreen API not supported')
      return
    }

    // Request fullscreen with proper error handling
    document.documentElement.requestFullscreen()
      .then(() => {
        setIsFullscreen(true)
        sessionStorage.setItem(`fullscreen_${sessionId}`, 'true')
        console.log(' Entered fullscreen mode')
      })
      .catch((err) => {
        // Handle permission errors gracefully
        if (err.name === 'NotAllowedError') {
          console.warn(' Fullscreen permission denied - User gesture required')
          // Don't show error to user, this is expected in some cases
        } else if (err.name === 'TypeError') {
          console.warn(' Fullscreen request failed - Element not available')
        } else {
          console.error(' Failed to enter fullscreen:', err.name, err.message)
        }
      })
  }, [sessionId])

  // Exit fullscreen helper
  const exitFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen()
        .then(() => {
          setIsFullscreen(false)
          sessionStorage.removeItem(`fullscreen_${sessionId}`)
          console.log(' Exited fullscreen mode')
        })
        .catch((err) => {
          console.log('Fullscreen exit error (safe to ignore):', err.message)
          // Still update state even if exit fails
          setIsFullscreen(false)
          sessionStorage.removeItem(`fullscreen_${sessionId}`)
        })
    }
  }, [sessionId])

  // Handle tab switch violation (với debounce để tránh tính 2 lần)
  const handleTabSwitchViolation = useCallback(async () => {
    const now = Date.now()
    const timeSinceLastViolation = now - lastViolationTimeRef.current
    
    // Bỏ qua nếu vi phạm xảy ra quá gần nhau (debounce 1 giây)
    if (timeSinceLastViolation < 1000) {
      console.log(' Bỏ qua vi phạm do debounce (quá nhanh)')
      return
    }
    
    lastViolationTimeRef.current = now

    const newCount = violationCount + 1
    setViolationCount(newCount)
    setShowTabSwitchWarning(true)

    isReportingViolationRef.current = true
    try {
      await fetch('/api/test-session/violation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          studentId,
          testId,
          violationType: 'TAB_SWITCH',
          violationCount: newCount,
          timestamp: new Date().toISOString()
        })
      })
      console.log('Tab switch violation reported:', newCount)
    } catch (error) {
      console.error('Failed to report violation:', error)
    } finally {
      isReportingViolationRef.current = false
      if (newCount >= 3) {
        onForceSubmit()
      }
    }

    onViolation('TAB_SWITCH', newCount)

    setTimeout(() => {
      setShowTabSwitchWarning(false)
      // Re-enter fullscreen after warning
      requestFullscreen()
    }, 3000)
  }, [violationCount, sessionId, studentId, testId, onViolation, requestFullscreen])

  // Handle Screenshot violation
  const handleScreenshotViolation = useCallback(async () => {
    const now = Date.now()
    const timeSinceLastViolation = now - lastViolationTimeRef.current
    
    // Bỏ qua nếu vi phạm xảy ra quá gần nhau (debounce 1 giây)
    if (timeSinceLastViolation < 1000) {
      return
    }
    
    lastViolationTimeRef.current = now

    const newCount = violationCount + 1
    setViolationCount(newCount)
    setShowScreenshotWarning(true)

    isReportingViolationRef.current = true
    try {
      await fetch('/api/test-session/violation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          studentId,
          testId,
          violationType: 'SCREENSHOT',
          violationCount: newCount,
          timestamp: new Date().toISOString()
        })
      })
    } catch (error) {
    } finally {
      isReportingViolationRef.current = false
      if (newCount >= 3) {
        onForceSubmit()
      }
    }

    onViolation('SCREENSHOT', newCount)

    setTimeout(() => {
      setShowScreenshotWarning(false)
    }, 3000)
  }, [violationCount, sessionId, studentId, testId, onViolation])

  // 1. FULLSCREEN ENFORCEMENT
  useEffect(() => {
    if (!isActive) return

    // Enter fullscreen on mount with a small delay to ensure DOM is ready
    // and to allow user gesture detection
    const timeoutId = setTimeout(() => {
      // Only request if not already in fullscreen
      if (!document.fullscreenElement) {
        console.log(' Attempting to enter fullscreen mode...')
        requestFullscreen()
      } else {
        console.log(' Already in fullscreen, skipping request')
        setIsFullscreen(true)
      }
    }, 100)

    // Monitor fullscreen changes
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement
      setIsFullscreen(isCurrentlyFullscreen)

      if (!isCurrentlyFullscreen && isActive) {
        // User exited fullscreen - force back in
        console.log(' Fullscreen exited - forcing back')
        setTimeout(() => requestFullscreen(), 100)
      }
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)

    // Prevent F11 from exiting fullscreen (will re-trigger it)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault()
        if (!document.fullscreenElement) {
          requestFullscreen()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      clearTimeout(timeoutId)
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isActive, requestFullscreen])

  // 2. TAB SWITCH DETECTION (Cải thiện: tránh false positive từ click trong trang)
  useEffect(() => {
    if (!isActive) return

    // Grace period: không tính violation trong 3 giây đầu sau mount
    const isInGracePeriod = () => {
      return (Date.now() - mountedAtRef.current) < 3000
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Skip trong grace period (vừa mount, đang restore session)
        if (isInGracePeriod()) {
          console.log(' Visibility change during grace period - skipping violation')
          return
        }
        // Skip violation nếu vừa click trong trang (mobile browser chrome hiện/ẩn)
        if (recentInternalClickRef.current) {
          console.log(' Visibility change after internal click - skipping violation')
          return
        }
        // Skip violation if file dialog is open
        if (isFileDialogOpenRef.current) {
          console.log(' Tab hidden but file dialog is open - skipping violation')
          return
        }

        console.log(' Tab switched away or minimized - violation')

        // Clear any existing timeout
        if (visibilityTimeoutRef.current) {
          clearTimeout(visibilityTimeoutRef.current)
        }

        // Record violation
        handleTabSwitchViolation()
      } else {
        console.log(' Tab returned to focus')

        // Clear file dialog flag when returning to tab
        isFileDialogOpenRef.current = false

        // Clear timeout if user returns quickly
        if (visibilityTimeoutRef.current) {
          clearTimeout(visibilityTimeoutRef.current)
          visibilityTimeoutRef.current = null
        }

        // Re-enter fullscreen when returning
        requestFullscreen()
      }
    }

    const handleBlur = () => {
      // Skip trong grace period
      if (isInGracePeriod()) {
        console.log(' Window blur during grace period - skipping violation')
        return
      }
      // Skip violation nếu vừa click trong trang
      if (recentInternalClickRef.current) {
        console.log(' Window blur after internal click - skipping violation')
        return
      }
      // Skip violation if file dialog is open
      if (isFileDialogOpenRef.current) {
        console.log(' Window lost focus but file dialog is open - skipping violation')
        return
      }

      // QUAN TRỌNG: Dùng delay nhỏ để kiểm tra focus thực sự rời khỏi trang
      // Tránh false positive khi click vào button/element trong trang gây blur tạm thời
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current)
      }

      blurTimeoutRef.current = setTimeout(() => {
        // Kiểm tra lại sau delay: focus vẫn ở ngoài trang?
        // Nếu activeElement vẫn trong document body → focus ở trong trang → không phải vi phạm
        const activeEl = document.activeElement
        const isStillInPage = activeEl && (activeEl !== document.body || document.hasFocus())

        if (isStillInPage) {
          console.log(' Window blur but focus still in page - skipping violation', activeEl?.tagName)
          return
        }

        // Kiểm tra thêm: nếu tab đã hidden hoặc window mất focus thực sự
        if (document.hidden || !document.hasFocus()) {
          console.log(' Window lost focus (Alt+Tab/Win key) - violation')
          handleTabSwitchViolation()
        }
      }, 300) // 300ms delay để browser ổn định focus state
    }

    const handleFocus = () => {
      console.log(' Window regained focus')

      // Clear file dialog flag and hide overlay
      isFileDialogOpenRef.current = false
      const overlay = document.getElementById('exam-file-picker-overlay')
      if (overlay) overlay.remove()

      // Clear blur timeout nếu focus về nhanh (không phải real tab switch)
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current)
        blurTimeoutRef.current = null
      }

      if (visibilityTimeoutRef.current) {
        clearTimeout(visibilityTimeoutRef.current)
        visibilityTimeoutRef.current = null
      }

      requestFullscreen()
    }

    // Track file input interactions
    const handleFileInputClick = (e: Event) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'file') {
        console.log(' File input clicked - marking file dialog as open')
        isFileDialogOpenRef.current = true

        // SHOW SECURITY OVERLAY
        let overlay = document.getElementById('exam-file-picker-overlay')
        if (!overlay) {
          overlay = document.createElement('div')
          overlay.id = 'exam-file-picker-overlay'
          overlay.style.position = 'fixed'
          overlay.style.top = '0'
          overlay.style.left = '0'
          overlay.style.width = '100vw'
          overlay.style.height = '100vh'
          overlay.style.backgroundColor = 'rgba(255, 255, 255, 0.95)'
          overlay.style.backdropFilter = 'blur(10px)'
          overlay.style.zIndex = '999999'
          overlay.style.display = 'flex'
          overlay.style.flexDirection = 'column'
          overlay.style.alignItems = 'center'
          overlay.style.justifyContent = 'center'
          overlay.innerHTML = `
            <div style="width: 80px; height: 80px; background-color: #E0E7FF; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin-bottom: 24px;">
              <svg style="width: 40px; height: 40px; color: #4F46E5;" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </div>
            <h2 style="font-size: 24px; font-weight: bold; color: #1F2937; margin-bottom: 12px; font-family: sans-serif;">Đang chọn file nộp bài</h2>
            <p style="color: #4B5563; font-size: 16px; font-family: sans-serif; text-align: center; max-width: 400px;">
              Nội dung bài thi tạm thời bị ẩn để bảo mật trong quá trình bạn chọn file.
            </p>
          `
          document.body.appendChild(overlay)
        }

        // Reset flag after 30 seconds (in case dialog is closed without selection)
        setTimeout(() => {
          if (isFileDialogOpenRef.current) {
            console.log(' File dialog timeout - resetting flag')
            isFileDialogOpenRef.current = false
            const ov = document.getElementById('exam-file-picker-overlay')
            if (ov) ov.remove()
          }
        }, 30000)
      }
    }

    const handleFileInputChange = (e: Event) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'file') {
        console.log(' File selected or dialog closed - clearing flag')
        isFileDialogOpenRef.current = false
        const overlay = document.getElementById('exam-file-picker-overlay')
        if (overlay) overlay.remove()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)
    document.addEventListener('click', handleFileInputClick, true) // Capture phase
    document.addEventListener('change', handleFileInputChange, true)

    // Track any click/mousedown within the page to suppress false-positive violations
    let internalClickTimeout: NodeJS.Timeout
    const handleInternalInteraction = () => {
      recentInternalClickRef.current = true
      clearTimeout(internalClickTimeout)
      internalClickTimeout = setTimeout(() => {
        recentInternalClickRef.current = false
      }, 800) // Tăng từ 500ms lên 800ms để cover nhiều hơn các interaction chậm
    }
    document.addEventListener('click', handleInternalInteraction, true)
    document.addEventListener('mousedown', handleInternalInteraction, true) // Bắt sớm hơn click
    document.addEventListener('touchstart', handleInternalInteraction, true) // Mobile support

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('click', handleFileInputClick, true)
      document.removeEventListener('change', handleFileInputChange, true)
      document.removeEventListener('click', handleInternalInteraction, true)
      document.removeEventListener('mousedown', handleInternalInteraction, true)
      document.removeEventListener('touchstart', handleInternalInteraction, true)
      clearTimeout(internalClickTimeout)

      if (visibilityTimeoutRef.current) {
        clearTimeout(visibilityTimeoutRef.current)
      }
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current)
      }
    }
  }, [isActive, handleTabSwitchViolation, requestFullscreen])

  // 3. SCREENSHOT DETECTION
  useEffect(() => {
    if (!isActive) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Print Screen
      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault()
        console.log('📸 Screenshot attempt detected (Print Screen)')
        handleScreenshotViolation()
        return false
      }

      // Windows Snipping Tool shortcuts (Win+Shift+S)
      if ((e.key === 's' || e.key === 'S') && e.shiftKey && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        console.log('📸 Screenshot attempt detected (Win+Shift+S)')
        handleScreenshotViolation()
        return false
      }

      // MacOS Screenshot shortcuts (Cmd+Shift+3,4,5)
      if (e.metaKey && e.shiftKey && (e.key === '3' || e.key === '4' || e.key === '5')) {
        e.preventDefault()
        console.log('📸 Screenshot attempt detected (Mac)')
        handleScreenshotViolation()
        return false
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault()
        console.log('📸 Screenshot attempt detected (Print Screen - KeyUp)')
        handleScreenshotViolation()
        return false
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)
    document.addEventListener('keyup', handleKeyUp, true)

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      document.removeEventListener('keyup', handleKeyUp, true)
    }
  }, [isActive])

  // 4. BLOCK F12 DEVTOOLS
  useEffect(() => {
    if (!isActive) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Block F12
      if (e.key === 'F12' || e.keyCode === 123) {
        e.preventDefault()
        console.log(' F12 blocked')
        return false
      }

      // Block Ctrl+Shift+I (DevTools)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'I' || e.key === 'i')) {
        e.preventDefault()
        console.log(' DevTools shortcut blocked')
        return false
      }

      // Block Ctrl+Shift+J (Console)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'J' || e.key === 'j')) {
        e.preventDefault()
        console.log(' Console shortcut blocked')
        return false
      }

      // Block Ctrl+Shift+C (Inspect)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
        e.preventDefault()
        console.log(' Inspect shortcut blocked')
        return false
      }

      // Block Ctrl+U (View Source)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'U' || e.key === 'u')) {
        e.preventDefault()
        console.log(' View Source blocked')
        return false
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)

    // Block right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault()
      console.log(' Right-click blocked')
      return false
    }

    document.addEventListener('contextmenu', handleContextMenu, true)

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      document.removeEventListener('contextmenu', handleContextMenu, true)
    }
  }, [isActive])

  // 5. DISABLE COPY/PASTE
  useEffect(() => {
    if (!isActive) return

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault()
      console.log(' Copy blocked')
      return false
    }

    const handleCut = (e: ClipboardEvent) => {
      e.preventDefault()
      console.log(' Cut blocked')
      return false
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      // Block Ctrl+C
      if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C')) {
        // Allow copy in input/textarea elements for WRITING questions
        const target = e.target as HTMLElement
        if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA' && !target.isContentEditable) {
          e.preventDefault()
          console.log(' Ctrl+C blocked')
          return false
        }
      }

      // Block Ctrl+X
      if ((e.ctrlKey || e.metaKey) && (e.key === 'x' || e.key === 'X')) {
        const target = e.target as HTMLElement
        if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA' && !target.isContentEditable) {
          e.preventDefault()
          console.log(' Ctrl+X blocked')
          return false
        }
      }
    }

    document.addEventListener('copy', handleCopy, true)
    document.addEventListener('cut', handleCut, true)
    document.addEventListener('keydown', handleKeyDown, true)

    // Disable text selection via CSS
    document.body.style.userSelect = 'none'
    document.body.style.webkitUserSelect = 'none'

    return () => {
      document.removeEventListener('copy', handleCopy, true)
      document.removeEventListener('cut', handleCut, true)
      document.removeEventListener('keydown', handleKeyDown, true)

      // Restore text selection
      document.body.style.userSelect = ''
      document.body.style.webkitUserSelect = ''
    }
  }, [isActive])

  // 6. BLOCK ALT+F4, ALT+TAB, AND BROWSER CLOSE
  useEffect(() => {
    if (!isActive) return

    // Chặn Alt+F4 và Alt+Tab
    const handleKeyDown = (e: KeyboardEvent) => {
      // Alt+Tab detection
      if (e.altKey && e.key === 'Tab') {
        e.preventDefault()
        e.stopPropagation()
        console.log(' Alt+Tab blocked - showing warning')
        setShowAltTabWarning(true)
        return false
      }

      // Alt+F4 detection
      if (e.altKey && e.key === 'F4') {
        e.preventDefault()
        e.stopPropagation()
        console.log(' Alt+F4 blocked - showing warning')
        setShowAltF4Warning(true)
        return false
      }

      // Windows key detection (phím Windows)
      if (e.key === 'Meta' || e.metaKey) {
        e.preventDefault()
        e.stopPropagation()
        console.log(' Windows key blocked')
        return false
      }
    }

    const handleBeforeUnload = async (e: BeforeUnloadEvent) => {
      if ((window as Window & { __skipBeforeUnload?: boolean }).__skipBeforeUnload) return
      e.preventDefault()

      // Count as violation (browser close)
      const newCount = violationCount + 1

      // Try to send violation to server (may not complete before close)
      navigator.sendBeacon('/api/test-session/violation', JSON.stringify({
        sessionId,
        studentId,
        testId,
        violationType: 'BROWSER_CLOSE',
        violationCount: newCount,
        timestamp: new Date().toISOString()
      }))

      // Save to sessionStorage for next load
      sessionStorage.setItem(`violations_${sessionId}`, newCount.toString())

      console.log(' Browser close detected - violation recorded:', newCount)

      // Show browser's native confirmation dialog
      e.returnValue = 'Vui lòng nộp bài trước khi thoát trang. Điều này sẽ bị tính là vi phạm.'
      return e.returnValue
    }

    document.addEventListener('keydown', handleKeyDown, true)
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [isActive, violationCount, sessionId, studentId, testId])

  // 7. HANDLE F5 REFRESH
  useEffect(() => {
    if (!isActive) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F5' || (e.ctrlKey && e.key === 'r')) {
        // Allow refresh but ensure fullscreen is restored
        sessionStorage.setItem(`fullscreen_${sessionId}`, 'true')
        console.log('🔄 Page refresh - fullscreen state saved')
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isActive, sessionId])

  // Cleanup fullscreen AND exam security state on component unmount (when test ends)
  useEffect(() => {
    return () => {
      // Always exit fullscreen when component unmounts
      exitFullscreen()
      sessionStorage.removeItem(`fullscreen_${sessionId}`)
      // Cleanup CSS/event listeners
      cleanupExamSecurityState()
      // Clear blur timeout
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current)
      }
    }
  }, [sessionId, exitFullscreen])

  return (
    <>
      {/* Screenshot Warning Modal */}
      <GlassModal
        isOpen={showScreenshotWarning}
        onClose={() => setShowScreenshotWarning(false)}
        type="warning"
        title=" Cảnh báo"
        message="Không được phép chụp màn hình trong quá trình làm bài kiểm tra!"
        confirmText="Đã hiểu"
      />

      {/* Tab Switch Warning Modal */}
      <GlassModal
        isOpen={showTabSwitchWarning}
        onClose={() => setShowTabSwitchWarning(false)}
        type="error"
        title=" Vi phạm phát hiện"
        message={`Bạn đã chuyển tab/cửa sổ! Đây là vi phạm lần ${violationCount}/3. ${violationCount >= 3 ? 'Bài làm sẽ tự động nộp.' : 'Nếu vi phạm 3 lần, bài làm sẽ tự động bị nộp.'}`}
        confirmText="Đã hiểu"
      />

      {/* Alt+F4 Warning Modal */}
      <GlassModal
        isOpen={showAltF4Warning}
        onClose={() => setShowAltF4Warning(false)}
        type="warning"
        title=" Không thể thoát"
        message="Vui lòng sử dụng nút 'Nộp bài' để hoàn thành bài kiểm tra. Tổ hợp phím Alt+F4 đã bị khóa."
        confirmText="Đã hiểu"
      />

      {/* Alt+Tab Warning Modal */}
      <GlassModal
        isOpen={showAltTabWarning}
        onClose={() => setShowAltTabWarning(false)}
        type="error"
        title=" Không được phép chuyển tab"
        message="Không được phép chuyển sang ứng dụng/tab khác trong quá trình làm bài kiểm tra. Vui lòng tập trung vào bài làm!"
        confirmText="Đã hiểu"
      />

      {/* Violation Counter Display (optional - for debugging) */}
      {process.env.NODE_ENV === 'development' && (
        <div className="fixed bottom-4 left-4 bg-black/70 text-white px-4 py-2 rounded-lg text-sm z-50">
          Vi phạm: {violationCount}/3
        </div>
      )}
    </>
  )
}
