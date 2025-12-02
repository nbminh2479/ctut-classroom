import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import * as XLSX from 'xlsx'

// GET - Lấy danh sách question sets
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const teacherId = searchParams.get('teacherId')
    const subject = searchParams.get('subject')
    const isPublic = searchParams.get('isPublic')
    const isAdmin = searchParams.get('isAdmin') === 'true' // Admin có thể xem tất cả
    const metadataOnly = searchParams.get('metadata') === 'true' // Request metadata only for performance

    const db = await connectDB()
    const questionSetsCollection = db.collection('questionSet')
    const usersCollection = db.collection('user')

    // Build filter
    const filter: any = {}
    
    if (isAdmin) {
      // Admin có thể xem tất cả bộ câu hỏi (không filter gì)
      // Nếu có teacherId cụ thể, filter theo teacherId đó
      if (teacherId) {
        filter.teacherId = teacherId
      }
      // Không filter isPublic và isLocked
    } else if (teacherId) {
      // Nếu có teacherId, lấy tất cả bộ câu hỏi của giáo viên đó (bao gồm cả private và locked)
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
      filter.isPublic = true
      filter.$or = [
        { isLocked: { $exists: false } }, // Chưa có field isLocked (cũ)
        { isLocked: false }               // Có field isLocked và = false
      ]
      // Xóa filter teacherId nếu có để lấy tất cả public questions không bị khóa
      if (filter.teacherId) {
        delete filter.teacherId
      }
    }

    // Get question sets
    const questionSets = await questionSetsCollection.find(filter).toArray()

    // Populate teacher information
    const questionSetsWithTeacher = await Promise.all(
      questionSets.map(async (set) => {
        const teacher = await usersCollection.findOne({ 
          _id: new ObjectId(set.teacherId) 
        })
        
        return {
          ...set,
          // For list view, don't include questions at all - just metadata
          questions: metadataOnly ? [] : set.questions || [], // Only include questions if specifically requested
          totalQuestions: set.questions?.length || 0,
          teacherName: teacher?.fullName || 'Unknown Teacher'
        }
      })
    )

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
    const contentType = request.headers.get('content-type') || ''
    
    // Xử lý theo loại content
    if (contentType.includes('multipart/form-data')) {
      // Xử lý FormData (từ file upload Excel)
      return await handleFormDataUpload(request)
    } else if (contentType.includes('application/json')) {
      // Xử lý JSON data (từ uploadButton.tsx)
      return await handleJsonUpload(request)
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
async function handleFormDataUpload(request: NextRequest) {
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
async function handleJsonUpload(request: NextRequest) {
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

  const db = await connectDB()
  const questionSetsCollection = db.collection('questionSet')

  // Chuẩn bị questions theo format MongoDB với đầy đủ các loại
  const formattedQuestions = questions.map((q: any) => {
    const baseQuestion: any = {
      _id: q._id ? new ObjectId(q._id) : new ObjectId(),
      questionText: q.question || q.questionText,
      type: q.type || q.questionType || '1A',
      level: q.level || 'understand',
      subject: q.subject || subject,
      difficulty: q.difficulty || 'medium',
      image: q.image || null
    }

    // Xử lý theo từng loại câu hỏi (theo hình ảnh bạn cung cấp)
    switch (baseQuestion.type) {
      case '1A':
        // Hình 1: Single choice - answer: Array(4), correctAnswer: string
        baseQuestion.answer = Array.isArray(q.answer) ? q.answer : [
          q.answer1 || '', q.answer2 || '', q.answer3 || '', q.answer4 || ''
        ]
        baseQuestion.correctAnswer = typeof q.correctAnswer === 'string' 
          ? q.correctAnswer 
          : (Array.isArray(q.correctAnswer) ? q.correctAnswer[0] : '')
        break

      case '2A':
        // Hình 2: Multiple choice - answer: Array(4), correctAnswer: Array(2)
        baseQuestion.answer = Array.isArray(q.answer) ? q.answer : [
          q.answer1 || '', q.answer2 || '', q.answer3 || '', q.answer4 || ''
        ]
        if (Array.isArray(q.correctAnswer)) {
          baseQuestion.correctAnswer = q.correctAnswer
        } else if (q.correctAnswer2) {
          baseQuestion.correctAnswer = [q.correctAnswer, q.correctAnswer2]
        } else {
          baseQuestion.correctAnswer = [q.correctAnswer]
        }
        break

      case 'Form':
        // Hình 4: Fill-in-blank - answer: Array(empty), formAnswer: "8, tám, Tám, TÁM"
        baseQuestion.answer = []
        baseQuestion.formAnswer = q.formAnswer || q.correctAnswer || ''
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
        baseQuestion.answer = Array.isArray(q.answer) ? q.answer : [
          q.answer1 || '', q.answer2 || '', q.answer3 || '', q.answer4 || ''
        ]
        baseQuestion.correctAnswer = q.correctAnswer || ''
    }

    return baseQuestion
  })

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
