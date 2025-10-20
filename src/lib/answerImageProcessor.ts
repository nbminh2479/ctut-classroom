import { uploadFileToGridFS } from '@/lib/gridfs'

/**
 * Process answer content and convert base64 images to GridFS URLs
 */
export async function processAnswerImages(
  answerContent: any,
  metadata: {
    studentId: string
    testId: string
    questionIndex: number
    sessionId: string
  }
): Promise<any> {
  // Handle different types of answer content
  if (typeof answerContent === 'string') {
    // Fast check: Skip processing if no base64 images detected
    if (!answerContent.includes('data:image/')) {
      return answerContent
    }
    
    // Check if it's base64 image string
    if (answerContent.startsWith('data:image/')) {
      return await convertBase64ToGridFS(answerContent, metadata)
    }
    
    // Check if it contains HTML with base64 images
    if (answerContent.includes('<img') && answerContent.includes('data:image/')) {
      return await processHTMLImages(answerContent, metadata)
    }
    
    return answerContent
  }
  
  // Handle array of answers (for multiple choice)
  if (Array.isArray(answerContent)) {
    const processedAnswers = []
    for (const answer of answerContent) {
      processedAnswers.push(await processAnswerImages(answer, metadata))
    }
    return processedAnswers
  }
  
  // Handle object answers (for form data)
  if (answerContent && typeof answerContent === 'object') {
    const processedAnswer: any = {}
    for (const [key, value] of Object.entries(answerContent)) {
      processedAnswer[key] = await processAnswerImages(value, metadata)
    }
    return processedAnswer
  }
  
  return answerContent
}

/**
 * Convert single base64 image to GridFS URL
 */
async function convertBase64ToGridFS(
  base64String: string,
  metadata: {
    studentId: string
    testId: string
    questionIndex: number
    sessionId: string
  }
): Promise<string> {
  try {
    // Parse base64 string: data:image/png;base64,iVBORw0KGgo...
    const matches = base64String.match(/^data:image\/([^;]+);base64,(.+)$/)
    if (!matches) {
      return base64String // Not a valid base64 image
    }
    
    const [, imageFormat, base64Data] = matches
    const imageBuffer = Buffer.from(base64Data, 'base64')
    
    // Generate filename
    const filename = `answer_image_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${imageFormat}`
    const mimeType = `image/${imageFormat}`
    
    // Upload to GridFS
    const uploadResult = await uploadFileToGridFS(
      imageBuffer,
      filename,
      mimeType,
      metadata
    )
    
    console.log('✅ Answer image converted to GridFS:', {
      fileId: uploadResult.fileId,
      originalSize: base64String.length,
      newSize: `/api/images/${uploadResult.fileId}`.length
    })
    
    return `/api/images/${uploadResult.fileId}`
    
  } catch (error) {
    console.error('❌ Failed to convert answer image to GridFS:', error)
    return base64String // Fallback to original
  }
}

/**
 * Process HTML content and convert embedded base64 images to GridFS URLs
 */
async function processHTMLImages(
  htmlContent: string,
  metadata: {
    studentId: string
    testId: string
    questionIndex: number
    sessionId: string
  }
): Promise<string> {
  const base64ImageRegex = /<img[^>]+src="(data:image\/[^;]+;base64,[^"]+)"[^>]*>/gi
  let processedHtml = htmlContent
  let match
  let imageCount = 0
  
  // Process each base64 image found in HTML
  while ((match = base64ImageRegex.exec(htmlContent)) !== null) {
    const [fullImgTag, base64Src] = match
    
    try {
      const gridfsUrl = await convertBase64ToGridFS(base64Src, {
        ...metadata,
        questionIndex: metadata.questionIndex + (imageCount * 0.1) // Sub-index for multiple images
      })
      
      // Replace the src attribute in the img tag
      const newImgTag = fullImgTag.replace(base64Src, gridfsUrl)
      processedHtml = processedHtml.replace(fullImgTag, newImgTag)
      
      imageCount++
    } catch (error) {
      console.error('❌ Failed to process HTML image:', error)
      // Keep original on failure
    }
  }
  
  if (imageCount > 0) {
    console.log(`✅ Processed ${imageCount} images in answer HTML`)
  }
  
  return processedHtml
}