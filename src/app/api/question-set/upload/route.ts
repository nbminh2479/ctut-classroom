import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { 
      title, 
      description, 
      subject, 
      tags, 
      isPublic, 
      questions, 
      createdBy,
      sourceQuestionSetId // ID của question set gốc nếu đang edit
    } = body

    if (!title || !questions || !Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Thiếu thông tin bắt buộc' },
        { status: 400 }
      )
    }

    if (!createdBy) {
      return NextResponse.json(
        { success: false, message: 'Thiếu thông tin người tạo' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const questionSetsCollection = db.collection('questionSet')

    // Chuẩn bị dữ liệu questions theo đúng format MongoDB
    const formattedQuestions = questions.map((q: any) => {
      const baseQuestion: any = {
        questionText: q.question || q.questionText,
        type: q.type || q.questionType || '1A',
        level: q.level || 'understand',
        subject: q.subject || subject || 'Chung',
        difficulty: q.difficulty || 'medium'
      }

      // Xử lý theo từng loại câu hỏi
      switch (baseQuestion.type) {
        case '1A':
          // Single choice: answer array + correctAnswer string
          baseQuestion.answer1 = q.answer?.[0] || ''
          baseQuestion.answer2 = q.answer?.[1] || ''
          baseQuestion.answer3 = q.answer?.[2] || ''
          baseQuestion.answer4 = q.answer?.[3] || ''
          baseQuestion.correctAnswer = typeof q.correctAnswer === 'string' 
            ? q.correctAnswer 
            : q.correctAnswer?.[0] || ''
          baseQuestion.correctAnswer2 = ''
          baseQuestion.formAnswer = ''
          break

        case '2A':
          // Multiple choice: answer array + correctAnswer array
          baseQuestion.answer1 = q.answer?.[0] || ''
          baseQuestion.answer2 = q.answer?.[1] || ''
          baseQuestion.answer3 = q.answer?.[2] || ''
          baseQuestion.answer4 = q.answer?.[3] || ''
          
          if (Array.isArray(q.correctAnswer)) {
            baseQuestion.correctAnswer = q.correctAnswer[0] || ''
            baseQuestion.correctAnswer2 = q.correctAnswer[1] || ''
          } else {
            baseQuestion.correctAnswer = q.correctAnswer || ''
            baseQuestion.correctAnswer2 = ''
          }
          baseQuestion.formAnswer = ''
          break

        case 'Form':
          // Fill-in-blank: no answer options, formAnswer with [#] separator
          baseQuestion.answer1 = ''
          baseQuestion.answer2 = ''
          baseQuestion.answer3 = ''
          baseQuestion.answer4 = ''
          baseQuestion.correctAnswer = ''
          baseQuestion.correctAnswer2 = ''
          baseQuestion.formAnswer = q.formAnswer || q.correctAnswer || ''
          break

        case 'Writing':
          // Essay: no answer options, no correct answer
          baseQuestion.answer1 = ''
          baseQuestion.answer2 = ''
          baseQuestion.answer3 = ''
          baseQuestion.answer4 = ''
          baseQuestion.correctAnswer = ''
          baseQuestion.correctAnswer2 = ''
          baseQuestion.formAnswer = ''
          break

        default:
          // Default to 1A
          baseQuestion.answer1 = q.answer?.[0] || ''
          baseQuestion.answer2 = q.answer?.[1] || ''
          baseQuestion.answer3 = q.answer?.[2] || ''
          baseQuestion.answer4 = q.answer?.[3] || ''
          baseQuestion.correctAnswer = q.correctAnswer || ''
          baseQuestion.correctAnswer2 = ''
          baseQuestion.formAnswer = ''
      }

      // Xử lý image - hỗ trợ cả GridFS ID và base64
      if (q.image) {
        if (q.image.startsWith('data:image')) {
          // Base64 image
          baseQuestion.image = q.image
        } else if (q.image.startsWith('/api/images/')) {
          // GridFS image URL
          baseQuestion.image = q.image
        } else {
          // Assume it's a GridFS ID or URL
          baseQuestion.image = q.image
        }
      } else {
        baseQuestion.image = ''
      }

      return baseQuestion
    })

    let result

    if (sourceQuestionSetId) {
      // Update existing question set
      const updateResult = await questionSetsCollection.updateOne(
        { _id: new ObjectId(sourceQuestionSetId), teacherId: createdBy },
        {
          $set: {
            title,
            description: description || '',
            subject: subject || 'Chung',
            tags: Array.isArray(tags) ? tags : (tags ? tags.split(',').map((t: string) => t.trim()) : []),
            isPublic: Boolean(isPublic),
            questions: formattedQuestions,
            updatedAt: new Date(),
            totalQuestions: formattedQuestions.length
          }
        }
      )

      if (updateResult.matchedCount === 0) {
        return NextResponse.json(
          { success: false, message: 'Không tìm thấy bộ câu hỏi hoặc bạn không có quyền chỉnh sửa' },
          { status: 404 }
        )
      }

      result = {
        questionSetId: sourceQuestionSetId,
        updated: true
      }
    } else {
      // Create new question set
      const newQuestionSet = {
        title,
        description: description || '',
        subject: subject || 'Chung',
        tags: Array.isArray(tags) ? tags : (tags ? tags.split(',').map((t: string) => t.trim()) : []),
        isPublic: Boolean(isPublic),
        isLocked: false,
        teacherId: createdBy,
        questions: formattedQuestions,
        createdAt: new Date(),
        updatedAt: new Date(),
        totalQuestions: formattedQuestions.length
      }

      const insertResult = await questionSetsCollection.insertOne(newQuestionSet)
      
      result = {
        questionSetId: insertResult.insertedId.toString(),
        created: true
      }
    }

    return NextResponse.json({
      success: true,
      message: sourceQuestionSetId ? 'Cập nhật bộ câu hỏi thành công' : 'Tạo bộ câu hỏi thành công',
      data: result
    })

  } catch (error) {
    console.error('Error in question-set upload API:', error)
    return NextResponse.json(
      { 
        success: false, 
        message: 'Lỗi server khi xử lý bộ câu hỏi',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
