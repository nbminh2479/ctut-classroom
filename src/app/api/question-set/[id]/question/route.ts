import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/mongodb'
import { ObjectId } from 'mongodb'
import { convertAnswerToIdFormat } from '@/lib/answerImageId'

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

    // Track imageMap for this question
    let questionImageMap: Record<string, string> = {}

    if (isImageOnlyUpdate) {
      // Only update image field
      updateFields['questions.$.image'] = image
    } else {
      // Full question update - convert <img> tags to [IMG:uuid] format
      
      // Convert questionText
      let processedQuestionText = questionText
      if (questionText && questionText.includes('<img')) {
        const { formatted, imageMap } = convertAnswerToIdFormat(questionText)
        processedQuestionText = formatted
        questionImageMap = { ...questionImageMap, ...imageMap }
      }
      
      // Convert answers
      const processedAnswers = [answer1, answer2, answer3, answer4].map((ans: string) => {
        if (ans && ans.includes('<img')) {
          const { formatted, imageMap } = convertAnswerToIdFormat(ans)
          questionImageMap = { ...questionImageMap, ...imageMap }
          return formatted
        }
        return ans || ''
      })
      
      // Convert correctAnswer
      let processedCorrectAnswer = correctAnswer
      if (correctAnswer && typeof correctAnswer === 'string' && correctAnswer.includes('<img')) {
        const { formatted, imageMap } = convertAnswerToIdFormat(correctAnswer)
        processedCorrectAnswer = formatted
        questionImageMap = { ...questionImageMap, ...imageMap }
      }
      
      updateFields = {
        ...updateFields,
        'questions.$.questionText': processedQuestionText,
        'questions.$.answer1': processedAnswers[0],
        'questions.$.answer2': processedAnswers[1],
        'questions.$.answer3': processedAnswers[2],
        'questions.$.answer4': processedAnswers[3],
        'questions.$.correctAnswer': processedCorrectAnswer,
        'questions.$.image': image || ''
      }
      
      // Add imageMap if there are images
      if (Object.keys(questionImageMap).length > 0) {
        updateFields['questions.$.imageMap'] = questionImageMap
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
