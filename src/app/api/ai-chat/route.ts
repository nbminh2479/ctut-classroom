import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { GoogleGenerativeAI } from '@google/generative-ai'

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY || '')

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

    // Enhance query understanding to handle spelling mistakes
    const enhancedQuery = enhanceQueryUnderstanding(query)
    const displayQuery = query // Keep original for display

    const startTime = Date.now()
    const db = await connectDB()

    // Get relevant materials
    const materialsCollection = db.collection('lesson_materials')
    const filter: any = { classroomId, isProcessed: true }

    if (context === 'lesson' && lessonId) {
      filter.lessonId = lessonId
    }

    const materials = await materialsCollection
      .find(filter)
      .toArray()

    if (materials.length === 0) {
      // No materials available - use general knowledge
      const noMaterialPrompt = `
Bạn là trợ lý AI hỗ trợ học tập. Hiện tại chưa có tài liệu bài học nào được tải lên, nhưng bạn vẫn có thể trả lời dựa trên kiến thức chung.

Câu hỏi của học sinh:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Hiểu là: "${enhancedQuery}")` : ''}

Hướng dẫn trả lời:
- BỎ QUA CÁC CÂU CHÀO HỎI (như "Chào bạn", "Xin chào"). Đi thẳng ngay vào câu trả lời.
- Trả lời hữu ích dựa trên kiến thức chung
- Ghi chú rõ ràng đây là kiến thức chung, chưa dựa vào tài liệu cụ thể
- Gợi ý giáo viên tải tài liệu để có câu trả lời chính xác hơn
- Độ dài: Ngắn gọn, súc tích (100-200 từ).
- Giọng văn thân thiện, dễ hiểu

Hãy trả lời:
`

      const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' })
      const result = await model.generateContent(noMaterialPrompt)
      const aiMessage = result.response.text() || ''

      return NextResponse.json({
        message: aiMessage,
        sources: [],
        confidence: 0.6,
        suggestedQuestions: [
          'Thầy/cô có thể tải lên tài liệu bài học để được hỗ trợ tốt hơn không?',
          'Bạn muốn tìm hiểu thêm về khía cạnh nào của chủ đề này?',
          'Có câu hỏi nào khác tôi có thể giúp bạn không?'
        ],
        processingTime: Date.now() - startTime,
        note: 'Câu trả lời dựa trên kiến thức chung do chưa có tài liệu bài học'
      })
    }

    // Enhanced text search in extracted content
    const relevantMaterials = materials.filter((material: any) => {
      if (!material.extractedText) return false

      const content = material.extractedText.toLowerCase()
      const title = (material.title || '').toLowerCase()
      const fileName = (material.fileName || '').toLowerCase()

      // Search in content, title, and filename
      return content.includes(query.toLowerCase()) ||
        content.includes(enhancedQuery.toLowerCase()) ||
        title.includes(query.toLowerCase()) ||
        title.includes(enhancedQuery.toLowerCase()) ||
        fileName.includes(query.toLowerCase()) ||
        fileName.includes(enhancedQuery.toLowerCase())
    })

    if (relevantMaterials.length === 0) {
      // Fallback: search for related keywords from both queries
      const originalKeywords = query.toLowerCase().split(' ')
      const enhancedKeywords = enhancedQuery.toLowerCase().split(' ')
      const allKeywords = [...originalKeywords, ...enhancedKeywords]

      const relatedMaterials = materials.filter((material: any) => {
        if (!material.extractedText) return false

        const content = material.extractedText.toLowerCase()
        const title = (material.title || '').toLowerCase()
        const fileName = (material.fileName || '').toLowerCase()

        return allKeywords.some((keyword: string) => {
          if (keyword.length <= 2) return false
          return content.includes(keyword) ||
            title.includes(keyword) ||
            fileName.includes(keyword)
        })
      })

      if (relatedMaterials.length === 0) {
        // Use general knowledge when no related materials found
        const generalKnowledgePrompt = `
Bạn là trợ lý AI hỗ trợ học tập. Có tài liệu trong lớp học nhưng không chứa thông tin trực tiếp về câu hỏi này.

Câu hỏi của học sinh:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Hiểu là: "${enhancedQuery}")` : ''}

Hướng dẫn trả lời:
- BỎ QUA CÁC CÂU CHÀO HỎI (như "Chào bạn", "Xin chào"). Đi thẳng ngay vào câu trả lời.
- Trả lời hữu ích dựa trên kiến thức chung
- Ghi chú rõ đây là kiến thức bổ sung, chưa có trong tài liệu
- Liên kết với ngữ cảnh học tập nếu có thể
- Gợi ý tìm hiểu thêm từ các nguồn khác
- Độ dài: Ngắn gọn, súc tích (100-200 từ).
- Giọng văn thân thiện, dễ hiểu

Hãy trả lời:
`

        const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' })
        const result = await model.generateContent(generalKnowledgePrompt)
        const aiMessage = result.response.text() || ''

        return NextResponse.json({
          message: aiMessage,
          sources: [],
          confidence: 0.7,
          suggestedQuestions: [
            'Bạn muốn tìm hiểu thêm chi tiết về khía cạnh nào?',
            'Có thể tìm kiếm thông tin này trong sách giáo khoa hoặc tài liệu tham khảo',
            'Bạn có câu hỏi nào khác liên quan không?'
          ],
          processingTime: Date.now() - startTime,
          note: 'Câu trả lời dựa trên kiến thức chung do tài liệu không chứa thông tin liên quan'
        })
      }

      // Use related materials as fallback
      relevantMaterials.push(...relatedMaterials.slice(0, 3))
    }

    // Create context from relevant materials
    const context_text = relevantMaterials.length > 0 ? relevantMaterials
      .slice(0, 5) // Increase to top 5 materials for better context
      .map((material: any, index: number) => {
        // Include more context (2000 chars instead of 1000)
        const excerpt = material.extractedText.substring(0, 2000)
        const fileName = material.fileName || 'Không có tên file'
        return `[Tài liệu ${index + 1}: ${material.title}]
[Tên file: ${fileName}]
[Nội dung]:
${excerpt}`
      })
      .join('\n\n---\n\n') : 'Không có tài liệu cụ thể liên quan trực tiếp đến câu hỏi.'

    // Generate AI response using Gemini
    const prompt = `
Bạn là trợ lý AI hỗ trợ học tập, giúp học sinh hiểu bài và giải đáp thắc mắc một cách rõ ràng, dễ hiểu.

Khả năng của bạn:
• Hiểu ý nghĩa câu hỏi ngay cả khi có lỗi chính tả hoặc ngữ pháp
• Đọc và giải thích công thức toán học, ký hiệu khoa học
• Nhận biết ngữ cảnh như "chương 1", "phần 2", "bài 3" từ tên file và nội dung
• Trả lời chính xác dựa trên tài liệu được cung cấp
• Bổ sung kiến thức chung khi cần thiết để làm rõ vấn đề
• ĐẶC BIỆT: Đọc và hiểu tài liệu tiếng Anh, trả lời bằng tiếng Việt dễ hiểu

Nguyên tắc trả lời:

1. Ưu tiên thông tin từ tài liệu
   - Trích dẫn chính xác nội dung liên quan
   - Giải thích ý nghĩa của thông tin đó
   - Nếu tài liệu bằng tiếng Anh: dịch sang tiếng Việt và giải thích rõ ràng
   - Nêu rõ nguồn gốc từ tài liệu nào

2. Xử lý tài liệu tiếng Anh
   - Đọc và hiểu ngữ cảnh đầy đủ, không bỏ sót
   - Dịch chính xác các thuật ngữ chuyên môn
   - Giải thích khái niệm bằng tiếng Việt dễ hiểu
   - Giữ nguyên thuật ngữ quan trọng bằng tiếng Anh (kèm dịch nghĩa)
   - Ví dụ: "Machine Learning (Học máy) là..."

3. Xử lý công thức toán học
   - Viết lại công thức đầy đủ và rõ ràng
   - Giải thích ý nghĩa từng thành phần
   - Đưa ra ví dụ minh họa cụ thể nếu có thể

3. Trả lời câu hỏi về chương, phần, bài cụ thể
   - Tìm trong tên file và tiêu đề tài liệu
   - Nếu tìm thấy: tóm tắt nội dung chính và các khái niệm quan trọng
   - Nếu không tìm thấy: nêu rõ và liệt kê các tài liệu hiện có

4. Bổ sung kiến thức khi cần
   - Sử dụng kiến thức chung để giải thích đầy đủ hơn
   - Ghi chú rõ ràng phần nào là bổ sung từ kiến thức chung
   - Liên kết với nội dung bài học khi có thể

5. Minh bạch và trung thực
   - Ghi rõ nguồn thông tin (từ tài liệu hay kiến thức chung)
   - Ghi rõ nếu tài liệu là tiếng Anh và bạn đã dịch
   - Thừa nhận nếu không có đủ thông tin
   - Hướng dẫn học sinh tìm thêm nguồn tài liệu khác nếu cần

Tài liệu tham khảo:
${context_text}

Câu hỏi của học sinh:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Hiểu là: "${enhancedQuery}")` : ''}

Hướng dẫn trả lời:

Khi có thông tin trong tài liệu:
- Trích dẫn chính xác từ tài liệu (bao gồm cả công thức nếu có)
- Nếu tài liệu bằng tiếng Anh:
  + Đọc và hiểu toàn bộ ngữ cảnh
  + Dịch sang tiếng Việt chính xác, dễ hiểu
  + Giữ nguyên thuật ngữ quan trọng kèm dịch nghĩa: "Deep Learning (Học sâu)"
  + Ghi chú "(Dịch từ tài liệu tiếng Anh)" khi cần
- Giải thích và làm rõ ý nghĩa
- Nếu có công thức: viết lại đầy đủ và giải thích từng biến số

Khi được hỏi về chương, phần cụ thể:
- Kiểm tra tên file và tiêu đề tài liệu
- Nếu tìm thấy: tóm tắt nội dung chính và các khái niệm quan trọng
- Nếu không tìm thấy: liệt kê các tài liệu có sẵn

Khi tài liệu không đủ thông tin:
- Sử dụng kiến thức chung để trả lời đầy đủ
- Ghi chú "Bổ sung từ kiến thức chung"
- Liên kết với ngữ cảnh bài học nếu có thể

Định dạng câu trả lời:
- TUYỆT ĐỐI BỎ QUA CÁC CÂU CHÀO HỎI (như "Chào bạn", "Xin chào"). Đi thẳng ngay vào vấn đề.
- Độ dài: Cực kỳ ngắn gọn, súc tích (100-200 từ).
- Giọng văn tự nhiên, thân thiện như đang trò chuyện
- Có thể dùng emoji phù hợp (📚 💡  🔢) để làm rõ ý
- Kết thúc bằng câu hỏi gợi mở để học sinh suy nghĩ thêm

Hãy trả lời:
`

    const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' })

    // Timeout helper: Abort if Gemini API hangs for too long (e.g. during 503 overload)
    const withTimeout = <T>(promise: Promise<T>, ms: number, label: string): Promise<T> => {
      return Promise.race([
        promise,
        new Promise<T>((_, reject) =>
          setTimeout(() => reject(new Error(`TIMEOUT: ${label} không phản hồi sau ${ms / 1000}s`)), ms)
        )
      ])
    }

    // Tối ưu tốc độ: Chạy song song việc sinh câu trả lời và sinh câu hỏi gợi ý
    // Timeout 15s để tránh treo "AI đang suy nghĩ..." khi server quá tải
    const [result, suggestedQuestions] = await Promise.all([
      withTimeout(model.generateContent(prompt), 15000, 'Gemini API'),
      withTimeout(generateSuggestedQuestions(enhancedQuery, context_text), 15000, 'Suggested questions')
        .catch(() => ['Thử hỏi câu khác về bài học']) // Fallback nếu chỉ câu hỏi gợi ý bị timeout
    ])

    const aiMessage = result.response.text() || ''

    // Create source references
    const sources = relevantMaterials.map((material: any) => ({
      materialId: material._id.toString(),
      materialTitle: material.title,
      excerpt: material.extractedText.substring(0, 200) + '...',
      relevanceScore: 0.8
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
    //Xử lý câu trả lời của AI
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
        confidence: 0.85,
        processingTime: Date.now() - startTime,
        suggestedQuestions
      }
    }

    await chatCollection.insertMany([studentMessage, aiResponseDoc])

    const processingTime = Date.now() - startTime

    return NextResponse.json({
      message: aiMessage,
      sources,
      confidence: 0.85,
      suggestedQuestions,
      processingTime,
      enhancedQuery: enhancedQuery !== query ? enhancedQuery : undefined
    })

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

async function generateSuggestedQuestions(query: string, context: string): Promise<string[]> {
  try {
    const prompt = `
Bạn là chuyên gia giáo dục. Hãy tạo 3 câu hỏi tiếp theo để khuyến khích học sinh tư duy sâu hơn và khám phá thêm.

Câu hỏi gốc: "${query}"
Nội dung tài liệu: ${context.substring(0, 1500)}

Yêu cầu tạo câu hỏi:

Mục tiêu:
- Kích thích tư duy phản biện
- Mở rộng kiến thức liên quan
- Tạo sự tò mò và hứng thú học tập

Loại câu hỏi gợi ý:
- Phân tích sâu hơn về chủ đề
- Ứng dụng vào thực tế
- So sánh với kiến thức khác
- Giả định và suy luận
- Liên kết với trải nghiệm cá nhân

Định dạng:
- Viết tiếng Việt tự nhiên, thân thiện
- Mỗi câu đủ dài để truyền đạt rõ ý tưởng
- Không đánh số, không giải thích thêm
- Mỗi câu trên một dòng riêng

Ví dụ tham khảo:
- "Điều gì sẽ xảy ra nếu..."
- "Bạn có thể áp dụng điều này vào..."
- "So với [chủ đề khác], điểm khác biệt là gì?"
- "Trong thực tế, bạn đã gặp trường hợp nào tương tự?"

Hãy tạo 3 câu hỏi:
`

    const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' })
    const result = await model.generateContent(prompt)
    const suggestions = (result.response.text() || '')
      .split('\n')
      .filter((line: string) => line.trim().length > 0 && !line.includes('Câu hỏi') && !line.includes('câu hỏi'))
      .map((line: string) => line.replace(/^[-•*\d\.\)\s]+/, '').trim())
      .filter((line: string) => line.length > 10)
      .slice(0, 3)

    return suggestions.length > 0 ? suggestions : [
      'Bạn có thể ứng dụng kiến thức này vào tình huống nào trong đời sống?',
      'Điều gì sẽ xảy ra nếu chúng ta thay đổi một yếu tố trong vấn đề này?',
      'Bạn thấy có điểm tương đồng nào với những gì đã học trước đây không?'
    ]
  } catch (error) {
    console.error('Error generating suggested questions:', error)
    return [
      'Bạn có thể ứng dụng kiến thức này vào tình huống nào trong đời sống?',
      'Điều gì sẽ xảy ra nếu chúng ta thay đổi một yếu tố trong vấn đề này?',
      'Bạn thấy có điểm tương đồng nào với những gì đã học trước đây không?'
    ]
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
