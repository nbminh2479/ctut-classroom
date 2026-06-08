'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/authContext'
import { 
  Send, 
  Bot, 
  User, 
  Clock, 
  BookOpen, 
  MessageCircle,
  Lightbulb,
  AlertCircle,
  CheckCircle
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface ChatMessage {
  _id: string
  classroomId: string
  lessonId?: string
  senderId: string
  senderName: string
  senderRole: 'student' | 'teacher' | 'ai'
  message: string
  timestamp: string
  isAIResponse: boolean
  aiMetadata?: {
    query: string
    sources: Array<{
      materialId: string
      materialTitle: string
      excerpt: string
      relevanceScore: number
    }>
    confidence: number
    processingTime: number
    suggestedQuestions: string[]
  }
}

interface AIChatProps {
  classroomId: string
  lessonId?: string
  className?: string
}

export default function AIChat({ classroomId, lessonId, className = '' }: AIChatProps) {
  const { user } = useAuth()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const latestAiMessageRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    fetchChatHistory()
  }, [classroomId, lessonId])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Auto-resize input textarea height based on content
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
      const newHeight = Math.min(inputRef.current.scrollHeight, 150)
      inputRef.current.style.height = `${newHeight}px`
    }
  }, [inputMessage])

  const fetchChatHistory = async () => {
    try {
      const params = new URLSearchParams({ classroomId })
      if (lessonId) params.append('lessonId', lessonId)
      if (user?.id) params.append('userId', user.id)

      const response = await fetch(`/api/ai-chat?${params}`)
      if (response.ok) {
        const data = await response.json()
        const newMessages = data.messages || []
        
        // Merge with existing messages, avoiding duplicates
        setMessages(prevMessages => {
          const existingIds = new Set(prevMessages.map(m => m._id))
          const uniqueNewMessages = newMessages.filter((m: ChatMessage) => !existingIds.has(m._id))
          
          // Combine and sort by timestamp to ensure correct order
          const combined = [...prevMessages, ...uniqueNewMessages]
          return combined.sort((a, b) => 
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          )
        })
      }
    } catch (error) {
      console.error('Error fetching chat history:', error)
    } finally {
      setLoadingMessages(false)
    }
  }

  const scrollToBottom = () => {
    const lastMessage = messages[messages.length - 1]
    if (lastMessage && lastMessage.senderRole === 'ai' && latestAiMessageRef.current) {
      latestAiMessageRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const handleSendMessage = async (messageText?: string) => {
    const message = messageText || inputMessage.trim()
    if (!message || isLoading) return

    setInputMessage('')
    setIsLoading(true)

    // Add user message immediately
    const userMessage: ChatMessage = {
      _id: `temp-${Date.now()}`,
      classroomId,
      lessonId,
      senderId: user?.id || '',
      senderName: user?.username || user?.email || 'Bạn',
      senderRole: 'student',
      message,
      timestamp: new Date().toISOString(),
      isAIResponse: false
    }

    setMessages(prev => [...prev, userMessage])

    try {
      const response = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          classroomId,
          lessonId,
          query: message,
          context: lessonId ? 'lesson' : 'classroom',
          senderId: user?.id || '',
          senderName: user?.username || user?.email || 'Student'
        })
      })

      if (response.ok) {
        // SSE Streaming: Create an empty AI message first, then fill it progressively
        const aiMessageId = `ai-${Date.now()}`
        const initialAiMessage: ChatMessage = {
          _id: aiMessageId,
          classroomId,
          lessonId,
          senderId: 'ai-assistant',
          senderName: 'AI Assistant',
          senderRole: 'ai',
          message: '',
          timestamp: new Date().toISOString(),
          isAIResponse: true
        }

        setMessages(prev => prev.map(msg => 
          msg._id === userMessage._id ? { ...userMessage, _id: `user-${Date.now()}` } : msg
        ).concat(initialAiMessage).sort((a, b) => 
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        ))

        // Read the SSE stream
        const reader = response.body?.getReader()
        if (!reader) throw new Error('Response body is null')
        const decoder = new TextDecoder()

        let aiText = ''
        let buffer = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n\n')

          // Keep the last potentially incomplete chunk in buffer
          buffer = lines.pop() || ''

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6)
              if (dataStr === '[DONE]') continue

              try {
                const data = JSON.parse(dataStr)
                if (data.text) {
                  aiText += data.text
                  // Update UI with partial text in real-time
                  setMessages(prev => prev.map(msg =>
                    msg._id === aiMessageId ? { ...msg, message: aiText } : msg
                  ))
                }
                if (data.metadata) {
                  // Final metadata block — update sources, confidence, suggestedQuestions
                  setMessages(prev => prev.map(msg =>
                    msg._id === aiMessageId ? {
                      ...msg,
                      aiMetadata: {
                        query: message,
                        sources: data.metadata.sources || [],
                        confidence: data.metadata.confidence || 0,
                        processingTime: data.metadata.processingTime || 0,
                        suggestedQuestions: data.metadata.suggestedQuestions || []
                      }
                    } : msg
                  ))
                }
                if (data.error) {
                  setMessages(prev => prev.map(msg =>
                    msg._id === aiMessageId ? { ...msg, message: aiText || ('❌ Lỗi: ' + data.error) } : msg
                  ))
                }
              } catch (e) {
                // Ignore JSON parse errors for partial data
              }
            }
          }
        }
      } else {
        const error = await response.json()
        
        // Handle specific error types from API - display the message directly
        const displayMessage = error.message || 'Xin lỗi, có lỗi xảy ra khi xử lý câu hỏi của bạn.';

        // Show error message
        const errorMessage: ChatMessage = {
          _id: `error-${Date.now()}`,
          classroomId,
          lessonId,
          senderId: 'ai-assistant',
          senderName: 'AI Assistant',
          senderRole: 'ai',
          message: displayMessage,
          timestamp: new Date().toISOString(),
          isAIResponse: true
        }

        setMessages(prev => prev.map(msg => 
          msg._id === userMessage._id ? { ...userMessage, _id: `user-${Date.now()}` } : msg
        ).concat(errorMessage).sort((a, b) => 
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        ))
      }
    } catch (error) {
      console.error('Error sending message:', error)
      // Show error message
      const errorMessage: ChatMessage = {
        _id: `error-${Date.now()}`,
        classroomId,
        lessonId,
        senderId: 'ai-assistant',
        senderName: 'AI Assistant',
        senderRole: 'ai',
        message: 'Không thể kết nối đến server. Vui lòng thử lại sau.',
        timestamp: new Date().toISOString(),
        isAIResponse: true
      }

      setMessages(prev => prev.map(msg => 
        msg._id === userMessage._id ? { ...userMessage, _id: `user-${Date.now()}` } : msg
      ).concat(errorMessage).sort((a, b) => 
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      ))
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const handleSuggestedQuestion = (question: string) => {
    setInputMessage(question)
    inputRef.current?.focus()
  }

  if (loadingMessages) {
    return (
      <div className={`bg-white rounded-lg shadow-lg ${className}`}>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    )
  }

  return (
    <div className={`bg-white rounded-lg shadow-lg flex flex-col ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">AI Assistant</h3>
            <p className="text-sm text-gray-600">
              Hỏi tôi về nội dung bài học và tài liệu đã tải lên
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 max-h-96 min-h-96">
        {messages.length === 0 ? (
          <div className="text-center py-8">
            <MessageCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h4 className="text-lg font-medium text-gray-700 mb-2">Chào mừng bạn!</h4>
            <p className="text-gray-600 mb-4">
              Tôi là AI Assistant, sẵn sàng giúp bạn giải đáp thắc mắc về bài học.
            </p>
            <div className="grid grid-cols-1 gap-2 max-w-sm mx-auto">
              <button
                onClick={() => handleSendMessage('Bài học này nói về gì?')}
                className="text-left p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors text-sm"
              >
                💡 Bài học này nói về gì?
              </button>
              <button
                onClick={() => handleSendMessage('Có những khái niệm chính nào?')}
                className="text-left p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors text-sm"
              >
                📚 Có những khái niệm chính nào?
              </button>
              <button
                onClick={() => handleSendMessage('Giải thích chi tiết hơn về...')}
                className="text-left p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors text-sm"
              >
                🤔 Giải thích chi tiết hơn về...
              </button>
            </div>
          </div>
        ) : (
          <>
            {messages.map((message, index) => {
              const isLastMessage = index === messages.length - 1;
              return (
              <div 
                key={message._id || index} 
                ref={isLastMessage && message.senderRole === 'ai' ? latestAiMessageRef : null}
                className={`flex gap-3 ${
                  message.senderRole === 'ai' ? 'flex-row' : 'flex-row-reverse'
                }`}
              >
                {/* Avatar */}
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                  message.senderRole === 'ai' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-600 text-white'
                }`}>
                  {message.senderRole === 'ai' ? 
                    <Bot className="w-4 h-4" /> : 
                    <User className="w-4 h-4" />
                  }
                </div>

                {/* Message Content */}
                <div className={`flex-1 max-w-lg ${
                  message.senderRole === 'ai' ? 'text-left' : 'text-right'
                }`}>
                  <div className={`inline-block p-3 rounded-lg text-justify ${
                    message.senderRole === 'ai'
                      ? 'bg-gray-100 text-gray-900'
                      : 'bg-blue-600 text-white'
                  }`}>
                    <div className="text-sm leading-relaxed overflow-x-auto">
                      {message.senderRole === 'ai' ? (
                        <div className="prose prose-sm max-w-none prose-p:my-1 prose-headings:my-2 prose-ul:my-1 prose-ol:my-1">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {message.message}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <div className="whitespace-pre-wrap">{message.message}</div>
                      )}
                    </div>
                    
                    {/* AI Metadata */}
                    {message.isAIResponse && message.aiMetadata && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        {/* Confidence & Processing Time */}
                        <div className="flex items-center gap-4 text-xs text-gray-600 mb-2">
                          <div className="flex items-center gap-1">
                            {message.aiMetadata.confidence > 0.7 ? (
                              <CheckCircle className="w-3 h-3 text-green-500" />
                            ) : message.aiMetadata.confidence > 0.4 ? (
                              <AlertCircle className="w-3 h-3 text-yellow-500" />
                            ) : (
                              <AlertCircle className="w-3 h-3 text-red-500" />
                            )}
                          </div>
                         
                        </div>

                        {/* Sources */}
                        {message.aiMetadata.sources.length > 0 && (
                          <div className="mb-3">
                            <div className="text-xs font-medium text-gray-700 mb-1 flex items-center gap-1">
                              <BookOpen className="w-3 h-3" />
                              Nguồn tham khảo:
                            </div>
                            <div className="space-y-1">
                              {message.aiMetadata.sources.slice(0, 2).map((source, idx) => (
                                <div key={idx} className="text-xs bg-white rounded p-2 border">
                                  <div className="font-medium text-gray-800 mb-1">
                                    {source.materialTitle}
                                  </div>
                                  <div className="text-gray-600 line-clamp-2">
                                    {source.excerpt}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Suggested Questions */}
                        {message.aiMetadata.suggestedQuestions.length > 0 && (
                          <div>
                            <div className="text-xs font-medium text-gray-700 mb-2 flex items-center gap-1">
                              <Lightbulb className="w-3 h-3" />
                              Câu hỏi gợi ý:
                            </div>
                            <div className="space-y-1">
                              {message.aiMetadata.suggestedQuestions.map((question, idx) => (
                                <button
                                  key={idx}
                                  onClick={() => handleSuggestedQuestion(question)}
                                  className="block w-full text-left text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 p-2 rounded transition-colors"
                                >
                                  {question}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <div className={`text-xs text-gray-500 mt-1 ${
                    message.senderRole === 'ai' ? 'text-left' : 'text-right'
                  }`}>
                    {formatTime(message.timestamp)}
                  </div>
                </div>
              </div>
            )})}
            
            {isLoading && (
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div className="bg-gray-100 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                    <span className="text-sm text-gray-600">AI đang suy nghĩ...</span>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-200">
        <div className="flex gap-3">
          <textarea
            ref={inputRef}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Nhập câu hỏi của bạn..."
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            rows={1}
            style={{ minHeight: '38px' }}
            disabled={isLoading}
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={!inputMessage.trim() || isLoading}
            className="bg-blue-600 text-white h-[38px] w-[38px] flex items-center justify-center rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed self-end"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        <div className="mt-2 text-xs text-gray-500">
          💡 Mẹo: Hỏi về nội dung cụ thể trong tài liệu để được trả lời chính xác nhất
        </div>
      </div>
    </div>
  )
}
