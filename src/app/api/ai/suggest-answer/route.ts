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

    // Tạo prompt cho AI với khả năng hiểu ngữ nghĩa
    const prompt = `Bạn là trợ lý AI chấm bài thông minh. Nhiệm vụ: Đánh giá ý nghĩa và tính đúng đắn của câu trả lời sinh viên.

📋 Đáp án mẫu (tham khảo): ${answerList}
✍️ Câu trả lời của sinh viên: "${studentAnswer}"

 NGUYÊN TẮC CHẤM ĐIỂM - Ưu tiên hiểu ý nghĩa, không chỉ so khớp văn bản:

1. **Hiểu ngữ nghĩa và ngữ cảnh**:
   - Số có thể viết bằng chữ số (8, 42, 3.14) hoặc chữ viết (tám, bốn mươi hai, ba phẩy mười bốn)
   - "8" = "tám" = "Tám" = "số 8" = "bằng 8" = "là 8" = "kết quả là tám" → Tất cả đều ĐÚNG 100%
   - Các cách diễn đạt khác nhau nhưng cùng ý nghĩa → Cho điểm đầy đủ
   - Ví dụ: "Trái Đất" = "trái đất" = "Quả đất" = "hành tinh Trái Đất" → ĐÚNG

2. **Xử lý biến thể ngôn ngữ tiếng Việt**:
   - Chữ hoa/thường: "HÀ NỘI" = "Hà Nội" = "hà nội" → ĐÚNG
   - Có/không dấu: "Ha Noi" ≈ "Hà Nội" → 90-95% (trừ chút vì thiếu dấu)
   - Viết tắt phổ biến: "TP.HCM" = "Thành phố Hồ Chí Minh" = "HCM" → ĐÚNG
   - Từ đồng nghĩa: "con mèo" = "mèo" = "con meo" = "loài mèo" → ĐÚNG

3. **Xử lý toán học và khoa học - CỰC KỲ QUAN TRỌNG**:
   - Kết quả đúng với cách tính khác nhau → ĐÚNG 100%
     * "8" từ "2*2+2*2" = "tám" = "4+4" = "2³" → Tất cả ĐÚNG
   - Đơn vị: "5m" = "5 mét" = "5 meter" = "năm mét" → ĐÚNG
   - Ký hiệu: "π" = "pi" = "3.14" = "3,14" → Chấp nhận đúng
   - Phân số: "1/2" = "0.5" = "0,5" = "một phần hai" = "50%" → ĐÚNG
   
   **🔢 Xử lý ký hiệu toán học đặc biệt (Unicode & LaTeX-like)**:
   - **Lũy thừa/Chỉ số**: 
     * x² = x^2 = x*x = "x bình phương" → ĐÚNG
     * x³ = x^3 = x*x*x = "x lập phương" → ĐÚNG
     * x⁴ = x^4 = "x mũ 4" → ĐÚNG
     * xⁿ = x^n = "x mũ n" → ĐÚNG
   
   - **Căn bậc**:
     * √4 = sqrt(4) = căn(4) = "căn bậc hai của 4" = 2 → ĐÚNG
     * ∛8 = cbrt(8) = "căn bậc ba của 8" = 2 → ĐÚNG
     * ∜16 = "căn bậc 4 của 16" = 2 → ĐÚNG
   
   - **Giới hạn (Limit)**:
     * lim[x→0] = lim(x→0) = "giới hạn khi x tiến tới 0" → ĐÚNG
     * lim[x→∞] = lim(x→inf) = "giới hạn khi x tiến tới vô cùng" → ĐÚNG
     * lim[x→2] = "giới hạn khi x tiến tới 2" → ĐÚNG
   
   - **Tích phân (Integral)**:
     * ∫ = integral = "tích phân" → ĐÚNG
     * ∫ᵃᵇ = ∫[a,b] = "tích phân từ a đến b" → ĐÚNG
     * ∬ = "tích phân kép" → ĐÚNG
     * ∮ = "tích phân đường tròn" → ĐÚNG
   
   - **Đạo hàm**:
     * f'(x) = df/dx = ∂f = "đạo hàm của f" → ĐÚNG
     * f''(x) = d²f/dx² = "đạo hàm bậc 2" → ĐÚNG
   
   - **Tổng & Tích (Summation & Product)**:
     * Σ = sum = "tổng" → ĐÚNG
     * Π = product = "tích" → ĐÚNG
     * Σ[i=1→n] = "tổng từ i=1 đến n" → ĐÚNG
   
   - **Ký hiệu Hy Lạp**:
     * α = alpha, β = beta, γ = gamma, δ = delta
     * θ = theta, λ = lambda, μ = mu, π = pi
     * σ = sigma, φ = phi, ω = omega → Tất cả CHẤP NHẬN
   
   - **So sánh & Quan hệ**:
     * ≤ = <= = "nhỏ hơn hoặc bằng" → ĐÚNG
     * ≥ = >= = "lớn hơn hoặc bằng" → ĐÚNG
     * ≠ = != = "khác" → ĐÚNG
     * ≈ = ~ = "xấp xỉ" → ĐÚNG
     * ≡ = "đồng nhất" → ĐÚNG
   
   - **Phép toán**:
     * × = * = · = "nhân" → ĐÚNG
     * ÷ = / = "chia" → ĐÚNG
     * ± = +/- = "cộng trừ" → ĐÚNG
   
   - **Tập hợp**:
     * ∈ = "thuộc" → ĐÚNG
     * ∉ = "không thuộc" → ĐÚNG
     * ∪ = union = "hợp" → ĐÚNG
     * ∩ = intersect = "giao" → ĐÚNG
     * ∅ = {} = "tập rỗng" → ĐÚNG
     * ℝ = R = "số thực" → ĐÚNG
     * ℂ = C = "số phức" → ĐÚNG
     * ℕ = N = "số tự nhiên" → ĐÚNG
     * ℤ = Z = "số nguyên" → ĐÚNG
   
   - **Góc & Độ**:
     * 90° = 90 độ = π/2 rad → ĐÚNG
     * ∟ = "góc vuông" = 90° → ĐÚNG
   
   ⚡ **QUAN TRỌNG**: Nếu sinh viên dùng ký hiệu Unicode đặc biệt (√, ², ³, ∫, Σ, π, α, β, lim[x→], ...)
   và ý nghĩa toán học ĐÚNG → CHO ĐIỂM ĐẦY ĐỦ 100%
   Không trừ điểm vì cách viết khác nhau (text vs symbol)

4. **Xử lý câu trả lời mở rộng**:
   - Nếu sinh viên trả lời đầy đủ hơn đáp án mẫu nhưng vẫn đúng → ĐÚNG 100%
   - Ví dụ: Đáp án mẫu "8", sinh viên viết "8 (vì 2×2+2×2=4+4=8)" → ĐÚNG 100%
   - Nếu có thêm giải thích đúng → Vẫn ĐÚNG, không trừ điểm

5. **Xử lý lỗi nhỏ không ảnh hưởng ý nghĩa**:
   - Lỗi đánh máy nhỏ: "8" vs "08" → ĐÚNG 100% (số 0 đầu không ảnh hưởng)
   - Khoảng trắng thừa: "  8  " → ĐÚNG 100%
   - Dấu câu thừa: "8." hoặc "8," → ĐÚNG 100%

6. **Khi nào cho điểm một phần (partial)**:
   - Câu trả lời đúng một phần ý nghĩa (50-80%)
   - Có sai sót nhỏ về logic nhưng phần lớn đúng (60-90%)
   - Thiếu đơn vị quan trọng (70-90%)

7. **Khi nào KHÔNG cho điểm (none) - PHẢI GIẢI THÍCH RÕ RÀNG TẠI SAO SAI**:
   - Sai hoàn toàn về ý nghĩa và giá trị
   - Câu trả lời không liên quan đến câu hỏi
   - Để trống hoặc chỉ có ký tự vô nghĩa

📋 **YÊU CẦU QUAN TRỌNG VỀ "reason" (Lý do phân tích)**:

 **KHI ĐÚNG** - Giải thích ngắn gọn tại sao đúng:
   - "Đúng - Số 8 và chữ 'tám' có cùng giá trị"
   - "Đúng - π và 3.14 đều biểu diễn số Pi"
   - "Đúng - lim[x→0] và 'giới hạn khi x tiến tới 0' cùng ý nghĩa"
   - "Đúng - √64 = 8, kết quả chính xác"

❌ **KHI SAI** - PHẢI GIẢI THÍCH CỤ THỂ, KHÔNG ĐƯỢC NÓI CHUNG CHUNG:
   
    KHÔNG được viết:
   - "Không thể phân tích đáp án"
   - "Không khớp với đáp án mẫu"
   - "Sai"
   - "Không đúng"
   
    PHẢI viết CỤ THỂ như:
   - "Sai - Đáp án mẫu là '8' nhưng sinh viên viết 'lim[x→]8' (giới hạn bằng 8), câu hỏi hỏi kết quả tính toán 2*2+2*2, không phải giới hạn. Sinh viên có thể hiểu nhầm đề bài."
   - "Sai - Kết quả đúng phải là 8 (từ 2×2+2×2=4+4), sinh viên viết '6' là không chính xác về phép tính"
   - "Sai - Đáp án cần là số cụ thể '8', sinh viên viết 'x²' là biến số không phải giá trị"
   - "Sai - Sinh viên viết '∫f(x)dx' (tích phân) nhưng câu hỏi yêu cầu kết quả phép cộng/nhân, không liên quan đến tích phân"
   - "Sai - √64 = 8, nhưng sinh viên viết '64' là chưa thực hiện phép khai căn"
   - "Sai - 2³ = 8, nhưng sinh viên viết '2×3=6' là nhầm lẫn giữa lũy thừa và phép nhân"

⚡ **CÔNG THỨC VIẾT "reason" KHI SAI**:
   "Sai - [Đáp án đúng là gì] nhưng sinh viên viết [đáp án của sinh viên là gì], [giải thích cụ thể lỗi sai: tính toán sai/hiểu nhầm đề/dùng sai công thức/không liên quan]"

 LƯU Ý QUAN TRỌNG:
- Không cứng nhắc về hình thức, tập trung vào **ý nghĩa đúng đắn**
- Sinh viên có thể diễn đạt khác nhưng nếu ý nghĩa đúng → CHO ĐIỂM ĐẦY ĐỦ
- Đáp án mẫu chỉ là **tham khảo**, không phải duy nhất
- Khi nghi ngờ và sinh viên có vẻ đúng → Nghiêng về cho điểm
- **"reason" PHẢI RÕ RÀNG, CỤ THỂ** - giúp giảng viên và sinh viên hiểu tại sao đúng/sai

📤 Trả lời theo format JSON:
{
  "matchPercentage": <số từ 0-100, dựa trên độ tương đồng ý nghĩa>,
  "reason": "<PHẢI CỤ THỂ, RÕ RÀNG - nếu sai phải giải thích: đáp án đúng là gì, sinh viên viết gì, tại sao sai>",
  "suggestion": "<full|partial|none>",
  "suggestedScore": "<phần trăm điểm, vd: 100%, 75%, 50%, 0%>"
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
              temperature: 0.4, // Tăng từ 0.3 lên 0.4 để linh hoạt hơn trong việc hiểu ngữ nghĩa
              topK: 1,
              topP: 1,
              maxOutputTokens: 800, // Tăng từ 500 lên 800 để giải thích chi tiết hơn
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
        let jsonStr = content;
        // Tìm và extract JSON từ response (có thể có markdown code block)
        const jsonMatch = content.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          jsonStr = jsonMatch[0]
        }
        
        // Làm sạch chuỗi JSON để tránh lỗi parse phổ biến (newlines, trailing commas)
        jsonStr = jsonStr.replace(/[\n\r\t]/g, ' ')
                         .replace(/,\s*}/g, '}');
                         
        aiResponse = JSON.parse(jsonStr)
      } catch (parseError) {
        console.error('Failed to parse AI response with JSON.parse:', content)

        // Regex fallback: Trích xuất thủ công bằng Regex (cứu các trường hợp unescaped quotes)
        const mPercent = content.match(/"matchPercentage"\s*:\s*(\d+)/);
        const mSugg = content.match(/"suggestion"\s*:\s*"([^"]+)"/);
        const mScore = content.match(/"suggestedScore"\s*:\s*"([^"]+)"/);
        const mReason = content.match(/"reason"\s*:\s*"([\s\S]*?)"\s*,\s*"suggestion"/);

        if (mPercent && mSugg) {
          console.log('Successfully recovered AI response using Regex fallback');
          aiResponse = {
            matchPercentage: parseInt(mPercent[1]),
            reason: mReason ? mReason[1].replace(/\\"/g, '"').trim() : "Đã phân tích xong.",
            suggestion: mSugg[1],
            suggestedScore: mScore ? mScore[1] : (mSugg[1] === 'full' ? '100%' : mSugg[1] === 'none' ? '0%' : '50%')
          };
        } else {
          let fallbackReason = content;
          if (!content || content.trim() === '' || content === '{}') {
            fallbackReason = `Sai - Sinh viên chưa nhập đáp án hợp lệ hoặc AI không thể xử lý. Đáp án mẫu là: ${answerList}`;
          } else if (content.length > 300) {
            fallbackReason = content.substring(0, 300) + '...';
          }

          // Fallback response
          aiResponse = {
            matchPercentage: 0,
            reason: fallbackReason,
            suggestion: 'none',
            suggestedScore: '0%'
          }
        }
      }

      // Đảm bảo aiResponse luôn có thuộc tính reason
      if (!aiResponse.reason) {
        aiResponse.reason = `Sai - Không có phân tích cụ thể. Đáp án mẫu là: ${answerList}`;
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
