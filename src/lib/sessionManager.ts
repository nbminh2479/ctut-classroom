// Utility để replace localStorage với database backup
// src/lib/sessionManager.ts

export interface ShuffledQuestion {
  originalId: string // ID gốc từ question bank
  questionText: string
  questionType: '1A' | '2A' | 'Form'
  questionImage?: string
  shuffledAnswers: Array<{
    originalIndex: number // Vị trí gốc trong câu hỏi
    text: string
    image?: string
    isCorrect: boolean // Để kiểm tra đáp án đúng
  }>
  correctAnswerText: string | string[] // Text đáp án đúng sau shuffle
  questionOrder: number // Thứ tự câu hỏi trong bài thi (sau shuffle)
}

export interface TestSessionData {
  studentId: string
  testId: string
  sessionId: string
  
  // 🎯 Lưu toàn bộ câu hỏi đã shuffle để khôi phục y nguyên
  originalQuestionPool: any[] // Toàn bộ câu hỏi gốc từ question bank
  selectedQuestionIds: string[] // ID các câu được chọn random
  shuffledQuestions: ShuffledQuestion[] // Câu hỏi đã shuffle thứ tự + đáp án
  questionSeed: string // Seed để tái tạo random nếu cần
  answerShuffleSeed: string // Seed cho việc shuffle đáp án
  
  // Test metadata
  totalQuestionsInBank: number // Tổng số câu trong ngân hàng
  questionsPerTest: number // Số câu được chọn cho bài thi này
  
  currentQuestionIndex: number
  remainingTime: number
  startTime: string
  selectedAnswers: Record<number, any>
  violations: any[]
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED'
  deviceFingerprint?: string
}

class SessionManager {
  private static instance: SessionManager
  private saveInterval: NodeJS.Timeout | null = null
  private currentSession: TestSessionData | null = null

  static getInstance(): SessionManager {
    if (!SessionManager.instance) {
      SessionManager.instance = new SessionManager()
    }
    return SessionManager.instance
  }

  // 🎲 Utility: Seeded random generator để tái tạo shuffle
  private seededRandom(seed: string): () => number {
    let hash = 0
    for (let i = 0; i < seed.length; i++) {
      const char = seed.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32bit integer
    }
    
    return function() {
      hash = ((hash * 9301) + 49297) % 233280
      return hash / 233280
    }
  }

  // 🔀 Shuffle array với seed để có thể tái tạo
  private shuffleArray<T>(array: T[], seed: string): T[] {
    const shuffled = [...array]
    const random = this.seededRandom(seed)
    
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    
    return shuffled
  }

  // 🎯 Tạo bài thi với câu hỏi và đáp án đã shuffle
  generateShuffledTest(
    questionBank: any[], 
    questionsPerTest: number, 
    studentId: string, 
    testId: string
  ): {
    selectedQuestions: any[],
    shuffledQuestions: ShuffledQuestion[],
    questionSeed: string,
    answerShuffleSeed: string
  } {
    // Tạo seeds duy nhất cho mỗi student + test
    const questionSeed = `${studentId}_${testId}_questions_${Date.now()}`
    const answerShuffleSeed = `${studentId}_${testId}_answers_${Date.now()}`
    
    console.log(`🎲 Generating test with seeds:`, { questionSeed, answerShuffleSeed })
    
    // 1. Random chọn câu hỏi từ question bank
    const shuffledBank = this.shuffleArray(questionBank, questionSeed)
    const selectedQuestions = shuffledBank.slice(0, questionsPerTest)
    
    // 2. Shuffle thứ tự câu hỏi
    const shuffledQuestionOrder = this.shuffleArray(
      selectedQuestions.map((q, index) => ({ ...q, originalIndex: index })), 
      questionSeed + '_order'
    )
    
    // 3. Shuffle đáp án cho mỗi câu hỏi
    const shuffledQuestions: ShuffledQuestion[] = shuffledQuestionOrder.map((question, order) => {
      const answers = Array.isArray(question.answer) ? question.answer : [question.answer]
      const answersWithIndex: Array<{
        originalIndex: number;
        text: string;
        image?: string;
        isCorrect: boolean;
      }> = answers.map((ans: any, idx: number) => ({
        originalIndex: idx,
        text: typeof ans === 'string' ? ans : ans.text,
        image: typeof ans === 'object' ? ans.image : undefined,
        isCorrect: this.isCorrectAnswer(ans, question.correctAnswer)
      }))
      
      // Shuffle đáp án với seed riêng cho câu này
      const shuffledAnswers = this.shuffleArray(
        answersWithIndex, 
        answerShuffleSeed + '_q' + question.originalIndex
      )
      
      // Tìm text của đáp án đúng sau khi shuffle
      const correctAnswerText = shuffledAnswers
        .filter((ans) => ans.isCorrect)
        .map((ans) => ans.text)
      
      return {
        originalId: question.id || question._id || `q_${question.originalIndex}`,
        questionText: question.question || question.questionText,
        questionType: question.type || '1A',
        questionImage: question.image,
        shuffledAnswers,
        correctAnswerText: correctAnswerText.length === 1 ? correctAnswerText[0] : correctAnswerText,
        questionOrder: order
      }
    })
    
    console.log(`✅ Generated shuffled test:`)
    console.log(`   - Selected ${selectedQuestions.length}/${questionBank.length} questions`)
    console.log(`   - Shuffled question order`)
    console.log(`   - Shuffled answers for each question`)
    
    return {
      selectedQuestions,
      shuffledQuestions,
      questionSeed,
      answerShuffleSeed
    }
  }

  // 🔍 Check if answer is correct
  private isCorrectAnswer(answer: any, correctAnswer: any): boolean {
    const answerText = typeof answer === 'string' ? answer : answer.text
    
    if (Array.isArray(correctAnswer)) {
      return correctAnswer.includes(answerText)
    }
    
    return answerText === correctAnswer
  }

  // Khởi tạo session hoặc khôi phục từ database với shuffled questions
  async initializeSession(
    studentId: string, 
    testId: string, 
    questionBank?: any[], 
    questionsPerTest?: number
  ): Promise<TestSessionData | null> {
    try {
      // Kiểm tra có session backup không
      const response = await fetch(`/api/test-session?studentId=${studentId}&testId=${testId}`)
      const result = await response.json()

      if (result.success && result.hasBackup && result.session) {
        console.log('🔄 Restoring session from database with original shuffled questions')
        this.currentSession = result.session
        
        // Verify session có đầy đủ shuffled data
        if (result.session.shuffledQuestions && result.session.shuffledQuestions.length > 0) {
          console.log(`✅ Restored ${result.session.shuffledQuestions.length} shuffled questions`)
          console.log(`   - Question seed: ${result.session.questionSeed}`)
          console.log(`   - Answer seed: ${result.session.answerShuffleSeed}`)
          console.log(`   - Current question: ${result.session.currentQuestionIndex + 1}`)
          return result.session
        } else {
          console.warn('⚠️ Session found but missing shuffled questions data')
          return null
        }
      } else {
        console.log('📝 No backup found, will need fresh session with question bank')
        return null
      }
    } catch (error) {
      console.error('Failed to restore session:', error)
      return null
    }
  }

  // 🆕 Tạo session mới với shuffled questions
  createNewSession(
    studentId: string,
    testId: string,
    questionBank: any[],
    questionsPerTest: number
  ): TestSessionData {
    console.log(`🎲 Creating new session: ${questionsPerTest} questions from bank of ${questionBank.length}`)
    
    // Generate shuffled test
    const { selectedQuestions, shuffledQuestions, questionSeed, answerShuffleSeed } = 
      this.generateShuffledTest(questionBank, questionsPerTest, studentId, testId)
    
    const sessionData: TestSessionData = {
      studentId,
      testId,
      sessionId: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      
      // Lưu toàn bộ data để khôi phục y nguyên
      originalQuestionPool: questionBank,
      selectedQuestionIds: selectedQuestions.map(q => q.id || q._id || `q_${Date.now()}`),
      shuffledQuestions,
      questionSeed,
      answerShuffleSeed,
      
      // Test metadata
      totalQuestionsInBank: questionBank.length,
      questionsPerTest,
      
      // Session state
      currentQuestionIndex: 0,
      remainingTime: 1800, // Default 30 minutes
      startTime: new Date().toISOString(),
      selectedAnswers: {},
      violations: [],
      status: 'ACTIVE',
      deviceFingerprint: typeof navigator !== 'undefined' ? navigator.userAgent : 'server'
    }
    
    console.log(`✅ New session created with ${shuffledQuestions.length} questions`)
    this.currentSession = sessionData
    return sessionData
  }

  // Lưu session vào database
  async saveSession(sessionData: TestSessionData): Promise<boolean> {
    try {
      this.currentSession = sessionData

      const response = await fetch('/api/test-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...sessionData,
          lastActivity: new Date(),
          userAgent: navigator.userAgent
        })
      })

      const result = await response.json()
      return result.success
    } catch (error) {
      console.error('Failed to save session:', error)
      return false
    }
  }

  // Bắt đầu immediate save mode - lưu ngay khi có thay đổi
  startImmediateSave(sessionData: TestSessionData) {
    // Save initial session
    this.saveSession(sessionData)
    console.log('⚡ Immediate save mode activated - data will be saved on every change')
  }

  // Cập nhật session data và lưu ngay lập tức
  async updateSessionImmediate(updates: Partial<TestSessionData>): Promise<boolean> {
    if (this.currentSession) {
      // Update local session
      this.currentSession = { ...this.currentSession, ...updates }
      
      // Save immediately to database
      console.log('⚡ Immediate save triggered by user action:', Object.keys(updates))
      return await this.saveSession(this.currentSession)
    }
    return false
  }

  // 🕐 Sync thời gian với server - tính toán chính xác remainingTime
  async syncTimeWithServer(): Promise<{success: boolean, remainingTime?: number, expired?: boolean, autoSubmitted?: boolean}> {
    if (!this.currentSession) {
      return { success: false }
    }

    try {
      const response = await fetch('/api/test-session/calculate-remaining-time', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: this.currentSession.studentId,
          testId: this.currentSession.testId
        })
      })

      const result = await response.json()
      
      if (result.success) {
        if (result.status === 'TIME_EXPIRED') {
          console.log('⏰ Time expired - session auto-submitted by server')
          this.currentSession = null // Clear local session
          return { 
            success: true, 
            remainingTime: 0, 
            expired: true, 
            autoSubmitted: result.autoSubmitted 
          }
        } else {
          // Update local session với remainingTime từ server
          this.currentSession.remainingTime = result.remainingTime
          console.log(`🔄 Time synced with server: ${result.remainingTime}s remaining`)
          return { 
            success: true, 
            remainingTime: result.remainingTime, 
            expired: false 
          }
        }
      } else {
        console.error('Failed to sync time with server:', result.error)
        return { success: false }
      }
    } catch (error) {
      console.error('Time sync error:', error)
      return { success: false }
    }
  }

  // 🔄 Tính toán remainingTime client-side (fallback khi không có server)
  calculateClientSideRemainingTime(): number {
    if (!this.currentSession) return 0

    const now = new Date()
    const startTime = new Date(this.currentSession.startTime)
    const elapsedTime = Math.floor((now.getTime() - startTime.getTime()) / 1000)
    
    // Giả sử duration ban đầu (fallback)
    const originalDuration = this.currentSession.remainingTime + elapsedTime
    const remainingTime = Math.max(0, originalDuration - elapsedTime)
    
    return remainingTime
  }

  // 🎯 Get thời gian còn lại chính xác (ưu tiên server, fallback client)
  async getRemainingTime(): Promise<number> {
    // Try server-side calculation first
    const serverSync = await this.syncTimeWithServer()
    if (serverSync.success && typeof serverSync.remainingTime === 'number') {
      return serverSync.remainingTime
    }

    // Fallback to client-side calculation
    return this.calculateClientSideRemainingTime()
  }

  // Cleanup session sau khi hoàn thành
  async cleanupSession(studentId: string, testId: string): Promise<boolean> {
    try {
      const response = await fetch(`/api/test-session?studentId=${studentId}&testId=${testId}`, {
        method: 'DELETE'
      })

      const result = await response.json()
      this.currentSession = null
      
      console.log('🗑️ Session cleaned up')
      return result.success
    } catch (error) {
      console.error('Failed to cleanup session:', error)
      return false
    }
  }

  // 🗑️ Xóa session ngay lập tức khi submit
  async cleanupOnSubmit(studentId: string, testId: string, reason: string = 'MANUAL_SUBMIT'): Promise<boolean> {
    try {
      const response = await fetch('/api/test-session/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          testId,
          reason,
          timestamp: new Date().toISOString()
        })
      })

      const result = await response.json()
      this.currentSession = null
      
      console.log(`🗑️ Session cleaned up immediately - Reason: ${reason}`)
      return result.success
    } catch (error) {
      console.error('Failed to cleanup session on submit:', error)
      return false
    }
  }

  // ⏰ Xóa session khi hết giờ
  async cleanupOnTimeExpired(studentId: string, testId: string): Promise<boolean> {
    return await this.cleanupOnSubmit(studentId, testId, 'TIME_EXPIRED')
  }

  // 🚫 Xóa session khi hết hạn vào làm
  async cleanupOnAccessExpired(studentId: string, testId: string): Promise<boolean> {
    return await this.cleanupOnSubmit(studentId, testId, 'ACCESS_EXPIRED')
  }

  // 🔄 Auto cleanup khi session không hợp lệ
  async cleanupOnInvalidSession(studentId: string, testId: string): Promise<boolean> {
    return await this.cleanupOnSubmit(studentId, testId, 'INVALID_SESSION')
  }

  // 🎯 Auto-submit khi hết giờ hoặc hết hạn access
  async autoSubmitExpiredSession(studentId: string, testId: string, reason: 'TIME_EXPIRED' | 'ACCESS_EXPIRED'): Promise<{success: boolean, scoring?: any}> {
    try {
      const response = await fetch('/api/auto-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          testId,
          reason
        })
      })

      const result = await response.json()
      
      if (result.success) {
        console.log(`🤖 Auto-submitted session: ${reason}`)
        console.log(`   - Score: ${result.scoring?.score || 0}/10`)
        console.log(`   - Answered: ${result.scoring?.answered || 0}/${result.scoring?.total || 0}`)
        this.currentSession = null // Clear local session
      }
      
      return result
    } catch (error) {
      console.error('Failed to auto-submit session:', error)
      return { success: false }
    }
  }

  // ⏰ Kiểm tra và auto-submit nếu hết giờ hoặc hết deadline
  async checkAndAutoSubmitIfExpired(): Promise<{submitted: boolean, reason?: string, scoring?: any}> {
    if (!this.currentSession) {
      return { submitted: false }
    }

    const { studentId, testId, remainingTime } = this.currentSession

    // Auto-submit nếu hết giờ làm bài
    if (remainingTime <= 0) {
      const result = await this.autoSubmitExpiredSession(studentId, testId, 'TIME_EXPIRED')
      return { 
        submitted: result.success, 
        reason: 'TIME_EXPIRED',
        scoring: result.scoring 
      }
    }

    // Kiểm tra deadline của bài thi thông qua API
    try {
      const checkResponse = await fetch(`/api/auto-submit?studentId=${studentId}&testId=${testId}`)
      const checkResult = await checkResponse.json()
      
      if (checkResult.candidatesFound > 0) {
        const candidate = checkResult.candidates[0]
        const result = await this.autoSubmitExpiredSession(studentId, testId, candidate.reason)
        return { 
          submitted: result.success, 
          reason: candidate.reason,
          scoring: result.scoring 
        }
      }
    } catch (error) {
      console.error('Error checking test deadline:', error)
    }

    return { submitted: false }
  }

  // Emergency save khi user sắp thoát
  async emergencySave() {
    if (this.currentSession) {
      console.log('🚨 Emergency saving session...')
      await this.saveSession(this.currentSession)
    }
  }

  getCurrentSession(): TestSessionData | null {
    return this.currentSession
  }
}

export default SessionManager

// Hook để sử dụng trong React components
export const useSessionManager = () => {
  return SessionManager.getInstance()
}
