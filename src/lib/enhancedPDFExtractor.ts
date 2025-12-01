import fs from 'fs'
import path from 'path'
import { GoogleGenAI } from '@google/genai'

// Initialize Gemini AI
const genAI = new GoogleGenAI({ apiKey: process.env.AI_API_KEY || '' })

interface OCRResult {
  text: string
  metadata: {
    totalPages?: number
    hasImages: boolean
    imageCount: number
    ocrPages: number[]
    confidence?: number
    language: string
  }
}

export async function processWithOCR(filePath: string): Promise<OCRResult> {
  try {
    const fileExtension = path.extname(filePath).toLowerCase()
    
    if (['.jpg', '.jpeg', '.png'].includes(fileExtension)) {
      return await processImageWithOCR(filePath)
    } else if (fileExtension === '.pdf') {
      return await processPDFWithOCR(filePath)
    } else if (['.doc', '.docx'].includes(fileExtension)) {
      return await processWordWithOCR(filePath)
    } else {
      throw new Error(`Unsupported file type for OCR: ${fileExtension}`)
    }
  } catch (error: any) {
    console.error('Error processing with OCR:', error)
    
    // Return a fallback result when OCR completely fails
    return {
      text: `Không thể trích xuất nội dung từ file do lỗi: ${error.message}\n\nVui lòng thử lại sau hoặc liên hệ quản trị viên.`,
      metadata: {
        totalPages: 1,
        hasImages: false,
        imageCount: 0,
        ocrPages: [],
        confidence: 0,
        language: 'vi'
      }
    }
  }
}

async function processImageWithOCR(filePath: string): Promise<OCRResult> {
  try {
    // Read image file
    const imageBuffer = fs.readFileSync(filePath)
    const base64Image = imageBuffer.toString('base64')
    const mimeType = getMimeType(filePath)
    
    // TODO: Consider uploading to GridFS for consistency, but for OCR processing base64 is still needed
    // This is temporary processing, not stored permanently

    // Use Gemini Vision for OCR
    const prompt = `
    Hãy trích xuất toàn bộ văn bản từ hình ảnh này.
    Yêu cầu:
    - Đọc chính xác từng từ, câu trong hình ảnh
    - Giữ nguyên định dạng và cấu trúc văn bản
    - Sử dụng tiếng Việt có dấu chính xác
    - Nếu có bảng, hãy định dạng thành bảng markdown
    - Chỉ trả về văn bản đã trích xuất, không thêm giải thích
    `

    // Enhanced retry logic for image OCR
    let extractedText = ''
    let retryCount = 0
    const maxRetries = 3
    const retryDelays = [5000, 10000, 20000] // 5s, 10s, 20s

    while (retryCount < maxRetries) {
      try {
        console.log(`Attempting Gemini image OCR (attempt ${retryCount + 1}/${maxRetries})...`)
        
        const result = await genAI.models.generateContent({
          model: 'gemini-2.0-flash',
          contents: [
            { text: prompt },
            {
              inlineData: {
                data: base64Image,
                mimeType: mimeType
              }
            }
          ]
        })

        extractedText = result.text || ''
        console.log('Gemini image OCR successful')
        break // Success, exit retry loop

      } catch (error: any) {
        console.error(`Gemini image OCR attempt ${retryCount + 1} failed:`, error.message)
        retryCount++
        
        if (retryCount < maxRetries) {
          const delay = retryDelays[retryCount - 1]
          console.log(`Retrying image OCR in ${delay}ms...`)
          await new Promise(resolve => setTimeout(resolve, delay))
        } else {
          // All retries failed, return fallback result
          console.error('All image OCR retries failed')
          return {
            text: '[Không thể trích xuất văn bản từ hình ảnh. Vui lòng thử lại sau.]',
            metadata: {
              hasImages: true,
              imageCount: 1,
              ocrPages: [],
              confidence: 0,
              language: 'vi'
            }
          }
        }
      }
    }

    return {
      text: extractedText,
      metadata: {
        hasImages: true,
        imageCount: 1,
        ocrPages: [1],
        confidence: 0.9, // Gemini typically has high confidence
        language: 'vi'
      }
    }
  } catch (error) {
    console.error('Error processing image with OCR:', error)
    throw error
  }
}

async function processPDFWithOCR(filePath: string): Promise<OCRResult> {
  try {
    const pdfBuffer = fs.readFileSync(filePath)
    
    // Use Gemini Vision to process PDF directly
    const base64PDF = pdfBuffer.toString('base64')
    
    const prompt = `
    Hãy trích xuất toàn bộ văn bản từ tài liệu PDF này.
    
    Yêu cầu:
    1. Trích xuất tất cả text có thể đọc được
    2. Bao gồm cả text từ hình ảnh nếu có (OCR)
    3. Giữ nguyên cấu trúc và định dạng
    4. Bao gồm tiêu đề, nội dung, bảng biểu
    5. Nếu có ký tự đặc biệt hoặc công thức, hãy mô tả rõ ràng
    
    Chỉ trả về nội dung văn bản, không cần giải thích thêm.
    `

    // Enhanced retry logic for Google AI API with longer delays
    // Free tier: 15 RPM limit - need 4+ seconds between requests
    let extractedText = ''
    let retryCount = 0
    const maxRetries = 2 // Reduce retries to avoid quota exhaustion
    const retryDelays = [30000, 60000] // 30s, 60s - much longer delays for rate limiting

    while (retryCount < maxRetries) {
      try {
        console.log(`Attempting Gemini API call (attempt ${retryCount + 1}/${maxRetries})...`)
        
        const result = await genAI.models.generateContent({
          model: 'gemini-2.0-flash',
          contents: [
            {
              inlineData: {
                data: base64PDF,
                mimeType: 'application/pdf'
              }
            },
            { text: prompt }
          ]
        })

        extractedText = result.text || ''
        console.log('Gemini API call successful')
        break // Success, exit retry loop

      } catch (error: any) {
        console.error(`Gemini API attempt ${retryCount + 1} failed:`, error.message)
        
        // Detect rate limit errors
        const isRateLimitError = error.message?.includes('429') || 
                                 error.message?.includes('RESOURCE_EXHAUSTED') ||
                                 error.message?.includes('Resource exhausted') ||
                                 error.message?.includes('quota')
        
        retryCount++
        
        if (retryCount < maxRetries) {
          const delay = retryDelays[retryCount - 1]
          console.log(`${isRateLimitError ? '⚠️ RATE LIMIT - ' : ''}Retrying in ${delay/1000}s...`)
          await new Promise(resolve => setTimeout(resolve, delay))
        } else {
          // All retries failed, throw specific error
          console.error('All Gemini API retries failed')
          if (isRateLimitError) {
            throw new Error(`RATE_LIMIT_EXCEEDED: Gemini API quota exceeded (15 requests/minute). Wait 5 minutes.`)
          } else {
            throw new Error(`Gemini API failed after ${maxRetries} attempts: ${error.message}`)
          }
        }
      }
    }
    
    console.log(`OCR extraction successful for PDF, length: ${extractedText.length}`)

    return {
      text: extractedText,
      metadata: {
        totalPages: 1,
        hasImages: true,
        imageCount: 0,
        ocrPages: [1],
        confidence: 0.9,
        language: 'vi'
      }
    }
  } catch (error) {
    console.error('Error processing PDF with OCR:', error)
    throw error
  }
}

async function processWordWithOCR(filePath: string): Promise<OCRResult> {
  try {
    // For Word documents, first try normal text extraction
    const mammoth = require('mammoth')
    const result = await mammoth.extractRawText({ path: filePath })
    
    if (result.value.length > 100) {
      return {
        text: result.value,
        metadata: {
          hasImages: false,
          imageCount: 0,
          ocrPages: [],
          language: 'vi'
        }
      }
    }

    // If text extraction fails, this would be where we'd do OCR
    // For now, return what we have
    return {
      text: result.value || 'No text could be extracted from this Word document.',
      metadata: {
        hasImages: false,
        imageCount: 0,
        ocrPages: [],
        confidence: 0.7,
        language: 'vi'
      }
    }
  } catch (error) {
    console.error('Error processing Word with OCR:', error)
    throw error
  }
}

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.png':
      return 'image/png'
    case '.pdf':
      return 'application/pdf'
    default:
      return 'application/octet-stream'
  }
}
