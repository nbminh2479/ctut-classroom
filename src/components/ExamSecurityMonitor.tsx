'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import GlassModal from '@/app/components/common/GlassModal'

interface ExamSecurityMonitorProps {
  testId: string
  sessionId: string
  studentId: string
  isActive: boolean
  onViolation: (type: 'TAB_SWITCH' | 'SCREENSHOT' | 'BROWSER_CLOSE', count: number) => void
  onForceSubmit: () => void
}

export default function ExamSecurityMonitor({
  testId,
  sessionId,
  studentId,
  isActive,
  onViolation,
  onForceSubmit
}: ExamSecurityMonitorProps) {
  const [showScreenshotWarning, setShowScreenshotWarning] = useState(false)
  const [showTabSwitchWarning, setShowTabSwitchWarning] = useState(false)
  const [violationCount, setViolationCount] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const visibilityTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const lastVisibilityChangeRef = useRef<number>(0)

  // Load violation count from sessionStorage on mount
  useEffect(() => {
    const savedCount = sessionStorage.getItem(`violations_${sessionId}`)
    if (savedCount) {
      const count = parseInt(savedCount, 10)
      setViolationCount(count)
      console.log('🔄 Restored violation count:', count)
    }

    // Check current fullscreen state instead of forcing it
    const isCurrentlyFullscreen = !!document.fullscreenElement
    setIsFullscreen(isCurrentlyFullscreen)
    
    if (isCurrentlyFullscreen) {
      console.log('ℹ️ Already in fullscreen mode on mount')
      sessionStorage.setItem(`fullscreen_${sessionId}`, 'true')
    } else {
      // Request fullscreen if session expects it and we're active
      const savedFullscreen = sessionStorage.getItem(`fullscreen_${sessionId}`)
      if (savedFullscreen === 'true' && isActive) {
        console.log('🔄 Restoring fullscreen mode from session...')
        // Delay slightly to allow page to fully load
        setTimeout(() => {
          requestFullscreen()
        }, 300)
      }
    }
  }, [sessionId, isActive])

  // Save violation count to sessionStorage whenever it changes
  useEffect(() => {
    if (violationCount > 0) {
      sessionStorage.setItem(`violations_${sessionId}`, violationCount.toString())
      console.log('💾 Saved violation count:', violationCount)
    }
  }, [violationCount, sessionId])

  // Auto-submit when reaching 3 violations
  useEffect(() => {
    if (violationCount >= 3 && isActive) {
      console.log('🚨 Maximum violations reached - force submitting')
      onForceSubmit()
    }
  }, [violationCount, isActive, onForceSubmit])

  // Request fullscreen helper
  const requestFullscreen = useCallback(() => {
    // Skip if already in fullscreen
    if (document.fullscreenElement) {
      console.log('ℹ️ Already in fullscreen mode')
      setIsFullscreen(true)
      sessionStorage.setItem(`fullscreen_${sessionId}`, 'true')
      return
    }

    // Check if fullscreen is supported
    if (!document.documentElement.requestFullscreen) {
      console.warn('⚠️ Fullscreen API not supported')
      return
    }

    // Request fullscreen with proper error handling
    document.documentElement.requestFullscreen()
      .then(() => {
        setIsFullscreen(true)
        sessionStorage.setItem(`fullscreen_${sessionId}`, 'true')
        console.log('✅ Entered fullscreen mode')
      })
      .catch((err) => {
        // Handle permission errors gracefully
        if (err.name === 'NotAllowedError') {
          console.warn('⚠️ Fullscreen permission denied - User gesture required')
          // Don't show error to user, this is expected in some cases
        } else if (err.name === 'TypeError') {
          console.warn('⚠️ Fullscreen request failed - Element not available')
        } else {
          console.error('❌ Failed to enter fullscreen:', err.name, err.message)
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
          console.log('✅ Exited fullscreen mode')
        })
        .catch((err) => {
          console.log('Fullscreen exit error (safe to ignore):', err.message)
          // Still update state even if exit fails
          setIsFullscreen(false)
          sessionStorage.removeItem(`fullscreen_${sessionId}`)
        })
    }
  }, [sessionId])

  // Handle tab switch violation
  const handleTabSwitchViolation = useCallback(async () => {
    const newCount = violationCount + 1
    setViolationCount(newCount)
    setShowTabSwitchWarning(true)
    
    // Send violation to server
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
      console.log('📤 Tab switch violation reported:', newCount)
    } catch (error) {
      console.error('❌ Failed to report violation:', error)
    }

    onViolation('TAB_SWITCH', newCount)

    // Auto-close warning after 3 seconds
    setTimeout(() => {
      setShowTabSwitchWarning(false)
      // Re-enter fullscreen after warning
      requestFullscreen()
    }, 3000)
  }, [violationCount, sessionId, studentId, testId, onViolation, requestFullscreen])

  // 1. FULLSCREEN ENFORCEMENT
  useEffect(() => {
    if (!isActive) return

    // Enter fullscreen on mount with a small delay to ensure DOM is ready
    // and to allow user gesture detection
    const timeoutId = setTimeout(() => {
      // Only request if not already in fullscreen
      if (!document.fullscreenElement) {
        console.log('🎯 Attempting to enter fullscreen mode...')
        requestFullscreen()
      } else {
        console.log('ℹ️ Already in fullscreen, skipping request')
        setIsFullscreen(true)
      }
    }, 100)

    // Monitor fullscreen changes
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement
      setIsFullscreen(isCurrentlyFullscreen)
      
      if (!isCurrentlyFullscreen && isActive) {
        // User exited fullscreen - force back in
        console.log('⚠️ Fullscreen exited - forcing back')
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

  // 2. TAB SWITCH DETECTION
  useEffect(() => {
    if (!isActive) return

    const handleVisibilityChange = () => {
      const now = Date.now()
      const timeSinceLastChange = now - lastVisibilityChangeRef.current
      
      // Debounce rapid visibility changes (< 500ms)
      if (timeSinceLastChange < 500) {
        console.log('⏭️ Debounced visibility change (too fast)')
        return
      }

      lastVisibilityChangeRef.current = now

      if (document.hidden) {
        console.log('⚠️ Tab switched away or minimized')
        
        // Clear any existing timeout
        if (visibilityTimeoutRef.current) {
          clearTimeout(visibilityTimeoutRef.current)
        }

        // Set timeout to detect if user stays away for more than 1 second
        visibilityTimeoutRef.current = setTimeout(() => {
          console.log('🚨 User stayed away - recording violation')
          handleTabSwitchViolation()
        }, 1000)
      } else {
        console.log('✅ Tab returned to focus')
        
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
      console.log('⚠️ Window lost focus (Alt+Tab detected)')
      
      // Only count as violation if they stay away for more than 1 second
      if (visibilityTimeoutRef.current) {
        clearTimeout(visibilityTimeoutRef.current)
      }

      visibilityTimeoutRef.current = setTimeout(() => {
        if (document.hidden || !document.hasFocus()) {
          console.log('🚨 Window focus lost for >1s - recording violation')
          handleTabSwitchViolation()
        }
      }, 1000)
    }

    const handleFocus = () => {
      console.log('✅ Window regained focus')
      
      if (visibilityTimeoutRef.current) {
        clearTimeout(visibilityTimeoutRef.current)
        visibilityTimeoutRef.current = null
      }

      requestFullscreen()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
      
      if (visibilityTimeoutRef.current) {
        clearTimeout(visibilityTimeoutRef.current)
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
        setShowScreenshotWarning(true)
        
        // Auto-close warning after 3 seconds
        setTimeout(() => {
          setShowScreenshotWarning(false)
        }, 3000)
        
        return false
      }

      // Windows Snipping Tool shortcuts
      if ((e.key === 's' || e.key === 'S') && e.shiftKey && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        console.log('📸 Screenshot attempt detected (Win+Shift+S)')
        setShowScreenshotWarning(true)
        
        setTimeout(() => {
          setShowScreenshotWarning(false)
        }, 3000)
        
        return false
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault()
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
        console.log('🚫 F12 blocked')
        return false
      }

      // Block Ctrl+Shift+I (DevTools)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'I' || e.key === 'i')) {
        e.preventDefault()
        console.log('🚫 DevTools shortcut blocked')
        return false
      }

      // Block Ctrl+Shift+J (Console)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'J' || e.key === 'j')) {
        e.preventDefault()
        console.log('🚫 Console shortcut blocked')
        return false
      }

      // Block Ctrl+Shift+C (Inspect)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
        e.preventDefault()
        console.log('🚫 Inspect shortcut blocked')
        return false
      }

      // Block Ctrl+U (View Source)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'U' || e.key === 'u')) {
        e.preventDefault()
        console.log('🚫 View Source blocked')
        return false
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)

    // Block right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault()
      console.log('🚫 Right-click blocked')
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
      console.log('🚫 Copy blocked')
      return false
    }

    const handleCut = (e: ClipboardEvent) => {
      e.preventDefault()
      console.log('🚫 Cut blocked')
      return false
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      // Block Ctrl+C
      if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C')) {
        // Allow copy in input/textarea elements for WRITING questions
        const target = e.target as HTMLElement
        if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA' && !target.isContentEditable) {
          e.preventDefault()
          console.log('🚫 Ctrl+C blocked')
          return false
        }
      }

      // Block Ctrl+X
      if ((e.ctrlKey || e.metaKey) && (e.key === 'x' || e.key === 'X')) {
        const target = e.target as HTMLElement
        if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA' && !target.isContentEditable) {
          e.preventDefault()
          console.log('🚫 Ctrl+X blocked')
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

  // 6. DETECT BROWSER CLOSE (beforeunload)
  useEffect(() => {
    if (!isActive) return

    const handleBeforeUnload = async (e: BeforeUnloadEvent) => {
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
      
      console.log('⚠️ Browser close detected - violation recorded:', newCount)
      
      // Show browser's native confirmation dialog
      e.returnValue = 'Bạn có chắc muốn rời khỏi? Điều này sẽ bị tính là vi phạm.'
      return e.returnValue
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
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

  // Cleanup fullscreen on component unmount (when test ends)
  useEffect(() => {
    return () => {
      // Always exit fullscreen when component unmounts
      exitFullscreen()
      sessionStorage.removeItem(`fullscreen_${sessionId}`)
    }
  }, [sessionId, exitFullscreen])

  return (
    <>
      {/* Screenshot Warning Modal */}
      <GlassModal
        isOpen={showScreenshotWarning}
        onClose={() => setShowScreenshotWarning(false)}
        type="warning"
        title="⚠️ Cảnh báo"
        message="Không được phép chụp màn hình trong quá trình làm bài kiểm tra!"
        confirmText="Đã hiểu"
      />

      {/* Tab Switch Warning Modal */}
      <GlassModal
        isOpen={showTabSwitchWarning}
        onClose={() => setShowTabSwitchWarning(false)}
        type="error"
        title="🚨 Vi phạm phát hiện"
        message={`Bạn đã chuyển tab/cửa sổ! Đây là vi phạm lần ${violationCount}/3. ${violationCount >= 3 ? 'Bài làm sẽ tự động nộp.' : 'Nếu vi phạm 3 lần, bài làm sẽ tự động bị nộp.'}`}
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
