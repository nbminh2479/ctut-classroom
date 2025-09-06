// src/types.ts

// User & Auth Types
export type UserRole = 'teacher' | 'student'

export type User = {
  id: string
  username: string
  email: string
  password: string // hashed
  role: UserRole
  fullName: string
  avatar?: string
  createdAt: Date
  updatedAt: Date
}

export type AuthUser = {
  id: string
  username: string
  email: string
  role: UserRole
  fullName: string
  avatar?: string
}

// Question Types
export type Question = {
  id?: string
  question: string
  answer: string[]  // Tất cả các lựa chọn
  correctAnswer?: string  // Đáp án đúng (A, B, C, hoặc D)
  image?: string
  level?: 'understand' | 'apply' | 'analyze'
  subject?: string
  difficulty?: 'easy' | 'medium' | 'hard'
}

export type QuestionSet = {
  id: string
  title: string
  description?: string
  subject: string
  owner: string
  ownerName: string
  questions: Question[]
  isPublic: boolean
  isLocked?: boolean // Add isLocked field
  isEdit: boolean
  isDownload: boolean
  createdAt: Date
  updatedAt: Date
  tags?: string[]
}

// Simple Test Config (no level distribution)
export type SimpleTestConfig = {
  id?: string
  title: string
  description?: string
  password?: string
  questionSetId?: string
  duration: number // minutes
  maxAttempts: number
  allowReview: boolean
  startDate?: Date
  endDate?: Date
  totalQuestions: number
  randomizeQuestions: boolean
  showResults: boolean
  passingScore?: number
  isPublic: boolean
  createdBy: string
  createdAt: Date
  updatedAt: Date
}

// Advanced Test Config (with level distribution)
export type TestConfig = {
  id?: string
  title: string
  description?: string
  password?: string
  questionSetId?: string
  duration: number // minutes
  maxAttempts: number
  allowReview: boolean
  startDate?: Date
  endDate?: Date
  totalQuestions: number
  questionDistribution?: {
    understand: number
    apply: number
    analyze: number
  }
  randomizeQuestions: boolean
  showResults: boolean
  passingScore?: number
  isPublic: boolean
  createdBy: string
  createdAt: Date
  updatedAt: Date
}

export type TestAttempt = {
  id: string
  testId: string
  studentId: string
  studentName: string
  answers: { questionId: string; selectedAnswer: string }[]
  score: number
  startTime: Date
  endTime?: Date
  status: 'in-progress' | 'completed' | 'time-up'
  attemptNumber: number
  isSubmitted: boolean
}

export type Teacher = {
  id: string
  name: string
  username: string
  password: string
  role: 'teacher'
  createdTests: string[]
  createdQuestionSets: string[]
}

export type Student = {
  id: string
  name: string
  username: string
  password: string
  role: 'student'
  completedTests: string[]
}
