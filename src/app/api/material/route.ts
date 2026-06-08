import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { writeFile, mkdir, unlink } from 'fs/promises'
import path from 'path'
import { extractTextFromFile } from '../../../lib/extractionAnalyzer'
import { processWithOCR } from '../../../lib/enhancedPDFExtractor'
import { chunkText, generateEmbeddings } from '../../../lib/ragProcessor'
import { uploadMaterialToGridFS, deleteMaterialFromGridFS } from '../../../lib/gridfs'
import fs from 'fs'
import os from 'os'

// Enhanced queue to prevent concurrent OCR requests
let processingQueue: Promise<any> = Promise.resolve()
let queueLength = 0
let lastRequestTime = 0

// Rate limiting: FREE TIER = 15 RPM (requests per minute)
// Need minimum 4+ seconds between requests, using 30s to be safe
const GEMINI_DELAY = 30000 // 30 seconds between requests (2 requests/minute max)
const MAX_CONCURRENT = 1 // Only 1 request at a time
const MIN_REQUEST_INTERVAL = 25000 // Minimum 25 seconds between API calls

// POST - Upload and process material
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const lessonId = formData.get('lessonId') as string
    const classroomId = formData.get('classroomId') as string
    const title = formData.get('title') as string
    const description = formData.get('description') as string
    const uploadedBy = formData.get('uploadedBy') as string
    const sectionId = formData.get('sectionId') as string | null

    if (!file || !lessonId || !classroomId || !uploadedBy) {
      return NextResponse.json(
        { message: 'File, lessonId, classroomId, and uploadedBy are required' },
        { status: 400 }
      )
    }

    // Validate file type - Only PDF
    const allowedTypes = ['application/pdf']

    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { message: 'Unsupported file type. Only PDF files are allowed' },
        { status: 400 }
      )
    }

    // Validate file size - 10MB limit
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { message: 'File quá lớn. Kích thước tối đa là 10MB. Vui lòng nén file PDF hoặc chia thành nhiều file nhỏ hơn.' },
        { status: 400 }
      )
    }

    // Get file buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Upload to GridFS instead of Cloudinary
    const gridfsResult = await uploadMaterialToGridFS(
      buffer,
      file.name,
      file.type,
      {
        lessonId,
        classroomId,
        uploadedBy
      }
    )

    // Create temporary file for OCR processing in system temp dir (writable on Vercel)
    const tempDir = path.join(os.tmpdir(), 'materials')
    await mkdir(tempDir, { recursive: true })

    const fileExtension = path.extname(file.name)
    const tempFileName = `${Date.now()}_${Math.random().toString(36).substring(7)}${fileExtension}`
    const tempFilePath = path.join(tempDir, tempFileName)

    // Save temporary file for OCR processing
    await writeFile(tempFilePath, buffer)

    // Create material record
    const db = await connectDB()
    const materialsCollection = db.collection('lesson_materials')

    const newMaterial: any = {
      lessonId,
      classroomId,
      title: title || file.name,
      description: description || '',
      fileName: file.name,
      originalFileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      gridfsFileId: gridfsResult.fileId, // GridFS file ID instead of Cloudinary URL
      extractedText: '',
      chunks: [],
      uploadedBy,
      uploadedAt: new Date().toISOString(),
      isProcessed: false,
      processingStatus: 'pending',
      metadata: {
        totalPages: 0,
        hasImages: false,
        imageCount: 0,
        ocrPages: [],
        extractionMethod: 'text',
        language: 'vi',
        processingTime: 0
      }
    }

    // Associate with section if provided
    if (sectionId && sectionId.trim()) {
      newMaterial.sectionId = sectionId.trim()
    }

    const result = await materialsCollection.insertOne(newMaterial)
    const materialId = result.insertedId.toString()

    // Start processing in background
    processFileInBackground(materialId, tempFilePath, file.type)

    return NextResponse.json({
      message: queueLength > 0
        ? `Material uploaded successfully. Processing started. Currently ${queueLength} files in queue. Estimated wait time: ${queueLength * 10} seconds.`
        : 'Material uploaded successfully. Processing started.',
      materialId,
      material: {
        ...newMaterial,
        _id: materialId
      },
      queueInfo: {
        position: queueLength,
        estimatedWaitTime: queueLength * 10 // seconds
      }
    }, { status: 201 })
  } catch (error) {
    console.error('Error uploading material:', error)
    return NextResponse.json(
      { message: 'Internal server error', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// Background processing function
async function processFileInBackground(materialId: string, filePath: string, fileType: string) {
  try {
    console.log(`Starting background processing for material ${materialId}`)
    console.log(`File path: ${filePath}`)
    console.log(`File type: ${fileType}`)

    // Check if file exists before processing
    const fs = require('fs')
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found at path: ${filePath}`)
    }

    const db = await connectDB()
    const materialsCollection = db.collection('lesson_materials')
    const chunksCollection = db.collection('text_chunks')

    // Update status to processing
    await materialsCollection.updateOne(
      { _id: new ObjectId(materialId) },
      {
        $set: {
          processingStatus: 'processing',
          updatedAt: new Date().toISOString()
        }
      }
    )

    const startTime = Date.now()
    let extractedText = ''
    let metadata: any = {
      totalPages: 0,
      hasImages: false,
      imageCount: 0,
      ocrPages: [],
      extractionMethod: 'text',
      language: 'vi',
      processingTime: 0
    }

    // Extract text based on file type
    if (fileType === 'application/pdf' || fileType.includes('word')) {
      // Try text extraction first
      try {
        console.log(`Attempting text extraction for: ${filePath}`)
        const textResult = await extractTextFromFile(filePath, fileType)
        extractedText = textResult.text
        metadata = { ...metadata, ...textResult.metadata }
        console.log(`Text extraction successful, length: ${extractedText.length}`)

        // If text is too short, try OCR
        if (extractedText.length < 100) {
          console.log('Text too short, trying OCR...')
          try {
            // Add to processing queue to prevent concurrent API calls
            queueLength++
            console.log(`Adding to OCR queue. Position: ${queueLength}`)

            // Enforce minimum time between requests
            const timeSinceLastRequest = Date.now() - lastRequestTime
            const additionalDelay = Math.max(0, MIN_REQUEST_INTERVAL - timeSinceLastRequest)

            const ocrResult = await processingQueue.then(async () => {
              console.log(`Processing OCR request. Queue length: ${queueLength}. Delay: ${GEMINI_DELAY + additionalDelay}ms`)
              await new Promise(resolve => setTimeout(resolve, GEMINI_DELAY + additionalDelay))
              lastRequestTime = Date.now()
              const result = await processWithOCR(filePath)
              queueLength = Math.max(0, queueLength - 1)
              console.log(`OCR completed. Remaining in queue: ${queueLength}`)
              return result
            })
            processingQueue = processingQueue.then(() => Promise.resolve())

            if (ocrResult.text && ocrResult.text.length > extractedText.length) {
              extractedText = ocrResult.text
              metadata = {
                ...metadata,
                ...ocrResult.metadata,
                extractionMethod: 'mixed'
              }
            }
          } catch (ocrError) {
            console.warn('OCR fallback failed:', ocrError)
            // Keep the original text even if short
          }
        }
      } catch (error) {
        console.error('Text extraction failed:', error)
        // Fallback to OCR
        try {
          console.log('Trying OCR as fallback...')
          queueLength++
          console.log(`Adding fallback OCR to queue. Position: ${queueLength}`)

          // Enforce minimum time between requests
          const timeSinceLastRequest = Date.now() - lastRequestTime
          const additionalDelay = Math.max(0, MIN_REQUEST_INTERVAL - timeSinceLastRequest)

          const ocrResult = await processingQueue.then(async () => {
            console.log(`Processing fallback OCR. Queue length: ${queueLength}. Delay: ${GEMINI_DELAY + additionalDelay}ms`)
            await new Promise(resolve => setTimeout(resolve, GEMINI_DELAY + additionalDelay))
            lastRequestTime = Date.now()
            const result = await processWithOCR(filePath)
            queueLength = Math.max(0, queueLength - 1)
            console.log(`Fallback OCR completed. Remaining in queue: ${queueLength}`)
            return result
          })
          processingQueue = processingQueue.then(() => Promise.resolve())

          extractedText = ocrResult.text
          metadata = {
            ...metadata,
            ...ocrResult.metadata,
            extractionMethod: 'ocr'
          }
        } catch (ocrError: any) {
          console.error('Both text and OCR extraction failed:', ocrError)

          // Check if it's a rate limit error (429) - DELETE FILE
          if (ocrError.message?.includes('429') || ocrError.message?.includes('RESOURCE_EXHAUSTED')) {
            console.error(' Rate limit error (429) detected - Deleting file from storage...')

            // Get material to get gridfsFileId
            const material = await materialsCollection.findOne({ _id: new ObjectId(materialId) })

            if (material && material.gridfsFileId) {
              try {
                // Delete from GridFS
                await deleteMaterialFromGridFS(material.gridfsFileId)
                console.log(' File deleted from GridFS due to 429 error')
              } catch (deleteError) {
                console.error('❌ Error deleting file from GridFS:', deleteError)
              }
            }

            // Delete material record from database
            await materialsCollection.deleteOne({ _id: new ObjectId(materialId) })
            console.log(' Material record deleted from database due to 429 error')

            // Clean up temp file
            if (fs.existsSync(filePath)) {
              await unlink(filePath)
            }

            // Don't update material - it's been deleted
            return
          } else if (ocrError.message?.includes('overloaded') || ocrError.message?.includes('503')) {
            extractedText = ` Tạm thời không thể xử lý file do hệ thống AI đang quá tải.\n\nVui lòng thử lại sau 5-10 phút. File đã được lưu và có thể tải xuống bình thường.`
          } else {
            extractedText = `❌ Không thể trích xuất nội dung từ file ${fileType}.\n\nLỗi: ${ocrError.message || 'Lỗi không xác định'}\n\nFile vẫn có thể tải xuống bình thường.`
          }
          metadata.extractionMethod = 'failed'
        }
      }
    } else if (fileType.includes('image')) {
      // Image files - use OCR directly
      try {
        queueLength++
        console.log(`Adding image OCR to queue. Position: ${queueLength}`)

        const ocrResult = await processingQueue.then(async () => {
          console.log(`Processing image OCR. Queue length: ${queueLength}`)
          await new Promise(resolve => setTimeout(resolve, GEMINI_DELAY)) // 5s delay
          const result = await processWithOCR(filePath)
          queueLength = Math.max(0, queueLength - 1)
          console.log(`Image OCR completed. Remaining in queue: ${queueLength}`)
          return result
        })
        processingQueue = processingQueue.then(() => Promise.resolve())

        extractedText = ocrResult.text
        metadata = {
          ...metadata,
          ...ocrResult.metadata,
          extractionMethod: 'ocr',
          hasImages: true,
          imageCount: 1
        }
      } catch (error) {
        console.error('Image OCR failed:', error)
        extractedText = 'Image OCR failed'
        metadata = {
          ...metadata,
          extractionMethod: 'failed',
          hasImages: true,
          imageCount: 1
        }
      }
    }

    // Process text into chunks if extraction was successful
    let chunksWithEmbeddings: any[] = []
    if (extractedText && extractedText.length > 10 && !extractedText.includes('failed')) {
      try {
        const chunks = await chunkText(extractedText, materialId)
        chunksWithEmbeddings = await generateEmbeddings(chunks)

        // Save chunks to database
        if (chunksWithEmbeddings.length > 0) {
          await chunksCollection.insertMany(chunksWithEmbeddings)
        }
      } catch (chunkError) {
        console.error('Chunking/embedding failed:', chunkError)
        // Continue without chunks
      }
    }

    const processingTime = Math.round((Date.now() - startTime) / 1000)
    metadata.processingTime = processingTime

    // Update material with results
    // NOTE: Không lưu extractedText nữa — chatbot dùng text_chunks (embedding/RAG) thay thế
    await materialsCollection.updateOne(
      { _id: new ObjectId(materialId) },
      {
        $set: {
          extractedText: '', // Không lưu text thô — dùng text_chunks thay thế
          chunks: chunksWithEmbeddings.map(chunk => chunk._id.toString()),
          chunksCount: chunksWithEmbeddings.length,
          isProcessed: true,
          processingStatus: 'completed',
          metadata,
          updatedAt: new Date().toISOString()
        }
      }
    )

    console.log(`Material ${materialId} processed successfully in ${processingTime}s`)

    // Clean up temporary file
    try {
      if (fs.existsSync(filePath)) {
        await unlink(filePath)
        console.log(`Temporary file deleted: ${filePath}`)
      }
    } catch (cleanupError) {
      console.error(`Error deleting temporary file:`, cleanupError)
    }
  } catch (error) {
    console.error(`Error processing material ${materialId}:`, error)

    // Update status to failed
    const db = await connectDB()
    const materialsCollection = db.collection('lesson_materials')

    await materialsCollection.updateOne(
      { _id: new ObjectId(materialId) },
      {
        $set: {
          processingStatus: 'failed',
          processingError: error instanceof Error ? error.message : 'Unknown error',
          updatedAt: new Date().toISOString()
        }
      }
    )
  }
}

// GET - Fetch materials
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const lessonId = searchParams.get('lessonId')
    const classroomId = searchParams.get('classroomId')

    if (!lessonId && !classroomId) {
      return NextResponse.json(
        { message: 'Either lessonId or classroomId is required' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const materialsCollection = db.collection('lesson_materials')

    const filter: any = {}
    if (lessonId) filter.lessonId = lessonId
    if (classroomId) filter.classroomId = classroomId

    const materials = await materialsCollection
      .find(filter)
      .sort({ uploadedAt: -1 })
      .toArray()

    return NextResponse.json({
      materials: materials.map((material: any) => ({
        ...material,
        _id: material._id.toString()
      }))
    })
  } catch (error) {
    console.error('Error fetching materials:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
