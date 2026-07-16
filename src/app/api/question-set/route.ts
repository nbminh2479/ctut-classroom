import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import * as XLSX from 'xlsx'
import { convertIdFormatToImgTag, convertAnswerToIdFormat } from '@/lib/answerImageId'
import { uploadFileToGridFS } from '@/lib/gridfs'
import { getUserFromCookie } from '@/lib/auth'
import type { AuthUser } from '@/app/types'

// Helper function to convert [IMG:id] markers back to img tags
function processQuestionsForDisplay(questions: any[]): any[] {
  if (!questions || !Array.isArray(questions)) return questions

  return questions.map((q: any) => {
    if (!q.imageMap || Object.keys(q.imageMap).length === 0) {
      return q // No images to convert
    }

    // Process questionText
    let processedQuestionText = q.questionText || q.question
    if (processedQuestionText && typeof processedQuestionText === 'string' && processedQuestionText.includes('[IMG:')) {
      processedQuestionText = convertIdFormatToImgTag(processedQuestionText, q.imageMap)
    }

    // Process answers
    const processedAnswers = Array.isArray(q.answer)
      ? q.answer.map((ans: string) =>
        typeof ans === 'string' && ans.includes('[IMG:')
          ? convertIdFormatToImgTag(ans, q.imageMap)
          : ans
      )
      : q.answer

    // Process correctAnswer
    let processedCorrectAnswer = q.correctAnswer
    if (Array.isArray(q.correctAnswer)) {
      processedCorrectAnswer = q.correctAnswer.map((ans: string) =>
        typeof ans === 'string' && ans.includes('[IMG:')
          ? convertIdFormatToImgTag(ans, q.imageMap)
          : ans
      )
    } else if (typeof q.correctAnswer === 'string' && q.correctAnswer.includes('[IMG:')) {
      processedCorrectAnswer = convertIdFormatToImgTag(q.correctAnswer, q.imageMap)
    }

    // Process formAnswer
    let processedFormAnswer = q.formAnswer
    if (processedFormAnswer && typeof processedFormAnswer === 'string' && processedFormAnswer.includes('[IMG:')) {
      processedFormAnswer = convertIdFormatToImgTag(processedFormAnswer, q.imageMap)
    }

    return {
      ...q,
      questionText: processedQuestionText,
      question: processedQuestionText, // Keep both for compatibility
      answer: processedAnswers,
      correctAnswer: processedCorrectAnswer,
      formAnswer: processedFormAnswer,
      // Keep imageMap so frontend can use it if needed
      imageMap: q.imageMap
    }
  })
}

// GET - Lấy danh sách question sets
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const teacherId = searchParams.get('teacherId')
    const questionSetId = searchParams.get('questionSetId')
    const subject = searchParams.get('subject')
    const isPublic = searchParams.get('isPublic')
    const includePublic = searchParams.get('includePublic') === 'true' // Thêm parameter để lấy cả public
    const isAdmin = searchParams.get('isAdmin') === 'true' // Admin có thể xem tất cả
    const metadataOnly = searchParams.get('metadata') === 'true' // Request metadata only for performance
    const currentUser = getUserFromCookie(request)

    if (isAdmin && currentUser?.role !== 'admin') {
      return NextResponse.json({ message: 'Forbidden - Admin access only' }, { status: 403 })
    }

    if (teacherId && currentUser?.role !== 'admin' && currentUser?.id !== teacherId) {
      return NextResponse.json({ message: 'Forbidden - Cannot access other teacher data' }, { status: 403 })
    }

    const db = await connectDB()
    const questionSetsCollection = db.collection('questionSet')
    const usersCollection = db.collection('user')

    // If requesting a specific question set by ID
    if (questionSetId) {
      const questionSet = await questionSetsCollection.findOne({
        _id: new ObjectId(questionSetId)
      })

      if (!questionSet) {
        return NextResponse.json(
          { message: 'Không tìm thấy bộ câu hỏi' },
          { status: 404 }
        )
      }

      const isOwner = currentUser?.id === questionSet.teacherId
      const canReadPrivate = currentUser?.role === 'admin' || isOwner
      if (!questionSet.isPublic && !canReadPrivate) {
        return NextResponse.json({ message: 'Forbidden - Access denied' }, { status: 403 })
      }

      // Get teacher info
      const teacher = await usersCollection.findOne({
        _id: new ObjectId(questionSet.teacherId)
      })

      return NextResponse.json([{
        ...questionSet,
        questions: processQuestionsForDisplay(questionSet.questions || []),
        totalQuestions: questionSet.questions?.length || 0,
        teacherName: teacher?.fullName || 'Unknown Teacher'
      }], { status: 200 })
    }

    // Build filter
    let filter: any = {}

    if (isAdmin) {
      // Admin có thể xem tất cả bộ câu hỏi (không filter gì)
      // Nếu có teacherId cụ thể, filter theo teacherId đó
      if (teacherId) {
        filter.teacherId = teacherId
      }
      // Không filter isPublic và isLocked
    } else if (teacherId && includePublic) {
      // Giảng viên xem cả bộ câu hỏi của mình + bộ câu hỏi công khai của người khác
      // Sử dụng $or để lấy: (bộ của mình) HOẶC (bộ công khai không bị khóa)
      filter.$or = [
        { teacherId: teacherId }, // Tất cả bộ câu hỏi của giảng viên (kể cả private và locked)
        {
          isPublic: true,
          $or: [
            { isLocked: { $exists: false } }, // Bộ công khai chưa có field isLocked
            { isLocked: false }               // Bộ công khai không bị khóa
          ]
        }
      ]
    } else if (teacherId) {
      // Nếu có teacherId nhưng không includePublic, chỉ lấy bộ câu hỏi của giảng viên đó
      filter.teacherId = teacherId
    } else {
      // Nếu không có teacherId (người dùng xem bộ câu hỏi của người khác)
      // Chỉ lấy public và không bị khóa
      filter.isPublic = true
      filter.$or = [
        { isLocked: { $exists: false } }, // Chưa có field isLocked (cũ)
        { isLocked: false }               // Có field isLocked và = false
      ]
    }

    if (subject) {
      filter.subject = subject
    }

    // Nếu yêu cầu cụ thể isPublic=true, chỉ lấy public và không bị khóa (override logic trên)
    if (isPublic === 'true' && !isAdmin) {
      filter = {
        isPublic: true,
        $or: [
          { isLocked: { $exists: false } }, // Chưa có field isLocked (cũ)
          { isLocked: false }               // Có field isLocked và = false
        ]
      }
      if (subject) {
        filter.subject = subject
      }
    }

    const findOptions = metadataOnly
      ? { projection: { questions: 0 } }
      : undefined

    // Get question sets
    const questionSets = await questionSetsCollection.find(filter, findOptions).toArray()

    // Fetch all unique teacher IDs efficiently
    const teacherIds = [...new Set(questionSets.map(set => set.teacherId))]
      .filter(id => id)
      .map(id => {
        try { return new ObjectId(id) } catch (e) { return null }
      })
      .filter(id => id !== null)

    const teachers = await usersCollection.find({ _id: { $in: teacherIds } }).toArray()
    const teacherMap = teachers.reduce((acc: any, t) => {
      acc[t._id.toString()] = t.fullName
      return acc
    }, {})

    // Populate teacher information without N+1 queries
    const questionSetsWithTeacher = questionSets.map((set) => {
      return {
        ...set,
        // For list view, don't include questions at all - just metadata
        // Only include questions if specifically requested, and process them for display
        questions: metadataOnly ? [] : processQuestionsForDisplay(set.questions || []),
        totalQuestions: set.totalQuestions || (Array.isArray(set.questions) ? set.questions.length : 0),
        teacherName: teacherMap[set.teacherId] || 'Unknown Teacher'
      }
    })

    return NextResponse.json(questionSetsWithTeacher, { status: 200 })

  } catch (error) {
    console.error('Error fetching question sets:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy danh sách bộ câu hỏi' },
      { status: 500 }
    )
  }
}

// POST - Tạo question set mới từ file Excel hoặc dữ liệu JSON
export async function POST(request: NextRequest) {
  try {
    const currentUser = getUserFromCookie(request)
    if (!currentUser) {
      return NextResponse.json({ message: 'Unauthorized - Invalid authentication' }, { status: 401 })
    }
    // Kiểm tra role phải là teacher hoặc admin
    if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') {
      return NextResponse.json({ message: 'Forbidden - Access denied' }, { status: 403 })
    }

    const contentType = request.headers.get('content-type') || ''

    // Xử lý theo loại content
    if (contentType.includes('multipart/form-data')) {
      // Xử lý FormData (từ file upload Excel)
      return await handleFormDataUpload(request, currentUser)
    } else if (contentType.includes('application/json')) {
      // Xử lý JSON data (từ uploadButton.tsx)
      return await handleJsonUpload(request, currentUser)
    } else {
      return NextResponse.json(
        { message: 'Content-Type không được hỗ trợ' },
        { status: 400 }
      )
    }

  } catch (error: any) {
    console.error('Error creating question set:', error)
    return NextResponse.json(
      { message: error.message || 'Lỗi server khi tạo bộ câu hỏi' },
      { status: 500 }
    )
  }
}

// Xử lý upload từ Excel file (FormData)
async function handleFormDataUpload(request: NextRequest, currentUser: AuthUser) {
  const formData = await request.formData()
  const file = formData.get('file') as File
  const title = formData.get('title') as string
  const description = formData.get('description') as string
  const subject = formData.get('subject') as string
  const tags = formData.get('tags') as string
  const isPublic = formData.get('isPublic') === 'true'
  const teacherId = formData.get('teacherId') as string

  // Validation
  if (!file || !title || !subject || !teacherId) {
    return NextResponse.json(
      { message: 'Thiếu thông tin bắt buộc: file, title, subject, teacherId' },
      { status: 400 }
    )
  }

  if (currentUser.role !== 'admin' && currentUser.id !== teacherId) {
    return NextResponse.json({ message: 'Forbidden - Cannot create question set for other teachers' }, { status: 403 })
  }

  // Parse Excel file
  const arrayBuffer = await file.arrayBuffer()
  const workbook = XLSX.read(arrayBuffer, { type: 'array' })
  const sheetName = workbook.SheetNames[0]
  const worksheet = workbook.Sheets[sheetName]
  const data = XLSX.utils.sheet_to_json(worksheet)

  if (!data || data.length === 0) {
    return NextResponse.json(
      { message: 'File Excel không có dữ liệu' },
      { status: 400 }
    )
  }

  // Convert Excel data to questions
  const questions = data.map((row: any, index: number) => {
    // Handle different possible column names
    const questionText = row.Question || row.question || row.QuestionText || row['Câu hỏi'] || ''
    const answer1 = row.Answer1 || row.answerA || row.A || row['Đáp án A'] || ''
    const answer2 = row.Answer2 || row.answerB || row.B || row['Đáp án B'] || ''
    const answer3 = row.Answer3 || row.answerC || row.C || row['Đáp án C'] || ''
    const answer4 = row.Answer4 || row.answerD || row.D || row['Đáp án D'] || ''
    const correctAnswer = row.CorrectAnswer || row.correctAnswer || row.Correct || row['Đáp án đúng'] || ''
    const level = row.Level || row.level || row['Mức độ'] || 'understand'

    if (!questionText || !answer1 || !answer2 || !answer3 || !answer4) {
      throw new Error(`Dòng ${index + 2}: Thiếu thông tin câu hỏi hoặc đáp án`)
    }

    //xác định đáp án đúng
    let correctAnswerText = ''
    const upperCorrect = String(correctAnswer).toUpperCase().trim()

    if (upperCorrect === 'A') {
      correctAnswerText = String(answer1)
    } else if (upperCorrect === 'B') {
      correctAnswerText = String(answer2)
    } else if (upperCorrect === 'C') {
      correctAnswerText = String(answer3)
    } else if (upperCorrect === 'D') {
      correctAnswerText = String(answer4)
    } else {
      //so sánh nội dung đáp án đúng với đáp án trong  correctAnswer
      correctAnswerText = String(correctAnswer)
    }

    // Normalize level
    let normalizedLevel = 'understand'
    const levelStr = String(level).toLowerCase()
    if (levelStr.includes('apply') || levelStr.includes('vận dụng')) {
      normalizedLevel = 'apply'
    } else if (levelStr.includes('remember') || levelStr.includes('nhớ')) {
      normalizedLevel = 'remember'
    }

    return {
      _id: new ObjectId(),
      questionText: String(questionText).trim(),
      answer1: String(answer1).trim(),
      answer2: String(answer2).trim(),
      answer3: String(answer3).trim(),
      answer4: String(answer4).trim(),
      correctAnswer: correctAnswerText.trim(),
      correctAnswer2: '', // Default empty for Excel imports
      level: normalizedLevel
    }
  })

  // Parse tags
  const tagList = tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0) : []

  // Create question set object với isLocked mặc định
  const questionSet = {
    title: title.trim(),
    description: description.trim(),
    subject: subject.trim(),
    tags: tagList,
    questions: questions,
    isPublic: isPublic,
    isLocked: false, // *** THÊM TRƯỜNG isLocked VỚI GIÁ TRỊ MẶC ĐỊNH LÀ false ***
    teacherId: teacherId,
    createdAt: new Date(),
    updatedAt: new Date(),
    totalQuestions: questions.length
  }

  // Save to database
  const db = await connectDB()
  const questionSetsCollection = db.collection('questionSet')
  const result = await questionSetsCollection.insertOne(questionSet)

  return NextResponse.json({
    message: 'Tạo bộ câu hỏi thành công',
    questionSetId: result.insertedId,
    totalQuestions: questions.length
  }, { status: 201 })
}

// Xử lý upload từ JSON data (từ uploadButton.tsx)
async function handleJsonUpload(request: NextRequest, currentUser: AuthUser) {
  const body = await request.json()
  const {
    title,
    description,
    subject,
    questions,
    createdBy,
    teacherName,
    questionSetId, // ID để update existing question set
    tags,
    isPublic
  } = body

  // Validation
  if (!title || !subject || !createdBy || !questions || !Array.isArray(questions)) {
    return NextResponse.json(
      { message: 'Thiếu thông tin bắt buộc: title, subject, createdBy, questions' },
      { status: 400 }
    )
  }

  if (currentUser.role !== 'admin' && currentUser.id !== createdBy) {
    return NextResponse.json({ message: 'Forbidden - Cannot create question set for other teachers' }, { status: 403 })
  }

  const db = await connectDB()
  const questionSetsCollection = db.collection('questionSet')

  // Chuẩn bị questions theo format MongoDB với đầy đủ các loại
  const formattedQuestions = await Promise.all(questions.map(async (q: any) => {
    // Global imageMap for this question
    // Initialize with existing imageMap from question (e.g., from Word upload)
    let questionImageMap: Record<string, string> = q.imageMap ? { ...q.imageMap } : {}

    const baseQuestion: any = {
      _id: q._id ? new ObjectId(q._id) : new ObjectId(),
      questionText: q.question || q.questionText,
      type: q.type || q.questionType || '1A',
      level: q.level || 'understand',
      subject: q.subject || subject,
      difficulty: q.difficulty || 'medium',
      image: q.image || null
    }

    // Helper function to convert base64 in imageMap to GridFS
    const processImageMap = async (imageMap: Record<string, string>) => {
      const processedMap: Record<string, string> = {}

      for (const [imageId, imageSrc] of Object.entries(imageMap)) {
        // If it's base64, upload to GridFS first
        if (imageSrc.startsWith('data:image/')) {
          try {
            const matches = imageSrc.match(/^data:image\/([^;]+);base64,(.+)$/)
            if (matches) {
              const [, imageFormat, base64Data] = matches
              const imageBuffer = Buffer.from(base64Data, 'base64')
              const filename = `question_image_${Date.now()}_${imageId}.${imageFormat}`

              const uploadResult = await uploadFileToGridFS(
                imageBuffer,
                filename,
                `image/${imageFormat}`,
                {
                  studentId: 'system',
                  testId: 'question-set',
                  questionIndex: -1,
                  sessionId: 'creation'
                }
              )

              processedMap[imageId] = `/api/images/${uploadResult.fileId}`
              console.log(` Converted base64 to GridFS for ${imageId}: ${uploadResult.fileId}`)
            } else {
              processedMap[imageId] = imageSrc // Keep original if parsing fails
            }
          } catch (error) {
            console.error(`❌ Failed to upload image ${imageId} to GridFS:`, error)
            processedMap[imageId] = imageSrc // Fallback to base64
          }
        } else {
          // Already GridFS URL or other URL
          processedMap[imageId] = imageSrc
        }
      }

      return processedMap
    }

    // Convert <img> tags in questionText to [IMG:uuid] format
    if (baseQuestion.questionText && baseQuestion.questionText.includes('<img')) {
      const { formatted, imageMap } = convertAnswerToIdFormat(baseQuestion.questionText)
      baseQuestion.questionText = formatted
      const processedMap = await processImageMap(imageMap)
      questionImageMap = { ...questionImageMap, ...processedMap }
    }

    // Xử lý theo từng loại câu hỏi (theo hình ảnh bạn cung cấp)
    switch (baseQuestion.type) {
      case '1A':
        // Hình 1: Single choice - answer: Array(4), correctAnswer: string
        let answers1A = Array.isArray(q.answer) ? q.answer : [
          q.answer1 || '', q.answer2 || '', q.answer3 || '', q.answer4 || ''
        ]

        // Convert <img> in answers to [IMG:uuid]
        baseQuestion.answer = await Promise.all(answers1A.map(async (ans: string) => {
          if (typeof ans === 'string' && ans.includes('<img')) {
            const { formatted, imageMap } = convertAnswerToIdFormat(ans)
            const processedMap = await processImageMap(imageMap)
            questionImageMap = { ...questionImageMap, ...processedMap }
            return formatted
          }
          return ans
        }))

        // Convert <img> in correctAnswer to [IMG:uuid]
        let correctAns1A = typeof q.correctAnswer === 'string'
          ? q.correctAnswer
          : (Array.isArray(q.correctAnswer) ? q.correctAnswer[0] : '')

        if (correctAns1A && correctAns1A.includes('<img')) {
          const { formatted, imageMap } = convertAnswerToIdFormat(correctAns1A)
          baseQuestion.correctAnswer = formatted
          const processedMap = await processImageMap(imageMap)
          questionImageMap = { ...questionImageMap, ...processedMap }
        } else {
          baseQuestion.correctAnswer = correctAns1A
        }
        break

      case '2A':
        // Hình 2: Multiple choice - answer: Array(4), correctAnswer: Array(2)
        let answers2A = Array.isArray(q.answer) ? q.answer : [
          q.answer1 || '', q.answer2 || '', q.answer3 || '', q.answer4 || ''
        ]

        // Convert <img> in answers to [IMG:uuid]
        baseQuestion.answer = await Promise.all(answers2A.map(async (ans: string) => {
          if (typeof ans === 'string' && ans.includes('<img')) {
            const { formatted, imageMap } = convertAnswerToIdFormat(ans)
            const processedMap = await processImageMap(imageMap)
            questionImageMap = { ...questionImageMap, ...processedMap }
            return formatted
          }
          return ans
        }))

        // Convert <img> in correctAnswer array to [IMG:uuid]
        let correctAnswers2A: string[] = []
        if (Array.isArray(q.correctAnswer)) {
          correctAnswers2A = q.correctAnswer
        } else if (q.correctAnswer2) {
          correctAnswers2A = [q.correctAnswer, q.correctAnswer2]
        } else {
          correctAnswers2A = [q.correctAnswer]
        }

        baseQuestion.correctAnswer = await Promise.all(correctAnswers2A.map(async (ans: string) => {
          if (typeof ans === 'string' && ans.includes('<img')) {
            const { formatted, imageMap } = convertAnswerToIdFormat(ans)
            const processedMap = await processImageMap(imageMap)
            questionImageMap = { ...questionImageMap, ...processedMap }
            return formatted
          }
          return ans
        }))
        break

      case 'Form':
        // Hình 4: Fill-in-blank - answer: Array(empty), formAnswer: "8, tám, Tám, TÁM"
        baseQuestion.answer = []

        let formAns = q.formAnswer || q.correctAnswer || ''
        if (formAns && formAns.includes('<img')) {
          const { formatted, imageMap } = convertAnswerToIdFormat(formAns)
          baseQuestion.formAnswer = formatted
          const processedMap = await processImageMap(imageMap)
          questionImageMap = { ...questionImageMap, ...processedMap }
        } else {
          baseQuestion.formAnswer = formAns
        }

        baseQuestion.correctAnswer = ''
        break

      case 'Writing':
        // Hình 5: Essay - answer: Array(empty), correctAnswer: ""
        baseQuestion.answer = []
        baseQuestion.correctAnswer = ''
        baseQuestion.formAnswer = ''
        break

      default:
        // Default to 1A
        let answersDefault = Array.isArray(q.answer) ? q.answer : [
          q.answer1 || '', q.answer2 || '', q.answer3 || '', q.answer4 || ''
        ]

        baseQuestion.answer = await Promise.all(answersDefault.map(async (ans: string) => {
          if (typeof ans === 'string' && ans.includes('<img')) {
            const { formatted, imageMap } = convertAnswerToIdFormat(ans)
            const processedMap = await processImageMap(imageMap)
            questionImageMap = { ...questionImageMap, ...processedMap }
            return formatted
          }
          return ans
        }))

        let correctAnsDefault = q.correctAnswer || ''
        if (correctAnsDefault && correctAnsDefault.includes('<img')) {
          const { formatted, imageMap } = convertAnswerToIdFormat(correctAnsDefault)
          baseQuestion.correctAnswer = formatted
          const processedMap = await processImageMap(imageMap)
          questionImageMap = { ...questionImageMap, ...processedMap }
        } else {
          baseQuestion.correctAnswer = correctAnsDefault
        }
    }

    // Add imageMap if there are any images
    if (Object.keys(questionImageMap).length > 0) {
      baseQuestion.imageMap = questionImageMap
    }

    return baseQuestion
  }))

  // Check if updating existing question set
  if (questionSetId) {
    const updateResult = await questionSetsCollection.updateOne(
      {
        _id: new ObjectId(questionSetId),
        teacherId: createdBy
      },
      {
        $set: {
          title: title.trim(),
          description: (description || '').trim(),
          subject: subject.trim(),
          tags: Array.isArray(tags) ? tags : (tags ? tags.split(',').map((t: string) => t.trim()) : []),
          questions: formattedQuestions,
          isPublic: Boolean(isPublic),
          teacherName: teacherName || 'Unknown',
          updatedAt: new Date(),
          totalQuestions: formattedQuestions.length
        }
      }
    )

    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi hoặc bạn không có quyền chỉnh sửa' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Cập nhật bộ câu hỏi thành công',
      questionSetId: questionSetId,
      totalQuestions: formattedQuestions.length,
      updated: true
    }, { status: 200 })
  }

  // Create new question set
  const questionSet = {
    title: title.trim(),
    description: (description || '').trim(),
    subject: subject.trim(),
    tags: Array.isArray(tags) ? tags : (tags ? tags.split(',').map((t: string) => t.trim()) : []),
    questions: formattedQuestions,
    isPublic: Boolean(isPublic),
    isLocked: false,
    teacherId: createdBy,
    teacherName: teacherName || 'Unknown',
    createdBy: createdBy,
    createdAt: new Date(),
    updatedAt: new Date(),
    totalQuestions: formattedQuestions.length
  }

  const result = await questionSetsCollection.insertOne(questionSet)

  return NextResponse.json({
    message: 'Tạo bộ câu hỏi thành công',
    questionSetId: result.insertedId,
    totalQuestions: formattedQuestions.length,
    created: true
  }, { status: 201 })
}
