// src/app/components/upload/QuestionDisplayAccordion.tsx
// Component thống nhất hiển thị câu hỏi dạng accordion cho cả Word và Excel

'use client'

import React, { useState } from 'react'
import type { Question } from '../../types'

interface Props {
  questions: Question[]
  onEdit?: (updatedQuestions: Question[]) => void
  showEditFeatures?: boolean
  title?: string
}

const QuestionDisplayAccordion: React.FC<Props> = ({
  questions,
  onEdit,
  showEditFeatures = false,
  title = "Danh sách câu hỏi"
}) => {
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set())
  const [editingQuestion, setEditingQuestion] = useState<number | null>(null)
  const [editForm, setEditForm] = useState<Question | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const questionsPerPage = 10

  // Pagination logic
  const totalPages = Math.ceil(questions.length / questionsPerPage)
  const startIndex = (currentPage - 1) * questionsPerPage
  const endIndex = startIndex + questionsPerPage
  const currentQuestions = questions.slice(startIndex, endIndex)

  // Helper function to check if a string is a base64 image
  const isBase64Image = (str: string): boolean => {
    return str.startsWith('data:image/') && str.includes('base64,')
  }

  // Helper function to render image
  const renderImage = (imageUrl: string, alt: string = 'Image', className: string = '') => {
    if (isBase64Image(imageUrl)) {
      return (
        <img
          src={imageUrl}
          alt={alt}
          className={`rounded-lg shadow-sm border border-gray-200 object-contain cursor-pointer hover:shadow-md transition-shadow ${className}`}
          style={{ maxWidth: '200px', maxHeight: '150px' }}
          onClick={() => {
            // Open image in new tab for larger view
            const newWindow = window.open()
            if (newWindow) {
              newWindow.document.write(`
                <html>
                  <head><title>Image Preview</title></head>
                  <body style="margin:0;padding:20px;background:#f5f5f5;display:flex;justify-content:center;align-items:center;min-height:100vh;">
                    <img src="${imageUrl}" alt="${alt}" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:8px;box-shadow:0 4px 6px rgba(0,0,0,0.1);" />
                  </body>
                </html>
              `)
            }
          }}
          title="Click để xem ảnh lớn hơn"
        />
      )
    }
    return null
  }

  // Extract images from HTML content and [IMG:uuid] markers
  const extractImagesFromHTML = (html: string, imageMap?: Record<string, string>) => {
    const images: { src: string, alt: string, rawTag: string }[] = []
    
    const parser = new DOMParser()
    const doc = parser.parseFromString(html, 'text/html')
    Array.from(doc.querySelectorAll('img')).forEach(img => {
      images.push({
        src: img.src,
        alt: img.alt || 'Image',
        rawTag: img.outerHTML
      })
    })

    if (imageMap) {
      const regex = /\[IMG:([^\]]+)\]/g
      let match
      while ((match = regex.exec(html)) !== null) {
        const uuid = match[1]
        if (imageMap[uuid]) {
          images.push({
            src: imageMap[uuid],
            alt: `Embedded Image`,
            rawTag: match[0]
          })
        }
      }
    }

    return images
  }

  // Clean text content (remove HTML tags)
  const cleanTextContent = (html: string): string => {
    const parser = new DOMParser()
    const doc = parser.parseFromString(html, 'text/html')
    return doc.body.textContent || doc.body.innerText || ''
  }

  const toggleExpanded = (index: number) => {
    const newExpanded = new Set(expandedItems)
    if (newExpanded.has(index)) {
      newExpanded.delete(index)
    } else {
      newExpanded.add(index)
    }
    setExpandedItems(newExpanded)
  }

  const startEditing = (index: number, question: Question) => {
    setEditingQuestion(index)
    setEditForm({ ...question })
  }

  const cancelEditing = () => {
    setEditingQuestion(null)
    setEditForm(null)
  }

  const saveEdit = () => {
    if (editForm && editingQuestion !== null && onEdit) {
      const updatedQuestions = [...questions]
      updatedQuestions[editingQuestion] = editForm
      onEdit(updatedQuestions)
      setEditingQuestion(null)
      setEditForm(null)
    }
  }

  const deleteQuestion = (index: number) => {
    if (onEdit && confirm('Bạn có chắc chắn muốn xóa câu hỏi này?')) {
      const updatedQuestions = questions.filter((_, i) => i !== index)
      onEdit(updatedQuestions)
    }
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, field: 'question' | 'answer', answerIndex?: number) => {
    const file = e.target.files?.[0]
    if (file && editForm) {
      const reader = new FileReader()
      reader.onload = (event) => {
        const base64 = event.target?.result as string

        if (field === 'question') {
          // Check if there are existing images in question
          const currentQuestion = editForm.question || ''
          const hasExistingImages = currentQuestion.includes('<img')

          // If has existing images, add new image after existing content
          // TODO: Upload to GridFS instead of using base64
          const newImageTag = `<img src="${base64}" alt="Question Image" style="max-width:200px;max-height:150px;"/>`
          const updatedQuestion = hasExistingImages
            ? `${currentQuestion} ${newImageTag}`
            : `${cleanTextContent(currentQuestion)} ${newImageTag}`

          setEditForm({
            ...editForm,
            question: updatedQuestion
          })
        } else if (field === 'answer' && answerIndex !== undefined) {
          const newAnswers = [...(editForm.answer || [])]
          const currentAnswer = newAnswers[answerIndex] || ''
          const hasExistingImages = currentAnswer.includes('<img')

          // If has existing images, add new image after existing content
          const newImageTag = `<img src="${base64}" alt="Answer ${String.fromCharCode(65 + answerIndex)}" style="max-width:100px;max-height:100px;"/>`
          const updatedAnswer = hasExistingImages
            ? `${currentAnswer} ${newImageTag}`
            : `${cleanTextContent(currentAnswer)} ${newImageTag}`

          newAnswers[answerIndex] = updatedAnswer
          setEditForm({
            ...editForm,
            answer: newAnswers
          })
        }
      }
      reader.readAsDataURL(file)

      // Clear the file input
      e.target.value = ''
    }
  }

  const renderQuestionContent = (question: Question) => {
    const questionImages = extractImagesFromHTML(question.question || '', question.imageMap)
    const questionText = cleanTextContent(question.question || '')

    return (
      <div className="space-y-3">
        {/* Question Text */}
        {questionText.replace(/\[IMG:[^\]]+\]/g, '').trim() && (
          <div className="text-gray-800 leading-relaxed">
            {questionText.replace(/\[IMG:[^\]]+\]/g, '').trim()}
          </div>
        )}

        {/* Question Images */}
        {questionImages.map((img, idx) => (
          <div key={idx} className="flex justify-center">
            {renderImage(img.src, img.alt, 'max-h-40')}
          </div>
        ))}
      </div>
    )
  }

  const renderAnswers = (question: Question) => {
    const questionType = question.questionType || question.type

    if (questionType === 'Form') {
      return (
        <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
          <span className="text-sm font-medium text-blue-800">Đáp án đúng:</span>
          <div className="text-blue-700 mt-1">
            {Array.isArray(question.correctAnswer)
              ? question.correctAnswer.join(', ')
              : question.correctAnswer || question.formAnswer}
          </div>
        </div>
      )
    }

    // Multiple choice questions (1A, 2A)
    return (
      <div className="space-y-2">
        {(question.answer || []).map((answer, ansIndex) => {
          const isCorrect = Array.isArray(question.correctAnswer)
            ? question.correctAnswer.includes(String(ansIndex)) || question.correctAnswer.includes(answer)
            : question.correctAnswer === answer || question.correctAnswer === String(ansIndex)

          const answerImages = extractImagesFromHTML(answer || '', question.imageMap)
          const answerText = cleanTextContent(answer || '')

          return (
            <div
              key={ansIndex}
              className={`p-3 rounded-lg border ${isCorrect
                  ? 'bg-green-50 border-green-300 text-green-800'
                  : 'bg-gray-50 border-gray-200 text-gray-700'
                }`}
            >
              <div className="flex items-start space-x-3">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${isCorrect ? 'bg-green-500 text-white' : 'bg-gray-300 text-gray-600'
                  }`}>
                  {String.fromCharCode(65 + ansIndex)}
                </span>
                <div className="flex-1 space-y-2">
                  {answerText.replace(/\[IMG:[^\]]+\]/g, '').trim() && <div>{answerText.replace(/\[IMG:[^\]]+\]/g, '').trim()}</div>}
                  {answerImages.map((img, imgIdx) => (
                    <div key={imgIdx}>
                      {renderImage(img.src, img.alt, 'max-h-20')}
                    </div>
                  ))}
                </div>
                {isCorrect && (
                  <span className="text-green-600 font-bold">✓</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const renderEditForm = (question: Question) => {
    const questionType = question.questionType || question.type

    return (
      <div className="space-y-4 bg-white p-4 border border-gray-200 rounded-lg">
        {/* Question Text Edit */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Câu hỏi:</label>
          <textarea
            value={cleanTextContent(editForm?.question || '')}
            onChange={(e) => {
              if (!editForm) return
              const oldImages = extractImagesFromHTML(editForm.question || '', editForm.imageMap).map(i => i.rawTag)
              const newQuestion = e.target.value + (oldImages.length > 0 ? ' ' + oldImages.join(' ') : '')
              setEditForm({ ...editForm, question: newQuestion })
            }}
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            rows={3}
          />

          {/* Display existing images in question */}
          {editForm?.question && (() => {
            const questionImages = extractImagesFromHTML(editForm.question, editForm.imageMap)
            return questionImages.length > 0 && (
              <div className="mt-2 space-y-2">
                <label className="block text-sm font-medium text-gray-600">Hình ảnh hiện có:</label>
                <div className="flex flex-wrap gap-2">
                  {questionImages.map((img, idx) => (
                    <div key={idx} className="relative group">
                      {renderImage(img.src, img.alt, 'max-h-24 max-w-32')}
                      <button
                        type="button"
                        onClick={() => {
                          if (!editForm) return
                            const updatedQuestion = editForm.question.replace(img.rawTag, '')
                          setEditForm({ ...editForm, question: updatedQuestion })
                        }}
                        className="absolute top-0 right-0 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Xóa ảnh"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}

          <div className="mt-2">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleImageUpload(e, 'question')}
              className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:bg-blue-50 file:text-blue-700"
            />
          </div>
        </div>

        {/* Answer Options Edit (for Multiple Choice) */}
        {(questionType === '1A' || questionType === '2A' || questionType === '1a' || questionType === '2a') && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Đáp án:</label>
            {(editForm?.answer || []).map((answer, index) => (
              <div key={index} className="mb-3 p-3 border border-gray-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <span className="text-sm font-medium">{String.fromCharCode(65 + index)}:</span>
                  <input
                    type="checkbox"
                    checked={Array.isArray(editForm?.correctAnswer)
                      ? editForm.correctAnswer.includes(String(index))
                      : editForm?.correctAnswer === String(index)}
                    onChange={(e) => {
                      if (!editForm) return

                      let newCorrectAnswer: string | string[]
                      if (questionType === '2A') {
                        const current = Array.isArray(editForm.correctAnswer) ? editForm.correctAnswer : []
                        if (e.target.checked) {
                          newCorrectAnswer = [...current, String(index)]
                        } else {
                          newCorrectAnswer = current.filter(a => a !== String(index))
                        }
                      } else {
                        newCorrectAnswer = e.target.checked ? String(index) : ''
                      }

                      setEditForm({ ...editForm, correctAnswer: newCorrectAnswer })
                    }}
                    className="rounded"
                  />
                  <span className="text-xs text-gray-500">Đáp án đúng</span>
                </div>
                <textarea
                  value={cleanTextContent(answer || '')}
                  onChange={(e) => {
                    if (!editForm) return
                    const oldImages = extractImagesFromHTML(answer || '', editForm.imageMap).map(i => i.rawTag)
                    const newAnswers = [...(editForm.answer || [])]
                    newAnswers[index] = e.target.value + (oldImages.length > 0 ? ' ' + oldImages.join(' ') : '')
                    setEditForm({ ...editForm, answer: newAnswers })
                  }}
                  className="w-full p-2 border border-gray-300 rounded text-sm"
                  rows={2}
                />

                {/* Display existing images in answer */}
                {answer && (() => {
                  const answerImages = extractImagesFromHTML(answer, editForm?.imageMap)
                  return answerImages.length > 0 && (
                    <div className="mt-2 space-y-2">
                      <label className="block text-sm font-medium text-gray-600">Hình ảnh hiện có:</label>
                      <div className="flex flex-wrap gap-2">
                        {answerImages.map((img, imgIdx) => (
                          <div key={imgIdx} className="relative group">
                            {renderImage(img.src, img.alt, 'max-h-16 max-w-24')}
                            <button
                              type="button"
                              onClick={() => {
                                if (!editForm) return
                                // Remove this image from the answer
                                const newAnswers = [...(editForm.answer || [])]
                                newAnswers[index] = answer.replace(img.rawTag, '')
                                setEditForm({ ...editForm, answer: newAnswers })
                              }}
                              className="absolute top-0 right-0 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Xóa ảnh"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}

                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'answer', index)}
                  className="mt-2 text-xs file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:bg-gray-50 file:text-gray-700"
                />
              </div>
            ))}
          </div>
        )}

        {/* Form Answer Edit */}
        {(questionType === 'Form' || questionType === 'form') && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Đáp án đúng:</label>
            <textarea
              value={Array.isArray(editForm?.correctAnswer)
                ? editForm.correctAnswer.join('\n')
                : editForm?.correctAnswer || ''}
              onChange={(e) => {
                if (!editForm) return
                const answers = e.target.value.split('\n').filter(a => a.trim())
                setEditForm({ ...editForm, correctAnswer: answers })
              }}
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="Nhập các đáp án đúng, mỗi đáp án một dòng"
            />
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex space-x-2 pt-3 border-t border-gray-200">
          <button
            onClick={saveEdit}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
          >
            Lưu
          </button>
          <button
            onClick={cancelEditing}
            className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm font-medium"
          >
            ❌ Hủy
          </button>
        </div>
      </div>
    )
  }

  if (questions.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <div className="text-4xl mb-2">📋</div>
        <p>Chưa có câu hỏi nào</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-gray-800">{title}</h3>
        <div className="flex items-center gap-4 text-sm text-gray-600">
          <span>Tổng: {questions.length} câu hỏi</span>
          <span>
            🖼️ Có hình ảnh: {questions.filter(q =>
              (q.question && q.question.includes('<img')) ||
              (q.answer && q.answer.some(a => a && a.includes('<img')))
            ).length}
          </span>
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-3">
        {currentQuestions.map((question, index) => {
          const globalIndex = startIndex + index
          const isExpanded = expandedItems.has(globalIndex)
          const isEditing = editingQuestion === globalIndex
          const questionType = question.questionType || question.type

          return (
            <div
              key={globalIndex}
              className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Question Header */}
              <div
                className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => !isEditing && toggleExpanded(globalIndex)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <span className="text-lg font-bold text-blue-600">
                      {globalIndex + 1}
                    </span>
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${questionType === 'Form' || questionType === 'form'
                          ? 'bg-green-100 text-green-800'
                          : questionType === '2A' || questionType === '2a'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                        {questionType || '1A'}
                      </span>
                      <span className="text-sm text-gray-600">
                        {question.difficulty && (
                          <span className={`px-2 py-1 rounded-full text-xs ${question.difficulty === 'easy'
                              ? 'bg-green-100 text-green-700'
                              : question.difficulty === 'hard'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-yellow-100 text-yellow-700'
                            }`}>
                            {question.difficulty === 'easy' ? 'Dễ' :
                              question.difficulty === 'hard' ? 'Khó' : 'TB'}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {showEditFeatures && !isEditing && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            startEditing(globalIndex, question)
                          }}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Chỉnh sửa câu hỏi"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteQuestion(globalIndex)
                          }}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Xóa câu hỏi"
                        >
                          🗑️
                        </button>
                      </>
                    )}

                    {!isEditing && (
                      <span className={`transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                        ▼
                      </span>
                    )}
                  </div>
                </div>

                {/* Question Preview */}
                <div className="mt-2 text-gray-700 text-sm line-clamp-2">
                  {cleanTextContent(question.question || '')}
                </div>
              </div>

              {/* Question Content */}
              {(isExpanded || isEditing) && (
                <div className="border-t border-gray-200 p-4 bg-gray-50">
                  {isEditing ? (
                    renderEditForm(question)
                  ) : (
                    <div className="space-y-4">
                      {/* Question Content */}
                      <div>
                        <h4 className="font-medium text-gray-800 mb-2">Câu hỏi:</h4>
                        {renderQuestionContent(question)}
                      </div>

                      {/* Answers */}
                      <div>
                        <h4 className="font-medium text-gray-800 mb-2">
                          {questionType === 'Form' || questionType === 'form' ? 'Đáp án:' : 'Lựa chọn:'}
                        </h4>
                        {renderAnswers(question)}
                      </div>

                      {/* Additional Info */}
                      {(question.subject || question.difficulty) && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-200">
                          {question.subject && (
                            <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded-full text-xs">
                              📚 {question.subject}
                            </span>
                          )}
                          {question.difficulty && (
                            <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded-full text-xs">
                              ⭐ {question.difficulty === 'easy' ? 'Dễ' :
                                question.difficulty === 'hard' ? 'Khó' : 'Trung bình'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center space-x-2 mt-6">
          <button
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            disabled={currentPage === 1}
            className="px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            « Trước
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
            <button
              key={page}
              onClick={() => setCurrentPage(page)}
              className={`px-3 py-2 text-sm rounded-lg ${currentPage === page
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-gray-300 hover:bg-gray-50'
                }`}
            >
              {page}
            </button>
          ))}

          <button
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Sau »
          </button>
        </div>
      )}
    </div>
  )
}

export default QuestionDisplayAccordion
