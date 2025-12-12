import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ testId: string; questionIndex: string }> }
) {
  try {
    const { testId } = await params
    const { questionText } = await request.json()

    console.log('=== Debug Form Answer API ===')
    console.log('Test ID:', testId)
    console.log('Question Text:', questionText)

    const db = await connectDB()
    const test = await db.collection('test').findOne({
      _id: new ObjectId(testId)
    })

    if (!test) {
      console.log('❌ Test not found')
      return NextResponse.json(
        { error: 'Test not found' },
        { status: 404 }
      )
    }

    console.log('✅ Test found:', test.title || test.testName)
    console.log('Total questions in test:', test.questions?.length || 0)

    // Tìm câu hỏi theo questionText
    const question = test.questions?.find((q: any) => {
      // So sánh text (bỏ qua khoảng trắng thừa và case)
      const qText = (q.questionText || q.question || '').trim()
      const searchText = questionText.trim()
      return qText === searchText
    })
    
    if (!question) {
      console.log('❌ Question not found with text:', questionText)
      console.log('Available questions:', test.questions?.map((q: any, i: number) => ({
        index: i,
        text: q.questionText || q.question,
        type: q.questionType || q.type
      })))
      return NextResponse.json(
        { error: 'Question not found' },
        { status: 404 }
      )
    }

    console.log('✅ Question found:', {
      questionText: question.questionText || question.question,
      questionType: question.questionType || question.type,
      hasFormAnswer: !!question.formAnswer,
      hasCorrectAnswer: !!question.correctAnswer
    })

    // Kiểm tra xem có phải câu hỏi Form không
    const questionType = (question.questionType || question.type || '').toUpperCase()
    
    console.log('Question type:', questionType)
    
    if (questionType !== 'FORM') {
      console.log('❌ Not a Form question, type is:', questionType)
      return NextResponse.json(
        { error: 'Not a Form question', actualType: questionType },
        { status: 400 }
      )
    }

    // Lấy đáp án từ formAnswer hoặc correctAnswer
    const formAnswer = question.formAnswer || question.correctAnswer || question.answer || ''
    
    console.log('Form answer value:', formAnswer)
    
    if (!formAnswer || String(formAnswer).trim() === '') {
      console.log('❌ No form answer found')
      return NextResponse.json(
        { error: 'No form answer found' },
        { status: 404 }
      )
    }

    console.log('✅ Returning form answer:', formAnswer)

    return NextResponse.json({
      success: true,
      formAnswer: formAnswer
    })

  } catch (error) {
    console.error('❌ Error in form-answer API:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: (error as Error).message },
      { status: 500 }
    )
  }
}
