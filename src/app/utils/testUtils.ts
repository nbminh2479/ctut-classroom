// Utility functions for anti-cheat protection

export const antiCheatUtils = {
  // Disable text selection
  disableTextSelection: () => {
    document.body.style.userSelect = 'none'
    document.body.style.webkitUserSelect = 'none'
    ;(document.body.style as any).mozUserSelect = 'none'
    ;(document.body.style as any).msUserSelect = 'none'
  },

  // Enable text selection
  enableTextSelection: () => {
    document.body.style.userSelect = 'auto'
    document.body.style.webkitUserSelect = 'auto'
    ;(document.body.style as any).mozUserSelect = 'auto'
    ;(document.body.style as any).msUserSelect = 'auto'
  },

  // Disable right click
  disableRightClick: () => {
    document.addEventListener('contextmenu', preventDefaultAction)
  },

  // Enable right click
  enableRightClick: () => {
    document.removeEventListener('contextmenu', preventDefaultAction)
  },

  // Disable drag
  disableDrag: () => {
    document.addEventListener('dragstart', preventDefaultAction)
  },

  // Enable drag
  enableDrag: () => {
    document.removeEventListener('dragstart', preventDefaultAction)
  },

  // Disable print screen
  disablePrintScreen: () => {
    document.addEventListener('keyup', handlePrintScreen)
    document.addEventListener('keydown', handlePrintScreen)
  },

  // Enable print screen
  enablePrintScreen: () => {
    document.removeEventListener('keyup', handlePrintScreen)
    document.removeEventListener('keydown', handlePrintScreen)
  },

  // Request fullscreen
  requestFullscreen: async (element: HTMLElement) => {
    try {
      if (element.requestFullscreen) {
        await element.requestFullscreen()
      } else if ((element as any).webkitRequestFullscreen) {
        await (element as any).webkitRequestFullscreen()
      } else if ((element as any).msRequestFullscreen) {
        await (element as any).msRequestFullscreen()
      }
      return true
    } catch (error) {
      console.error('Failed to enter fullscreen:', error)
      return false
    }
  },

  // Exit fullscreen
  exitFullscreen: async () => {
    try {
      if (document.exitFullscreen) {
        await document.exitFullscreen()
      } else if ((document as any).webkitExitFullscreen) {
        await (document as any).webkitExitFullscreen()
      } else if ((document as any).msExitFullscreen) {
        await (document as any).msExitFullscreen()
      }
      return true
    } catch (error) {
      console.error('Failed to exit fullscreen:', error)
      return false
    }
  },

  // Check if fullscreen
  isFullscreen: () => {
    return !!(
      document.fullscreenElement ||
      (document as any).webkitFullscreenElement ||
      (document as any).msFullscreenElement
    )
  },

  // Disable F12 and other dev tools shortcuts
  disableDevTools: () => {
    document.addEventListener('keydown', handleDevToolsShortcuts)
  },

  // Enable dev tools shortcuts
  enableDevTools: () => {
    document.removeEventListener('keydown', handleDevToolsShortcuts)
  },

  // Monitor tab visibility
  onVisibilityChange: (callback: (hidden: boolean) => void) => {
    const handleVisibilityChange = () => {
      callback(document.hidden)
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  },

  // Monitor window blur/focus
  onWindowBlur: (callback: () => void) => {
    window.addEventListener('blur', callback)
    return () => window.removeEventListener('blur', callback)
  },

  onWindowFocus: (callback: () => void) => {
    window.addEventListener('focus', callback)
    return () => window.removeEventListener('focus', callback)
  }
}

// Helper functions
const preventDefaultAction = (e: Event) => {
  e.preventDefault()
  return false
}

const handlePrintScreen = (e: KeyboardEvent) => {
  if (e.keyCode === 44 || e.key === 'PrintScreen') {
    e.preventDefault()
    return false
  }
}

const handleDevToolsShortcuts = (e: KeyboardEvent) => {
  // F12
  if (e.keyCode === 123) {
    e.preventDefault()
    return false
  }
  
  // Ctrl+Shift+I
  if (e.ctrlKey && e.shiftKey && e.keyCode === 73) {
    e.preventDefault()
    return false
  }
  
  // Ctrl+Shift+C
  if (e.ctrlKey && e.shiftKey && e.keyCode === 67) {
    e.preventDefault()
    return false
  }
  
  // Ctrl+Shift+J
  if (e.ctrlKey && e.shiftKey && e.keyCode === 74) {
    e.preventDefault()
    return false
  }
  
  // Ctrl+U
  if (e.ctrlKey && e.keyCode === 85) {
    e.preventDefault()
    return false
  }
  
  // Ctrl+S
  if (e.ctrlKey && e.keyCode === 83) {
    e.preventDefault()
    return false
  }
  
  // Ctrl+A
  if (e.ctrlKey && e.keyCode === 65) {
    e.preventDefault()
    return false
  }
  
  // Ctrl+P
  if (e.ctrlKey && e.keyCode === 80) {
    e.preventDefault()
    return false
  }
  
  // Ctrl+C
  if (e.ctrlKey && e.keyCode === 67) {
    e.preventDefault()
    return false
  }
  
  // Ctrl+V
  if (e.ctrlKey && e.keyCode === 86) {
    e.preventDefault()
    return false
  }
}

// Time formatting utilities
export const timeUtils = {
  formatTime: (seconds: number): string => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  },

  parseTimeToSeconds: (timeString: string): number => {
    const parts = timeString.split(':').map(Number)
    if (parts.length === 3) {
      return parts[0] * 3600 + parts[1] * 60 + parts[2]
    } else if (parts.length === 2) {
      return parts[0] * 60 + parts[1]
    }
    return 0
  },

  getTimeWarningClass: (timeLeft: number, totalTime: number): string => {
    const percentage = (timeLeft / totalTime) * 100
    if (percentage <= 10) return 'text-red-600 animate-pulse'
    if (percentage <= 25) return 'text-orange-600'
    return 'text-blue-600'
  }
}

// Test scoring utilities
export const scoringUtils = {
  calculateScore: (answers: any[], questions: any[]): { score: number, correct: number, total: number } => {
    let correct = 0
    const total = questions.length

    answers.forEach(answer => {
      const question = questions.find(q => q._id === answer.questionId)
      if (question) {
        // *** UPDATED: HỖ TRỢ 3 LOẠI CÂU HỎI (1A, 2A, FORM) ***
        const questionType = question.questionType || question.type || '1A' // Fallback to 1A
        
        if (questionType === '1A') {
          // Type 1A: Trắc nghiệm 1 đáp án đúng
          if (question.correctAnswer && answer.selectedAnswer) {
            const normalizedCorrect = String(question.correctAnswer).trim().toLowerCase()
            const normalizedSelected = String(answer.selectedAnswer).trim().toLowerCase()
            
            if (normalizedSelected === normalizedCorrect) {
              correct++
            }
          }
        } else if (questionType === '2A') {
          // Type 2A: Trắc nghiệm 2 đáp án đúng
          const correctAnswer1 = question.correctAnswer
          const correctAnswer2 = question.correctAnswer2
          const selectedAnswers = Array.isArray(answer.selectedAnswer) ? answer.selectedAnswer : [answer.selectedAnswer]
          
          if (correctAnswer1 && correctAnswer2 && selectedAnswers.length === 2) {
            const normalizedCorrect1 = String(correctAnswer1).trim().toLowerCase()
            const normalizedCorrect2 = String(correctAnswer2).trim().toLowerCase()
            const normalizedSelected1 = String(selectedAnswers[0]).trim().toLowerCase()
            const normalizedSelected2 = String(selectedAnswers[1]).trim().toLowerCase()
            
            // Kiểm tra cả 2 đáp án đúng (có thể theo thứ tự khác nhau)
            const isCorrect = (
              (normalizedSelected1 === normalizedCorrect1 && normalizedSelected2 === normalizedCorrect2) ||
              (normalizedSelected1 === normalizedCorrect2 && normalizedSelected2 === normalizedCorrect1)
            )
            
            if (isCorrect) {
              correct++
            }
          }
        } else if (questionType === 'Form') {
          // Type Form: Điền khuyết
          if (question.correctAnswer && answer.selectedAnswer) {
            const normalizedCorrect = String(question.correctAnswer).trim().toLowerCase()
            const normalizedSelected = String(answer.selectedAnswer).trim().toLowerCase()
            
            // Có thể thêm logic fuzzy matching hoặc keyword matching cho form
            if (normalizedSelected === normalizedCorrect) {
              correct++
            }
          }
        }
      }
    })

    const score = Math.round((correct / total) * 10 * 10) / 10
    return { score, correct, total }
  },

  getGrade: (score: number): { grade: string, color: string } => {
    if (score >= 9) return { grade: 'A', color: 'text-green-600' }
    if (score >= 8) return { grade: 'B', color: 'text-blue-600' }
    if (score >= 7) return { grade: 'C', color: 'text-yellow-600' }
    if (score >= 6) return { grade: 'D', color: 'text-orange-600' }
    return { grade: 'F', color: 'text-red-600' }
  },

  isPassing: (score: number, passingScore: number = 5): boolean => {
    return score >= passingScore
  }
}

// Local storage utilities for offline support
export const storageUtils = {
  saveTestProgress: (testId: string, data: any) => {
    try {
      localStorage.setItem(`test_progress_${testId}`, JSON.stringify({
        ...data,
        timestamp: Date.now()
      }))
    } catch (error) {
      console.error('Failed to save test progress:', error)
    }
  },

  getTestProgress: (testId: string) => {
    try {
      const data = localStorage.getItem(`test_progress_${testId}`)
      return data ? JSON.parse(data) : null
    } catch (error) {
      console.error('Failed to get test progress:', error)
      return null
    }
  },

  clearTestProgress: (testId: string) => {
    try {
      localStorage.removeItem(`test_progress_${testId}`)
    } catch (error) {
      console.error('Failed to clear test progress:', error)
    }
  }
}
