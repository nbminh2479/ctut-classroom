import { connectDB } from './mongodb'
import { ObjectId } from 'mongodb'

export interface ConversationMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  sources?: Array<{
    materialTitle: string
    excerpt: string
    relevanceScore: number
  }>
}

export interface ConversationSession {
  id: string
  classroomId: string
  userId: string
  userName: string
  lessonId?: string
  messages: ConversationMessage[]
  createdAt: string
  updatedAt: string
  isActive: boolean
}

export class ConversationMemory {
  private collectionName = 'conversation_sessions'
  private maxMessagesInContext = 10 // Keep last 10 messages in context
  private sessionTimeoutMinutes = 60 // Session expires after 1 hour

  async getOrCreateSession(
    classroomId: string, 
    userId: string, 
    userName: string,
    lessonId?: string
  ): Promise<ConversationSession> {
    try {
      const db = await connectDB()
      
      // Try to find an active recent session
      const recentSession = await db.collection(this.collectionName).findOne({
        classroomId,
        userId,
        isActive: true,
        updatedAt: {
          $gte: new Date(Date.now() - this.sessionTimeoutMinutes * 60 * 1000).toISOString()
        }
      }, { sort: { updatedAt: -1 } })

      if (recentSession) {
        return {
          id: recentSession._id.toString(),
          classroomId: recentSession.classroomId,
          userId: recentSession.userId,
          userName: recentSession.userName,
          lessonId: recentSession.lessonId,
          messages: recentSession.messages || [],
          createdAt: recentSession.createdAt,
          updatedAt: recentSession.updatedAt,
          isActive: recentSession.isActive
        }
      }

      // Create new session
      const sessionId = new ObjectId().toString()
      const newSession: ConversationSession = {
        id: sessionId,
        classroomId,
        userId,
        userName,
        lessonId,
        messages: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true
      }

      await db.collection(this.collectionName).insertOne({
        _id: new ObjectId(sessionId),
        ...newSession
      })

      return newSession
    } catch (error) {
      console.error('Error getting/creating conversation session:', error)
      throw error
    }
  }

  async addMessage(
    sessionId: string,
    message: Omit<ConversationMessage, 'id' | 'timestamp'>
  ): Promise<void> {
    try {
      const db = await connectDB()
      
      const messageWithId: ConversationMessage = {
        ...message,
        id: new ObjectId().toString(),
        timestamp: new Date().toISOString()
      }

      await db.collection(this.collectionName).updateOne(
        { _id: new ObjectId(sessionId) },
        {
          $push: { messages: messageWithId } as any,
          $set: { updatedAt: new Date().toISOString() }
        }
      )
    } catch (error) {
      console.error('Error adding message to conversation:', error)
      throw error
    }
  }

  async getConversationContext(sessionId: string): Promise<ConversationMessage[]> {
    try {
      const db = await connectDB()
      
      const session = await db.collection(this.collectionName).findOne({
        _id: new ObjectId(sessionId)
      })

      if (!session || !session.messages) {
        return []
      }

      // Return last N messages for context
      return session.messages.slice(-this.maxMessagesInContext)
    } catch (error) {
      console.error('Error getting conversation context:', error)
      return []
    }
  }

  async getFullConversationHistory(
    classroomId: string, 
    userId: string, 
    limit: number = 50
  ): Promise<ConversationMessage[]> {
    try {
      const db = await connectDB()
      
      const sessions = await db.collection(this.collectionName)
        .find({ classroomId, userId })
        .sort({ updatedAt: -1 })
        .toArray()

      const allMessages: ConversationMessage[] = []
      for (const session of sessions) {
        if (session.messages) {
          allMessages.push(...session.messages)
        }
        if (allMessages.length >= limit) break
      }

      return allMessages
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, limit)
    } catch (error) {
      console.error('Error getting conversation history:', error)
      return []
    }
  }

  async buildContextPrompt(
    sessionId: string,
    currentQuery: string,
    ragContext: string
  ): Promise<string> {
    const conversationHistory = await this.getConversationContext(sessionId)
    
    let contextPrompt = `Bạn là trợ lý AI thông minh cho lớp học. Hãy trả lời câu hỏi dựa trên tài liệu và ngữ cảnh cuộc hội thoại.

TÀI LIỆU LIÊN QUAN:
${ragContext}

`

    if (conversationHistory.length > 0) {
      contextPrompt += `LỊCH SỬ HỘI THOẠI GẦN ĐÂY:\n`
      
      conversationHistory.forEach((msg, index) => {
        const role = msg.role === 'user' ? 'Học sinh' : 'AI'
        contextPrompt += `${role}: ${msg.content}\n`
      })
      
      contextPrompt += `\n`
    }

    contextPrompt += `CÂU HỎI HIỆN TẠI: ${currentQuery}

Hãy trả lời một cách tự nhiên, tham khảo cả tài liệu và ngữ cảnh cuộc hội thoại trước đó. Nếu câu hỏi liên quan đến những gì đã thảo luận, hãy kết nối với nội dung đã nói.`

    return contextPrompt
  }

  async endSession(sessionId: string): Promise<void> {
    try {
      const db = await connectDB()
      
      await db.collection(this.collectionName).updateOne(
        { _id: new ObjectId(sessionId) },
        {
          $set: { 
            isActive: false,
            updatedAt: new Date().toISOString()
          }
        }
      )
    } catch (error) {
      console.error('Error ending conversation session:', error)
    }
  }
}

export const conversationMemory = new ConversationMemory()
