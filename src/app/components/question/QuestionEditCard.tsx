'use client'

import { useState, useEffect, useRef } from 'react'
import type { Question } from '@/app/types'
import { generateImageId, convertIdFormatToImgTag } from '@/lib/answerImageId'
import MathEditor from '@/components/MathEditor'

interface QuestionEditCardProps {
  question: Question
  index: number
  onEdit: (updatedQuestion: Question) => void
  onDelete: () => void
  autoFocus?: boolean
}

export default function QuestionEditCard({ question, index, onEdit, onDelete, autoFocus }: QuestionEditCardProps) {
  const [editedQuestion, setEditedQuestion] = useState<Question>(() => {
    const computedType = question.type || question.questionType || '1A'
    return {
      ...question,
      type: computedType
    }
  })
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [answerImagePreviews, setAnswerImagePreviews] = useState<Record<number, string>>({})
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (autoFocus && cardRef.current) {
      setTimeout(() => {
        cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 50)
    }
  }, [autoFocus])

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
      Form: '📝 Điền khuyết',
      Writing: '✍️ Tự luận',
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
    <div ref={cardRef} className="bg-white border-2 border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <span className="flex-shrink-0 w-8 h-8 flex items-center justify-center bg-blue-600 text-white rounded-full font-bold text-sm">
            {index + 1}
          </span>
          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getTypeBadgeColor(editedQuestion.type || '1A')}`}>
            {getTypeLabel(editedQuestion.type || '1A')}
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
          {(() => {
            const rawQuestion = editedQuestion.questionText || editedQuestion.question || ''
            const imageMarkers = rawQuestion.match(/\[IMG:[^\]]+\]/g) || []
            const textOnlyQuestion = rawQuestion.replace(/\[IMG:[^\]]+\]/g, '').trim()

            return (
              <>
                <MathEditor
                  value={textOnlyQuestion}
                  onChange={(value) => {
                    const newQuestion = value + (imageMarkers.length > 0 ? ' ' + imageMarkers.join(' ') : '')
                    autoSave({
                      questionText: newQuestion,
                      question: newQuestion
                    })
                  }}
                  placeholder="Nhập nội dung câu hỏi... (Có thể sử dụng ký hiệu toán học)"
                  autoFocus={autoFocus}
                />
                
                {/* Display existing images for question text */}
                {imageMarkers.length > 0 && editedQuestion.imageMap && (
                  <div className="mt-2 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                    <p className="text-sm font-semibold text-gray-700 mb-2">Hình ảnh trong câu hỏi:</p>
                    <div className="flex flex-wrap gap-3">
                      {imageMarkers.map((marker, idx) => {
                        const uuid = marker.match(/\[IMG:([^\]]+)\]/)?.[1]
                        if (!uuid || !editedQuestion.imageMap?.[uuid]) return null
                        
                        return (
                          <div key={idx} className="relative inline-block mt-2">
                            <img 
                              src={editedQuestion.imageMap[uuid]} 
                              alt="Question Image" 
                              className="max-h-24 rounded border border-gray-300 shadow-sm" 
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const updatedQuestion = rawQuestion.replace(marker, '').trim()
                                autoSave({
                                  questionText: updatedQuestion,
                                  question: updatedQuestion
                                })
                              }}
                              className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold shadow hover:bg-red-600"
                              title="Xóa ảnh này"
                            >
                              ×
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </>
            )
          })()}
          {/* Preview panel to show how HTML will render */}
          {(editedQuestion.questionText || editedQuestion.question) &&
            ((editedQuestion.questionText || editedQuestion.question || '').includes('<sup>') ||
              (editedQuestion.questionText || editedQuestion.question || '').includes('<sub>') ||
              (editedQuestion.questionText || editedQuestion.question || '').includes('<img') ||
              (editedQuestion.questionText || editedQuestion.question || '').includes('[IMG:')) && (
              <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-xs font-semibold text-blue-700 mb-1">👁️ Preview:</p>
                <div
                  className="text-sm text-gray-800"
                  dangerouslySetInnerHTML={{ 
                    __html: convertIdFormatToImgTag(
                      editedQuestion.questionText || editedQuestion.question || '', 
                      editedQuestion.imageMap || {}
                    )
                  }}
                />
              </div>
            )}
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

        {/* Edit Answers for 1A and 2A - Always show 4 answers */}
        {(editedQuestion.type === '1A' || editedQuestion.type === '2A') && (
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Đáp án:
              <span className="ml-2 text-xs text-gray-500">
                ({editedQuestion.type === '1A' ? 'Chọn 1 đáp án đúng' : 'Chọn nhiều đáp án đúng (tối đa 2)'})
              </span>
            </label>
            <div className="space-y-3">
              {[0, 1, 2, 3].map((idx) => {
                // Ensure we have 4 answers
                const answers = editedQuestion.answer || ['', '', '', '']
                while (answers.length < 4) answers.push('')

                const answer = answers[idx] || ''

                // Convert [IMG:uuid] to <img> tags for display
                const renderedAnswer = answer.includes('[IMG:')
                  ? convertIdFormatToImgTag(answer, editedQuestion.imageMap || {})
                  : answer

                const hasImage = /<img[^>]*>/.test(renderedAnswer)
                const textOnly = renderedAnswer.replace(/<img[^>]*>/g, '').trim()

                // Check if this answer is correct
                const correctAnswers = Array.isArray(editedQuestion.correctAnswer)
                  ? editedQuestion.correctAnswer
                  : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])
                const isCorrect = correctAnswers.includes(answer)

                return (
                  <div key={idx} className={`border-2 rounded-lg p-3 space-y-2 ${isCorrect ? 'border-green-500 bg-green-50' : 'border-gray-200'
                    }`}>
                    <div className="flex items-start gap-3">
                      {/* Checkbox/Radio for correct answer with label */}
                      <div className="flex items-center gap-2 flex-shrink-0 mt-2">
                        <span className="font-bold text-gray-700">{String.fromCharCode(65 + idx)}.</span>
                        <input
                          type={editedQuestion.type === '1A' ? 'radio' : 'checkbox'}
                          name={`correct-${index}`}
                          checked={isCorrect}
                          onChange={(e) => {
                            const newAnswers = [...answers]
                            if (!newAnswers[idx]) newAnswers[idx] = ''

                            if (editedQuestion.type === '1A') {
                              // Radio: only one correct answer
                              autoSave({
                                answer: newAnswers,
                                correctAnswer: [newAnswers[idx]]
                              })
                            } else {
                              // Checkbox: multiple correct answers (max 2 for 2A)
                              const current = Array.isArray(editedQuestion.correctAnswer)
                                ? editedQuestion.correctAnswer
                                : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])

                              let newCorrectAnswer
                              if (e.target.checked) {
                                // Add to correct answers (max 2 for type 2A)
                                if (current.length >= 2) {
                                  alert('Câu hỏi loại 2A chỉ được chọn tối đa 2 đáp án đúng!')
                                  return
                                }
                                newCorrectAnswer = [...current, newAnswers[idx]]
                              } else {
                                // Remove from correct answers
                                newCorrectAnswer = current.filter((a: string) => a !== newAnswers[idx])
                              }

                              autoSave({
                                answer: newAnswers,
                                correctAnswer: newCorrectAnswer
                              })
                            }
                          }}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                          title={editedQuestion.type === '1A' ? 'Chọn làm đáp án đúng' : 'Chọn làm đáp án đúng (tối đa 2)'}
                        />
                      </div>
                      <div className="flex-1 space-y-2">
                        {/* Text input for answer */}
                        <input
                          type="text"
                          value={textOnly}
                          onChange={(e) => {
                            const newAnswers = [...answers]
                            const oldAnswer = newAnswers[idx]

                            // Re-render to get images
                            const currentRendered = oldAnswer && oldAnswer.includes('[IMG:')
                              ? convertIdFormatToImgTag(oldAnswer, editedQuestion.imageMap || {})
                              : oldAnswer

                            // Keep images, update text
                            const imageMatches = (currentRendered || '').match(/<img[^>]*>/g) || []
                            const newAnswer = e.target.value + imageMatches.join('')
                            newAnswers[idx] = newAnswer

                            // Update correctAnswer if this answer was selected
                            const currentCorrect = Array.isArray(editedQuestion.correctAnswer)
                              ? editedQuestion.correctAnswer
                              : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])
                            const newCorrectAnswer = currentCorrect.map((a: string) =>
                              a === oldAnswer ? newAnswer : a
                            )

                            autoSave({
                              answer: newAnswers,
                              correctAnswer: newCorrectAnswer,
                            })
                          }}
                          onKeyDown={(e) => e.stopPropagation()}
                          onKeyPress={(e) => e.stopPropagation()}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder={`Đáp án ${String.fromCharCode(65 + idx)}`}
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
                          <label className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer text-sm">
                            🖼️ {hasImage ? 'Thay ảnh' : 'Thêm ảnh'}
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
                              className="px-2 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-sm"
                              type="button"
                            >
                              Xóa ảnh
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Validation message */}
            <div className="mt-3">
              {editedQuestion.type === '1A' && (() => {
                const correctAnswers = Array.isArray(editedQuestion.correctAnswer)
                  ? editedQuestion.correctAnswer
                  : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])

                if (correctAnswers.length === 0) {
                  return (
                    <p className="text-sm text-red-600 font-medium">
                      Vui lòng chọn 1 đáp án đúng
                    </p>
                  )
                } else if (correctAnswers.length > 1) {
                  return (
                    <p className="text-sm text-orange-600 font-medium">
                      Câu hỏi 1A chỉ được chọn 1 đáp án đúng (đang chọn {correctAnswers.length})
                    </p>
                  )
                } else {
                  return (
                    <p className="text-sm text-green-600 font-medium">
                      ✓ Đã chọn 1 đáp án đúng
                    </p>
                  )
                }
              })()}

              {editedQuestion.type === '2A' && (() => {
                const correctAnswers = Array.isArray(editedQuestion.correctAnswer)
                  ? editedQuestion.correctAnswer
                  : (editedQuestion.correctAnswer ? [editedQuestion.correctAnswer] : [])

                if (correctAnswers.length === 0) {
                  return (
                    <p className="text-sm text-red-600 font-medium">
                      Vui lòng chọn từ 1 đến 2 đáp án đúng
                    </p>
                  )
                } else if (correctAnswers.length > 2) {
                  return (
                    <p className="text-sm text-orange-600 font-medium">
                      Câu hỏi 2A chỉ được chọn tối đa 2 đáp án đúng (đang chọn {correctAnswers.length})
                    </p>
                  )
                } else {
                  return (
                    <p className="text-sm text-green-600 font-medium">
                      ✓ Đã chọn {correctAnswers.length} đáp án đúng
                    </p>
                  )
                }
              })()}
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
