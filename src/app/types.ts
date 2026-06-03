// src/types.ts

// User & Auth Types

export type UserRole = 'teacher' | 'student' | 'admin'


export type User = {
  id: string
  username: string
  email: string
  password: string // hashed
  role: UserRole
  fullName: string
  avatar?: string
  isActive?: boolean // Thêm thuộc tính isActive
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
export type QuestionType = '1A' | '2A' | 'Form' | 'Writing' | '1a' | '2a' | 'form' | 'writing'

export type Question = {
  id?: string
  _id?: string  // MongoDB ID
  question: string
  questionText?: string  // Alias for question
  type?: QuestionType  // Loại câu hỏi: 1A, 2A, Form
  questionType?: QuestionType  // Alias for type
  answer: string[]  // Tất cả các lựa chọn A, B, C, D (cho 1A, 2A)
  answer1?: string  // Database format
  answer2?: string  // Database format
  answer3?: string  // Database format
  answer4?: string  // Database format
  correctAnswer?: string | string[]  // Đáp án đúng - string cho Form, string[] cho 2A
  correctAnswer2?: string  // Đáp án đúng thứ 2 (cho type 2A)
  formAnswer?: string  // Đáp án mẫu cho Form type
  image?: string | File  // Hỗ trợ cả URL và File object
  imageMap?: Record<string, string>  // Map imageId -> imageURL/base64 for [IMG:uuid] format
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
  totalQuestions?: number // For list view performance
  isPublic: boolean
  isLocked?: boolean // Add isLocked field
  isEdit: boolean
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
  classroomId?: string | null
  assignedClassId?: string | null
  duration: number // minutes
  maxAttempts: number
  allowReview: boolean
  startDate?: Date
  endDate?: Date
  totalQuestions: number
  randomizeQuestions: boolean
  randomizeAnswers: boolean
  showResults: boolean
  passingScore?: number
  isPublic: boolean
  createdBy: string
  createdAt: Date
  updatedAt: Date
}

// Advanced Test Config (with level distribution)
export type TestConfig = {
  _id?: string
  id?: string
  title: string
  description?: string
  password?: string
  questionSetId?: string
  classroomId?: string | null
  assignedClassId?: string | null
  duration: number // minutes
  maxAttempts: number
  allowReview: boolean
  startDate?: Date | string
  endDate?: Date | string
  totalQuestions: number
  questionDistribution?: {
    understand: number
    apply: number
    analyze: number
  }
  randomizeQuestions: boolean
  randomizeAnswers: boolean
  showResults: boolean
  passingScore?: number
  isPublic: boolean
  createdBy: string
  createdAt: Date | string
  updatedAt: Date | string
  isHidden?: boolean
  hiddenAt?: Date | string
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
