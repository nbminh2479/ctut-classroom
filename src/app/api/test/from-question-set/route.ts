import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { validateTeacherAccess } from '@/lib/auth'

// POST - Tạo bài kiểm tra từ question-set
export async function POST(request: NextRequest) {
  try {
    // Kiểm tra authentication và role
    const authResult = validateTeacherAccess(request)
    if (!authResult.valid) {
      return NextResponse.json({ message: authResult.error }, { status: authResult.status })
    }
    const currentUser = authResult.user!

    const body = await request.json()
    const { 
      questionSetId,
      title, 
      description, 
      password, 
      duration, 
      maxAttempts, 
      allowReview, 
      startDate, 
      endDate, 
      totalQuestions, 
      questionDistribution, 
      randomizeQuestions, 
      showResults, 
      passingScore, 
      isPublic, 
      createdBy
    } = body

    console.log('📋 Creating test from question-set:', {
      questionSetId,
      title,
      duration,
      totalQuestions,
      createdBy
    })

    // Kiểm tra createdBy phải khớp với user đang đăng nhập
    if (createdBy !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - Cannot create test for other users' }, { status: 403 })
    }

    if (!questionSetId || !title || !password || !duration || !createdBy) {
      return NextResponse.json(
        { 
          message: 'Thiếu thông tin bắt buộc',
          details: {
            questionSetId: !questionSetId ? 'Thiếu ID bộ câu hỏi' : null,
            title: !title ? 'Thiếu tên bài kiểm tra' : null,
            password: !password ? 'Thiếu mật khẩu' : null,
            duration: (!duration || duration <= 0) ? 'Thời gian làm bài phải lớn hơn 0 phút' : null,
            createdBy: !createdBy ? 'Thiếu thông tin người tạo' : null
          }
        },
        { status: 400 }
      )
    }

    const db = await connectDB()
    
    // 1. Lấy thông tin question-set
    const questionSetsCollection = db.collection('questionSet')
    const questionSet = await questionSetsCollection.findOne({ 
      _id: new ObjectId(questionSetId) 
    })

    if (!questionSet) {
      return NextResponse.json(
        { message: 'Không tìm thấy bộ câu hỏi' },
        { status: 404 }
      )
    }

    console.log('📚 Found question-set:', {
      title: questionSet.title,
      totalQuestions: questionSet.questions?.length || 0,
      subject: questionSet.subject
    })

    // 2. Transform questions từ question-set format sang test format
    const allQuestions = (questionSet.questions || []).map((q: any, index: number) => {
      // Transform theo format chuẩn
      let answerArray: string[] = [];
      if (q.answer && Array.isArray(q.answer)) {
        answerArray = q.answer;
      } else {
        answerArray = [
          q.answer1 || q.answerA || '',
          q.answer2 || q.answerB || '',
          q.answer3 || q.answerC || '',
          q.answer4 || q.answerD || ''
        ].filter(Boolean);
      }

      return {
        _id: new ObjectId(),
        question: q.questionText || q.question || '',
        type: q.type || '1A',
        answer: answerArray,
        correctAnswer: q.correctAnswerText || q.correctAnswer || '',
        formAnswer: q.formAnswer || null,
        // Chuyển image thành chuỗi (base64 hoặc URL)  
        image: q.image ? (typeof q.image === 'string' ? q.image : q.image.toString()) : null,
        level: q.level === 'remember' ? 'understand' : 
               q.level === 'apply' ? 'apply' : 
               q.level === 'analyze' ? 'analyze' : 'understand',
        difficulty: q.level === 'remember' ? 'easy' :
                   q.level === 'apply' ? 'medium' :
                   q.level === 'analyze' ? 'hard' : 'medium',
        subject: q.subject || questionSet.subject
      }
    }).filter((q: any) => q.question && q.answer && q.answer.length > 0)

    if (allQuestions.length === 0) {
      return NextResponse.json(
        { message: 'Bộ câu hỏi không có câu hỏi hợp lệ nào' },
        { status: 400 }
      )
    }

    // 3. Validation cho thời gian
    if (startDate && endDate) {
      const now = new Date()
      const startDateTime = new Date(startDate)
      const endDateTime = new Date(endDate)
      
      if (startDateTime >= endDateTime) {
        return NextResponse.json(
          { message: 'Thời gian bắt đầu phải trước thời gian kết thúc' },
          { status: 400 }
        )
      }
      
      if (startDateTime < now) {
        return NextResponse.json(
          { message: 'Thời gian bắt đầu không thể là trong quá khứ' },
          { status: 400 }
        )
      }
    }

    // 4. Tính totalQuestions tự động nếu có phân loại
    let actualTotalQuestions = totalQuestions || allQuestions.length
    if (questionDistribution) {
      const { understand = 0, apply = 0, analyze = 0 } = questionDistribution
      actualTotalQuestions = understand + apply + analyze
      console.log('🔍 Tính toán totalQuestions từ phân loại:', {
        understand, apply, analyze, total: actualTotalQuestions
      })
    }

    if (actualTotalQuestions > allQuestions.length) {
      return NextResponse.json(
        { message: `Yêu cầu ${actualTotalQuestions} câu hỏi nhưng bộ đề chỉ có ${allQuestions.length} câu` },
        { status: 400 }
      )
    }

    const testsCollection = db.collection('test')

    // 5. Tạo ID và mật khẩu cho bài kiểm tra
    const testId = new ObjectId().toString()
    const testPassword = password || Math.random().toString(36).substr(2, 8).toUpperCase()

    // 6. Tạo testData theo format mới
    const testData = {
      _id: new ObjectId(testId),
      title,
      description: description || '',
      password: testPassword,
      duration,
      maxAttempts: maxAttempts || 1,
      allowReview: allowReview !== undefined ? allowReview : false,
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
      totalQuestions: actualTotalQuestions,
      questionDistribution: questionDistribution || null,
      randomizeQuestions: randomizeQuestions !== undefined ? randomizeQuestions : true,
      showResults: showResults !== undefined ? showResults : true,
      passingScore: passingScore || 0,
      isPublic: isPublic || false,
      createdBy,
      // *** Liên kết với questionSet gốc ***
      sourceQuestionSetId: questionSetId,
      sourceType: 'question-set',
      // *** Lưu toàn bộ câu hỏi, đáp án, hình ảnh ***
      questions: allQuestions,
      createdAt: new Date(),
      updatedAt: new Date()
    }

    const result = await testsCollection.insertOne(testData)

    console.log('✅ Created test from question-set:', {
      testId: testId,
      questionSetId: questionSetId,
      totalQuestions: allQuestions.length,
      actualTotalQuestions: actualTotalQuestions
    })

    return NextResponse.json({
      message: 'Tạo bài kiểm tra thành công từ bộ câu hỏi',
      testId: testId,
      password: testPassword,
      sourceQuestionSetId: questionSetId,
      totalQuestions: allQuestions.length,
      selectedQuestions: actualTotalQuestions,
      _id: result.insertedId
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating test from question-set:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi tạo bài kiểm tra từ bộ câu hỏi' },
      { status: 500 }
    )
  }
}