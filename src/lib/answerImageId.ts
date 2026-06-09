/**
 * Utility functions for managing answer images with unique IDs
 * Format: "text[IMG:imageId]" or "[IMG:imageId]" for image-only answers
 */

import { v4 as uuidv4 } from 'uuid'

// Generate unique image ID
export function generateImageId(): string {
  return `img-${uuidv4()}`
}

// Extract image ID from img tag
export function extractImageIdFromTag(imgTag: string): string | null {
  // Try to extract from data-image-id attribute
  const match = imgTag.match(/data-image-id="([^"]+)"/)
  if (match) return match[1]
  
  // Generate new ID if not found
  return generateImageId()
}

// Convert img tag to [IMG:id] marker
export function convertImgTagToMarker(imgTag: string, imageId?: string): string {
  const id = imageId || extractImageIdFromTag(imgTag)
  return `[IMG:${id}]`
}

// Convert answer with img tags to format with image IDs
export function convertAnswerToIdFormat(answer: string): { 
  formatted: string
  imageMap: Record<string, string> // imageId -> imageData (base64 or URL)
} {
  const imageMap: Record<string, string> = {}
  
  // Find all img tags
  const imgRegex = /<img[^>]*>/g
  const imgTags = answer.match(imgRegex) || []
  
  let formatted = answer
  imgTags.forEach(imgTag => {
    // Extract image ID or generate new
    let imageId = extractImageIdFromTag(imgTag)
    
    // Extract src
    const srcMatch = imgTag.match(/src="([^"]+)"/)
    const imageSrc = srcMatch ? srcMatch[1] : ''
    
    // Store in map
    if (!imageId) {
      imageId = generateImageId()
    }
    imageMap[imageId] = imageSrc
    
    // Replace img tag with marker
    formatted = formatted.replace(imgTag, `[IMG:${imageId}]`)
  })
  
  return { formatted, imageMap }
}

// Convert [IMG:id] markers back to img tags for display
export function convertIdFormatToImgTag(
  formatted: string, 
  imageMap: Record<string, string>
): string {
  const markerRegex = /\[IMG:([^\]]+)\]/g
  
  return formatted.replace(markerRegex, (match, imageId) => {
    const imageSrc = imageMap[imageId]
    if (!imageSrc) return match // Keep marker if no image found
    
    return `<img src="${imageSrc}" alt="Answer Image" data-image-id="${imageId}" loading="lazy" decoding="async" style="max-width:200px;max-height:200px;display:block;margin-top:8px;" />`
  })
}

// Parse answer to extract text and image IDs separately
export function parseAnswerFormat(formatted: string): {
  text: string
  imageIds: string[]
} {
  const imageIds: string[] = []
  const markerRegex = /\[IMG:([^\]]+)\]/g
  
  let match
  while ((match = markerRegex.exec(formatted)) !== null) {
    imageIds.push(match[1])
  }
  
  // Remove all image markers to get text only
  const text = formatted.replace(/\[IMG:[^\]]+\]/g, '').trim()
  
  return { text, imageIds }
}

// Check if answer has images
export function hasImages(formatted: string): boolean {
  return /\[IMG:[^\]]+\]/.test(formatted)
}

// Compare two answers (handles both old format and new format)
export function compareAnswers(answer1: string, answer2: string): boolean {
  if (!answer1 || !answer2) return false
  
  const hasImg1 = answer1.includes('[IMG:') || answer1.includes('<img')
  const hasImg2 = answer2.includes('[IMG:') || answer2.includes('<img')
  
  // If BOTH have images, we need to compare BOTH text AND image IDs
  if (hasImg1 && hasImg2) {
    // Convert both to [IMG:uuid] format
    let normalized1 = answer1
    let normalized2 = answer2
    
    // Convert <img> tags to [IMG:uuid] if present
    if (answer1.includes('<img')) {
      const { formatted } = convertAnswerToIdFormat(answer1)
      normalized1 = formatted
    }
    if (answer2.includes('<img')) {
      const { formatted } = convertAnswerToIdFormat(answer2)
      normalized2 = formatted
    }
    
    // Parse both to extract text and imageIds
    const parsed1 = parseAnswerFormat(normalized1)
    const parsed2 = parseAnswerFormat(normalized2)
    
    // Compare text parts
    const textMatch = parsed1.text.toLowerCase().trim() === parsed2.text.toLowerCase().trim()
    
    // Compare image IDs (must have same images in same order)
    const imageIdsMatch = JSON.stringify(parsed1.imageIds) === JSON.stringify(parsed2.imageIds)
    
    // Both text and images must match
    return textMatch && imageIdsMatch
  }
  
  // If only one or neither has images, compare text content only
  const normalize = (str: string) => {
    if (!str) return ''
    
    return String(str)
      // Remove [IMG:xxx] markers
      .replace(/\[IMG:[^\]]+\]/g, '')
      // Remove <img> tags
      .replace(/<img[^>]*>/g, '')
      // Normalize whitespace
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
  }
  
  const normalized1 = normalize(answer1)
  const normalized2 = normalize(answer2)
  
  return normalized1 === normalized2
}

// Compare answers WITH imageMap from question (for test grading)
// This handles the case where student answer has EMBEDDED_IMAGE_xxx
// and correct answer has <img src="/api/images/..."> with matching imageMap
export function compareAnswersWithImageMap(
  studentAnswer: string,
  correctAnswer: string,
  questionImageMap?: Record<string, string>
): boolean {
  if (!studentAnswer || !correctAnswer) return false
  
  const hasImgStudent = studentAnswer.includes('[IMG:')
  const hasImgCorrect = correctAnswer.includes('<img') || correctAnswer.includes('[IMG:')
  
  // If both have images and question has imageMap
  if (hasImgStudent && hasImgCorrect && questionImageMap) {
    // Parse student answer to get EMBEDDED_IMAGE IDs
    const parsedStudent = parseAnswerFormat(studentAnswer)
    
    // Parse correct answer
    let normalizedCorrect = correctAnswer
    if (correctAnswer.includes('<img')) {
      const { formatted } = convertAnswerToIdFormat(correctAnswer)
      normalizedCorrect = formatted
    }
    const parsedCorrect = parseAnswerFormat(normalizedCorrect)
    
    // Compare text
    const textMatch = parsedStudent.text.toLowerCase().trim() === parsedCorrect.text.toLowerCase().trim()
    
    // Compare images by checking if student's EMBEDDED_IMAGE IDs exist in questionImageMap
    if (parsedStudent.imageIds.length !== parsedCorrect.imageIds.length) {
      return false
    }
    
    // For pure image answers (no text), check if all student image IDs are in the imageMap
    if (parsedStudent.text === '' && parsedCorrect.text === '') {
      // All student image IDs must exist in questionImageMap
      const allImagesValid = parsedStudent.imageIds.every(imgId => {
        return questionImageMap.hasOwnProperty(imgId)
      })
      return allImagesValid && parsedStudent.imageIds.length === parsedCorrect.imageIds.length
    }
    
    // For answers with text + images
    return textMatch && parsedStudent.imageIds.length === parsedCorrect.imageIds.length
  }
  
  // Fallback to regular comparison
  return compareAnswers(studentAnswer, correctAnswer)
}

// Compare arrays for 2A questions and calculate partial score
// Returns: { isCorrect: boolean, score: number }
// score: 0 (wrong), 0.5 (1/2 correct), 1 (all correct)
export function compare2AAnswers(
  studentAnswers: string | string[], 
  correctAnswers: string | string[]
): { isCorrect: boolean, score: number } {
  // Normalize to arrays
  const studentArr = Array.isArray(studentAnswers) ? studentAnswers : [studentAnswers]
  const correctArr = Array.isArray(correctAnswers) ? correctAnswers : [correctAnswers]
  
  // Count correct matches
  let correctCount = 0
  studentArr.forEach(studentAns => {
    if (correctArr.some(correctAns => compareAnswers(studentAns, correctAns))) {
      correctCount++
    }
  })
  
  // Calculate score
  const totalCorrect = correctArr.length
  if (totalCorrect === 0) return { isCorrect: false, score: 0 }
  
  const scoreRatio = correctCount / totalCorrect
  
  // For 2A: 0 correct = 0 points, 1 correct = 0.5 points, 2 correct = 1 point
  return {
    isCorrect: correctCount === totalCorrect,
    score: scoreRatio
  }
}
