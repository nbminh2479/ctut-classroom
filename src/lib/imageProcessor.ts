import { uploadFileToGridFS } from '@/lib/gridfs'
import { ObjectId } from 'mongodb'

export interface ImageExtractionResult {
  originalHtml: string
  processedHtml: string
  imageIds: string[]
  imageCount: number
}

/**
 * Extract images from HTML content and store them in GridFS
 * Replace base64 images with GridFS URLs
 */
export async function extractAndStoreImages(
  htmlContent: string,
  metadata: {
    studentId?: string
    testId: string
    questionIndex?: number
    sessionId?: string
    type: 'question' | 'answer' | 'form'
  }
): Promise<ImageExtractionResult> {
  if (!htmlContent || typeof htmlContent !== 'string') {
    return {
      originalHtml: htmlContent || '',
      processedHtml: htmlContent || '',
      imageIds: [],
      imageCount: 0
    }
  }

  const imageIds: string[] = []
  let processedHtml = htmlContent

  // Regex to find base64 images in HTML
  const base64ImageRegex = /<img[^>]+src="data:image\/([^;]+);base64,([^"]+)"[^>]*>/gi
  const matches = Array.from(htmlContent.matchAll(base64ImageRegex))

  console.log(`🖼️ Found ${matches.length} base64 images to process`)

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i]
    const fullImgTag = match[0]
    const imageFormat = match[1] // jpeg, png, etc.
    const base64Data = match[2]

    try {
      // Convert base64 to buffer
      const imageBuffer = Buffer.from(base64Data, 'base64')
      
      // Generate filename
      const filename = `${metadata.type}_image_${Date.now()}_${i + 1}.${imageFormat}`
      
      // Determine MIME type
      const mimeType = `image/${imageFormat}`

      // Upload to GridFS
      const uploadResult = await uploadFileToGridFS(
        imageBuffer,
        filename,
        mimeType,
        {
          studentId: metadata.studentId || 'system',
          testId: metadata.testId,
          questionIndex: metadata.questionIndex || -1,
          sessionId: metadata.sessionId || 'system'
        }
      )

      imageIds.push(uploadResult.fileId)

      // Replace base64 img with GridFS URL
      const newImgTag = fullImgTag.replace(
        /src="data:image\/[^;]+;base64,[^"]+"/,
        `src="/api/images/${uploadResult.fileId}"`
      )

      processedHtml = processedHtml.replace(fullImgTag, newImgTag)

      console.log(`✅ Image ${i + 1} processed:`, {
        fileId: uploadResult.fileId,
        filename,
        size: imageBuffer.length,
        originalSize: base64Data.length
      })

    } catch (error) {
      console.error(`❌ Error processing image ${i + 1}:`, error)
      // Keep original base64 if GridFS upload fails
    }
  }

  console.log(`📊 Image extraction summary:`, {
    totalFound: matches.length,
    successful: imageIds.length,
    failed: matches.length - imageIds.length
  })

  return {
    originalHtml: htmlContent,
    processedHtml,
    imageIds,
    imageCount: imageIds.length
  }
}

/**
 * Process question data and extract images
 */
export async function processQuestionImages(
  question: any,
  testId: string,
  questionIndex: number
): Promise<{
  processedQuestion: any
  questionImageIds: string[]
  answerImageIds: string[]
}> {
  const questionImageIds: string[] = []
  const answerImageIds: string[] = []
  
  const processedQuestion = { ...question }

  try {
    // Process main question text
    if (question.question && typeof question.question === 'string') {
      const questionResult = await extractAndStoreImages(question.question, {
        testId,
        questionIndex,
        type: 'question'
      })
      processedQuestion.question = questionResult.processedHtml
      questionImageIds.push(...questionResult.imageIds)
    }

    // Process answers
    if (question.answers && Array.isArray(question.answers)) {
      const processedAnswers = []
      
      for (let i = 0; i < question.answers.length; i++) {
        const answer = question.answers[i]
        
        if (typeof answer === 'string') {
          const answerResult = await extractAndStoreImages(answer, {
            testId,
            questionIndex,
            type: 'answer'
          })
          processedAnswers.push(answerResult.processedHtml)
          answerImageIds.push(...answerResult.imageIds)
        } else {
          processedAnswers.push(answer)
        }
      }
      
      processedQuestion.answers = processedAnswers
    }

    console.log(`✅ Question ${questionIndex} processed:`, {
      questionImages: questionImageIds.length,
      answerImages: answerImageIds.length,
      totalImages: questionImageIds.length + answerImageIds.length
    })

  } catch (error) {
    console.error(`❌ Error processing question ${questionIndex}:`, error)
    // Return original question if processing fails
  }

  return {
    processedQuestion,
    questionImageIds,
    answerImageIds
  }
}

/**
 * Batch process all questions in a test
 */
export async function processTestImages(
  questions: any[],
  testId: string
): Promise<{
  processedQuestions: any[]
  totalImageIds: string[]
  imageStats: {
    totalQuestions: number
    questionsWithImages: number
    totalImages: number
    questionImages: number
    answerImages: number
  }
}> {
  console.log(`🔄 Pre-checking ${questions.length} questions for base64 images...`)
  
  // Fast pre-check: See if there are any base64 images to process
  let hasBase64Images = false
  const base64Regex = /data:image\/[^;]+;base64,/
  
  for (const question of questions) {
    if (question.question && base64Regex.test(question.question)) {
      hasBase64Images = true
      break
    }
    if (question.answers && Array.isArray(question.answers)) {
      for (const answer of question.answers) {
        if (typeof answer === 'string' && base64Regex.test(answer)) {
          hasBase64Images = true
          break
        }
      }
      if (hasBase64Images) break
    }
    if (question.image && base64Regex.test(question.image)) {
      hasBase64Images = true
      break
    }
  }

  if (!hasBase64Images) {
    console.log(`⚡ No base64 images found - skipping image processing for performance`)
    return {
      processedQuestions: questions, // Return as-is
      totalImageIds: [],
      imageStats: {
        totalQuestions: questions.length,
        questionsWithImages: 0,
        totalImages: 0,
        questionImages: 0,
        answerImages: 0
      }
    }
  }

  const processedQuestions = []
  const allImageIds: string[] = []
  let questionsWithImages = 0
  let totalQuestionImages = 0
  let totalAnswerImages = 0

  console.log(`🔄 Processing ${questions.length} questions for base64 images...`)

  for (let i = 0; i < questions.length; i++) {
    const question = questions[i]
    
    const result = await processQuestionImages(question, testId, i)
    
    processedQuestions.push(result.processedQuestion)
    allImageIds.push(...result.questionImageIds, ...result.answerImageIds)
    
    if (result.questionImageIds.length > 0 || result.answerImageIds.length > 0) {
      questionsWithImages++
    }
    
    totalQuestionImages += result.questionImageIds.length
    totalAnswerImages += result.answerImageIds.length
  }

  const imageStats = {
    totalQuestions: questions.length,
    questionsWithImages,
    totalImages: allImageIds.length,
    questionImages: totalQuestionImages,
    answerImages: totalAnswerImages
  }

  console.log(`📊 Batch processing complete:`, imageStats)

  return {
    processedQuestions,
    totalImageIds: allImageIds,
    imageStats
  }
}