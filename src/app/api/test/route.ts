import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { validateTeacherAccess } from '@/lib/auth'
import { sendExamNotification } from '@/lib/examNotification'

// POST - Tạo bài kiểm tra mới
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
      createdBy,
      questions,
      sourceQuestionSetId, // *** NEW: Để liên kết với questionSet gốc ***
      classroomId, // *** NEW: Để liên kết với classroom ***
      assignedClassId // *** NEW: Phạm vi áp dụng ***
    } = body

    // Debug log để kiểm tra allowReview
    console.log('🔍 DEBUG - API Test POST allowReview:')
    console.log('- body.allowReview:', body.allowReview)
    console.log('- allowReview variable:', allowReview)
    console.log('- typeof allowReview:', typeof allowReview)

    console.log('📋 Creating test with config:')
    console.log('- Title:', title)
    console.log('- Duration:', duration, 'minutes')
    console.log('- MaxAttempts:', maxAttempts)
    console.log('- TotalQuestions:', totalQuestions)
    console.log('- StartDate:', startDate)
    console.log('- EndDate:', endDate)
    console.log('- ShowResults:', showResults)
    console.log('- AllowReview:', allowReview)
    console.log('- Questions count:', questions?.length)
    console.log('- CreatedBy:', createdBy)
    console.log('- ClassroomId:', classroomId, '(type:', typeof classroomId, ')')
    console.log('- AssignedClassId:', assignedClassId)

    // Kiểm tra createdBy phải khớp với user đang đăng nhập
    if (createdBy !== currentUser.id) {
      return NextResponse.json({ message: 'Forbidden - Cannot create test for other users' }, { status: 403 })
    }

    if (!title || !password || !duration || !createdBy) {
      console.log('Missing required fields:', {
        title: !!title,
        duration: duration,
        durationValid: duration > 0,
        totalQuestions: !!totalQuestions,
        createdBy: !!createdBy,
        questions: !!questions,
        questionsLength: questions?.length,
        startDate: !!startDate,
        endDate: !!endDate
      })
      return NextResponse.json(
        { 
          message: 'Thiếu thông tin bắt buộc',
          details: {
            title: !title ? 'Thiếu tên bài kiểm tra' : null,
            duration: (!duration || duration <= 0) ? 'Thời gian làm bài phải lớn hơn 0 phút' : null,
            createdBy: !createdBy ? 'Thiếu thông tin người tạo' : null,
            questions: !questions ? 'Thiếu danh sách câu hỏi' : null
          }
        },
        { status: 400 }
      )
    }

    // Validation cho thời gian - chỉ validate nếu có thiết lập thời gian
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
    
    // Validate nếu chỉ có một trong hai thời gian
    if ((startDate && !endDate) || (!startDate && endDate)) {
      return NextResponse.json(
        { message: 'Nếu thiết lập thời gian, cần cung cấp cả thời gian bắt đầu và kết thúc' },
        { status: 400 }
      )
    }

    // Tính totalQuestions tự động nếu có phân loại
    let actualTotalQuestions = totalQuestions
    if (questionDistribution) {
      const { understand = 0, apply = 0, analyze = 0 } = questionDistribution
      actualTotalQuestions = understand + apply + analyze
      console.log('🔍 Tính toán totalQuestions từ phân loại:')
      console.log('- Thông hiểu:', understand)
      console.log('- Vận dụng:', apply) 
      console.log('- Vận dụng cao:', analyze)
      console.log('- Tổng cộng:', actualTotalQuestions)
    }
    
    if (!actualTotalQuestions) {
      return NextResponse.json(
        { message: 'Thiếu số lượng câu hỏi hoặc cấu hình phân loại không hợp lệ' },
        { status: 400 }
      )
    }

    const db = await connectDB()
    const testsCollection = db.collection('test')

    // Tạo ID và mật khẩu cho bài kiểm tra
    const testId = new ObjectId().toString()
    const testPassword = password || Math.random().toString(36).substr(2, 8).toUpperCase()

    // Xử lý classroomId và assignedClassId - đảm bảo nó là ObjectId hợp lệ hoặc null
    let processedClassroomId = null
    const targetClassroomId = assignedClassId !== undefined ? assignedClassId : classroomId
    if (targetClassroomId && typeof targetClassroomId === 'string' && targetClassroomId.trim() !== '') {
      try {
        processedClassroomId = new ObjectId(targetClassroomId)
        console.log('✅ ClassroomId/AssignedClassId processed:', {
          input: targetClassroomId,
          output: processedClassroomId.toString(),
          type: 'ObjectId'
        })
      } catch (error) {
        console.error('❌ Invalid classroomId format:', targetClassroomId)
        processedClassroomId = null
      }
    } else {
      console.log('⚠️ No classroomId provided or invalid:', targetClassroomId)
    }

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
      classroomId: processedClassroomId, // *** Sử dụng processedClassroomId ***
      assignedClassId: processedClassroomId, // *** Lưu assignedClassId ***
      sourceQuestionSetId: sourceQuestionSetId || null, // *** NEW: Liên kết với questionSet gốc ***
      // Copy trực tiếp questions từ questionSet (đã có [IMG:id] format)
      questions: questions.map((q: any) => ({
        ...q,
        _id: new ObjectId(),
        // Đảm bảo hình ảnh được lưu dưới dạng chuỗi (base64 hoặc URL)
        image: q.image ? (typeof q.image === 'string' ? q.image : q.image.toString()) : null,
        // Đảm bảo các trường cần thiết tồn tại
        questionText: q.questionText || q.question || '',
        type: q.type || '1A',
        answer: Array.isArray(q.answer) ? q.answer : [],
        correctAnswer: q.correctAnswer || '',
        imageMap: q.imageMap || undefined, // Giữ nguyên imageMap từ questionSet
        formAnswer: q.formAnswer || null,
        difficulty: q.difficulty || 'medium'
      })),
      createdAt: new Date(),
      updatedAt: new Date()
    }

    const result = await testsCollection.insertOne(testData)

    console.log('✅ Test created successfully:', {
      testId: result.insertedId.toString(),
      title: testData.title,
      classroomId: testData.classroomId ? testData.classroomId.toString() : null,
      createdBy: testData.createdBy
    })

    // Gửi thông báo tự động cho lớp học
    if (processedClassroomId) {
      sendExamNotification({
        testId: result.insertedId.toString(),
        title: testData.title,
        duration: testData.duration,
        password: testData.password,
        startDate: testData.startDate,
        endDate: testData.endDate,
        assignedClassId: processedClassroomId,
        createdBy: testData.createdBy
      }).catch(err => console.error('Failed to send exam notifications:', err))
    }


    return NextResponse.json({
      message: 'Tạo bài kiểm tra thành công',
      testId: testId,
      password: testPassword,
      _id: result.insertedId
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating test:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi tạo bài kiểm tra' },
      { status: 500 }
    )
  }
}


export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const createdBy = searchParams.get('createdBy')
    const isPublic = searchParams.get('isPublic')

    const db = await connectDB()
    const testsCollection = db.collection('test')

    let filter: any = {}
    
    if (createdBy) {
      filter.createdBy = createdBy
    }
    
    if (isPublic === 'true') {
      filter.isPublic = true
    }

    const tests = await testsCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .project({ questions: 0 }) // Không trả về questions để giảm tải
      .toArray()

    return NextResponse.json({ tests }, { status: 200 })

  } catch (error) {
    console.error('Error fetching tests:', error)
    return NextResponse.json(
      { message: 'Lỗi server khi lấy danh sách bài kiểm tra' },
      { status: 500 }
    )
  }
}