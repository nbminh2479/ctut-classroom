'use client'

import { useState } from 'react'
import type { Question } from '@/app/types'
import { generateImageId, convertIdFormatToImgTag } from '@/lib/answerImageId'

interface QuestionEditCardProps {
  question: Question
  index: number
  onEdit: (updatedQuestion: Question) => void
  onDelete: () => void
}

export default function QuestionEditCard({ question, index, onEdit, onDelete }: QuestionEditCardProps) {
  const [editedQuestion, setEditedQuestion] = useState<Question>(question)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [answerImagePreviews, setAnswerImagePreviews] = useState<Record<number, string>>({})

  // Auto-sync all changes to parent whenever editedQuestion changes
  const autoSave = (updates: Partial<Question>) => {
    const updatedQuestion = { ...editedQuestion, ...updates }
    setEditedQuestion(updatedQuestion)
    onEdit(updatedQuestion) // Immediately sync to parent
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
        const imageId = generateImageId() // Generate unique ID
        
        setAnswerImagePreviews({ ...answerImagePreviews, [answerIdx]: imageDataUrl })
        
        // Store image with ID in component state or context
        // For now, we'll embed ID in the img tag data attribute
        const currentAnswer = (editedQuestion.answer || [])[answerIdx] || ''
        const imageTag = `<img src="${imageDataUrl}" alt="Answer Image" data-image-id="${imageId}" style="max-width:200px;max-height:200px;display:block;margin-top:8px;" />`
        const newAnswer = currentAnswer + imageTag
        
        const newAnswers = [...(editedQuestion.answer || [])]
        newAnswers[answerIdx] = newAnswer
        
        autoSave({ answer: newAnswers })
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
    autoSave({ answer: newAnswers })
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
        <button
          onClick={onDelete}
          className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-semibold transition-colors"
        >
          🗑️ Xóa
        </button>
      </div>

      {/* Always in edit mode - changes auto-save */}
      <div className="space-y-4">
        {/* Edit Question Text */}
        <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Câu hỏi:</label>
            <textarea
              value={editedQuestion.questionText || editedQuestion.question || ''}
              onChange={(e) => autoSave({ 
                questionText: e.target.value,
                question: e.target.value 
              })}
              onKeyDown={(e) => e.stopPropagation()}
              onKeyPress={(e) => e.stopPropagation()}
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
                autoSave({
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
                  // Convert [IMG:uuid] to <img> tags for display
                  const renderedAnswer = answer.includes('[IMG:') 
                    ? convertIdFormatToImgTag(answer, editedQuestion.imageMap || {})
                    : answer
                  
                  const hasImage = /<img[^>]*>/.test(renderedAnswer)
                  const textOnly = renderedAnswer.replace(/<img[^>]*>/g, '')
                  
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
                              autoSave({ correctAnswer: [answer] })
                            } else {
                              const current = Array.isArray(editedQuestion.correctAnswer) ? editedQuestion.correctAnswer : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])
                              if (e.target.checked) {
                                autoSave({ correctAnswer: [...current, answer] })
                              } else {
                                autoSave({ correctAnswer: current.filter((a: string) => a !== answer) })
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
                              
                              // Re-render to get images
                              const currentRendered = oldAnswer.includes('[IMG:')
                                ? convertIdFormatToImgTag(oldAnswer, editedQuestion.imageMap || {})
                                : oldAnswer
                              
                              // Keep images, update text
                              const imageMatches = currentRendered.match(/<img[^>]*>/g) || []
                              const newAnswer = e.target.value + imageMatches.join('')
                              newAnswers[idx] = newAnswer

                              // Update correctAnswer if this answer was selected
                              const currentCorrect = Array.isArray(editedQuestion.correctAnswer) ? editedQuestion.correctAnswer : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])
                              const newCorrectAnswer = currentCorrect.map((a: string) =>
                                a === oldAnswer ? newAnswer : a
                              )

                              autoSave({
                                answer: newAnswers,
                                correctAnswer: newCorrectAnswer,
                              })
                            }}
                            onKeyDown={(e) => {
                              // Prevent any parent handlers from interfering with space key
                              e.stopPropagation()
                            }}
                            onKeyPress={(e) => {
                              // Additional safeguard for space key
                              e.stopPropagation()
                            }}
                            className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                            placeholder={`Đáp án ${String.fromCharCode(65 + idx)} (text)`}
                          />
                          
                          {/* Display current images in answer - separate from text */}
                          {hasImage && (
                            <div className="relative mt-2">
                              <div 
                                className="prose-sm max-w-none"
                                dangerouslySetInnerHTML={{ __html: renderedAnswer.match(/<img[^>]*>/g)?.join('') || '' }}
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
                                autoSave({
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
                                // Giới hạn tối thiểu 2 đáp án cho câu 1A và 2A
                                if ((editedQuestion.type === '1A' || editedQuestion.type === '2A') && (editedQuestion.answer?.length || 0) <= 2) {
                                  alert('Câu hỏi trắc nghiệm phải có ít nhất 2 đáp án!')
                                  return
                                }
                                
                                const newAnswers = (editedQuestion.answer || []).filter((_: string, i: number) => i !== idx)
                                const currentCorrect = Array.isArray(editedQuestion.correctAnswer) ? editedQuestion.correctAnswer : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])
                                const newCorrectAnswer = currentCorrect.filter((a: string) => a !== answer)
                                
                                // Remove preview
                                const newPreviews = { ...answerImagePreviews }
                                delete newPreviews[idx]
                                setAnswerImagePreviews(newPreviews)
                                
                                autoSave({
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
                onChange={(e) => autoSave({ formAnswer: e.target.value })}
                onKeyDown={(e) => e.stopPropagation()}
                onKeyPress={(e) => e.stopPropagation()}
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
    </div>
  )
}
