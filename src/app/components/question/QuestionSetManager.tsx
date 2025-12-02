'use client'

import { useState } from 'react'
import ExcelUploader from '../upload/excelUploader'
import WordUploader from '../upload/wordUploader'
import GlassModal from '@/app/components/common/GlassModal'
import QuestionEditCard from './QuestionEditCard'
import type { Question } from '@/app/types'

interface QuestionSetManagerProps {
  teacherId: string
  teacherName: string
  existingQuestionSet?: {
    _id: string
    title: string
    description?: string
    subject: string
    tags?: string[]
    isPublic: boolean
    questions: Question[]
  }
  onSuccess?: (questionSetId: string) => void
  onCancel?: () => void
}

export default function QuestionSetManager({
  teacherId,
  teacherName,
  existingQuestionSet,
  onSuccess,
  onCancel
}: QuestionSetManagerProps) {
  const [questions, setQuestions] = useState<Question[]>(
    existingQuestionSet?.questions || []
  )
  const [title, setTitle] = useState(existingQuestionSet?.title || '')
  const [description, setDescription] = useState(existingQuestionSet?.description || '')
  const [subject, setSubject] = useState(existingQuestionSet?.subject || 'Toán')
  const [tags, setTags] = useState(existingQuestionSet?.tags?.join(', ') || '')
  const [isPublic, setIsPublic] = useState(existingQuestionSet?.isPublic ?? false) // Mặc định false
  const [loading, setLoading] = useState(false)
  const [uploadSource, setUploadSource] = useState<'excel' | 'word' | null>(null)

  const [modal, setModal] = useState<{
    isOpen: boolean
    type: 'success' | 'error' | 'warning' | 'info' | 'confirm'
    title: string
    message: string
    onConfirm?: () => void
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: ''
  })

  const isEditing = Boolean(existingQuestionSet)
  const [showQuestionsList, setShowQuestionsList] = useState(false)

  // Handler khi upload Excel/Word thành công
  const handleQuestionsUpdate = (uploadedQuestions: any[]) => {
    setQuestions(uploadedQuestions as Question[])
    setShowQuestionsList(true) // Hiển thị danh sách câu hỏi để xem/chỉnh sửa
    setUploadSource(null) // Ẩn upload form
    
    setModal({
      isOpen: true,
      type: 'success',
      title: 'Upload thành công',
      message: `Đã tải lên ${uploadedQuestions.length} câu hỏi. Vui lòng xem lại và chỉnh sửa nếu cần.`
    })
  }

  // Thêm câu hỏi mới
  const handleAddQuestion = () => {
    const newQuestion: Question = {
      question: '',
      questionText: '',
      answer: ['', '', '', ''],
      correctAnswer: [],
      type: '1A',
      level: 'understand',
      subject: subject,
      difficulty: 'medium'
    }
    setQuestions([...questions, newQuestion])
    setShowQuestionsList(true) // Hiển thị danh sách để chỉnh sửa
  }

  // Xóa câu hỏi
  const handleDeleteQuestion = (index: number) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: `Bạn có chắc chắn muốn xóa câu hỏi số ${index + 1}?`,
      onConfirm: () => {
        const newQuestions = questions.filter((_, i) => i !== index)
        setQuestions(newQuestions)
        setModal({
          isOpen: true,
          type: 'success',
          title: 'Đã xóa',
          message: 'Đã xóa câu hỏi thành công'
        })
      }
    })
  }

  // Chỉnh sửa câu hỏi
  const handleEditQuestion = (index: number, updatedQuestion: Question) => {
    const newQuestions = [...questions]
    newQuestions[index] = updatedQuestion
    setQuestions(newQuestions)
  }

  // Tiếp tục đến bước điền thông tin
  const handleContinueToInfo = () => {
    if (questions.length === 0) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Chưa có câu hỏi',
        message: 'Vui lòng thêm ít nhất 1 câu hỏi'
      })
      return
    }

    // Validate all questions before continuing
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      
      // Check question text
      if (!q.questionText?.trim() && !q.question?.trim()) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'Câu hỏi chưa hoàn chỉnh',
          message: `Câu ${i + 1}: Câu hỏi không được để trống`
        })
        return
      }

      // Validate 1A/2A questions
      if (q.type === '1A' || q.type === '2A') {
        if (!q.answer || q.answer.length === 0) {
          setModal({
            isOpen: true,
            type: 'warning',
            title: 'Câu hỏi chưa hoàn chỉnh',
            message: `Câu ${i + 1}: Phải có ít nhất 1 đáp án`
          })
          return
        }

        // Check if any answer is completely empty
        const hasEmptyAnswer = q.answer.some((ans: string) => {
          const hasImage = /<img[^>]*>/.test(ans)
          const textOnly = ans.replace(/<img[^>]*>/g, '').trim()
          return !hasImage && textOnly === ''
        })

        if (hasEmptyAnswer) {
          setModal({
            isOpen: true,
            type: 'warning',
            title: 'Câu hỏi chưa hoàn chỉnh',
            message: `Câu ${i + 1}: Đáp án không được để trống`
          })
          return
        }

        // Check correct answer
        const correctAnswers = Array.isArray(q.correctAnswer) ? q.correctAnswer : (q.correctAnswer ? [q.correctAnswer] : [])
        if (correctAnswers.length === 0) {
          setModal({
            isOpen: true,
            type: 'warning',
            title: 'Câu hỏi chưa hoàn chỉnh',
            message: `Câu ${i + 1}: Phải chọn đáp án đúng`
          })
          return
        }
      }

      // Validate Form questions
      if (q.type === 'Form' && !q.formAnswer?.trim()) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'Câu hỏi chưa hoàn chỉnh',
          message: `Câu ${i + 1}: Câu hỏi dạng Form phải có đáp án mẫu`
        })
        return
      }
    }

    setShowQuestionsList(false)
  }

  // Lưu bộ câu hỏi vào database
  const handleSaveQuestionSet = async () => {
    // Validation
    if (!title.trim()) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu thông tin',
        message: 'Vui lòng nhập tên bộ câu hỏi'
      })
      return
    }

    if (!subject.trim()) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu thông tin',
        message: 'Vui lòng chọn hoặc nhập môn học'
      })
      return
    }

    if (!questions || questions.length === 0) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu câu hỏi',
        message: 'Vui lòng upload file Excel hoặc Word chứa câu hỏi'
      })
      return
    }

    setLoading(true)

    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined, // Allow empty
        subject: subject.trim(),
        tags: tags.trim() ? tags.trim() : undefined, // Only include if not empty
        questions: questions,
        createdBy: teacherId,
        teacherName: teacherName,
        isPublic: isPublic,
        questionSetId: existingQuestionSet?._id // Để update nếu đang edit
      }

      console.log('Saving question set with payload:', {
        title: payload.title,
        subject: payload.subject,
        createdBy: payload.createdBy,
        teacherName: payload.teacherName,
        questionCount: payload.questions.length,
        firstQuestion: payload.questions[0]
      })

      const response = await fetch('/api/question-set', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      const data = await response.json()
      console.log('API Response:', data)

      if (response.ok) {
        setModal({
          isOpen: true,
          type: 'success',
          title: isEditing ? 'Cập nhật thành công' : 'Tạo thành công',
          message: `${isEditing ? 'Đã cập nhật' : 'Đã tạo'} bộ câu hỏi "${title}" với ${questions.length} câu hỏi`,
          onConfirm: () => {
            setModal({ isOpen: false, type: 'info', title: '', message: '' })
            if (onSuccess) {
              onSuccess(data.questionSetId)
            }
          }
        })
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: data.message || `Không thể ${isEditing ? 'cập nhật' : 'tạo'} bộ câu hỏi`
        })
      }
    } catch (error) {
      console.error('Error saving question set:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi kết nối',
        message: 'Không thể kết nối đến server'
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 p-6 bg-white rounded-2xl shadow-lg">
      {/* Header */}
      <div className="border-b pb-6">
        <h2 className="text-3xl font-bold text-gray-800 mb-2">
          {isEditing ? '✏️ Chỉnh sửa bộ câu hỏi' : '➕ Tạo bộ câu hỏi mới'}
        </h2>
        <p className="text-gray-600">
          {isEditing 
            ? 'Cập nhật thông tin và câu hỏi của bộ câu hỏi' 
            : 'Upload file Excel/Word và điền thông tin để tạo bộ câu hỏi'
          }
        </p>
      </div>

      {/* Upload Section - Chỉ hiện khi chưa có questions hoặc muốn upload lại */}
      {(questions.length === 0 || isEditing) && !showQuestionsList && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold text-gray-800">
              📤 {questions.length > 0 ? 'Upload lại câu hỏi' : 'Thêm câu hỏi'}
            </h3>
            {questions.length === 0 && (
              <button
                onClick={handleAddQuestion}
                className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg font-semibold transition-colors text-sm"
              >
                ✍️ Soạn thủ công
              </button>
            )}
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Excel Upload */}
            <div className="border-2 border-dashed border-green-300 rounded-xl p-6 hover:border-green-500 transition-colors">
              <button
                onClick={() => setUploadSource(uploadSource === 'excel' ? null : 'excel')}
                className="w-full bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white px-6 py-3 rounded-xl font-semibold transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                📊 Upload Excel (.xlsx)
              </button>
              
              {uploadSource === 'excel' && (
                <div className="mt-4">
                  <ExcelUploader
                    setQuestions={(q) => {
                      setQuestions(q as any)
                      handleQuestionsUpdate(q as any)
                    }}
                  />
                </div>
              )}
            </div>

            {/* Word Upload */}
            <div className="border-2 border-dashed border-blue-300 rounded-xl p-6 hover:border-blue-500 transition-colors">
              <button
                onClick={() => setUploadSource(uploadSource === 'word' ? null : 'word')}
                className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white px-6 py-3 rounded-xl font-semibold transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                📝 Upload Word (.docx)
              </button>
              
              {uploadSource === 'word' && (
                <div className="mt-4">
                  <WordUploader
                    setQuestions={(q) => {
                      setQuestions(q as any)
                      handleQuestionsUpdate(q as any)
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Question Set Information */}
      {questions.length > 0 && !showQuestionsList && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold text-gray-800">📋 Thông tin bộ câu hỏi</h3>
            <button
              onClick={() => setShowQuestionsList(true)}
              className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-semibold transition-colors text-sm"
            >
              👁️ Xem lại câu hỏi
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Tên bộ câu hỏi */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tên bộ câu hỏi <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Bộ câu hỏi Toán lớp 10 - Chương 1"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Môn học */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Môn học <span className="text-red-500">*</span>
              </label>
              <input
                list="subjects"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Chọn hoặc nhập môn học..."
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <datalist id="subjects">
                <option value="Toán" />
                <option value="Lý" />
                <option value="Hóa" />
                <option value="Sinh" />
                <option value="Văn" />
                <option value="Anh" />
                <option value="Sử" />
                <option value="Địa" />
                <option value="GDCD" />
                <option value="Tin" />
              </datalist>
            </div>

            {/* Tags */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tags (tùy chọn)
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="VD: chương 1, hàm số, đại số"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Mô tả */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mô tả (tùy chọn)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả chi tiết về bộ câu hỏi này..."
                rows={4}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              />
            </div>

            {/* Public checkbox */}
            <div className="md:col-span-2">
              <label className="flex items-center space-x-3 cursor-pointer p-4 bg-blue-50 rounded-xl border border-blue-200 hover:bg-blue-100 transition-colors">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-700 block">
                    🌍 Công khai bộ câu hỏi này
                  </span>
                  <span className="text-xs text-gray-500">
                    {isPublic 
                      ? 'Các giáo viên khác có thể xem và sử dụng bộ câu hỏi này' 
                      : 'Chỉ bạn mới có thể xem và sử dụng bộ câu hỏi này (mặc định)'}
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Thống kê */}
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-6 border border-blue-200">
            <h4 className="font-semibold text-gray-800 mb-3">📊 Thống kê câu hỏi</h4>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{questions.length}</div>
                <div className="text-sm text-gray-600">Tổng số</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">
                  {questions.filter(q => (q.type || q.questionType) === '1A').length}
                </div>
                <div className="text-sm text-gray-600">1 đáp án</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {questions.filter(q => (q.type || q.questionType) === '2A').length}
                </div>
                <div className="text-sm text-gray-600">Nhiều đáp án</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {questions.filter(q => (q.type || q.questionType) === 'Form').length}
                </div>
                <div className="text-sm text-gray-600">Điền khuyết</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-pink-600">
                  {questions.filter(q => (q.type || q.questionType) === 'Writing').length}
                </div>
                <div className="text-sm text-gray-600">Tự luận</div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-4 pt-6 border-t">
            {onCancel && (
              <button
                onClick={onCancel}
                className="px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl font-semibold transition-colors"
              >
                ❌ Hủy
              </button>
            )}
            <button
              onClick={handleSaveQuestionSet}
              disabled={loading || !title.trim() || !subject.trim() || questions.length === 0}
              className="px-8 py-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl font-semibold transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              {loading ? (
                <span className="flex items-center space-x-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Đang lưu...</span>
                </span>
              ) : (
                `💾 ${isEditing ? 'Cập nhật' : 'Lưu'} bộ câu hỏi`
              )}
            </button>
          </div>
        </div>
      )}

      {/* Questions List - Review and Edit */}
      {showQuestionsList && questions.length > 0 && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b">
            <div>
              <h3 className="text-xl font-semibold text-gray-800">📝 Xem lại và chỉnh sửa câu hỏi</h3>
              <p className="text-sm text-gray-600 mt-1">
                Tổng số: <strong className="text-blue-600">{questions.length}</strong> câu hỏi
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleAddQuestion}
                className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg font-semibold transition-colors text-sm"
              >
                ➕ Thêm câu hỏi
              </button>
              <button
                onClick={handleContinueToInfo}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors text-sm"
              >
                Tiếp tục →
              </button>
            </div>
          </div>

          <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
            {questions.map((q, index) => (
              <QuestionEditCard
                key={index}
                question={q}
                index={index}
                onEdit={(updated) => handleEditQuestion(index, updated)}
                onDelete={() => handleDeleteQuestion(index)}
              />
            ))}
          </div>

          <div className="flex flex-col sm:flex-row justify-between gap-3 pt-4 border-t">
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowQuestionsList(false)
                  setUploadSource('excel')
                }}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-semibold transition-colors text-sm"
              >
                📊 Upload lại Excel
              </button>
              <button
                onClick={() => {
                  setShowQuestionsList(false)
                  setUploadSource('word')
                }}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-semibold transition-colors text-sm"
              >
                📝 Upload lại Word
              </button>
            </div>
            <button
              onClick={handleContinueToInfo}
              className="px-8 py-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-lg font-semibold transition-all shadow-lg"
            >
              Tiếp tục →
            </button>
          </div>
        </div>
      )}

      <GlassModal
        isOpen={modal.isOpen}
        onClose={() => setModal({ ...modal, isOpen: false })}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onConfirm={modal.onConfirm}
      />
    </div>
  )
}
