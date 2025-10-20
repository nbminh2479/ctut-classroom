'use client'

import React, { useState } from 'react'
import { Trash2, Edit3, Image as ImageIcon, Plus } from 'lucide-react'
import type { Question, QuestionType } from '../../types'

type Props = {
  questions: Question[]
  setQuestions: (questions: Question[]) => void
  onEdit?: (question: Question, index: number) => void
}

export default function WordQuestionDisplay({ questions, setQuestions, onEdit }: Props) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null)

  // Helper function to check if answer contains image
  const hasImage = (answer: string) => {
    return answer.includes('<img') || answer.includes('data:image/')
  }

  // Helper function to extract text from answer with image
  const getAnswerText = (answer: string) => {
    if (hasImage(answer)) {
      // Extract text part, remove image HTML
      return answer.replace(/<img[^>]*>/g, '').trim()
    }
    return answer
  }

  // Handle main question image upload
  const handleQuestionImageUpload = (file: File) => {
    if (!editingQuestion) return
    
    const reader = new FileReader()
    reader.onload = (e) => {
      const base64 = e.target?.result as string
      updateEditingQuestion('image', base64)
    }
    reader.readAsDataURL(file)
  }

  // Handle image upload for answer
  const handleImageUpload = async (file: File, answerIndex: number) => {
    if (!editingQuestion) return
    
    try {
      // Upload to GridFS instead of using base64
      const formData = new FormData()
      formData.append('file', file)
      formData.append('studentId', 'system')
      formData.append('testId', 'question_upload')
      formData.append('questionIndex', '-1')
      formData.append('sessionId', 'question_editing')

      const response = await fetch('/api/upload/file', {
        method: 'POST',
        body: formData
      })

      if (response.ok) {
        const result = await response.json()
        const gridfsUrl = `/api/images/${result.data.fileId}`
        const currentText = getAnswerText(editingQuestion.answer[answerIndex] || '')
        
        // Create new answer with GridFS image URL
        const newAnswer = `<img src="${gridfsUrl}" style="max-width:100px;max-height:100px;" alt="Answer Image" /> ${currentText}`
        
        updateAnswer(answerIndex, newAnswer)
        console.log('✅ Image uploaded to GridFS:', gridfsUrl)
      } else {
        throw new Error('Failed to upload image')
      }
    } catch (error) {
      console.error('❌ Failed to upload image to GridFS, falling back to base64:', error)
      
      // Fallback to base64 if GridFS upload fails
      const reader = new FileReader()
      reader.onload = (e) => {
        const base64 = e.target?.result as string
        const currentText = getAnswerText(editingQuestion.answer[answerIndex] || '')
        const newAnswer = `<img src="${base64}" style="max-width:100px;max-height:100px;" alt="Answer Image" /> ${currentText}`
        updateAnswer(answerIndex, newAnswer)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleEdit = (question: Question, index: number) => {
    setEditingIndex(index)
    setEditingQuestion({ ...question })
  }

  const handleSave = () => {
    if (editingIndex !== null && editingQuestion) {
      const newQuestions = [...questions]
      newQuestions[editingIndex] = editingQuestion
      setQuestions(newQuestions)
      setEditingIndex(null)
      setEditingQuestion(null)
    }
  }

  const handleCancel = () => {
    setEditingIndex(null)
    setEditingQuestion(null)
  }

  const handleDelete = (index: number) => {
    if (confirm('Bạn có chắc muốn xóa câu hỏi này?')) {
      const newQuestions = questions.filter((_, i) => i !== index)
      setQuestions(newQuestions)
    }
  }

  const handleAddNew = () => {
    const newQuestion: Question = {
      id: `q_${Date.now()}`,
      question: '',
      type: '1A',
      answer: ['', '', '', ''],
      correctAnswer: '',
      level: 'understand'
    }
    setQuestions([...questions, newQuestion])
    setEditingIndex(questions.length)
    setEditingQuestion(newQuestion)
  }

  const updateEditingQuestion = (field: keyof Question, value: any) => {
    if (editingQuestion) {
      setEditingQuestion({ ...editingQuestion, [field]: value })
    }
  }

  const updateAnswer = (index: number, value: string) => {
    if (editingQuestion) {
      const newAnswers = [...editingQuestion.answer]
      newAnswers[index] = value
      setEditingQuestion({ ...editingQuestion, answer: newAnswers })
    }
  }

  const toggleCorrectAnswer = (answerText: string) => {
    if (!editingQuestion) return

    if (editingQuestion.type === '1A') {
      setEditingQuestion({ 
        ...editingQuestion, 
        correctAnswer: editingQuestion.correctAnswer === answerText ? '' : answerText 
      })
    } else if (editingQuestion.type === '2A') {
      const correctAnswers = Array.isArray(editingQuestion.correctAnswer) 
        ? editingQuestion.correctAnswer 
        : []
      
      if (correctAnswers.includes(answerText)) {
        setEditingQuestion({
          ...editingQuestion,
          correctAnswer: correctAnswers.filter(ans => ans !== answerText)
        })
      } else if (correctAnswers.length < 2) {
        setEditingQuestion({
          ...editingQuestion,
          correctAnswer: [...correctAnswers, answerText]
        })
      }
    }
  }

  const renderQuestionDisplay = (question: Question, index: number) => {
    const isEditing = editingIndex === index

    if (isEditing && editingQuestion) {
      return (
        <div className="border border-blue-300 rounded-lg p-4 bg-blue-50">
          <div className="space-y-4">
            {/* Question Text */}
            <div>
              <label className="block text-sm font-medium mb-1">Câu hỏi:</label>
              <textarea
                value={editingQuestion.question}
                onChange={(e) => updateEditingQuestion('question', e.target.value)}
                className="w-full p-2 border rounded-md"
                rows={2}
              />
            </div>

            {/* Question Type */}
            <div>
              <label className="block text-sm font-medium mb-1">Loại câu hỏi:</label>
              <select
                value={editingQuestion.type}
                onChange={(e) => updateEditingQuestion('type', e.target.value as QuestionType)}
                className="p-2 border rounded-md"
              >
                <option value="1A">1A - Trắc nghiệm 1 đáp án</option>
                <option value="2A">2A - Trắc nghiệm 2 đáp án</option>
                <option value="Form">Form - Điền khuyết</option>
              </select>
            </div>

            {/* Image */}
            <div>
              <label className="block text-sm font-medium mb-2">Hình ảnh (tùy chọn):</label>
              <div className="space-y-2">
                {/* Show current image if exists */}
                {editingQuestion.image && typeof editingQuestion.image === 'string' && (
                  <div className="flex items-center space-x-2 p-2 border rounded-lg bg-gray-50">
                    {editingQuestion.image.startsWith('data:') ? (
                      <img 
                        src={editingQuestion.image} 
                        alt="Question Image" 
                        className="w-20 h-20 object-cover rounded"
                      />
                    ) : (
                      <div className="w-20 h-20 bg-gray-200 rounded flex items-center justify-center">
                        <ImageIcon size={24} className="text-gray-400" />
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="text-sm text-gray-600">
                        {editingQuestion.image.startsWith('data:') ? 'Ảnh đã tải lên' : editingQuestion.image}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateEditingQuestion('image', '')}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      Xóa
                    </button>
                  </div>
                )}
                
                {/* Upload button */}
                <label className="cursor-pointer bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 w-fit">
                  <ImageIcon size={16} />
                  <span>{editingQuestion.image ? 'Thay đổi ảnh' : 'Tải ảnh lên'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        handleQuestionImageUpload(file)
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Answers - Only for 1A and 2A */}
            {editingQuestion.type !== 'Form' && (
              <div>
                <label className="block text-sm font-medium mb-2">Đáp án:</label>
                <div className="space-y-3">
                  {['A', 'B', 'C', 'D'].map((letter, i) => {
                    const currentAnswer = editingQuestion.answer[i] || ''
                    const answerHasImage = hasImage(currentAnswer)
                    const answerText = getAnswerText(currentAnswer)
                    
                    return (
                      <div key={letter} className="border rounded-lg p-3 bg-gray-50">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="font-medium w-6">{letter}.</span>
                          <input
                            type="text"
                            value={answerText}
                            onChange={(e) => {
                              const newText = e.target.value
                              if (answerHasImage) {
                                // Keep image, update text
                                const imgMatch = currentAnswer.match(/<img[^>]*>/g)
                                const newAnswer = imgMatch ? `${imgMatch[0]} ${newText}` : newText
                                updateAnswer(i, newAnswer)
                              } else {
                                updateAnswer(i, newText)
                              }
                            }}
                            className="flex-1 p-2 border rounded-md"
                            placeholder="Nhập text đáp án"
                          />
                          <label className="flex items-center space-x-1">
                            <input
                              type={editingQuestion.type === '1A' ? 'radio' : 'checkbox'}
                              name={editingQuestion.type === '1A' ? 'correct' : undefined}
                              checked={
                                editingQuestion.type === '1A' 
                                  ? editingQuestion.correctAnswer === currentAnswer
                                  : Array.isArray(editingQuestion.correctAnswer) && 
                                    editingQuestion.correctAnswer.includes(currentAnswer)
                              }
                              onChange={() => toggleCorrectAnswer(currentAnswer)}
                              className="form-checkbox text-green-600"
                            />
                            <span className="text-sm">Đúng</span>
                          </label>
                        </div>
                        
                        {/* Image section */}
                        <div className="flex items-center space-x-2">
                          {answerHasImage && (
                            <div className="flex items-center space-x-2">
                              <div dangerouslySetInnerHTML={{ __html: currentAnswer.match(/<img[^>]*>/)?.[0] || '' }} />
                              <button
                                type="button"
                                onClick={() => {
                                  // Remove image, keep text
                                  updateAnswer(i, answerText)
                                }}
                                className="text-red-600 hover:text-red-800 text-xs"
                              >
                                Xóa ảnh
                              </button>
                            </div>
                          )}
                          
                          <label className="cursor-pointer bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-sm flex items-center space-x-1">
                            <ImageIcon size={14} />
                            <span>{answerHasImage ? 'Thay ảnh' : 'Thêm ảnh'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0]
                                if (file) {
                                  handleImageUpload(file, i)
                                }
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Form Answer */}
            {editingQuestion.type === 'Form' && (
              <div>
                <label className="block text-sm font-medium mb-1">Đáp án mẫu:</label>
                <input
                  type="text"
                  value={editingQuestion.formAnswer || ''}
                  onChange={(e) => {
                    updateEditingQuestion('formAnswer', e.target.value)
                    updateEditingQuestion('correctAnswer', e.target.value)
                  }}
                  className="w-full p-2 border rounded-md"
                  placeholder="Đáp án mẫu cho AI so sánh"
                />
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex space-x-2">
              <button
                onClick={handleSave}
                className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
              >
                Lưu
              </button>
              <button
                onClick={handleCancel}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )
    }

    // Display mode
    return (
      <div className="border border-gray-200 rounded-lg p-4 bg-white">
        <div className="flex justify-between items-start mb-3">
          <div className="flex-1">
            <div className="flex items-center space-x-2 mb-2">
              <span className="text-lg font-semibold">Câu {index + 1}</span>
              <span className={`px-2 py-1 text-xs rounded-full ${
                question.type === '1A' ? 'bg-blue-100 text-blue-800' :
                question.type === '2A' ? 'bg-green-100 text-green-800' :
                'bg-purple-100 text-purple-800'
              }`}>
                {question.type}
              </span>
            </div>
            <p className="text-gray-800 mb-3">{question.question}</p>
            
            {question.image && (
              <div className="mb-3 flex items-center text-sm text-gray-600">
                <ImageIcon size={16} className="mr-1" />
                <span>Có hình ảnh: {typeof question.image === 'string' ? question.image : 'File đã tải lên'}</span>
              </div>
            )}
          </div>
          
          <div className="flex space-x-2">
            <button
              onClick={() => handleEdit(question, index)}
              className="text-blue-600 hover:text-blue-800"
            >
              <Edit3 size={16} />
            </button>
            <button
              onClick={() => handleDelete(index)}
              className="text-red-600 hover:text-red-800"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {/* Display answers based on type */}
        {question.type === 'Form' ? (
          <div className="bg-purple-50 p-3 rounded">
            <p className="text-sm text-purple-700 font-medium">Đáp án mẫu:</p>
            <p className="text-purple-800">{question.formAnswer}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {question.answer.map((answer, i) => {
              const letter = String.fromCharCode(65 + i) // A, B, C, D
              const isCorrect = question.type === '1A' 
                ? question.correctAnswer === answer
                : Array.isArray(question.correctAnswer) && question.correctAnswer.includes(answer)
              
              return (
                <div 
                  key={i} 
                  className={`flex items-center space-x-2 p-2 rounded ${
                    isCorrect ? 'bg-green-100 border border-green-300' : 'bg-gray-50'
                  }`}
                >
                  <span className="font-medium text-gray-700 w-6">{letter}.</span>
                  <div className={`flex-1 ${isCorrect ? 'text-green-800 font-medium' : 'text-gray-700'}`}>
                    {/* Check if answer contains embedded image */}
                    {answer.includes('<img') ? (
                      <div className="inline-flex items-center space-x-2">
                        <div dangerouslySetInnerHTML={{ __html: answer }} />
                      </div>
                    ) : (
                      <span>{answer}</span>
                    )}
                  </div>
                  {isCorrect && (
                    <span className="text-green-600 text-sm font-medium">✓</span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-gray-800">
          Danh sách câu hỏi ({questions.length})
        </h2>
        <button
          onClick={handleAddNew}
          className="flex items-center space-x-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
        >
          <Plus size={16} />
          <span>Thêm câu hỏi</span>
        </button>
      </div>

      {questions.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p>Chưa có câu hỏi nào. Tải file Word hoặc thêm câu hỏi mới.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((question, index) => (
            <div key={question.id || index}>
              {renderQuestionDisplay(question, index)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
