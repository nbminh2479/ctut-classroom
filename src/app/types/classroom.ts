// Types for Online Classroom System
export interface Classroom {
  id: string
  name: string
  description: string
  teacherId: string
  teacherName: string
  subject: string
  grade: string
  classCode: string // Unique code for students to join
  classPassword: string // Password for students to join
  academicYear: string // Academic year for the classroom
  semester: string // Semester for the classroom
  coverImage?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  studentCount: number
  settings: ClassroomSettings
}

export interface ClassroomSettings {
  allowStudentChat: boolean
  allowFileUpload: boolean
  autoApproveJoin: boolean
  enableAIAssistant: boolean
  aiAssistantName: string
  enableLiveSession: boolean
}

export interface Student {
  id: string
  studentId: string
  studentName: string
  email: string
  joinedAt: string
  isActive: boolean
}

export interface LearningMaterial {
  id: string
  classroomId: string
  lessonId?: string // ID of the lesson this material belongs to
  title: string
  description: string
  type: 'document' | 'video' | 'audio' | 'image' | 'link'
  fileUrl?: string
  fileName?: string
  fileSize?: number
  fileType?: string // MIME type of the file
  fileBuffer?: boolean // Indicates if file buffer is available
  content?: string // Extracted text content for AI processing
  uploadedBy: string
  uploadedAt: string
  isProcessedByAI: boolean
  aiSummary?: string
  tags: string[]
  downloadCount: number
}

export interface AIKnowledgeBase {
  id: string
  classroomId: string
  materialId: string
  content: string
  summary: string
  keyPoints: string[]
  concepts: string[]
  processedAt: string
  isActive: boolean
}

export interface ChatMessage {
  id: string
  classroomId: string
  senderId: string
  senderName: string
  senderType: 'student' | 'teacher' | 'ai'
  message: string
  timestamp: string
  replyTo?: string
  attachments?: string[]
  isAIResponse: boolean
  sourceReferences?: {
    materialId: string
    materialTitle: string
    excerpt: string
  }[]
  metadata?: {
    sessionId?: string
    conversationLength?: number
    confidence?: number
    lessonId?: string
  }
}

export interface LiveSession {
  id: string
  classroomId: string
  title: string
  description: string
  scheduledAt: string
  startTime?: string
  endTime?: string
  duration: number // in minutes
  meetingType: 'google-meet' | 'jitsi' // Type of meeting platform
  meetLink: string // Google Meet link or Jitsi room name
  hostId: string
  status: 'scheduled' | 'live' | 'ended' | 'cancelled'
  attendees: SessionAttendee[]
  recording?: {
    isEnabled: boolean
    recordingUrl?: string
  }
  settings: {
    allowScreenShare: boolean
    allowChat: boolean
    maxParticipants: number
  }
}

export interface SessionAttendee {
  userId: string
  userName: string
  userType: 'student' | 'teacher'
  joinedAt?: string
  leftAt?: string
  duration?: number
}

export interface Assignment {
  id: string
  classroomId: string
  title: string
  description: string
  instructions: string
  dueDate: string
  maxScore: number
  attachments: string[]
  createdBy: string
  createdAt: string
  isPublished: boolean
  submissions: AssignmentSubmission[]
}

export interface AssignmentSubmission {
  id: string
  assignmentId: string
  studentId: string
  studentName: string
  submittedAt: string
  files: string[]
  comments: string
  score?: number
  feedback?: string
  gradedAt?: string
  gradedBy?: string
  status: 'submitted' | 'graded' | 'late' | 'missing'
}

export interface Announcement {
  id: string
  classroomId: string
  title: string
  content: string
  authorId: string
  authorName: string
  createdAt: string
  isPinned: boolean
  attachments: string[]
  readBy: string[] // Array of student IDs who have read
}

// API Response Types
export interface ClassroomResponse {
  classroom: Classroom
  students: Student[]
  materials: LearningMaterial[]
  recentAnnouncements: Announcement[]
  upcomingSessions: LiveSession[]
}

export interface AIResponse {
  message: string
  confidence: number
  sources: {
    materialId: string
    title: string
    excerpt: string
    relevanceScore: number
  }[]
  suggestedQuestions: string[]
}

// Form Types
export interface CreateClassroomForm {
  name: string
  description: string
  subject: string
  grade: string
  coverImage?: File
  settings: ClassroomSettings
}

export interface CreateLiveSessionForm {
  title: string
  description: string
  scheduledAt: string
  duration: number
  meetLink: string // Google Meet link
  allowScreenShare: boolean
  allowChat: boolean
  maxParticipants: number
}

export interface UploadMaterialForm {
  title: string
  description: string
  type: LearningMaterial['type']
  file?: File
  link?: string
  tags: string[]
  processWithAI: boolean
}
