import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import fs from 'fs'
import path from 'path'
import mammoth from 'mammoth'
import { convertAnswerToIdFormat, generateImageId } from '@/lib/answerImageId'

// Types for question parsing
interface ParsedQuestion {
  question: string
  type: '1A' | '2A' | 'Form' | 'Writing'
  answer: string[]
  correctAnswer: string | string[] | null
  formAnswer?: string
  image?: string | null
}

// Database question format
interface DatabaseQuestion {
  _id: ObjectId
  questionText: string
  questionType: '1A' | '2A' | 'Form' | 'Writing'
  answer1: string
  answer2: string
  answer3: string
  answer4: string
  correctAnswer: string
  correctAnswer2: string
  image: string
  level: string
  imageMap?: Record<string, string> // UUID -> GridFS URL mapping
}

// Utility function to parse Word document
async function parseWordDocument(filePath: string) {
  try {
    const ext = path.extname(filePath).toLowerCase()

    if (ext === '.docx' || ext === '.doc') {
      // Use mammoth to convert to HTML to preserve images and formatting
      console.log('📄 Parsing .docx/.doc file with mammoth...')
      // Store images in GridFS instead of base64
      const { uploadFileToGridFS } = await import('@/lib/gridfs')
      const gridfsImageMap = new Map<string, string>()

      const result = await mammoth.convertToHtml({ path: filePath }, {
        convertImage: mammoth.images.imgElement(function (image) {
          return image.read().then(async function (imageBuffer) {
            // Upload to GridFS instead of converting to base64
            const mimeType = image.contentType || 'image/png'
            const filename = `word_image_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${mimeType.split('/')[1]}`

            try {
              const uploadResult = await uploadFileToGridFS(
                imageBuffer,
                filename,
                mimeType,
                {
                  studentId: 'system', // For uploaded documents
                  testId: 'word_upload',
                  questionIndex: -1,
                  sessionId: 'word_processing'
                }
              )

              const imageId = `EMBEDDED_IMAGE_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
              const gridfsUrl = `/api/images/${uploadResult.fileId}`

              // Store GridFS URL for later use
              gridfsImageMap.set(imageId, gridfsUrl)

              return {
                src: gridfsUrl,
                alt: imageId
              }
            } catch (error) {
              console.error('❌ Failed to upload image to GridFS:', error)
              // Fallback to base64 if GridFS fails
              const base64 = imageBuffer.toString('base64')
              const dataUrl = `data:${mimeType};base64,${base64}`
              const imageId = `EMBEDDED_IMAGE_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
              gridfsImageMap.set(imageId, dataUrl)

              return {
                src: dataUrl,
                alt: imageId
              }
            }
          })
        })
      })

      if (result.messages && result.messages.length > 0) {
        console.log(' Mammoth warnings:', result.messages)
      }

      // Convert HTML back to a text format that preserves image markers and data
      let content = result.value

      // Replace img tags with special markers that include GridFS URLs
      content = content
        .replace(/<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*>/g, (match, alt, src) => {
          // If it's an embedded image, preserve the GridFS URL
          if (gridfsImageMap.has(alt)) {
            return `[IMAGE:${alt}:${gridfsImageMap.get(alt)}]`
          }
          return alt
        })
        // Preserve superscript and subscript formatting
        .replace(/<sup>([^<]+)<\/sup>/g, '<sup>$1</sup>') // Keep superscript tags
        .replace(/<sub>([^<]+)<\/sub>/g, '<sub>$1</sub>') // Keep subscript tags
        .replace(/<p[^>]*>/g, '\n') // Paragraph breaks
        .replace(/<\/p>/g, '')
        .replace(/<br[^>]*>/g, '\n') // Line breaks
        .replace(/<(?!\/?(sup|sub)\b)[^>]*>/g, '') // Remove HTML tags except sup/sub
        .replace(/\n+/g, '\n') // Normalize line breaks
        .trim()

      console.log('🖼️ Extracted images (GridFS):', gridfsImageMap.size)
      return content
    } else {
      // Read as plain text file (.txt)
      console.log('📄 Reading .txt file...')
      const content = fs.readFileSync(filePath, 'utf8')
      return content
    }
  } catch (error) {
    console.error('❌ Error parsing document:', error)
    throw new Error(`Failed to parse document: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

// Parse questions from Word content
function parseWordContent(content: string) {
  const questions: DatabaseQuestion[] = []
  const lines = content.split('\n').map(line => line.trim()).filter(line => line)

  let currentQuestion: ParsedQuestion | null = null
  let questionIndex = 0
  let rawAnswerLines: string[] = [] // Store raw answer lines to reprocess

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Parse Question - Starts a new question block
    if (line.startsWith('Question:')) {
      // Save previous question
      if (currentQuestion?.question) {
        // Process any stored answer lines before finalizing
        processAnswerLines(currentQuestion, rawAnswerLines)
        questions.push(finalizeQuestion(currentQuestion, questionIndex))
        questionIndex++
      }

      currentQuestion = {
        question: line.replace('Question:', '').trim(),
        type: '1A', // Default type
        answer: [],
        correctAnswer: null,
        image: null
      }
      rawAnswerLines = [] // Reset for new question
    }

    // Parse Type - Can appear anywhere in the question block
    else if (line.startsWith('Type:') && currentQuestion) {
      const typeText = line.replace('Type:', '').trim().toLowerCase()
      let type: '1A' | '2A' | 'Form' | 'Writing' = '1A' // default

      if (typeText === '1a' || typeText.includes('1 đáp án') || typeText.includes('trắc nghiệm 1')) {
        type = '1A'
      } else if (typeText === '2a' || typeText.includes('2 đáp án') || typeText.includes('trắc nghiệm 2')) {
        type = '2A'
      } else if (typeText === 'form' || typeText.includes('điền') || typeText.includes('khuyết')) {
        type = 'Form'
      } else if (typeText === 'writing' || typeText.includes('tự luận') || typeText.includes('văn bản')) {
        type = 'Writing'
      }

      currentQuestion.type = type
      // Reprocess stored answer lines with correct type
      if (rawAnswerLines.length > 0) {
        processAnswerLines(currentQuestion, rawAnswerLines)
      }
    }

    // Parse Image - Can appear anywhere in the question block
    else if (line.startsWith('Image:') && currentQuestion) {
      const imagePath = line.replace('Image:', '').trim()
      if (imagePath) {
        currentQuestion.image = imagePath
      }
    }

    // Store answer lines for later processing
    else if (currentQuestion && (/^[A-D]\.\s/.test(line) || line.startsWith('Answer:'))) {
      rawAnswerLines.push(line)
    }
    // Bất kỳ dòng nào (text, hình ảnh) nằm sau Question: và trước khi có đáp án, thì nối vào đề bài
    else if (currentQuestion && rawAnswerLines.length === 0) {
      currentQuestion.question += '\n' + line
    }
  }

  // Add last question
  if (currentQuestion?.question) {
    processAnswerLines(currentQuestion, rawAnswerLines)
    questions.push(finalizeQuestion(currentQuestion, questionIndex))
  }

  console.log(`📊 Parsed ${questions.length} questions from Word file`)
  return questions
}

// Process answer lines based on question type
function processAnswerLines(question: ParsedQuestion, answerLines: string[]) {
  // Reset answers
  question.answer = []
  question.correctAnswer = null

  // Writing questions don't need to process answer lines
  if (question.type === 'Writing') {
    return
  }

  for (const line of answerLines) {
    if (question.type === 'Form' && line.startsWith('Answer:')) {
      const formAnswer = line.replace('Answer:', '').trim()
      if (formAnswer) {
        question.formAnswer = formAnswer
        question.correctAnswer = formAnswer
      }
    }
    else if (question.type !== 'Form' && /^[A-D]\.\s/.test(line)) {
      // Handle [#] marker that can be at the beginning or end
      const hasCorrectMarkerEnd = line.endsWith('[#]') || line.endsWith(' [#]')
      const hasCorrectMarkerStart = line.includes('[#]') && (line.includes('A. [#]') || line.includes('B. [#]') || line.includes('C. [#]') || line.includes('D. [#]'))
      const hasCorrectMarker = hasCorrectMarkerEnd || hasCorrectMarkerStart

      let answerText = line.replace(/^[A-D]\.\s/, '')

      // Remove [#] marker from beginning or end
      if (hasCorrectMarkerStart) {
        answerText = answerText.replace(/^\[#\]\s*/, '').trim()
      } else if (hasCorrectMarkerEnd) {
        answerText = answerText.replace(/\s*\[#\]$/, '').trim()
      }

      // Keep [IMAGE:id:url] markers - will convert to [IMG:uuid] in finalizeQuestion
      question.answer.push(answerText)

      if (hasCorrectMarker) {
        if (question.type === '1A') {
          question.correctAnswer = answerText
        } else if (question.type === '2A') {
          if (!Array.isArray(question.correctAnswer)) {
            question.correctAnswer = []
          }
          (question.correctAnswer as string[]).push(answerText)
        }
      }
    }
  }
}

function finalizeQuestion(question: ParsedQuestion, index: number): DatabaseQuestion {
  // Validate question
  if (!question.question) {
    throw new Error(`Câu hỏi ${index + 1}: Thiếu nội dung câu hỏi`)
  }

  // Global imageMap for this question
  let questionImageMap: Record<string, string> = {}

  // Process embedded image markers in question text: [IMAGE:id:url] -> <img> -> [IMG:uuid]
  const originalQuestionText = question.question
  let processedQuestionText = question.question.replace(/\[IMAGE:([^:]+):([^\]]+)\]/g, (match, imageId, imageUrl) => {
    console.log('🖼️ Converting question image:', { imageId, imageUrl: imageUrl.substring(0, 50) + '...' })
    // Return HTML img tag temporarily
    return `<img src="${imageUrl}" alt="Embedded Image" data-image-id="${imageId}" style="max-width:300px;max-height:200px;"/>`
  })

  // Convert <img> tags to [IMG:uuid] format
  if (processedQuestionText.includes('<img')) {
    const { formatted, imageMap } = convertAnswerToIdFormat(processedQuestionText)
    processedQuestionText = formatted
    questionImageMap = { ...questionImageMap, ...imageMap }
    console.log('📝 Question converted to UUID format:', {
      before: originalQuestionText.substring(0, 100),
      after: processedQuestionText.substring(0, 100),
      imageMapSize: Object.keys(imageMap).length
    })
  }

  question.question = processedQuestionText

  console.log(`📝 Finalizing question ${index + 1}:`, {
    question: question.question.substring(0, 50) + '...',
    type: question.type,
    answerCount: question.answer.length,
    correctAnswer: question.correctAnswer
  })

  if (question.type === 'Writing') {
    // Writing questions don't need answers or correct answers
    return {
      _id: new ObjectId(),
      questionText: question.question,
      questionType: question.type,
      answer1: '',
      answer2: '',
      answer3: '',
      answer4: '',
      correctAnswer: '', // No correct answer for Writing
      correctAnswer2: '', // Empty for Writing
      image: question.image || '',
      level: 'understand',
      imageMap: Object.keys(questionImageMap).length > 0 ? questionImageMap : undefined
    }
  } else if (question.type === 'Form') {
    if (!question.formAnswer) {
      throw new Error(`Câu hỏi ${index + 1}: Form question thiếu trường Answer`)
    }

    // Convert [IMAGE:] in formAnswer to [IMG:uuid]
    let processedFormAnswer = question.formAnswer.replace(/\[IMAGE:([^:]+):([^\]]+)\]/g, (match, imageId, imageUrl) => {
      return `<img src="${imageUrl}" alt="Form Image" data-image-id="${imageId}"/>`
    })

    if (processedFormAnswer.includes('<img')) {
      const { formatted, imageMap } = convertAnswerToIdFormat(processedFormAnswer)
      processedFormAnswer = formatted
      questionImageMap = { ...questionImageMap, ...imageMap }
    }

    // Database format for Form questions
    return {
      _id: new ObjectId(),
      questionText: question.question,
      questionType: question.type,
      answer1: '',
      answer2: '',
      answer3: '',
      answer4: '',
      correctAnswer: processedFormAnswer, // Form answer goes to correctAnswer
      correctAnswer2: '', // Empty for Form
      image: question.image || '',
      level: 'understand',
      imageMap: Object.keys(questionImageMap).length > 0 ? questionImageMap : undefined
    }
  } else {
    // 1A or 2A - Check if we have answers (skip for Writing questions)
    if (!question.answer || question.answer.length === 0) {
      throw new Error(`Câu hỏi ${index + 1}: Không tìm thấy đáp án A, B, C, D`)
    }

    // Convert [IMAGE:id:url] in answers to [IMG:uuid] format
    const processedAnswers = question.answer.map(ans => {
      let processed = ans.replace(/\[IMAGE:([^:]+):([^\]]+)\]/g, (match, imageId, imageUrl) => {
        return `<img src="${imageUrl}" alt="Answer Image" data-image-id="${imageId}"/>`
      })

      if (processed.includes('<img')) {
        const { formatted, imageMap } = convertAnswerToIdFormat(processed)
        questionImageMap = { ...questionImageMap, ...imageMap }
        return formatted
      }
      return processed
    })

    // Ensure we have exactly 4 answers (pad with empty strings if needed)
    while (processedAnswers.length < 4) {
      processedAnswers.push('')
    }

    if (!question.correctAnswer) {
      console.log(`❌ Question ${index + 1} missing correct answer:`, question)
      throw new Error(`Câu hỏi ${index + 1}: Thiếu đáp án đúng (đánh dấu bằng [#])`)
    }

    // Convert correctAnswer(s) from [IMAGE:] to [IMG:uuid]
    let processedCorrectAnswers: string[] = []
    if (Array.isArray(question.correctAnswer)) {
      processedCorrectAnswers = question.correctAnswer.map(ans => {
        let processed = ans.replace(/\[IMAGE:([^:]+):([^\]]+)\]/g, (match, imageId, imageUrl) => {
          return `<img src="${imageUrl}" alt="Correct Answer" data-image-id="${imageId}"/>`
        })

        if (processed.includes('<img')) {
          const { formatted, imageMap } = convertAnswerToIdFormat(processed)
          questionImageMap = { ...questionImageMap, ...imageMap }
          return formatted
        }
        return processed
      })
    } else {
      let processed = question.correctAnswer.replace(/\[IMAGE:([^:]+):([^\]]+)\]/g, (match, imageId, imageUrl) => {
        return `<img src="${imageUrl}" alt="Correct Answer" data-image-id="${imageId}"/>`
      })

      if (processed.includes('<img')) {
        const { formatted, imageMap } = convertAnswerToIdFormat(processed)
        questionImageMap = { ...questionImageMap, ...imageMap }
        processedCorrectAnswers = [formatted]
      } else {
        processedCorrectAnswers = [processed]
      }
    }

    console.log(`📝 Finalizing question ${index + 1}:`, {
      question: question.question.substring(0, 50) + '...',
      type: question.type,
      answerCount: processedAnswers.length,
      correctAnswerCount: processedCorrectAnswers.length,
      imageMapSize: Object.keys(questionImageMap).length,
      hasCorrectAnswer: !!question.correctAnswer
    })

    // Auto-detect type based on correct answers if not explicitly set
    if (processedCorrectAnswers.length === 2) {
      question.type = '2A'
    } else if (processedCorrectAnswers.length === 1) {
      question.type = '1A'
    }

    if (question.type === '1A' && processedCorrectAnswers.length > 1) {
      throw new Error(`Câu hỏi ${index + 1}: Type 1A chỉ được có 1 đáp án đúng`)
    }

    if (question.type === '2A') {
      if (processedCorrectAnswers.length !== 2) {
        throw new Error(`Câu hỏi ${index + 1}: Type 2A cần đúng 2 đáp án đúng`)
      }
    }

    // Database format for multiple choice questions
    return {
      _id: new ObjectId(),
      questionText: question.question,
      questionType: question.type,
      answer1: processedAnswers[0] || '',
      answer2: processedAnswers[1] || '',
      answer3: processedAnswers[2] || '',
      answer4: processedAnswers[3] || '',
      correctAnswer: processedCorrectAnswers[0] || '', // First correct answer in [IMG:uuid] format
      correctAnswer2: processedCorrectAnswers[1] || '', // Second correct answer (for 2A type)
      image: question.image || '',
      level: 'understand',
      imageMap: Object.keys(questionImageMap).length > 0 ? questionImageMap : undefined
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    // For now, skip authentication for testing
    // const session = await getServerSession(authOptions)
    // if (!session?.user) {
    //   return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    // }

    // Parse form data
    const data = await request.formData()
    const file = data.get('file') as File

    if (!file) {
      return NextResponse.json(
        { error: 'No file uploaded' },
        { status: 400 }
      )
    }

    // Validate file type
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
      'application/msword', // .doc
      'text/plain' // .txt for testing
    ]

    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Please upload .docx, .doc, or .txt file' },
        { status: 400 }
      )
    }

    // Use /tmp directory for Vercel serverless environment
    const uploadsDir = process.env.VERCEL ? '/tmp' : path.join(process.cwd(), 'uploads', 'word')
    if (!process.env.VERCEL && !fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true })
    }

    // Save file temporarily
    const fileName = `${Date.now()}_${file.name}`
    const filePath = path.join(uploadsDir, fileName)

    const buffer = await file.arrayBuffer()
    fs.writeFileSync(filePath, Buffer.from(buffer))

    try {
      // Parse Word document
      const content = await parseWordDocument(filePath)
      const questions = parseWordContent(content)

      // Clean up temporary file
      fs.unlinkSync(filePath)

      return NextResponse.json({
        success: true,
        questions: questions,
        total: questions.length,
        summary: {
          total: questions.length,
          type1A: questions.filter(q => q.questionType === '1A').length,
          type2A: questions.filter(q => q.questionType === '2A').length,
          typeForm: questions.filter(q => q.questionType === 'Form').length,
          typeWriting: questions.filter(q => q.questionType === 'Writing').length,
          withImages: questions.filter(q => q.image).length
        }
      })

    } catch (parseError) {
      // Clean up file on error
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
      }
      throw parseError
    }

  } catch (error: any) {
    console.error('Word upload error:', error)
    return NextResponse.json(
      {
        error: error.message || 'Failed to process Word document',
        details: error.stack
      },
      { status: 500 }
    )
  }
}

// Handle GET requests (for testing)
export async function GET() {
  return NextResponse.json({
    message: 'Word upload API endpoint',
    supportedFormats: ['.docx', '.doc', '.txt'],
    maxSize: '10MB',
    features: [
      'Multiple question types (1A, 2A, Form, Writing)',
      'Image support',
      'Writing questions (no A,B,C,D answers needed)',
      'AI analysis for Form questions',
      'Format validation'
    ]
  })
}
