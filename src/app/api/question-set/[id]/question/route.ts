import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'

// PUT /api/question-set/[id]/question - Update a specific question in a question set
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: questionSetId } = await params
    const db = await connectDB()
    
    const body = await request.json()
    const { 
      questionId, 
      questionText, 
      answer1, 
      answer2, 
      answer3, 
      answer4, 
      correctAnswer, 
      image,
      teacherId 
    } = body

    // Validate required fields
    if (!questionId || !teacherId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Special case: if only updating image
    const isImageOnlyUpdate = image && !questionText && !answer1 && !answer2 && !answer3 && !answer4 && !correctAnswer

    // Validate fields for full update
    if (!isImageOnlyUpdate && (!questionText || !correctAnswer)) {
      return NextResponse.json(
        { error: 'Missing required fields for full question update' },
        { status: 400 }
      )
    }

    // Check if question set exists and user has permission
    const questionSet = await db.collection('questionSet').findOne({
      _id: new ObjectId(questionSetId),
      teacherId: teacherId
    })

    if (!questionSet) {
      return NextResponse.json(
        { error: 'Question set not found or permission denied' },
        { status: 404 }
      )
    }

    // Prepare the updated question data based on update type
    let updateFields: any = {
      'questions.$.updatedAt': new Date(),
      updatedAt: new Date()
    }

    if (isImageOnlyUpdate) {
      // Only update image field
      updateFields['questions.$.image'] = image
    } else {
      // Full question update
      updateFields = {
        ...updateFields,
        'questions.$.questionText': questionText,
        'questions.$.answer1': answer1 || '',
        'questions.$.answer2': answer2 || '',
        'questions.$.answer3': answer3 || '',
        'questions.$.answer4': answer4 || '',
        'questions.$.correctAnswer': correctAnswer,
        'questions.$.image': image || ''
      }
    }

    // Update the specific question in the questions array
    const result = await db.collection('questionSet').updateOne(
      { 
        _id: new ObjectId(questionSetId),
        'questions._id': new ObjectId(questionId)
      },
      {
        $set: updateFields
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { error: 'Question not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ 
      message: 'Question updated successfully',
      modifiedCount: result.modifiedCount 
    })

  } catch (error) {
    console.error('Error updating question:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
