import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { findSimilarChunks } from '@/lib/ragProcessor'

// Vercel Serverless Function timeout configuration (max 60s for Hobby Tier)
export const maxDuration = 60


// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY || '')

// Define structured response schema for chatbot response
const chatbotResponseSchema = {
  type: "object",
  properties: {
    answer: {
      type: "string",
      description: "Nội dung câu trả lời chi tiết cho học sinh dựa trên tài liệu bài học (RAG) hoặc kiến thức chung."
    },
    suggestedQuestions: {
      type: "array",
      items: {
        type: "string",
        description: "Câu hỏi gợi ý tiếp theo giúp học sinh tư duy sâu hoặc khám phá thêm về chủ đề bài học."
      },
      description: "Mảng gồm đúng 3 câu hỏi gợi ý tiếp theo liên quan đến chủ đề bài học."
    }
  },
  required: ["answer", "suggestedQuestions"]
}

// Helper to generate content using fallback models if the primary model fails or times out
async function generateContentWithFallback(
  prompt: string,
  fallbackModels: string[] = ['gemini-2.5-flash', 'gemini-3.5-flash'],
  responseSchema?: any
): Promise<{ answer: string; suggestedQuestions: string[] }> {
  let lastError: any = null
  const timeoutMs = 25000 // 25 seconds per attempt to accommodate cold starts and complex schema generation

  for (const modelName of fallbackModels) {
    try {
      console.log(`[AI] Attempting to generate content using model: ${modelName}`)
      
      const generationConfig: any = {}
      if (responseSchema) {
        generationConfig.responseMimeType = 'application/json'
        generationConfig.responseSchema = responseSchema
      }

      const model = genAI.getGenerativeModel({ model: modelName, generationConfig })
      
      // Wrap model.generateContent with timeout
      const responsePromise = model.generateContent(prompt)
      const result: any = await Promise.race([
        responsePromise,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`TIMEOUT: Model ${modelName} did not respond within ${timeoutMs / 1000}s`)), timeoutMs)
        )
      ])

      const rawText = result.response.text() || ''
      
      if (responseSchema) {
        try {
          const parsed = JSON.parse(rawText.trim())
          if (parsed && typeof parsed === 'object') {
            const answer = parsed.answer || ''
            let suggestedQuestions = parsed.suggestedQuestions || []
            if (!Array.isArray(suggestedQuestions)) {
              suggestedQuestions = []
            }
            return { answer, suggestedQuestions }
          }
        } catch (jsonErr) {
          console.warn(`[AI] Model ${modelName} returned invalid JSON structure:`, rawText.substring(0, 100), jsonErr)
          throw new Error(`Invalid JSON format from model ${modelName}`)
        }
      } else {
        return {
          answer: rawText,
          suggestedQuestions: []
        }
      }
    } catch (err: any) {
      console.warn(`[AI] Model ${modelName} failed or timed out. Error: ${err.message || err}`)
      lastError = err
    }
  }

  throw lastError || new Error('All models failed to generate content')
}

// Simple in-memory rate limiter and concurrency lock per student
const activeRequests = new Set<string>() // Tracks senderId currently processing

// Function to enhance query understanding by fixing common Vietnamese spelling mistakes
function enhanceQueryUnderstanding(query: string): string {
  // Common Vietnamese spelling corrections
  const corrections: { [key: string]: string } = {
    // Common typos
    'tôi muôn': 'tôi muốn',
    'muôn': 'muốn',
    'minh': 'mình',
    'thì': 'thì',
    'di': 'đi',
    'den': 'đến',
    'ma': 'mà',
    'nhu': 'như',
    'nhung': 'nhưng',
    'cung': 'cũng',
    'dc': 'được',
    'k': 'không',
    'ko': 'không',
    'mìn': 'mình',
    'j': 'gì',
    'zì': 'gì',
    'zay': 'vậy',
    'zá': 'vậy',
    'hok': 'không',
    'hem': 'không',
    'ơi': 'ời',
    // Subject specific terms
    'toan': 'toán',
    'van': 'văn',
    'su': 'sử',
    'dia': 'địa',
    'sinh': 'sinh',
    'ly': 'lý',
    'hoa': 'hóa',
    // Common context words
    'bai hoc': 'bài học',
    'giai thich': 'giải thích',
    'cau hoi': 'câu hỏi',
    'tai lieu': 'tài liệu',
    'hieu': 'hiểu',
    'biet': 'biết',
    'hoc': 'học'
  }

  let enhancedQuery = query.toLowerCase()

  // Apply corrections
  for (const [wrong, correct] of Object.entries(corrections)) {
    const regex = new RegExp(`\\b${wrong}\\b`, 'gi')
    enhancedQuery = enhancedQuery.replace(regex, correct)
  }

  return enhancedQuery
}

export async function POST(request: NextRequest) {
  let lockSenderId: string | null = null
  try {
    const body = await request.json()
    const {
      classroomId,
      lessonId,
      query,
      context = 'lesson',
      senderId,
      senderName
    } = body

    if (!classroomId || !query || !senderId) {
      return NextResponse.json(
        { message: 'Classroom ID, query, and sender ID are required' },
        { status: 400 }
      )
    }

    // Rate limiting & Concurrency check
    if (activeRequests.has(senderId)) {
      return NextResponse.json(
        { message: '⏱️ Câu hỏi trước của bạn đang được xử lý. Vui lòng đợi một chút.' },
        { status: 429 }
      )
    }

    // Acquire lock
    lockSenderId = senderId
    activeRequests.add(senderId)

    try {
      // Enhance query understanding to handle spelling mistakes
      const enhancedQuery = enhanceQueryUnderstanding(query)
      const displayQuery = query // Keep original for display

      const startTime = Date.now()
    const db = await connectDB()

    // ============================================================
    // RAG (Retrieval-Augmented Generation) — Vector Search
    // ============================================================

    // Step 1: Get materialIds for this lesson/classroom
    const materialsCollection = db.collection('lesson_materials')
    const materialFilter: any = { classroomId, isProcessed: true }
    if (context === 'lesson' && lessonId) {
      materialFilter.lessonId = lessonId
    }

    const materials = await materialsCollection
      .find(materialFilter, { projection: { _id: 1, title: 1, fileName: 1 } })
      .toArray()

    if (materials.length === 0) {
      // No materials available — use general knowledge
      const noMaterialPrompt = `
Bạn là trợ lý AI hỗ trợ học tập. Hiện tại chưa có tài liệu bài học nào được tải lên lớp học.

KHÁC BIỆT CỦA BẠN & CÁC NGUYÊN TẮC BẮT BUỘC:

1. KIỂM TRA TÍNH PHÙ HỢP & AN TOÀN (LẠC ĐỀ & XÚC PHẠM):
   - Nếu câu hỏi của học sinh chứa các từ ngữ thô tục, xúc phạm hoặc công kích, hãy từ chối trả lời một cách lịch sự nhưng nghiêm túc. Ví dụ: "Xin lỗi, tôi không thể trả lời những câu hỏi sử dụng ngôn ngữ thiếu phù hợp."
   - Nếu câu hỏi hoàn toàn lạc đề, không liên quan đến học tập/khoa học hoặc môn học (ví dụ: công thức nấu ăn, đời sống cá nhân, game, giải trí, tán gẫu...), hãy từ chối trả lời và hướng dẫn học sinh quay lại chủ đề bài học. Ví dụ: "Xin lỗi, tôi là trợ lý học tập và chỉ có thể hỗ trợ các câu hỏi liên quan đến nội dung học tập của lớp học."

2. NỘI DUNG NGOÀI BÀI HỌC:
   - Do chưa có tài liệu nào được tải lên lớp học, mọi câu trả lời về mặt học tập của bạn đều dựa trên kiến thức chung.
   - Bạn **BẮT BUỘC phải đặt ghi chú ở NGAY ĐẦU câu trả lời**: "*(Chú ý: Đây là nội dung ngoài bài học được bổ sung thêm)*" để học sinh biết rõ.

Câu hỏi của học sinh:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Hiểu là: "${enhancedQuery}")` : ''}

Hãy trả lời dưới định dạng JSON với cấu trúc:
{
  "answer": "Nội dung câu trả lời hữu ích tuân thủ tất cả các nguyên tắc trên. BỎ QUA CÁC CÂU CHÀO HỎI. Đi thẳng vào vấn đề. Giọng văn thân thiện. Độ dài khoảng 100-200 từ. Hãy nhắc giáo viên tải tài liệu học tập lên lớp.",
  "suggestedQuestions": ["câu gợi ý 1", "câu gợi ý 2", "câu gợi ý 3"]
}
`
      const { answer: aiMessage, suggestedQuestions } = await generateContentWithFallback(
        noMaterialPrompt,
        ['gemini-2.5-flash', 'gemini-3.5-flash'],
        chatbotResponseSchema
      )

      return NextResponse.json({
        message: aiMessage,
        sources: [],
        confidence: 0.6,
        suggestedQuestions,
        processingTime: Date.now() - startTime,
        note: 'Câu trả lời dựa trên kiến thức chung do chưa có tài liệu bài học'
      })
    }

    // Step 2: RAG — Vector Search for relevant chunks
    const materialIds = materials.map((m: any) => m._id.toString())
    console.log(`[RAG] Searching ${materialIds.length} materials for query: "${enhancedQuery.substring(0, 50)}..."`)

    const { chunks: relevantChunks } = await findSimilarChunks(enhancedQuery, materialIds, 5)

    // Step 3: Build context from retrieved chunks using standard similarity threshold (0.45)
    let context_text: string
    let confidence: number
    const MIN_SIMILARITY_THRESHOLD = 0.50

    const filteredChunks = relevantChunks.filter((chunk: any) => chunk.similarity >= MIN_SIMILARITY_THRESHOLD)

    if (filteredChunks.length > 0) {
      // Use RAG chunks as context
      context_text = filteredChunks
        .map((chunk: any, index: number) => {
          const materialTitle = chunk.materialTitle || 'Tài liệu'
          const similarity = (chunk.similarity * 100).toFixed(1)
          return `[Đoạn ${index + 1} — từ "${materialTitle}" (độ liên quan: ${similarity}%)]\n${chunk.content}`
        })
        .join('\n\n---\n\n')
      confidence = Math.min(0.95, filteredChunks[0].similarity + 0.1)
      console.log(`[RAG] Found ${filteredChunks.length} relevant chunks (threshold >= ${MIN_SIMILARITY_THRESHOLD}), top similarity: ${filteredChunks[0].similarity.toFixed(4)}`)
    } else {
      // No chunks found above threshold — fallback to general knowledge
      context_text = 'Không tìm thấy đoạn tài liệu nào thực sự liên quan trong bài học (tất cả đều dưới ngưỡng tương đồng 0.45). Hãy trả lời lịch sự và thân thiện dựa trên kiến thức chung, đồng thời lưu ý cho học sinh là thông tin này không nằm trong tài liệu bài học.'
      confidence = 0.6
      console.log(`[RAG] No chunks matched the similarity threshold >= ${MIN_SIMILARITY_THRESHOLD}, using general knowledge fallback`)
    }

    // Step 4: Generate AI response using Gemini with RAG context
    const prompt = `
Bạn là trợ lý AI hỗ trợ học tập, giúp học sinh hiểu bài và giải đáp thắc mắc.

KHÁC BIỆT CỦA BẠN & CÁC NGUYÊN TẮC BẮT BUỘC:

1. KIỂM TRA TÍNH PHÙ HỢP & AN TOÀN (LẠC ĐỀ & XÚC PHẠM):
   - Nếu câu hỏi của học sinh chứa các từ ngữ thô tục, xúc phạm hoặc công kích, hãy từ chối trả lời một cách lịch sự nhưng nghiêm túc. Ví dụ: "Xin lỗi, tôi không thể trả lời những câu hỏi sử dụng ngôn ngữ thiếu phù hợp."
   - Nếu câu hỏi hoàn toàn lạc đề, không liên quan đến học tập/khoa học hoặc môn học (ví dụ: công thức nấu ăn, đời sống cá nhân, game, giải trí, tán gẫu...), hãy từ chối trả lời và hướng dẫn học sinh quay lại chủ đề bài học. Ví dụ: "Xin lỗi, tôi là trợ lý học tập và chỉ có thể hỗ trợ các câu hỏi liên quan đến nội dung học tập của lớp học."

2. NỘI DUNG NGOÀI BÀI HỌC (NGOÀI TÀI LIỆU BÀI HỌC):
   - Nếu câu hỏi mang tính chất học tập/học thuật nhưng thông tin đó **không nằm trong các đoạn tài liệu bài học được cung cấp** (hoặc độ tương đồng RAG quá thấp), bạn CÓ THỂ trả lời dựa trên kiến thức chung của mình.
   - TUY NHIÊN, bạn **BẮT BUỘC phải đặt ghi chú ở NGAY ĐẦU câu trả lời**: "*(Chú ý: Đây là nội dung ngoài bài học được bổ sung thêm)*" để học sinh biết rõ thông tin này không thuộc tài liệu bài học gốc.

3. QUY TẮC SƯ PHẠM VỚI BÀI TẬP VÀ ĐỀ MỤC LIÊN QUAN ĐẾN BÀI TẬP:
   - Nếu câu hỏi của học sinh liên quan đến **bài tập, câu hỏi ôn tập, câu hỏi thảo luận, đề thi, bài thực hành** trong tài liệu (hoặc khi các đoạn tài liệu có chứa các đề mục như "Bài tập", "Câu hỏi ôn tập", "Exercise", "Assignment", "Homework"...):
   - **TUYỆT ĐỐI KHÔNG cung cấp đáp án trực tiếp** hoặc giải hộ bài tập cho học sinh.
   - Thay vào đó, bạn chỉ được phép: giải thích lý thuyết nền tảng liên quan, đưa ra gợi ý, chỉ ra hướng giải quyết từng bước (step-by-step guidance) hoặc đặt câu hỏi gợi mở để hướng dẫn học sinh tự suy nghĩ và giải bài tập.

Nguyên tắc trả lời chung:
- Ưu tiên thông tin từ các đoạn tài liệu bên dưới (RAG). Trích dẫn chính xác và nêu rõ nguồn tài liệu nào.
- Nếu tiếng Anh: dịch sang tiếng Việt, giữ thuật ngữ gốc trong ngoặc đơn, ví dụ: "Machine Learning (Học máy)".
- Viết lại công thức toán học/khoa học rõ ràng (sử dụng LaTeX $ hoặc $$), giải thích từng thành phần và đưa ví dụ.

Các đoạn tài liệu liên quan (tìm bằng vector search):
${context_text}

Câu hỏi của học sinh:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Hiểu là: "${enhancedQuery}")` : ''}

Định dạng câu trả lời:
Hãy trả lời dưới định dạng JSON với cấu trúc bắt buộc:
{
  "answer": "Nội dung câu trả lời tuân thủ tất cả các nguyên tắc trên. BỎ QUA CÁC CÂU CHÀO HỎI. Đi thẳng vào vấn đề. Giọng văn tự nhiên, thân thiện. Độ dài khoảng 100-300 từ. Kết thúc bằng một câu hỏi gợi mở để học sinh suy nghĩ thêm.",
  "suggestedQuestions": ["Câu hỏi gợi ý 1 liên quan", "Câu hỏi gợi ý 2 liên quan", "Câu hỏi gợi ý 3 liên quan"]
}
`

    const { answer: aiMessage, suggestedQuestions } = await generateContentWithFallback(
      prompt,
      ['gemini-2.5-flash', 'gemini-3.5-flash'],
      chatbotResponseSchema
    )

    // Create source references from filtered RAG chunks
    const sources = filteredChunks.map((chunk: any) => ({
      materialId: chunk.materialId,
      materialTitle: chunk.materialTitle || 'Tài liệu',
      excerpt: chunk.content.substring(0, 200) + '...',
      relevanceScore: chunk.similarity
    }))

    // Save chat messages to database
    const chatCollection = db.collection('chat_messages')

    const studentMessage = {
      classroomId,
      lessonId: lessonId || null,
      senderId,
      senderName: senderName || 'Student',
      senderRole: 'student',
      message: query,
      timestamp: new Date().toISOString(),
      createdAt: new Date(),
      isAIResponse: false
    }

    // Xử lý câu trả lời của AI
    const aiResponseDoc = {
      classroomId,
      lessonId: lessonId || null,
      senderId: 'ai-assistant',
      senderName: 'AI Assistant',
      senderRole: 'ai',
      originalSenderId: senderId, // Add this to track which user the AI is responding to
      message: aiMessage,
      timestamp: new Date().toISOString(),
      createdAt: new Date(),
      isAIResponse: true,
      aiMetadata: {
        originalQuery: query,
        enhancedQuery: enhancedQuery,
        sources,
        confidence,
        processingTime: Date.now() - startTime,
        suggestedQuestions,
        ragChunksUsed: filteredChunks.length
      }
    }

    await chatCollection.insertMany([studentMessage, aiResponseDoc])

    const processingTime = Date.now() - startTime

    return NextResponse.json({
      message: aiMessage,
      sources,
      confidence,
      suggestedQuestions,
      processingTime,
      enhancedQuery: enhancedQuery !== query ? enhancedQuery : undefined,
      ragChunksUsed: filteredChunks.length
    })

    } finally {
      if (lockSenderId) {
        activeRequests.delete(lockSenderId)
      }
    }
  } catch (error) {
    console.error('Error processing AI chat:', error)

    const errorMessage = error instanceof Error ? error.message : 'Unknown error'

    // Check for timeout (our custom timeout)
    if (errorMessage.includes('TIMEOUT')) {
      return NextResponse.json({
        message: '⏱️ Máy chủ AI phản hồi quá chậm (quá 15 giây). Có thể do quá tải. Vui lòng thử lại sau 1 phút.',
        sources: [],
        confidence: 0,
        suggestedQuestions: ['Thử gửi lại câu hỏi sau 1 phút'],
        processingTime: 0,
        error: 'TIMEOUT'
      }, { status: 504 })
    }

    // Check for rate limit (429)
    if (errorMessage.includes('429') || errorMessage.includes('Quota exceeded') || errorMessage.includes('Resource has been exhausted') || errorMessage.toLowerCase().includes('rate limit')) {
      return NextResponse.json({
        message: '⚠️ Đạt giới hạn gửi truy vấn đến chatbot. Vui lòng thử lại sau vài phút.',
        sources: [],
        confidence: 0,
        suggestedQuestions: [],
        processingTime: 0,
        error: 'RATE_LIMIT'
      }, { status: 429 })
    }

    // Check for server overloaded (503)
    if (errorMessage.includes('503') || errorMessage.includes('overloaded') || errorMessage.includes('high demand') || errorMessage.includes('Service Unavailable')) {
      return NextResponse.json({
        message: '🔄 Máy chủ AI đang quá tải do lượng truy cập lớn. Đây là tình trạng tạm thời, vui lòng thử lại sau 1-2 phút.',
        sources: [],
        confidence: 0,
        suggestedQuestions: ['Thử gửi lại câu hỏi sau 1 phút'],
        processingTime: 0,
        error: 'SERVER_OVERLOADED'
      }, { status: 503 })
    }

    // Check for authentication/API key errors
    if (errorMessage.includes('API key') || errorMessage.includes('401') || errorMessage.includes('403') || errorMessage.includes('PERMISSION_DENIED')) {
      return NextResponse.json({
        message: '🔑 Lỗi xác thực API AI. Vui lòng liên hệ quản trị viên để kiểm tra cấu hình hệ thống.',
        sources: [],
        confidence: 0,
        suggestedQuestions: [],
        processingTime: 0,
        error: 'AUTH_ERROR'
      }, { status: 500 })
    }

    // Check for model not found
    if (errorMessage.includes('404') || errorMessage.includes('not found') || errorMessage.includes('model')) {
      return NextResponse.json({
        message: '⚙️ Model AI hiện không khả dụng. Vui lòng liên hệ quản trị viên.',
        sources: [],
        confidence: 0,
        suggestedQuestions: [],
        processingTime: 0,
        error: 'MODEL_ERROR'
      }, { status: 500 })
    }

    // Check for network/timeout errors
    if (errorMessage.includes('ECONNREFUSED') || errorMessage.includes('ETIMEDOUT') || errorMessage.includes('timeout') || errorMessage.includes('network')) {
      return NextResponse.json({
        message: '🌐 Không thể kết nối đến máy chủ AI. Vui lòng kiểm tra kết nối mạng và thử lại.',
        sources: [],
        confidence: 0,
        suggestedQuestions: ['Thử gửi lại câu hỏi'],
        processingTime: 0,
        error: 'NETWORK_ERROR'
      }, { status: 500 })
    }

    // Generic fallback error
    return NextResponse.json({
      message: '❌ Xin lỗi, có lỗi xảy ra khi xử lý câu hỏi của bạn. Vui lòng thử lại sau.',
      sources: [],
      confidence: 0,
      suggestedQuestions: ['Vui lòng thử đặt câu hỏi khác', 'Kiểm tra kết nối mạng và thử lại'],
      processingTime: 0,
      error: errorMessage
    }, { status: 500 })
  }
}

// GET - Fetch chat history
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const classroomId = searchParams.get('classroomId')
    const lessonId = searchParams.get('lessonId')
    const userId = searchParams.get('userId')
    const limit = parseInt(searchParams.get('limit') || '50')

    if (!classroomId) {
      return NextResponse.json(
        { message: 'Classroom ID is required' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const chatCollection = db.collection('chat_messages')

    const filter: any = { classroomId }
    if (lessonId) {
      filter.lessonId = lessonId
    }
    // Only show messages from current user and AI responses to their questions
    if (userId) {
      filter.$or = [
        { senderId: userId },
        { senderRole: 'ai', originalSenderId: userId }
      ]
    }

    const messages = await chatCollection
      .find(filter)
      .sort({ timestamp: 1 })  // Sort ascending (oldest first)
      .limit(limit)
      .toArray()

    return NextResponse.json({
      messages: messages.map((msg: any) => ({
        ...msg,
        _id: msg._id.toString()
      }))
    })
  } catch (error) {
    console.error('Error fetching chat history:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
