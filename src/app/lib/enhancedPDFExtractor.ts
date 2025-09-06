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
    // For PDF OCR, we need to convert PDF to images first
    // This is a simplified version - in production you might use pdf-poppler
    const { PDFDocument } = require('pdf-lib')
    const pdfBuffer = fs.readFileSync(filePath)
    const pdfDoc = await PDFDocument.load(pdfBuffer)
    const pageCount = pdfDoc.getPageCount()
    
    let allText = ''
    const ocrPages: number[] = []

    // For now, we'll try to extract text normally first
    try {
      const PDFParser = require('pdf-parse')
      const data = await PDFParser(pdfBuffer)
      
      if (data.text.length > 100) {
        return {
          text: data.text,
          metadata: {
            totalPages: data.numpages,
            hasImages: false,
            imageCount: 0,
            ocrPages: [],
            language: 'vi'
          }
        }
      }
    } catch (error) {
      console.log('Text extraction failed, falling back to OCR')
    }

    // If text extraction fails or returns too little text, use OCR
    // This is a placeholder - in production you'd convert PDF pages to images
    // and process each image with OCR
    
    return {
      text: 'OCR processing for PDF not fully implemented yet. Please use image files for OCR.',
      metadata: {
        totalPages: pageCount,
        hasImages: true,
        imageCount: 0,
        ocrPages: [],
        confidence: 0.5,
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
