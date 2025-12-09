import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { convertAnswerToIdFormat, convertIdFormatToImgTag } from '@/lib/answerImageId'

// GET - Lấy chi tiết question set
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'ID không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const questionSetsCollection = db.collection('questionSet')

    const questionSet = await questionSetsCollection.findOne({ 
      _id: new ObjectId(id) 
    })

    if (!questionSet) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi' },
        { status: 404 }
      )
    }

    // Get teacher info
    const usersCollection = db.collection('user')
    const teacher = await usersCollection.findOne({ 
      _id: new ObjectId(questionSet.teacherId) 
    })

    // Convert [IMG:id] markers back to img tags for display
    const processedQuestions = questionSet.questions?.map((q: any) => {
      if (!q.imageMap || Object.keys(q.imageMap).length === 0) {
        return q // No images to convert
      }
      
      const processedAnswers = Array.isArray(q.answer) 
        ? q.answer.map((ans: string) => 
            typeof ans === 'string' && ans.includes('[IMG:')
              ? convertIdFormatToImgTag(ans, q.imageMap)
              : ans
          )
        : q.answer
      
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
      
      return {
        ...q,
        answer: processedAnswers,
        correctAnswer: processedCorrectAnswer
      }
    })

    const questionSetWithTeacher = {
      ...questionSet,
      questions: processedQuestions || questionSet.questions,
      teacherName: teacher?.fullName || 'Unknown Teacher',
      teacherUsername: teacher?.username || ''
    }

    return NextResponse.json(questionSetWithTeacher, { status: 200 })

  } catch (error) {
    console.error('Error fetching question set:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy bộ câu hỏi' },
      { status: 500 }
    )
  }
}

// PUT - Cập nhật question set
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Kiểm tra authentication và role
    const authCookie = request.cookies.get('auth_user')
    if (!authCookie) {
      return NextResponse.json({ message: 'Unauthorized - No authentication' }, { status: 401 })
    }

    let currentUser
    try {
      currentUser = JSON.parse(authCookie.value)
    } catch (error) {
      return NextResponse.json({ message: 'Unauthorized - Invalid authentication' }, { status: 401 })
    }

    // Kiểm tra role phải là teacher
    if (currentUser.role !== 'teacher') {
      return NextResponse.json({ message: 'Forbidden - Teacher access only' }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'ID không hợp lệ' },
        { status: 400 }
      )
    }

    const {
      title,
      description,
      subject,
      tags,
      questions,
      isPublic,
      teacherId
    } = body

    const db = await connectDB()
    const questionSetsCollection = db.collection('questionSet')

    // Check if question set exists and user has permission
    const existingSet = await questionSetsCollection.findOne({ 
      _id: new ObjectId(id) 
    })

    if (!existingSet) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi' },
        { status: 404 }
      )
    }

    if (existingSet.teacherId !== teacherId) {
      return NextResponse.json(
        { message: 'Không có quyền chỉnh sửa bộ câu hỏi này' },
        { status: 403 }
      )
    }

    const updateData: any = {
      updatedAt: new Date()
    }

    if (title) updateData.title = title.trim()
    if (description !== undefined) updateData.description = description.trim()
    if (subject) updateData.subject = subject.trim()
    if (tags) updateData.tags = Array.isArray(tags) ? tags.map((tag: string) => tag.trim()) : []
    if (questions) {
      updateData.questions = questions.map((q: any) => {
        // Convert answers with img tags to [IMG:id] format
        const processedAnswers: string[] = []
        let imageMap: Record<string, string> = {}
        
        if (Array.isArray(q.answer)) {
          q.answer.forEach((ans: string) => {
            if (typeof ans === 'string' && ans.includes('<img')) {
              const { formatted, imageMap: answerImageMap } = convertAnswerToIdFormat(ans)
              processedAnswers.push(formatted)
              imageMap = { ...imageMap, ...answerImageMap }
            } else {
              processedAnswers.push(ans)
            }
          })
        }
        
        // Also process correctAnswer if it's an array
        let processedCorrectAnswer = q.correctAnswer
        if (Array.isArray(q.correctAnswer)) {
          processedCorrectAnswer = q.correctAnswer.map((ans: string) => {
            if (typeof ans === 'string' && ans.includes('<img')) {
              const { formatted, imageMap: answerImageMap } = convertAnswerToIdFormat(ans)
              imageMap = { ...imageMap, ...answerImageMap }
              return formatted
            }
            return ans
          })
        } else if (typeof q.correctAnswer === 'string' && q.correctAnswer.includes('<img')) {
          const { formatted, imageMap: answerImageMap } = convertAnswerToIdFormat(q.correctAnswer)
          imageMap = { ...imageMap, ...answerImageMap }
          processedCorrectAnswer = formatted
        }
        
        const correctAnswerContent =
          Array.isArray(q.answers) && typeof q.correctAnswerIndex === 'number'
            ? q.answers[q.correctAnswerIndex] ?? null
            : null;
        
        return {
          ...q,
          _id: q._id || new ObjectId(),
          level: q.level || 'understand',
          answer: processedAnswers.length > 0 ? processedAnswers : q.answer,
          correctAnswer: processedCorrectAnswer,
          imageMap: Object.keys(imageMap).length > 0 ? imageMap : undefined,
          correctAnswerContent
        };
      });
    }
    if (isPublic !== undefined) updateData.isPublic = Boolean(isPublic)

    const result = await questionSetsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Cập nhật bộ câu hỏi thành công'
    }, { status: 200 })

  } catch (error) {
    console.error('Error updating question set:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi cập nhật bộ câu hỏi' },
      { status: 500 }
    )
  }
}

// PATCH - Cập nhật một số thuộc tính (dành cho admin)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'ID không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const questionSetsCollection = db.collection('questionSet')

    // Check if question set exists
    const existingSet = await questionSetsCollection.findOne({ 
      _id: new ObjectId(id) 
    })

    if (!existingSet) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi' },
        { status: 404 }
      )
    }

    const updateData: any = {
      updatedAt: new Date()
    }

    // Admin có thể cập nhật isPublic
    if (typeof body.isPublic === 'boolean') {
      updateData.isPublic = body.isPublic
    }

    // Admin có thể cập nhật isLocked
    if (typeof body.isLocked === 'boolean') {
      updateData.isLocked = body.isLocked
    }

    // Admin cũng có thể cập nhật các thông tin khác
    if (body.title) updateData.title = body.title.trim()
    if (body.description !== undefined) updateData.description = body.description.trim()
    if (body.subject) updateData.subject = body.subject.trim()
    if (body.tags) updateData.tags = Array.isArray(body.tags) ? body.tags.map((tag: string) => tag.trim()) : []

    const result = await questionSetsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Cập nhật bộ câu hỏi thành công'
    }, { status: 200 })

  } catch (error) {
    console.error('Error updating question set:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi cập nhật bộ câu hỏi' },
      { status: 500 }
    )
  }
}

// DELETE - Xóa question set
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Kiểm tra authentication và role
    const authCookie = request.cookies.get('auth_user')
    if (!authCookie) {
      return NextResponse.json({ message: 'Unauthorized - No authentication' }, { status: 401 })
    }

    let currentUser
    try {
      currentUser = JSON.parse(authCookie.value)
    } catch (error) {
      return NextResponse.json({ message: 'Unauthorized - Invalid authentication' }, { status: 401 })
    }

    // Kiểm tra role phải là teacher hoặc admin
    if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') {
      return NextResponse.json({ message: 'Forbidden - Teacher or Admin access only' }, { status: 403 })
    }

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const teacherId = searchParams.get('teacherId')
    const isAdmin = currentUser.role === 'admin'

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: 'ID không hợp lệ' },
        { status: 400 }
      )
    }

    // Kiểm tra teacherId phải khớp với user đang đăng nhập (trừ admin)
    if (!isAdmin && currentUser.id !== teacherId) {
      return NextResponse.json({ message: 'Forbidden - Cannot delete other teacher data' }, { status: 403 })
    }

    const db = await connectDB()
    const questionSetsCollection = db.collection('questionSet')

    // Check if question set exists
    const existingSet = await questionSetsCollection.findOne({ 
      _id: new ObjectId(id) 
    })

    if (!existingSet) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi' },
        { status: 404 }
      )
    }

    // Admin có thể xóa bất kỳ question set nào, teacher chỉ có thể xóa của mình
    if (!isAdmin && existingSet.teacherId !== teacherId) {
      return NextResponse.json(
        { message: 'Không có quyền xóa bộ câu hỏi này' },
        { status: 403 }
      )
    }

    const result = await questionSetsCollection.deleteOne({ 
      _id: new ObjectId(id) 
    })

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      message: 'Xóa bộ câu hỏi thành công'
    }, { status: 200 })

  } catch (error) {
    console.error('Error deleting question set:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi xóa bộ câu hỏi' },
      { status: 500 }
    )
  }
}
