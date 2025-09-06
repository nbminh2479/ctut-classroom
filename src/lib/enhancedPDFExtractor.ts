import fs from 'fs'
import path from 'path'
import { GoogleGenerativeAI } from '@google/generative-ai'

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY || '')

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
  } catch (error) {
    console.error('Error processing with OCR:', error)
    throw error
  }
}

async function processImageWithOCR(filePath: string): Promise<OCRResult> {
  try {
    // Read image file
    const imageBuffer = fs.readFileSync(filePath)
    const base64Image = imageBuffer.toString('base64')
    const mimeType = getMimeType(filePath)

    // Use Gemini Vision for OCR
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })
    
    const prompt = `
    Hãy trích xuất toàn bộ văn bản từ hình ảnh này.
    Yêu cầu:
    - Đọc chính xác từng từ, câu trong hình ảnh
    - Giữ nguyên định dạng và cấu trúc văn bản
    - Sử dụng tiếng Việt có dấu chính xác
    - Nếu có bảng, hãy định dạng thành bảng markdown
    - Chỉ trả về văn bản đã trích xuất, không thêm giải thích
    `

    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: base64Image,
          mimeType: mimeType
        }
      }
    ])

    const response = await result.response
    const extractedText = response.text()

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
    
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })
    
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

    const result = await model.generateContent([
      {
        inlineData: {
          data: base64PDF,
          mimeType: 'application/pdf'
        }
      },
      prompt
    ])

    const extractedText = result.response.text()
    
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
