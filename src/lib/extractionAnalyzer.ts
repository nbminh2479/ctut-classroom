import fs from 'fs'
import path from 'path'
import { GoogleGenerativeAI } from '@google/generative-ai'

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY || '')

interface ExtractionResult {
  text: string
  metadata: {
    totalPages?: number
    hasImages: boolean
    imageCount: number
    language: string
    confidence?: number
    extractionMethod?: string
  }
}

export async function extractTextFromFile(filePath: string, fileType: string): Promise<ExtractionResult> {
  try {
    if (fileType === 'application/pdf') {
      return await extractFromPDF(filePath)
    } else if (fileType.includes('word') || fileType.includes('document')) {
      return await extractFromWord(filePath)
    } else {
      throw new Error(`Unsupported file type: ${fileType}`)
    }
  } catch (error) {
    console.error('Error extracting text:', error)
    throw error
  }
}

async function extractFromPDF(filePath: string): Promise<ExtractionResult> {
  try {
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      throw new Error(`PDF file not found: ${filePath}`)
    }

    console.log(`Attempting text extraction for: ${filePath}`)

    // 1. Try local PDF text extraction first using pdf-extraction (Next.js friendly)
    try {
      console.log('Attempting local text extraction with pdf-extraction...')
      const pdfExtraction = require('pdf-extraction')
      const dataBuffer = fs.readFileSync(filePath)
      const data = await pdfExtraction(dataBuffer)

      if (data && data.text && data.text.trim().length >= 100) {
        console.log(`Local text extraction successful! Extracted ${data.text.trim().length} characters.`)
        return {
          text: data.text,
          metadata: {
            totalPages: data.numpages || 1,
            hasImages: false,
            imageCount: 0,
            language: 'vi',
            confidence: 1.0,
            extractionMethod: 'pdf-extraction'
          }
        }
      }
      console.log(`Local text extraction returned too little text (${data?.text?.trim()?.length || 0} characters). Passing to queued OCR...`)
    } catch (localError: any) {
      console.warn('Local pdf-extraction failed, passing to queued OCR:', localError.message || localError)
    }

    // 2. Return empty result to trigger the rate-limit protected queue OCR fallback in route.ts
    return {
      text: '',
      metadata: {
        totalPages: 1,
        hasImages: true,
        imageCount: 0,
        language: 'vi',
        confidence: 0,
        extractionMethod: 'queued-ocr-pending'
      }
    }
  } catch (error) {
    console.error('Error extracting from PDF:', error)
    throw error
  }
}

async function extractFromWord(filePath: string): Promise<ExtractionResult> {
  try {
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      throw new Error(`Word file not found: ${filePath}`)
    }

    // Try to import mammoth with better error handling
    let mammoth
    try {
      // Import mammoth dynamically for Next.js compatibility
      mammoth = (await import('mammoth')).default
      if (!mammoth) {
        // Try CommonJS require as fallback
        mammoth = require('mammoth')
      }
    } catch (importError) {
      console.warn('mammoth import failed:', importError)
      // Return basic result without text extraction
      return {
        text: `Word file uploaded successfully. Text extraction not available. File: ${filePath}`,
        metadata: {
          hasImages: false,
          imageCount: 0,
          language: 'vi',
          extractionMethod: 'unavailable'
        }
      }
    }

    try {
      const result = await mammoth.extractRawText({ path: filePath })

      return {
        text: result.value || `Word processed but no text extracted from ${filePath}`,
        metadata: {
          hasImages: false,
          imageCount: 0,
          language: 'vi',
          extractionMethod: 'mammoth'
        }
      }
    } catch (parseError) {
      console.warn('Word parsing failed:', parseError)
      return {
        text: `Word file uploaded but text extraction failed. File: ${filePath}`,
        metadata: {
          hasImages: false,
          imageCount: 0,
          language: 'vi',
          extractionMethod: 'failed'
        }
      }
    }
  } catch (error) {
    console.error('Error extracting from Word:', error)
    throw error
  }
}

export async function cleanText(text: string): Promise<string> {
  try {
    // Remove excessive whitespace and line breaks
    let cleaned = text
      .replace(/\n{3,}/g, '\n\n') // Replace 3+ newlines with 2
      .replace(/\s{3,}/g, ' ')    // Replace 3+ spaces with 1
      .replace(/\t/g, ' ')        // Replace tabs with spaces
      .trim()

    // Use AI to further clean and format the text
    const prompt = `
    Hãy làm sạch và định dạng lại văn bản tiếng Việt sau đây:
    - Loại bỏ các ký tự thừa, khoảng trắng không cần thiết
    - Sửa lỗi OCR thường gặp (ví dụ: "rn" thành "m", "ii" thành "ll")
    - Giữ nguyên ý nghĩa và cấu trúc văn bản
    - Chỉ trả về văn bản đã được làm sạch, không thêm giải thích
    
    Văn bản:
    ${cleaned}
    `

    const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' })
    const result = await model.generateContent(prompt)
    const cleanedText = result.response.text() || ''

    return cleanedText || cleaned
  } catch (error) {
    console.error('Error cleaning text with AI:', error)
    // Return basic cleaned text if AI fails
    return text
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\s{3,}/g, ' ')
      .replace(/\t/g, ' ')
      .trim()
  }
}
