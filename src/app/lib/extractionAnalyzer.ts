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
    // For now, we'll use a simple text extraction
    // In production, you might want to use pdf-parse or pdf2pic + OCR
    const PDFParser = require('pdf-parse')
    const dataBuffer = fs.readFileSync(filePath)
    const data = await PDFParser(dataBuffer)
    
    return {
      text: data.text,
      metadata: {
        totalPages: data.numpages,
        hasImages: false,
        imageCount: 0,
        language: 'vi'
      }
    }
  } catch (error) {
    console.error('Error extracting from PDF:', error)
    throw error
  }
}

async function extractFromWord(filePath: string): Promise<ExtractionResult> {
  try {
    // Use mammoth for DOCX extraction
    const mammoth = require('mammoth')
    const result = await mammoth.extractRawText({ path: filePath })
    
    return {
      text: result.value,
      metadata: {
        hasImages: false,
        imageCount: 0,
        language: 'vi'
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
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' })
    const prompt = `
    Hãy làm sạch và định dạng lại văn bản tiếng Việt sau đây:
    - Loại bỏ các ký tự thừa, khoảng trắng không cần thiết
    - Sửa lỗi OCR thường gặp (ví dụ: "rn" thành "m", "ii" thành "ll")
    - Giữ nguyên ý nghĩa và cấu trúc văn bản
    - Chỉ trả về văn bản đã được làm sạch, không thêm giải thích
    
    Văn bản:
    ${cleaned}
    `

    const result = await model.generateContent(prompt)
    const response = await result.response
    const cleanedText = response.text()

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
