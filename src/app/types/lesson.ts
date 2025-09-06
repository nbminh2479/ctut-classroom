// Types for Lesson and Material System with AI Integration
export interface Lesson {
  _id: string
  classroomId: string
  title: string
  description: string
  content: string // Lesson content/instructions
  order: number // Order within the classroom
  isPublished: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
  materials: LessonMaterial[]
  aiKnowledgeBase?: AIKnowledgeBase[]
}

export interface LessonMaterial {
  _id: string
  lessonId: string
  classroomId: string
  title: string
  description: string
  fileName: string
  originalFileName: string
  fileSize: number
  fileType: string // PDF, DOCX, JPG, PNG
  filePath: string // Storage path
  extractedText: string // OCR + text extraction result
  chunks: TextChunk[] // RAG chunks
  uploadedBy: string
  uploadedAt: string
  isProcessed: boolean
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed'
  processingError?: string
  metadata: MaterialMetadata
}

export interface TextChunk {
  _id: string
  materialId: string
  chunkIndex: number
  content: string
  tokenCount: number
  embedding?: number[] // Vector embedding
  metadata: ChunkMetadata
}

export interface ChunkMetadata {
  pageNumber?: number
  startPosition: number
  endPosition: number
  source: 'text' | 'ocr'
  confidence?: number // OCR confidence if applicable
}

export interface MaterialMetadata {
  totalPages?: number
  hasImages: boolean
  imageCount: number
  ocrPages: number[] // Pages that needed OCR
  extractionMethod: 'text' | 'ocr' | 'mixed'
  language: string
  processingTime: number // in seconds
}

export interface AIKnowledgeBase {
  _id: string
  classroomId: string
  lessonId: string
  materials: string[] // Array of material IDs
  summary: string
  keyTopics: string[]
  concepts: ConceptMapping[]
  lastUpdated: string
}

export interface ConceptMapping {
  concept: string
  relatedMaterials: string[]
  keyPhrases: string[]
  importance: number
}

// Chat and AI Response Types
export interface ChatMessage {
  _id: string
  classroomId: string
  lessonId?: string
  senderId: string
  senderName: string
  senderRole: 'student' | 'teacher' | 'ai'
  message: string
  timestamp: string
  isAIResponse: boolean
  aiMetadata?: AIResponseMetadata
  attachments?: string[]
  replyTo?: string
}

export interface AIResponseMetadata {
  query: string
  sources: SourceReference[]
  confidence: number
  processingTime: number
  suggestedQuestions: string[]
  contextUsed: ContextChunk[]
}

export interface SourceReference {
  materialId: string
  materialTitle: string
  chunkId: string
  excerpt: string
  relevanceScore: number
  pageNumber?: number
}

export interface ContextChunk {
  chunkId: string
  content: string
  relevanceScore: number
}

// API Request/Response Types
export interface UploadMaterialRequest {
  lessonId: string
  classroomId: string
  title: string
  description?: string
  file: File
}

export interface ProcessMaterialRequest {
  materialId: string
  forceReprocess?: boolean
}

export interface AIQueryRequest {
  classroomId: string
  lessonId?: string
  query: string
  context?: 'lesson' | 'classroom' | 'all'
  includeHistory?: boolean
}

export interface AIQueryResponse {
  message: string
  sources: SourceReference[]
  confidence: number
  suggestedQuestions: string[]
  processingTime: number
  error?: string
}

// Processing Status Types
export interface ProcessingJob {
  _id: string
  materialId: string
  type: 'extract_text' | 'ocr' | 'chunk_text' | 'generate_embeddings'
  status: 'pending' | 'running' | 'completed' | 'failed'
  progress: number
  startedAt?: string
  completedAt?: string
  error?: string
  metadata?: any
}

// Search and Filter Types
export interface MaterialSearchFilter {
  classroomId: string
  lessonId?: string
  fileType?: string[]
  dateRange?: {
    from: string
    to: string
  }
  searchText?: string
  onlyProcessed?: boolean
}

export interface SearchResult {
  materials: LessonMaterial[]
  total: number
  page: number
  limit: number
}