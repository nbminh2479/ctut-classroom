'use client'

import { useState } from 'react'
import type { Question } from '@/app/types'

interface QuestionEditCardProps {
  question: Question
  index: number
  onEdit: (updatedQuestion: Question) => void
  onDelete: () => void
}

export default function QuestionEditCard({ question, index, onEdit, onDelete }: QuestionEditCardProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editedQuestion, setEditedQuestion] = useState<Question>(question)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [answerImagePreviews, setAnswerImagePreviews] = useState<Record<number, string>>({})

  const handleSave = () => {
    // Validate based on type
    if (!editedQuestion.questionText?.trim() && !editedQuestion.question?.trim()) {
      alert('Câu hỏi không được để trống')
      return
    }

    if (editedQuestion.type === '1A' || editedQuestion.type === '2A') {
      if (!editedQuestion.answer || editedQuestion.answer.length === 0) {
        alert('Phải có ít nhất 1 đáp án')
        return
      }
      const correctAnswers = Array.isArray(editedQuestion.correctAnswer) 
        ? editedQuestion.correctAnswer 
        : editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : []
      
      if (correctAnswers.length === 0) {
        alert('Phải chọn đáp án đúng')
        return
      }
    }

    if (editedQuestion.type === 'Form' && !editedQuestion.formAnswer?.trim()) {
      alert('Câu hỏi dạng Form phải có formAnswer')
      return
    }

    onEdit(editedQuestion)
    setIsEditing(false)
  }

  const handleCancel = () => {
    setEditedQuestion(question)
    setImagePreview(null)
    setAnswerImagePreviews({})
    setIsEditing(false)
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Preview image
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
      
      // Store file in question
      setEditedQuestion({ ...editedQuestion, image: file })
    }
  }

  const handleRemoveImage = () => {
    setImagePreview(null)
    setEditedQuestion({ ...editedQuestion, image: undefined })
  }

  const handleAnswerImageUpload = (answerIdx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        const imageDataUrl = reader.result as string
        setAnswerImagePreviews({ ...answerImagePreviews, [answerIdx]: imageDataUrl })
        
        // Insert image tag into answer text
        const currentAnswer = (editedQuestion.answer || [])[answerIdx] || ''
        const imageTag = `<img src="${imageDataUrl}" alt="Answer Image" style="max-width:200px;max-height:200px;display:inline-block;vertical-align:middle;margin:0 4px;" />`
        const newAnswer = currentAnswer + imageTag
        
        const newAnswers = [...(editedQuestion.answer || [])]
        newAnswers[answerIdx] = newAnswer
        
        setEditedQuestion({ ...editedQuestion, answer: newAnswers })
      }
      reader.readAsDataURL(file)
    }
  }

  const handleRemoveAnswerImage = (answerIdx: number) => {
    // Remove all img tags from answer
    const currentAnswer = (editedQuestion.answer || [])[answerIdx] || ''
    const newAnswer = currentAnswer.replace(/<img[^>]*>/g, '')
    
    const newAnswers = [...(editedQuestion.answer || [])]
    newAnswers[answerIdx] = newAnswer
    
    const newPreviews = { ...answerImagePreviews }
    delete newPreviews[answerIdx]
    
    setAnswerImagePreviews(newPreviews)
    setEditedQuestion({ ...editedQuestion, answer: newAnswers })
  }

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      '1A': '1️⃣ Một đáp án',
      '2A': '2️⃣ Nhiều đáp án',
      Form: '📝 Tự luận',
      Writing: '✍️ Tự luận tự do',
    }
    return labels[type] || type
  }

  const getTypeBadgeColor = (type: string) => {
    const colors: Record<string, string> = {
      '1A': 'bg-blue-100 text-blue-700',
      '2A': 'bg-green-100 text-green-700',
      Form: 'bg-purple-100 text-purple-700',
      Writing: 'bg-orange-100 text-orange-700',
    }
    return colors[type] || 'bg-gray-100 text-gray-700'
  }

  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <span className="flex-shrink-0 w-8 h-8 flex items-center justify-center bg-blue-600 text-white rounded-full font-bold text-sm">
            {index + 1}
          </span>
          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getTypeBadgeColor(question.type || '1A')}`}>
            {getTypeLabel(question.type || '1A')}
          </span>
        </div>
        <div className="flex gap-2">
          {!isEditing ? (
            <>
              <button
                onClick={() => setIsEditing(true)}
                className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-semibold transition-colors"
              >
                ✏️ Sửa
              </button>
              <button
                onClick={onDelete}
                className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-semibold transition-colors"
              >
                🗑️ Xóa
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleSave}
                className="px-3 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm font-semibold transition-colors"
              >
                💾 Lưu
              </button>
              <button
                onClick={handleCancel}
                className="px-3 py-1.5 bg-gray-400 hover:bg-gray-500 text-white rounded-lg text-sm font-semibold transition-colors"
              >
                ❌ Hủy
              </button>
            </>
          )}
        </div>
      </div>

      {/* Content */}
      {!isEditing ? (
        <div className="space-y-3">
          {/* Question Text */}
          <div>
            {(() => {
              const questionContent = question.questionText || question.question || ''
              // Check if content has HTML tags (embedded images)
              const hasHTML = /<img[^>]+>/.test(questionContent)
              
              if (hasHTML) {
                return (
                  <div 
                    className="text-gray-800 font-medium leading-relaxed prose max-w-none"
                    dangerouslySetInnerHTML={{ __html: questionContent }}
                  />
                )
              }
              return <p className="text-gray-800 font-medium leading-relaxed">{questionContent}</p>
            })()}
          </div>

          {/* Question Image */}
          {question.image && (
            <div className="my-3">
              <img 
                src={
                  typeof question.image === 'string' 
                    ? question.image 
                    : question.image 
                      ? URL.createObjectURL(question.image) 
                      : ''
                } 
                alt="Question image" 
                className="max-w-full h-auto rounded-lg border-2 border-gray-200 shadow-sm"
                style={{ maxHeight: '300px' }}
              />
            </div>
          )}

          {/* Answers for 1A and 2A */}
          {(question.type === '1A' || question.type === '2A') && question.answer && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Đáp án:</p>
              <div className="space-y-1.5">
                {question.answer.map((answer: string, idx: number) => {
                  const correctAnswers = Array.isArray(question.correctAnswer) ? question.correctAnswer : (question.correctAnswer ? [question.correctAnswer] : [])
                  const isCorrect = correctAnswers.includes(answer)
                  return (
                    <div
                      key={idx}
                      className={`flex items-start gap-2 p-2.5 rounded-lg ${
                        isCorrect ? 'bg-green-50 border-2 border-green-300' : 'bg-gray-50 border border-gray-200'
                      }`}
                    >
                      <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center bg-white border-2 border-gray-300 rounded-full text-xs font-bold">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <div 
                        className={`flex-1 text-sm ${isCorrect ? 'font-semibold text-green-700' : 'text-gray-700'}`}
                        dangerouslySetInnerHTML={{ __html: answer }}
                      />
                      {isCorrect && <span className="ml-auto text-green-600">✓</span>}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Form Answer */}
          {question.type === 'Form' && question.formAnswer && (
            <div className="bg-purple-50 border-2 border-purple-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-purple-700 uppercase tracking-wide mb-1.5">Đáp án mẫu:</p>
              <p className="text-sm text-purple-900 whitespace-pre-wrap">{question.formAnswer}</p>
            </div>
          )}

          {/* Writing type - no specific answer */}
          {question.type === 'Writing' && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
              <p className="text-xs text-orange-700 italic">Câu hỏi tự luận - học sinh tự trả lời</p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Edit Question Text */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Câu hỏi:</label>
            <textarea
              value={editedQuestion.questionText || editedQuestion.question || ''}
              onChange={(e) => setEditedQuestion({ 
                ...editedQuestion, 
                questionText: e.target.value,
                question: e.target.value 
              })}
              className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all resize-none"
              rows={3}
              placeholder="Nhập nội dung câu hỏi..."
            />
          </div>

          {/* Edit Image */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Hình ảnh (tùy chọn):</label>
            {(imagePreview || editedQuestion.image) && (
              <div className="mb-3 relative inline-block">
                <img 
                  src={
                    imagePreview || 
                    (typeof editedQuestion.image === 'string' 
                      ? editedQuestion.image 
                      : editedQuestion.image 
                        ? URL.createObjectURL(editedQuestion.image) 
                        : ''
                    )
                  } 
                  alt="Preview" 
                  className="max-w-full h-auto rounded-lg border-2 border-gray-200 shadow-sm"
                  style={{ maxHeight: '200px' }}
                />
                <button
                  onClick={handleRemoveImage}
                  className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold shadow-lg"
                  type="button"
                >
                  ×
                </button>
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
            />
          </div>

          {/* Edit Type */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Loại câu hỏi:</label>
            <select
              value={editedQuestion.type}
              onChange={(e) => {
                const newType = e.target.value as Question['type']
                setEditedQuestion({
                  ...editedQuestion,
                  type: newType,
                  answer: newType === '1A' || newType === '2A' ? (editedQuestion.answer || ['']) : [],
                  correctAnswer: newType === '1A' || newType === '2A' ? (editedQuestion.correctAnswer || []) : undefined,
                  formAnswer: newType === 'Form' ? (editedQuestion.formAnswer || '') : undefined,
                })
              }}
              className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
            >
              <option value="1A">1️⃣ Một đáp án</option>
              <option value="2A">2️⃣ Nhiều đáp án</option>
              <option value="Form">📝 Tự luận</option>
              <option value="Writing">✍️ Tự luận tự do</option>
            </select>
          </div>

          {/* Edit Answers for 1A and 2A */}
          {(editedQuestion.type === '1A' || editedQuestion.type === '2A') && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Đáp án:</label>
              <div className="space-y-3">
                {(editedQuestion.answer || ['']).map((answer: string, idx: number) => {
                  const hasImage = /<img[^>]*>/.test(answer)
                  const textOnly = answer.replace(/<img[^>]*>/g, '').trim()
                  
                  return (
                    <div key={idx} className="border-2 border-gray-200 rounded-lg p-3 space-y-2">
                      <div className="flex items-start gap-2">
                        <input
                          type={editedQuestion.type === '1A' ? 'radio' : 'checkbox'}
                          name={`correct-${index}`}
                          checked={(() => {
                            const correctAnswers = Array.isArray(editedQuestion.correctAnswer) ? editedQuestion.correctAnswer : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])
                            return correctAnswers.includes(answer)
                          })()}
                          onChange={(e) => {
                            if (editedQuestion.type === '1A') {
                              setEditedQuestion({ ...editedQuestion, correctAnswer: [answer] })
                            } else {
                              const current = Array.isArray(editedQuestion.correctAnswer) ? editedQuestion.correctAnswer : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])
                              if (e.target.checked) {
                                setEditedQuestion({ ...editedQuestion, correctAnswer: [...current, answer] })
                              } else {
                                setEditedQuestion({ ...editedQuestion, correctAnswer: current.filter((a: string) => a !== answer) })
                              }
                            }
                          }}
                          className="flex-shrink-0 mt-3"
                        />
                        <div className="flex-1 space-y-2">
                          <input
                            type="text"
                            value={textOnly}
                            onChange={(e) => {
                              const newAnswers = [...(editedQuestion.answer || [])]
                              const oldAnswer = newAnswers[idx]
                              
                              // Keep images, update text
                              const imageMatches = answer.match(/<img[^>]*>/g) || []
                              const newAnswer = e.target.value + imageMatches.join('')
                              newAnswers[idx] = newAnswer

                              // Update correctAnswer if this answer was selected
                              const currentCorrect = Array.isArray(editedQuestion.correctAnswer) ? editedQuestion.correctAnswer : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])
                              const newCorrectAnswer = currentCorrect.map((a: string) =>
                                a === oldAnswer ? newAnswer : a
                              )

                              setEditedQuestion({
                                ...editedQuestion,
                                answer: newAnswers,
                                correctAnswer: newCorrectAnswer,
                              })
                            }}
                            className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                            placeholder={`Đáp án ${String.fromCharCode(65 + idx)} (text)`}
                          />
                          
                          {/* Display current images in answer */}
                          {hasImage && (
                            <div className="relative inline-block">
                              <div 
                                className="prose-sm max-w-none"
                                dangerouslySetInnerHTML={{ __html: answer }}
                              />
                              <button
                                onClick={() => handleRemoveAnswerImage(idx)}
                                className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold shadow-lg"
                                type="button"
                                title="Xóa ảnh"
                              >
                                ×
                              </button>
                            </div>
                          )}
                          
                          {/* Image upload for answer */}
                          <div className="flex items-center gap-2">
                            <label className="px-3 py-1.5 bg-purple-500 hover:bg-purple-600 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer">
                              🖼️ Thêm ảnh
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleAnswerImageUpload(idx, e)}
                                className="hidden"
                              />
                            </label>
                            {hasImage && (
                              <button
                                onClick={() => handleRemoveAnswerImage(idx)}
                                className="px-3 py-1.5 bg-gray-500 hover:bg-gray-600 text-white rounded-lg text-xs font-semibold transition-colors"
                                type="button"
                              >
                                🗑️ Xóa ảnh
                              </button>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex gap-1 flex-shrink-0">
                          {idx === (editedQuestion.answer?.length || 0) - 1 && (editedQuestion.answer?.length || 0) < 4 && (
                            <button
                              onClick={() => {
                                setEditedQuestion({
                                  ...editedQuestion,
                                  answer: [...(editedQuestion.answer || []), ''],
                                })
                              }}
                              className="px-2 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg text-xs font-semibold transition-colors"
                              type="button"
                              title="Thêm đáp án (tối đa 4)"
                            >
                              ➕
                            </button>
                          )}
                          {(editedQuestion.answer?.length || 0) > 1 && (
                            <button
                              onClick={() => {
                                const newAnswers = (editedQuestion.answer || []).filter((_: string, i: number) => i !== idx)
                                const currentCorrect = Array.isArray(editedQuestion.correctAnswer) ? editedQuestion.correctAnswer : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])
                                const newCorrectAnswer = currentCorrect.filter((a: string) => a !== answer)
                                
                                // Remove preview
                                const newPreviews = { ...answerImagePreviews }
                                delete newPreviews[idx]
                                setAnswerImagePreviews(newPreviews)
                                
                                setEditedQuestion({
                                  ...editedQuestion,
                                  answer: newAnswers,
                                  correctAnswer: newCorrectAnswer,
                                })
                              }}
                              className="px-2 py-1.5 bg-red-500 hover:bg-red-600 text-white rounded-lg text-xs font-semibold transition-colors"
                              type="button"
                            >
                              ➖
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Edit Form Answer */}
          {editedQuestion.type === 'Form' && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Đáp án mẫu:</label>
              <textarea
                value={editedQuestion.formAnswer || ''}
                onChange={(e) => setEditedQuestion({ ...editedQuestion, formAnswer: e.target.value })}
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all resize-none"
                rows={4}
                placeholder="Nhập đáp án mẫu..."
              />
            </div>
          )}

          {/* Writing type hint */}
          {editedQuestion.type === 'Writing' && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
              <p className="text-xs text-orange-700 italic">Câu hỏi tự luận tự do - không cần đáp án mẫu</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
