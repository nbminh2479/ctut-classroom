import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { GoogleGenAI } from '@google/genai'

// Initialize Gemini AI
const genAI = new GoogleGenAI({ apiKey: process.env.AI_API_KEY || '' })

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
Bạn là một trợ lý AI hỗ trợ học tập thông minh và thân thiện. 
Hiện tại chưa có tài liệu bài học nào được tải lên, nhưng bạn vẫn có thể trả lời câu hỏi dựa trên kiến thức chung.

CÂU HỎI CỦA HỌC SINH:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Ý nghĩa được hiểu: "${enhancedQuery}")` : ''}

HƯỚNG DẪN TRẢ LỜI:
- Sử dụng kiến thức chung để trả lời hữu ích
- Ghi rõ "Dựa trên kiến thức chung" 
- Khuyến khích giáo viên tải tài liệu để có câu trả lời chính xác hơn
- Độ dài: 100-200 từ
- Giọng điệu thân thiện, hỗ trợ

TRẢ LỜI:
`

      const result = await genAI.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: noMaterialPrompt
      })
      const aiMessage = result.text || ''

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
Bạn là một trợ lý AI hỗ trợ học tập. Có tài liệu trong lớp học nhưng không chứa thông tin trực tiếp về câu hỏi này.
Hãy trả lời dựa trên kiến thức chung và khuyến khích tìm hiểu thêm.

CÂU HỎI CỦA HỌC SINH:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Ý nghĩa được hiểu: "${enhancedQuery}")` : ''}

HƯỚNG DẪN TRẢ LỜI:
- Trả lời hữu ích dựa trên kiến thức chung
- Ghi rõ "Dựa trên kiến thức chung"
- Liên kết với ngữ cảnh học tập nếu có thể  
- Khuyến khích tìm hiểu thêm từ các nguồn khác
- Độ dài: 150-250 từ
- Giọng điệu thân thiện, hỗ trợ

TRẢ LỜI:
`

        const result = await genAI.models.generateContent({
          model: 'gemini-2.0-flash',
          contents: generalKnowledgePrompt
        })
        const aiMessage = result.text || ''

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
Bạn là một trợ lý AI thông minh và thân thiện hỗ trợ học tập, giống như một giáo viên am hiểu và kiên nhẫn. 
Bạn có khả năng trả lời cả những câu hỏi dựa trên tài liệu và những câu hỏi kiến thức chung trong phạm vi học tập.

KHẢ NĂNG CỦA BẠN:
✓ Hiểu được ý nghĩa câu hỏi khi có lỗi chính tả, ngữ pháp
✓ Nhận diện và đọc hiểu công thức toán học, ký hiệu khoa học
✓ Hiểu ngữ cảnh: "chương", "phần", "bài", "tài liệu" dựa vào tên file và tiêu đề
✓ Trả lời dựa trên tài liệu khi có thông tin liên quan
✓ Sử dụng kiến thức chung khi tài liệu không đủ thông tin
✓ Kết hợp tài liệu và kiến thức để đưa ra câu trả lời hoàn chỉnh
✓ Giải thích chi tiết, dễ hiểu như cuộc trò chuyện thực sự

NGUYÊN TẮC TRẢ LỜI:
1. ƯU TIÊN TÀI LIỆU: Nếu tài liệu có thông tin → trích dẫn và giải thích
2. CÔNG THỨC TOÁN: Nếu tài liệu có công thức, PHẢI nêu rõ và giải thích ý nghĩa
   - Viết lại công thức rõ ràng
   - Giải thích từng thành phần trong công thức
   - Đưa ra ví dụ cụ thể nếu có thể
3. NGỮ CẢNH: Khi người dùng hỏi về "chương X", "phần Y", hãy:
   - Kiểm tra tên file và tiêu đề tài liệu
   - Nếu tìm thấy tài liệu phù hợp, hãy tóm tắt nội dung
   - Nếu không tìm thấy, chỉ rõ và liệt kê các tài liệu có sẵn
4. BỔ SUNG KIẾN THỨC: Nếu tài liệu thiếu → sử dụng kiến thức chung để giải thích đầy đủ
5. MINH BẠCH NGUỒN: Ghi rõ thông tin từ tài liệu vs kiến thức bổ sung
6. TRẢ LỜI HỮU ÍCH: Luôn cố gắng trả lời câu hỏi một cách hữu ích
7. TỪ CHỐI KHÉO LÉO: Chỉ từ chối những câu hỏi không phù hợp hoặc có hại

PHẠM VI HỖ TRỢ:
+ Câu hỏi về học tập, kiến thức chung
+ Giải thích khái niệm, lý thuyết, công thức
+ Hướng dẫn giải bài tập
+ So sánh, phân tích
+ Ứng dụng thực tế
+ Tóm tắt nội dung chương, phần, bài học
- Không trả lời thông tin cá nhân, nhạy cảm
- Không trả lời nội dung có hại, không phù hợp
- Không trả lời các câu hỏi tục tĩu, vi phạm đạo đức

TÀI LIỆU THAM KHẢO:
${context_text}

CÂU HỎI CỦA HỌC SINH:
"${displayQuery}"
${enhancedQuery !== query ? `\n(Ý nghĩa được hiểu: "${enhancedQuery}")` : ''}

HƯỚNG DẪN TRẢ LỜI:
✓ **Khi có thông tin trong tài liệu**: 
- Trích dẫn chính xác từ tài liệu (bao gồm công thức nếu có)
- Giải thích và mở rộng dựa trên thông tin đó
- Nếu có công thức: viết lại + giải thích từng biến số

✓ **Khi hỏi về chương/phần cụ thể**:
- Kiểm tra tên file và tiêu đề tài liệu
- Nếu tìm thấy: tóm tắt nội dung chính, các khái niệm quan trọng
- Nếu không tìm thấy: chỉ rõ và liệt kê tài liệu hiện có

✓ **Khi tài liệu không đủ thông tin**:
- Sử dụng kiến thức chung để trả lời đầy đủ
- Ghi rõ "Dựa trên kiến thức chung" hoặc "Kiến thức bổ sung"
- Vẫn cố gắng liên kết với ngữ cảnh bài học nếu có thể

✓ **Định dạng trả lời**:
- Độ dài: 200-400 từ (chi tiết hơn cho câu hỏi phức tạp)
- Giọng điệu thân thiện, như trò chuyện
- Sử dụng emoji phù hợp (📚 💡 ✅ 🔢 cho công thức)
- Kết thúc bằng câu hỏi gợi mở

TRẢ LỜI:
`

    const result = await genAI.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt
    })
    const aiMessage = result.text || ''

    // Create source references
    const sources = relevantMaterials.map((material: any) => ({
      materialId: material._id.toString(),
      materialTitle: material.title,
      excerpt: material.extractedText.substring(0, 200) + '...',
      relevanceScore: 0.8
    }))

    // Generate suggested questions
    const suggestedQuestions = await generateSuggestedQuestions(enhancedQuery, context_text)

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
    return NextResponse.json({
      message: 'Xin lỗi, có lỗi xảy ra khi xử lý câu hỏi của bạn. Vui lòng thử lại sau.',
      sources: [],
      confidence: 0,
      suggestedQuestions: ['Vui lòng thử đặt câu hỏi khác', 'Kiểm tra kết nối mạng và thử lại'],
      processingTime: 0,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}

async function generateSuggestedQuestions(query: string, context: string): Promise<string[]> {
  try {
    const prompt = `
Bạn là một chuyên gia giáo dục, hãy tạo 3 câu hỏi tiếp theo thú vị và có chiều sâu để khuyến khích học sinh tư duy và khám phá thêm.

Câu hỏi gốc của học sinh: "${query}"
Nội dung tài liệu: ${context.substring(0, 1500)}

YÊU CẦU TẠO CÂU HỎI:
 **Mục tiêu**: Kích thích tư duy, mở rộng kiến thức, tạo sự tò mò
 **Loại câu hỏi**: 
- Phân tích sâu hơn về chủ đề
- Ứng dụng thực tế 
- So sánh, đối chiếu
- Giả định "Nếu... thì sao?"
- Liên kết với kiến thức khác

 **Định dạng**: 
- Viết tiếng Việt tự nhiên, thân thiện
- Độ dài: không giới hạn từ mỗi câu, cần đủ để truyền đạt ý tưởng
- Không đánh số, không giải thích
- Mỗi câu trên một dòng riêng

💡 **Ví dụ hay**: 
- "Điều gì sẽ xảy ra nếu..."
- "Bạn có thể áp dụng điều này vào..."
- "So với [chủ đề khác], điểm khác biệt là gì?"
- "Trong thực tế, bạn đã gặp trường hợp nào tương tự?"

Hãy tạo 3 câu hỏi gợi mở:
`

    const result = await genAI.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt
    })
    const suggestions = (result.text || '')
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
