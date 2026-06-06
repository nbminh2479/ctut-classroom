import { ObjectId } from 'mongodb'
import { GoogleGenerativeAI } from '@google/generative-ai'

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY || '')

interface TextChunk {
  _id: ObjectId
  materialId: string
  chunkIndex: number
  content: string
  tokenCount: number
  embedding?: number[]
  metadata: {
    startPosition: number
    endPosition: number
    source: 'text' | 'ocr'
    pageNumber?: number
    confidence?: number
  }
}

interface ChunkingOptions {
  maxTokens: number
  overlap: number
  preserveSentences: boolean
}

export async function chunkText(
  text: string, 
  materialId: string, 
  options: ChunkingOptions = {
    maxTokens: 800,
    overlap: 100,
    preserveSentences: true
  }
): Promise<TextChunk[]> {
  try {
    if (!text || text.trim().length === 0) {
      return []
    }

    const chunks: TextChunk[] = []
    let currentPosition = 0
    let chunkIndex = 0

    // Split by sentences first for better context preservation
    const sentences = splitIntoSentences(text)
    let currentChunk = ''
    let currentTokens = 0
    let chunkStartPosition = 0

    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i]
      const sentenceTokens = estimateTokens(sentence)

      // If adding this sentence would exceed max tokens, save current chunk
      if (currentTokens + sentenceTokens > options.maxTokens && currentChunk.length > 0) {
        const chunk = createChunk(
          materialId,
          chunkIndex,
          currentChunk.trim(),
          chunkStartPosition,
          currentPosition,
          currentTokens
        )
        chunks.push(chunk)
        chunkIndex++

        // Start new chunk with overlap
        if (options.overlap > 0) {
          const overlapText = getOverlapText(currentChunk, options.overlap)
          currentChunk = overlapText
          currentTokens = estimateTokens(overlapText)
          chunkStartPosition = currentPosition - overlapText.length
        } else {
          currentChunk = ''
          currentTokens = 0
          chunkStartPosition = currentPosition
        }
      }

      currentChunk += (currentChunk ? ' ' : '') + sentence
      currentTokens += sentenceTokens
      currentPosition += sentence.length + 1
    }

    // Add final chunk if there's content
    if (currentChunk.trim().length > 0) {
      const chunk = createChunk(
        materialId,
        chunkIndex,
        currentChunk.trim(),
        chunkStartPosition,
        currentPosition,
        currentTokens
      )
      chunks.push(chunk)
    }

    return chunks
  } catch (error) {
    console.error('Error chunking text:', error)
    throw error
  }
}

function splitIntoSentences(text: string): string[] {
  // Split by common Vietnamese sentence endings
  const sentences = text
    .split(/[.!?](?=\s|$)/)
    .map(s => s.trim())
    .filter(s => s.length > 0)

  return sentences
}

function estimateTokens(text: string): number {
  // Rough estimate: ~3.5 characters per token for Vietnamese
  return Math.ceil(text.length / 3.5)
}

function getOverlapText(text: string, overlapTokens: number): string {
  const words = text.split(' ')
  const overlapWords = Math.min(overlapTokens, words.length)
  return words.slice(-overlapWords).join(' ')
}

function createChunk(
  materialId: string,
  chunkIndex: number,
  content: string,
  startPosition: number,
  endPosition: number,
  tokenCount: number
): TextChunk {
  return {
    _id: new ObjectId(),
    materialId,
    chunkIndex,
    content,
    tokenCount,
    metadata: {
      startPosition,
      endPosition,
      source: 'text'
    }
  }
}

export async function generateEmbeddings(chunks: TextChunk[]): Promise<TextChunk[]> {
  try {
    const chunksWithEmbeddings: TextChunk[] = []

    // Process chunks in batches to avoid rate limits
    const batchSize = 10
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize)
      
      const embeddings = await Promise.all(
        batch.map(async (chunk) => {
          try {
            const model = genAI.getGenerativeModel({ model: 'gemini-embedding-2' })
            const result = await model.embedContent(chunk.content)
            return result.embedding.values || []
          } catch (error) {
            console.error(`Error generating embedding for chunk ${chunk.chunkIndex}:`, error)
            return []
          }
        })
      )

      // Add embeddings to chunks
      batch.forEach((chunk, index) => {
        chunksWithEmbeddings.push({
          ...chunk,
          embedding: embeddings[index]
        })
      })

      // Small delay between batches
      if (i + batchSize < chunks.length) {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }

    return chunksWithEmbeddings
  } catch (error) {
    console.error('Error generating embeddings:', error)
    // Return chunks without embeddings if embedding fails
    return chunks
  }
}

export async function findSimilarChunks(
  query: string,
  materialIds: string[],
  limit: number = 5
): Promise<{
  chunks: Array<TextChunk & { similarity: number }>
  queryEmbedding: number[]
}> {
  try {
    // Generate embedding for query
    const model = genAI.getGenerativeModel({ model: 'gemini-embedding-2' })
    const queryResult = await model.embedContent(query)
    const queryEmbedding = queryResult.embedding.values || []

    if (queryEmbedding.length === 0) {
      return { chunks: [], queryEmbedding: [] }
    }

    // This is a placeholder for vector similarity search
    // In production, you'd use a vector database like Pinecone, Weaviate, or MongoDB Atlas Vector Search
    
    // For now, we'll do a simple text-based search as fallback
    const { connectDB } = await import('@/lib/mongodb')
    const db = await connectDB()
    const chunksCollection = db.collection('text_chunks')

    const chunks = await chunksCollection
      .find({
        materialId: { $in: materialIds },
        content: { $regex: query, $options: 'i' }
      })
      .limit(limit)
      .toArray()

    const chunksWithSimilarity = chunks.map((chunk: any) => ({
      ...chunk,
      similarity: calculateTextSimilarity(query, chunk.content)
    }))

    // Sort by similarity
    chunksWithSimilarity.sort((a: any, b: any) => b.similarity - a.similarity)

    return {
      chunks: chunksWithSimilarity,
      queryEmbedding
    }
  } catch (error) {
    console.error('Error finding similar chunks:', error)
    return { chunks: [], queryEmbedding: [] }
  }
}

function calculateTextSimilarity(query: string, text: string): number {
  // Simple text similarity based on common words
  const queryWords = query.toLowerCase().split(/\s+/)
  const textWords = text.toLowerCase().split(/\s+/)
  
  const commonWords = queryWords.filter(word => textWords.includes(word))
  return commonWords.length / Math.max(queryWords.length, textWords.length)
}

export async function optimizeChunks(chunks: TextChunk[]): Promise<TextChunk[]> {
  try {
    // Remove very short chunks (less than 50 characters)
    const validChunks = chunks.filter(chunk => chunk.content.length >= 50)

    // Merge very similar adjacent chunks
    const optimizedChunks: TextChunk[] = []
    for (let i = 0; i < validChunks.length; i++) {
      const currentChunk = validChunks[i]
      const nextChunk = validChunks[i + 1]

      if (nextChunk && calculateTextSimilarity(currentChunk.content, nextChunk.content) > 0.8) {
        // Merge chunks
        const mergedChunk: TextChunk = {
          ...currentChunk,
          content: currentChunk.content + ' ' + nextChunk.content,
          tokenCount: currentChunk.tokenCount + nextChunk.tokenCount,
          metadata: {
            ...currentChunk.metadata,
            endPosition: nextChunk.metadata.endPosition
          }
        }
        optimizedChunks.push(mergedChunk)
        i++ // Skip next chunk as it's been merged
      } else {
        optimizedChunks.push(currentChunk)
      }
    }

    return optimizedChunks
  } catch (error) {
    console.error('Error optimizing chunks:', error)
    return chunks
  }
}
