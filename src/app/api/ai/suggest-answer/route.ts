import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { correctAnswers, studentAnswer } = await request.json()

    if (!correctAnswers || !studentAnswer) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Kiểm tra xem có AI API key không
    const apiKey = process.env.AI_API_KEY
    
    if (!apiKey) {
      return NextResponse.json(
        { error: 'AI API key not configured' },
        { status: 500 }
      )
    }

    // Chuẩn bị danh sách đáp án mẫu
    const answerList = Array.isArray(correctAnswers) 
      ? correctAnswers.join(', ') 
      : correctAnswers

    // Tạo prompt cho AI
    const prompt = `Bạn là một trợ lý chấm bài. Nhiệm vụ của bạn là đánh giá xem đáp án của học sinh có tương đồng với các đáp án mẫu hay không.

Các đáp án mẫu (đúng): ${answerList}
Đáp án của học sinh: ${studentAnswer}

Hãy phân tích và đưa ra đánh giá:
1. Mức độ khớp (percentage): 0-100%
2. Lý do: Giải thích ngắn gọn tại sao khớp hoặc không khớp
3. Gợi ý: Nên cho điểm đầy đủ, một phần, hay không cho điểm

Trả lời theo format JSON:
{
  "matchPercentage": <số từ 0-100>,
  "reason": "<lý do ngắn gọn>",
  "suggestion": "<full|partial|none>",
  "suggestedScore": "<phần trăm điểm nên cho, vd: 100%, 50%, 0%>"
}`

    let aiResponse

    // Sử dụng Google Gemini API
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: prompt
              }]
            }],
            generationConfig: {
              temperature: 0.3,
              topK: 1,
              topP: 1,
              maxOutputTokens: 500,
              responseMimeType: "application/json"
            }
          })
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        console.error('Gemini API error:', errorData)
        throw new Error('AI API request failed')
      }

      const data = await response.json()
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
      
      console.log('Gemini raw response:', content)

      // Parse JSON từ response
      try {
        // Tìm và extract JSON từ response (có thể có markdown code block)
        const jsonMatch = content.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          aiResponse = JSON.parse(jsonMatch[0])
        } else {
          aiResponse = JSON.parse(content)
        }
      } catch (parseError) {
        console.error('Failed to parse AI response:', content)
        // Fallback response
        aiResponse = {
          matchPercentage: 0,
          reason: 'Không thể phân tích đáp án',
          suggestion: 'none',
          suggestedScore: '0%'
        }
      }
    } catch (fetchError) {
      console.error('Error calling Gemini API:', fetchError)
      throw fetchError
    }

    return NextResponse.json({
      success: true,
      data: aiResponse
    })

  } catch (error) {
    console.error('Error in AI suggestion:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: (error as Error).message },
      { status: 500 }
    )
  }
}
