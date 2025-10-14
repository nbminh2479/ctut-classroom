import { MongoClient, GridFSBucket, GridFSBucketReadStream } from 'mongodb'
import mammoth from 'mammoth'

let cachedClient: MongoClient | null = null
let cachedBucket: GridFSBucket | null = null

export async function getGridFSBucket(): Promise<GridFSBucket> {
  if (cachedBucket) return cachedBucket

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is not defined')
  }

  if (!cachedClient) {
    cachedClient = new MongoClient(process.env.MONGODB_URI, {
      maxPoolSize: 10,
      minPoolSize: 5,
      maxIdleTimeMS: 30000,
      serverSelectionTimeoutMS: 5000,
    })
    await cachedClient.connect()
  }

  const db = cachedClient.db('CTUT-TEST')
  cachedBucket = new GridFSBucket(db, { bucketName: 'student_files' })
  
  return cachedBucket
}

export interface FileUploadResult {
  fileId: string
  filename: string
  size: number
  mimeType: string
  extractedText?: string // For Word documents
  uploadedAt: Date
  metadata: {
    studentId: string
    testId: string
    questionIndex: number
    sessionId: string
  }
}

/**
 * Upload file to GridFS and extract text if it's a Word document
 */
export async function uploadFileToGridFS(
  file: Buffer,
  filename: string,
  mimeType: string,
  metadata: {
    studentId: string
    testId: string
    questionIndex: number
    sessionId: string
  }
): Promise<FileUploadResult> {
  try {
    const bucket = await getGridFSBucket()

    return new Promise(async (resolve, reject) => {
      const uploadStream = bucket.openUploadStream(filename, {
        metadata: {
          ...metadata,
          mimeType,
          originalSize: file.length,
          uploadedAt: new Date()
        }
      })

      let extractedText: string | undefined

      // Extract text from Word documents
      if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || 
          filename.toLowerCase().endsWith('.docx')) {
        try {
          console.log('📄 Extracting text from Word document:', filename)
          const result = await mammoth.extractRawText({ buffer: file })
          extractedText = result.value
          console.log('✅ Text extracted successfully:', extractedText.length, 'characters')
        } catch (error) {
          console.error('❌ Error extracting text from Word document:', error)
          // Continue without text extraction
        }
      }

      uploadStream.on('error', (error) => {
        console.error('❌ GridFS upload error:', error)
        reject(error)
      })

      uploadStream.on('finish', () => {
        console.log('✅ File uploaded to GridFS:', {
          fileId: uploadStream.id.toString(),
          filename,
          size: file.length,
          hasExtractedText: !!extractedText
        })

        resolve({
          fileId: uploadStream.id.toString(),
          filename,
          size: file.length,
          mimeType,
          extractedText,
          uploadedAt: new Date(),
          metadata
        })
      })

      // Write file to GridFS
      uploadStream.end(file)
    })
  } catch (error) {
    console.error('❌ Error in uploadFileToGridFS:', error)
    throw error
  }
}

/**
 * Download file from GridFS
 */
export async function downloadFileFromGridFS(fileId: string): Promise<{
  stream: GridFSBucketReadStream
  filename: string
  mimeType: string
  size: number
}> {
  try {
    const bucket = await getGridFSBucket()
    const { ObjectId } = require('mongodb')

    // Get file info
    const fileInfo = await bucket.find({ _id: new ObjectId(fileId) }).toArray()
    if (fileInfo.length === 0) {
      throw new Error(`File with ID ${fileId} not found`)
    }

    const file = fileInfo[0]
    const downloadStream = bucket.openDownloadStream(new ObjectId(fileId))

    return {
      stream: downloadStream,
      filename: file.filename,
      mimeType: file.metadata?.mimeType || 'application/octet-stream',
      size: file.length
    }
  } catch (error) {
    console.error('❌ Error downloading file from GridFS:', error)
    throw error
  }
}

/**
 * Delete file from GridFS
 */
export async function deleteFileFromGridFS(fileId: string): Promise<void> {
  try {
    const bucket = await getGridFSBucket()
    const { ObjectId } = require('mongodb')
    
    await bucket.delete(new ObjectId(fileId))
    console.log('🗑️ File deleted from GridFS:', fileId)
  } catch (error) {
    console.error('❌ Error deleting file from GridFS:', error)
    throw error
  }
}

/**
 * Get file metadata from GridFS
 */
export async function getFileMetadata(fileId: string): Promise<any> {
  try {
    const bucket = await getGridFSBucket()
    const { ObjectId } = require('mongodb')

    const fileInfo = await bucket.find({ _id: new ObjectId(fileId) }).toArray()
    if (fileInfo.length === 0) {
      throw new Error(`File with ID ${fileId} not found`)
    }

    return fileInfo[0]
  } catch (error) {
    console.error('❌ Error getting file metadata:', error)
    throw error
  }
}