import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { findSimilarChunks } from '@/lib/ragProcessor'

// Vercel Serverless Function timeout configuration (max 60s for Hobby Tier)
export const maxDuration = 60

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY || '')

// Simple in-memory rate limiter and concurrency lock per student
const activeRequests = new Set<string>() // Tracks senderId currently processing
const lastRequestTime = new Map<string, number>() // Tracks last request timestamp per user
const USER_COOLDOWN_MS = 3000 // 3 seconds cooldown between requests per user

// Function to enhance query understanding by fixing common Vietnamese spelling mistakes
function enhanceQueryUnderstanding(query: string): string {
  const corrections: { [key: string]: string } = {
    'tôi muôn': 'tôi muốn',
    'muôn': 'muốn',
    'minh': 'mình',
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
    'toan': 'toán',
    'van': 'văn',
    'su': 'sử',
    'dia': 'địa',
    'sinh': 'sinh',
    'ly': 'lý',
    'hoa': 'hóa',
    'bai hoc': 'bài học',
    'giai thich': 'giải thích',
    'cau hoi': 'câu hỏi',
    'tai lieu': 'tài liệu',
    'hieu': 'hiểu',
    'biet': 'biết',
    'hoc': 'học'
  }

  let enhancedQuery = query.toLowerCase()
  for (const [wrong, correct] of Object.entries(corrections)) {
    const regex = new RegExp(`\\b${wrong}\\b`, 'gi')
    enhancedQuery = enhancedQuery.replace(regex, correct)
  }
  return enhancedQuery
}

// Helper to parse 3 suggested questions from the end of markdown response
function parseSuggestedQuestions(text: string): string[] {
  const lines = text.split('\n')
  const questions: string[] = []
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim()
    if (line.startsWith('*') || line.startsWith('-') || /^\d+\./.test(line)) {
      const q = line.replace(/^[*-\d.]\s*/, '').trim()
      if (q && (q.endsWith('?') || q.length > 10)) {
        questions.unshift(q)
      }
    }
    if (questions.length >= 3) break
  }
  return questions.slice(0, 3)
}

async function buildRecentConversationContext(
  db: any,
  classroomId: string,
  lessonId: string | null,
  senderId: string
): Promise<string> {
  const filter: any = {
    classroomId,
    $or: [
      { senderId },
      { senderRole: 'ai', originalSenderId: senderId }
    ]
  }

  if (lessonId) {
    filter.lessonId = lessonId
  }

  const messages = await db.collection('chat_messages')
    .find(filter, { projection: { senderRole: 1, message: 1, timestamp: 1 } })
    .sort({ timestamp: -1 })
    .limit(8)
    .toArray()

  if (messages.length === 0) return ''

  return messages
    .reverse()
    .map((message: any) => {
      const role = message.senderRole === 'ai' ? 'AI' : 'Sinh viên'
      return `${role}: ${String(message.message || '').slice(0, 1200)}`
    })
    .join('\n')
}

// Helper to initiate streaming with fallback models + retry on 429
async function startStreamWithFallback(
  prompt: string,
  models: string[]
): Promise<{ resultStream: any; modelUsed: string }> {
  let lastError: any = null
  for (const modelName of models) {
    // Try each model up to 2 times (with backoff on 429)
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        console.log(`[AI Stream] Attempting model: ${modelName} (attempt ${attempt + 1})`)
        const model = genAI.getGenerativeModel({ model: modelName })
        const resultStream = await model.generateContentStream(prompt)
        return { resultStream, modelUsed: modelName }
      } catch (err: any) {
        const errMsg = err.message || ''
        const is429 = errMsg.includes('429') || errMsg.includes('Too Many Requests') || errMsg.includes('Quota exceeded') || errMsg.includes('Resource has been exhausted')

        if (is429 && attempt === 0) {
          // First 429 → wait 5 seconds then retry same model
          console.warn(`[AI Stream] Model ${modelName} hit 429, retrying in 5s...`)
          await new Promise(r => setTimeout(r, 5000))
          continue
        }

        console.warn(`[AI Stream] Model ${modelName} failed: ${errMsg.substring(0, 150)}`)
        lastError = err
        break // Move to next model
      }
    }
  }
  throw lastError || new Error('All models failed to start content stream')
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

    // Per-user cooldown check (3 seconds between requests)
    const lastTime = lastRequestTime.get(senderId)
    if (lastTime && Date.now() - lastTime < USER_COOLDOWN_MS) {
      const waitSec = Math.ceil((USER_COOLDOWN_MS - (Date.now() - lastTime)) / 1000)
      return NextResponse.json(
        { message: `⏱️ Vui lòng chờ ${waitSec} giây trước khi gửi câu hỏi tiếp theo.` },
        { status: 429 }
      )
    }
    lastRequestTime.set(senderId, Date.now())

    lockSenderId = senderId
    activeRequests.add(senderId)

    try {
      const enhancedQuery = enhanceQueryUnderstanding(query)
      const displayQuery = query
      const startTime = Date.now()
      const db = await connectDB()

      // Step 1: Get materialIds for this lesson/classroom
      const materialsCollection = db.collection('lesson_materials')
      const materialFilter: any = { classroomId, isProcessed: true }
      if (context === 'lesson' && lessonId) {
        materialFilter.lessonId = lessonId
      }

      const materials = await materialsCollection
        .find(materialFilter, { projection: { _id: 1, title: 1, fileName: 1 } })
        .toArray()

      const recentConversationContext = await buildRecentConversationContext(
        db,
        classroomId,
        lessonId || null,
        senderId
      )

      // Define our models fallback list: Primary (2.5-flash), Back-up (3.5-flash, 2.5-pro)
      const modelList = ['gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-2.5-pro']

      if (materials.length === 0) {
        // No materials available — use general knowledge
        const noMaterialPrompt = `
Bạn là trợ lý AI hỗ trợ học tập. Hiện tại chưa có tài liệu bài học nào được tải lên lớp học.

KHÁC BIỆT CỦA BẠN & CÁC NGUYÊN TẮC BẮT BUỘC:

1. KIỂM TRA TÍNH PHÙ HỢP & AN TOÀN (LẠC ĐỀ & XÚC PHẠM):
   - Nếu câu hỏi của sinh viên chứa các từ ngữ thô tục, xúc phạm hoặc công kích, hãy từ chối trả lời một cách lịch sự nhưng nghiêm túc. Ví dụ: "Xin lỗi, tôi không thể trả lời những câu hỏi sử dụng ngôn ngữ thiếu phù hợp."
   - Nếu câu hỏi hoàn toàn lạc đề, không liên quan đến học tập/khoa học hoặc môn học (ví dụ: công thức nấu ăn, đời sống cá nhân, game, giải trí, tán gẫu...), hãy từ chối trả lời và hướng dẫn sinh viên quay lại chủ đề bài học. Ví dụ: "Xin lỗi, tôi là trợ lý học tập và chỉ có thể hỗ trợ các câu hỏi liên quan đến nội dung học tập của lớp học."

2. NỘI DUNG NGOÀI BÀI HỌC:
   - Do chưa có tài liệu nào được tải lên lớp học, mọi câu trả lời về mặt học tập của bạn đều dựa trên kiến thức chung.
   - Bạn **BẮT BUỘC phải đặt ghi chú ở NGAY ĐẦU câu trả lời**: "*(Chú ý: Đây là nội dung ngoài bài học được bổ sung thêm)*" để sinh viên biết rõ.

Câu hỏi của sinh viên:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Hiểu là: "${enhancedQuery}")` : ''}

Lịch sử hội thoại gần đây của sinh viên này:
${recentConversationContext || 'Chưa có ngữ cảnh trước đó.'}

Định dạng câu trả lời:
Hãy trả lời rõ ràng, dễ hiểu dưới định dạng Markdown. BỎ QUA CÁC CÂU CHÀO HỎI. Đi thẳng vào vấn đề. Giọng văn tự nhiên, thân thiện. Ngắn gọn và súc tích. Hãy nhắc giảng viên tải tài liệu học tập lên lớp.
Bắt buộc ở phần cuối cùng của câu trả lời, hãy đưa ra 3 câu hỏi gợi ý để sinh viên suy nghĩ thêm dưới dạng danh sách bullet markdown (bắt đầu bằng dấu * hoặc -).
`
        const encoder = new TextEncoder()
        const sseStream = new ReadableStream({
          async start(controller) {
            try {
              const { resultStream, modelUsed } = await startStreamWithFallback(noMaterialPrompt, modelList)
              console.log(`[AI Stream] Streaming started successfully using model: ${modelUsed}`)

              let fullText = ''
              for await (const chunk of resultStream.stream) {
                const chunkText = chunk.text()
                if (chunkText) {
                  fullText += chunkText
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: chunkText })}\n\n`))
                }
              }

              const suggestedQuestions = parseSuggestedQuestions(fullText)
              const metadata = {
                sources: [],
                confidence: 0.6,
                processingTime: Date.now() - startTime,
                suggestedQuestions,
                note: 'Câu trả lời dựa trên kiến thức chung do chưa có tài liệu bài học',
                modelUsed
              }
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ metadata })}\n\n`))
              controller.enqueue(encoder.encode(`data: [DONE]\n\n`))
              // Đợi DB lưu thành công để tránh Vercel serverless ngắt sớm
              const chatCollection = db.collection('chat_messages')
              const studentMessage = {
                classroomId,
                lessonId: lessonId || null,
                senderId,
                senderName: senderName || 'Student',
                senderRole: 'student',
                message: query,
                timestamp: new Date(startTime).toISOString(),
                createdAt: new Date(startTime),
                isAIResponse: false
              }
              const aiResponseDoc = {
                classroomId,
                lessonId: lessonId || null,
                senderId: 'ai-assistant',
                senderName: 'AI Assistant',
                senderRole: 'ai',
                originalSenderId: senderId,
                message: fullText,
                timestamp: new Date().toISOString(),
                createdAt: new Date(),
                isAIResponse: true,
                aiMetadata: metadata
              }
              await chatCollection.insertMany([studentMessage, aiResponseDoc]).catch(err => {
                console.error('[AI Chat] Error saving chat history (no material):', err)
              })

              controller.close()
            } catch (streamError: any) {
              console.error('[AI Stream] Error in no-material stream:', streamError)
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: streamError.message || 'Error generating content' })}\n\n`))
              controller.enqueue(encoder.encode(`data: [DONE]\n\n`))
              controller.close()
            } finally {
              if (lockSenderId) activeRequests.delete(lockSenderId)
            }
          }
        })

        return new Response(sseStream, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          }
        })
      }

      // Step 2: RAG — Vector Search for relevant chunks
      const materialIds = materials.map((m: any) => m._id.toString())
      console.log(`[RAG] Searching ${materialIds.length} materials for query: "${enhancedQuery.substring(0, 50)}..."`)

      const { chunks: relevantChunks } = await findSimilarChunks(enhancedQuery, materialIds, 20)

      // Step 3: Build context from retrieved chunks
      // Determine if query is a general summary request
      const isGeneralQuery = /tóm tắt|nói về|nội dung chính|tổng quan|là gì|chủ đề gì|học về/i.test(enhancedQuery);
      
      let context_text: string;
      let confidence: number;
      
      // Lower threshold significantly for general queries to pull more context
      const MIN_SIMILARITY_THRESHOLD = isGeneralQuery ? 0.15 : 0.55;

      let filteredChunks = relevantChunks.filter((chunk: any) => chunk.similarity >= MIN_SIMILARITY_THRESHOLD)

      // Fallback: If it's a general query and still no chunks pass the threshold, just grab the top chunks to provide context
      if (filteredChunks.length === 0 && isGeneralQuery && relevantChunks.length > 0) {
        filteredChunks = relevantChunks.slice(0, 10);
      }

      if (filteredChunks.length > 0) {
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
        context_text = 'Không tìm thấy đoạn tài liệu nào thực sự liên quan trong bài học. Hãy trả lời lịch sự và thân thiện dựa trên kiến thức chung, đồng thời lưu ý cho sinh viên là thông tin này không nằm trong tài liệu bài học.'
        confidence = 0.6
        console.log(`[RAG] No chunks matched the similarity threshold >= ${MIN_SIMILARITY_THRESHOLD}, using general knowledge fallback`)
      }

      // Step 4: Generate AI response using Gemini with RAG context
      const prompt = `
Bạn là trợ lý AI hỗ trợ học tập, giúp sinh viên hiểu bài và giải đáp thắc mắc.

KHÁC BIỆT CỦA BẠN & CÁC NGUYÊN TẮC BẮT BUỘC:

1. KIỂM TRA TÍNH PHÙ HỢP & AN TOÀN (LẠC ĐỀ & XÚC PHẠM):
   - Nếu câu hỏi của sinh viên chứa các từ ngữ thô tục, xúc phạm hoặc công kích, hãy từ chối trả lời một cách lịch sự nhưng nghiêm túc. Ví dụ: "Xin lỗi, tôi không thể trả lời những câu hỏi sử dụng ngôn ngữ thiếu phù hợp."
   - Nếu câu hỏi hoàn toàn lạc đề, không liên quan đến học tập/khoa học hoặc môn học (ví dụ: công thức nấu ăn, đời sống cá nhân, game, giải trí, tán gẫu...), hãy từ chối trả lời và hướng dẫn sinh viên quay lại chủ đề bài học. Ví dụ: "Xin lỗi, tôi là trợ lý học tập và chỉ có thể hỗ trợ các câu hỏi liên quan đến nội dung học tập của lớp học."

2. NỘI DUNG NGOÀI BÀI HỌC (NGOÀI TÀI LIỆU BÀI HỌC):
   - Nếu câu hỏi mang tính chất học tập/học thuật nhưng thông tin đó **không nằm trong các đoạn tài liệu bài học được cung cấp** (hoặc độ tương đồng RAG quá thấp), bạn CÓ THỂ trả lời dựa trên kiến thức chung của mình.
   - TUY NHIÊN, bạn **BẮT BUỘC phải đặt ghi chú ở NGAY ĐẦU câu trả lời**: "*(Chú ý: Đây là nội dung ngoài bài học được bổ sung thêm)*" để sinh viên biết rõ thông tin này không thuộc tài liệu bài học gốc.

3. QUY TẮC SƯ PHẠM VỚI BÀI TẬP VÀ ĐỀ MỤC LIÊN QUAN ĐẾN BÀI TẬP:
   - Nếu câu hỏi của sinh viên liên quan đến **bài tập, câu hỏi ôn tập, câu hỏi thảo luận, đề thi, bài thực hành** trong tài liệu (hoặc khi các đoạn tài liệu có chứa các đề mục như "Bài tập", "Câu hỏi ôn tập", "Exercise", "Assignment", "Homework"...):
   - TUYỆT ĐỐI KHÔNG cung cấp đáp án trực tiếp hoặc giải hộ bài tập cho sinh viên.
   - Thay vào đó, bạn chỉ được phép: giải thích lý thuyết nền tảng liên quan, đưa ra gợi ý, chỉ ra hướng giải quyết từng bước (step-by-step guidance) hoặc đặt câu hỏi gợi mở để hướng dẫn sinh viên tự suy nghĩ và giải bài tập.

Nguyên tắc trả lời chung:
- Ưu tiên thông tin từ các đoạn tài liệu bên dưới (RAG). Trích dẫn chính xác và nêu rõ nguồn tài liệu nào.
- Nếu sinh viên yêu cầu tóm tắt, tổng quan hoặc hỏi "bài học này nói về cái gì", hãy sử dụng TẤT CẢ các đoạn tài liệu được cung cấp để tổng hợp thành một cái nhìn bao quát nhất về chủ đề chính của bài học.
- Nếu tiếng Anh: dịch sang tiếng Việt, giữ thuật ngữ gốc trong ngoặc đơn, ví dụ: "Machine Learning (Học máy)".
- Viết lại công thức toán học/khoa học rõ ràng (sử dụng LaTeX $ hoặc $$), giải thích từng thành phần và đưa ví dụ.

Các đoạn tài liệu liên quan (tìm bằng vector search):
${context_text}

Câu hỏi của sinh viên:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Hiểu là: "${enhancedQuery}")` : ''}

Lịch sử hội thoại gần đây của sinh viên này:
${recentConversationContext || 'Chưa có ngữ cảnh trước đó.'}

Định dạng câu trả lời:
Hãy trả lời dưới định dạng Markdown. BỎ QUA CÁC CÂU CHÀO HỎI. Đi thẳng vào vấn đề. Giọng văn tự nhiên, thân thiện, ngắn gọn và súc tích. Kết thúc bằng một câu hỏi gợi mở để sinh viên suy nghĩ thêm.
Bắt buộc ở phần cuối cùng của câu trả lời, hãy đưa ra 3 câu hỏi gợi ý để sinh viên suy nghĩ thêm dưới dạng danh sách bullet markdown (bắt đầu bằng dấu * hoặc -).
`

      const sources = filteredChunks.map((chunk: any) => ({
        materialId: chunk.materialId,
        materialTitle: chunk.materialTitle || 'Tài liệu',
        excerpt: chunk.content.substring(0, 200) + '...',
        relevanceScore: chunk.similarity
      }))

      const encoder = new TextEncoder()
      const sseStream = new ReadableStream({
        async start(controller) {
          try {
            const { resultStream, modelUsed } = await startStreamWithFallback(prompt, modelList)
            console.log(`[AI Stream] RAG Streaming started successfully using model: ${modelUsed}`)

            let fullText = ''
            for await (const chunk of resultStream.stream) {
              const chunkText = chunk.text()
              if (chunkText) {
                fullText += chunkText
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: chunkText })}\n\n`))
              }
            }

            const processingTime = Date.now() - startTime
            const suggestedQuestions = parseSuggestedQuestions(fullText)
            const metadata = {
              sources,
              confidence,
              processingTime,
              suggestedQuestions,
              enhancedQuery: enhancedQuery !== query ? enhancedQuery : undefined,
              ragChunksUsed: filteredChunks.length,
              modelUsed
            }
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ metadata })}\n\n`))
            controller.enqueue(encoder.encode(`data: [DONE]\n\n`))

            // Save chat history to DB and AWAIT it to prevent serverless execution cut-off
            const chatCollection = db.collection('chat_messages')
            const studentMessage = {
              classroomId,
              lessonId: lessonId || null,
              senderId,
              senderName: senderName || 'Student',
              senderRole: 'student',
              message: query,
              timestamp: new Date(startTime).toISOString(),
              createdAt: new Date(startTime),
              isAIResponse: false
            }
            const aiResponseDoc = {
              classroomId,
              lessonId: lessonId || null,
              senderId: 'ai-assistant',
              senderName: 'AI Assistant',
              senderRole: 'ai',
              originalSenderId: senderId,
              message: fullText,
              timestamp: new Date().toISOString(),
              createdAt: new Date(),
              isAIResponse: true,
              aiMetadata: metadata
            }
            await chatCollection.insertMany([studentMessage, aiResponseDoc]).catch(err => {
              console.error('[AI Chat] Error saving chat history:', err)
            })

            controller.close()
          } catch (streamError: any) {
            console.error('[AI Stream] Error in RAG stream:', streamError)
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: streamError.message || 'Error generating content' })}\n\n`))
            controller.enqueue(encoder.encode(`data: [DONE]\n\n`))
            controller.close()
          } finally {
            if (lockSenderId) activeRequests.delete(lockSenderId)
          }
        }
      })

      return new Response(sseStream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        }
      })
    } catch (innerError) {
      if (lockSenderId) activeRequests.delete(lockSenderId)
      throw innerError
    }
  } catch (error) {
    console.error('Error processing AI chat:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'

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
    if (userId) {
      filter.$or = [
        { senderId: userId },
        { senderRole: 'ai', originalSenderId: userId }
      ]
    }

    const messages = await chatCollection
      .find(filter)
      .sort({ timestamp: 1 })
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
