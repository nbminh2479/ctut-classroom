import { ObjectId } from 'mongodb'
import { GoogleGenerativeAI } from '@google/generative-ai'

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY || '')

// Global In-Memory Cache for RAG Chunks to prevent MongoDB M0 overload during high concurrency
const globalChunksCache = new Map<string, { promise: Promise<any[]>, timestamp: number }>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour TTL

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

      // Add embeddings to chunks.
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
  chunks: Array<TextChunk & { similarity: number; materialTitle?: string }>
  queryEmbedding: number[]
}> {
  try {
    if (materialIds.length === 0) {
      return { chunks: [], queryEmbedding: [] }
    }

    // Generate embedding for query using Gemini with fallback
    let queryEmbedding: number[] = []
    try {
      const model = genAI.getGenerativeModel({ model: 'gemini-embedding-2' })
      const queryResult = await model.embedContent(query)
      queryEmbedding = queryResult.embedding.values || []
    } catch (embError) {
      console.warn('[RAG] gemini-embedding-2 failed, trying text-embedding-004...', embError)
      try {
        const model = genAI.getGenerativeModel({ model: 'text-embedding-004' })
        const queryResult = await model.embedContent(query)
        queryEmbedding = queryResult.embedding.values || []
      } catch (embError2) {
        console.error('[RAG] All embedding models failed:', embError2)
      }
    }

    if (queryEmbedding.length === 0) {
      console.warn('Failed to generate query embedding')
      return { chunks: [], queryEmbedding: [] }
    }

    const { connectDB } = await import('./mongodb')
    const db = await connectDB()
    const chunksCollection = db.collection('text_chunks')

    // --- Strategy 1: MongoDB Atlas Vector Search ---
    try {
      const vectorResults = await chunksCollection.aggregate([
        {
          $vectorSearch: {
            index: 'vector_index',
            path: 'embedding',
            queryVector: queryEmbedding,
            numCandidates: Math.max(limit * 10, 50),
            limit: limit,
            filter: {
              materialId: { $in: materialIds }
            }
          }
        },
        {
          $project: {
            _id: 1,
            materialId: 1,
            chunkIndex: 1,
            content: 1,
            tokenCount: 1,
            metadata: 1,
            score: { $meta: 'vectorSearchScore' }
          }
        }
      ]).toArray()

      if (vectorResults.length > 0) {
        console.log(`[RAG] Atlas Vector Search returned ${vectorResults.length} chunks`)

        // Lookup material titles
        const materialsCollection = db.collection('lesson_materials')
        const materialDocs = await materialsCollection.find(
          { _id: { $in: materialIds.map(id => new ObjectId(id)) } },
          { projection: { title: 1 } }
        ).toArray()
        const titleMap = new Map(materialDocs.map(m => [m._id.toString(), m.title]))

        return {
          chunks: vectorResults.map((r: any) => ({
            ...r,
            similarity: r.score || 0,
            materialTitle: titleMap.get(r.materialId) || 'Tài liệu'
          })),
          queryEmbedding
        }
      }
    } catch (atlasError: any) {
      // Atlas Vector Search not available (no index created, or M0 limitations)
      console.log(`[RAG] Atlas Vector Search unavailable, using in-memory fallback. Reason: ${atlasError.message?.substring(0, 100)}`)
    }

    // --- Strategy 2: In-memory Cosine Similarity Fallback ---
    console.log(`[RAG] Using in-memory cosine similarity for ${materialIds.length} materials`)

    const allChunks: any[] = [];
    let cacheHits = 0;
    
    // Process each material ID independently for caching
    for (const materialId of materialIds) {
      const now = Date.now();
      const cached = globalChunksCache.get(materialId);
      
      if (cached && (now - cached.timestamp < CACHE_TTL)) {
        // Wait for the promise if it's currently fetching, or just get the resolved value
        const chunks = await cached.promise;
        allChunks.push(...chunks);
        cacheHits++;
      } else {
        // Create a new promise for fetching this material's chunks
        const fetchPromise = chunksCollection
          .find(
            {
              materialId,
              embedding: { $exists: true, $not: { $size: 0 } }
            },
            {
              projection: {
                _id: 1,
                materialId: 1,
                chunkIndex: 1,
                content: 1,
                embedding: 1
              }
            }
          )
          .toArray();
          
        globalChunksCache.set(materialId, { promise: fetchPromise, timestamp: now });
        
        try {
          const chunks = await fetchPromise;
          allChunks.push(...chunks);
        } catch (error) {
          // On error, remove from cache so we can try again next time
          globalChunksCache.delete(materialId);
          console.error(`[RAG] Error fetching chunks for material ${materialId}:`, error);
        }
      }
    }
    
    console.log(`[RAG] Cache stats: ${cacheHits}/${materialIds.length} materials loaded from RAM`);

    if (allChunks.length === 0) {
      console.warn('[RAG] No chunks with embeddings found')
      return { chunks: [], queryEmbedding }
    }

    // Calculate cosine similarity for each chunk
    const scoredChunks = allChunks
      .map((chunk: any) => ({
        ...chunk,
        similarity: cosineSimilarity(queryEmbedding, chunk.embedding)
      }))
      .sort((a: any, b: any) => b.similarity - a.similarity)
      .slice(0, limit)

    // Lookup material titles
    const materialsCollection = db.collection('lesson_materials')
    const materialDocs = await materialsCollection.find(
      { _id: { $in: materialIds.map(id => new ObjectId(id)) } },
      { projection: { title: 1 } }
    ).toArray()
    const titleMap = new Map(materialDocs.map(m => [m._id.toString(), m.title]))

    const chunksWithTitles = scoredChunks.map((chunk: any) => ({
      ...chunk,
      materialTitle: titleMap.get(chunk.materialId) || 'Tài liệu'
    }))

    console.log(`[RAG] In-memory search: ${allChunks.length} chunks scanned, top similarity: ${scoredChunks[0]?.similarity?.toFixed(4)}`)

    return {
      chunks: chunksWithTitles,
      queryEmbedding
    }
  } catch (error) {
    console.error('[RAG] Error in findSimilarChunks:', error)
    return { chunks: [], queryEmbedding: [] }
  }
}

/**
 * Cosine Similarity: đo độ tương đồng giữa 2 vector embedding
 * Kết quả từ 0 (không liên quan) đến 1 (hoàn toàn giống nhau)
 */
function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA || !vecB || vecA.length === 0 || vecB.length === 0 || vecA.length !== vecB.length) {
    return 0
  }

  let dotProduct = 0
  let normA = 0
  let normB = 0

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i]
    normA += vecA[i] * vecA[i]
    normB += vecB[i] * vecB[i]
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB)
  if (denominator === 0) return 0

  return dotProduct / denominator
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

      if (nextChunk) {
        // Use token overlap ratio for similarity check
        const currentWords = new Set(currentChunk.content.toLowerCase().split(/\s+/))
        const nextWords = nextChunk.content.toLowerCase().split(/\s+/)
        const overlap = nextWords.filter(w => currentWords.has(w)).length / Math.max(currentWords.size, nextWords.length)

        if (overlap > 0.8) {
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

