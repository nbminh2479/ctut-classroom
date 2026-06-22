'use client'

import { useState, useRef, useEffect } from 'react'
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
  // Khi edit, hiển thị danh sách câu hỏi ngay; khi tạo mới, ẩn cho đến khi upload
  const [showQuestionsList, setShowQuestionsList] = useState(isEditing && (existingQuestionSet?.questions?.length || 0) > 0)

  // Search, Pagination, and Scroll states
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10
  const questionListRef = useRef<HTMLDivElement>(null)
  const [newQuestionIndex, setNewQuestionIndex] = useState<number | null>(null)

  // Computed values
  const questionsWithOriginalIndex = questions.map((q, index) => ({ ...q, originalIndex: index }))
  const filteredQuestions = questionsWithOriginalIndex.filter(q => 
    (q.question || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
    (q.questionText || '').toLowerCase().includes(searchTerm.toLowerCase())
  )
  
  const totalPages = Math.ceil(filteredQuestions.length / itemsPerPage)
  const currentQuestions = filteredQuestions.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages)
    }
  }, [totalPages, currentPage])



  // Handler khi upload Excel/Word thành công
  const handleQuestionsUpdate = (uploadedQuestions: any[]) => {
    setQuestions(uploadedQuestions as Question[])
    setShowQuestionsList(true) // Hiển thị danh sách câu hỏi để xem/chỉnh sửa
    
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
    const newQuestionsList = [...questions, newQuestion]
    setQuestions(newQuestionsList)
    setShowQuestionsList(true) // Hiển thị danh sách để chỉnh sửa
    
    // Reset state to focus on newly added question
    setSearchTerm('')
    setCurrentPage(Math.ceil(newQuestionsList.length / itemsPerPage))
    setNewQuestionIndex(newQuestionsList.length - 1)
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

  // Quay lại giao diện upload
  const handleBackToUpload = () => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận quay lại',
      message: 'Bạn có chắc chắn muốn quay lại? Các câu hỏi đang soạn sẽ bị xóa.',
      onConfirm: () => {
        setQuestions([])
        setShowQuestionsList(false)
        setModal({
          isOpen: true,
          type: 'info',
          title: 'Đã quay lại',
          message: 'Bạn có thể tải lên file mới hoặc soạn thủ công'
        })
      }
    })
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
      {!showQuestionsList && questions.length === 0 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold text-gray-800">
              📤 Thêm câu hỏi
            </h3>
            <button
              onClick={handleAddQuestion}
              className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg font-semibold transition-colors text-sm"
            >
              ✍️ Soạn thủ công
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Excel Upload - Direct File Input */}
            <div className="border-2 border-dashed border-green-300 rounded-xl p-6 hover:border-green-500 transition-colors">
              <ExcelUploader
                setQuestions={(q) => {
                  setQuestions(q as any)
                  handleQuestionsUpdate(q as any)
                }}
              />
            </div>

            {/* Word Upload - Direct File Input */}
            <div className="border-2 border-dashed border-blue-300 rounded-xl p-6 hover:border-blue-500 transition-colors">
              <WordUploader
                setQuestions={(q) => {
                  setQuestions(q as any)
                  handleQuestionsUpdate(q as any)
                }}
              />
            </div>
          </div>

          {/* Format Guide Section - Hiển thị luôn không cần nhấn nút */}
          <div className="space-y-6">
            {/* Excel Format Guide */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
                <span className="text-2xl mr-2">📋</span>
                Hướng dẫn định dạng Excel
              </h3>
            
              {/* Excel Table Example */}
              <div className="overflow-x-auto mb-6">
                <table className="min-w-full border-collapse border border-gray-300 text-sm">
                  <thead>
                    <tr className="bg-green-600 text-white">
                      <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Question</th>
                      <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Answer1</th>
                      <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Answer2</th>
                      <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Answer3</th>
                      <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Answer4</th>
                      <th className="border border-gray-300 px-3 py-2 text-left font-semibold">CorrectAnswer</th>
                      <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Image</th>
                      <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* 1A Example */}
                    <tr className="bg-white hover:bg-gray-50">
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Thủ đô của Việt Nam là gì?</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Hồ Chí Minh</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Hà Nội</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Đà Nẵng</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Cần Thơ</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Hà Nội</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">1A</td>
                    </tr>
                    
                    {/* 2A Example */}
                    <tr className="bg-white hover:bg-gray-50">
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Phép tính nào có kết quả bằng 10?</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">2 + 8</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">6 + 4</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">3 + 6</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">5 + 4</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">2 + 8[#]6 + 4</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">2A</td>
                    </tr>
                    
                    {/* Form Example */}
                    <tr className="bg-white hover:bg-gray-50">
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Việt Nam có bao nhiêu tỉnh thành?</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">63[#]sáu mươi ba</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Form</td>
                    </tr>
                    
                    {/* Writing Example */}
                    <tr className="bg-white hover:bg-gray-50">
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Phân tích tác phẩm "Vợ nhặt" của Kim Lân</td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-400 italic"></td>
                      <td className="border border-gray-300 px-3 py-2 text-gray-800">Writing</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Legend Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <h4 className="font-semibold text-gray-800 flex items-center">
                    <span className="mr-2">🏷️</span>
                    Ký hiệu loại câu hỏi
                  </h4>
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <ul className="text-sm text-blue-800 space-y-2">
                      <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span><strong>1A - Một đáp án đúng:</strong> Cần Answer1-4 và CorrectAnswer chứa 1 đáp án</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span><strong>2A - Nhiều đáp án đúng:</strong> Cần Answer1-4 và CorrectAnswer phân tách bằng [#]</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span><strong>Form - Điền khuyết:</strong> Không cần Answer1-4, CorrectAnswer có thể có nhiều đáp án đúng phân tách bằng [#]</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span><strong>Writing - Tự luận:</strong> Không cần Answer1-4 và CorrectAnswer, chấm thủ công</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="font-semibold text-gray-800 flex items-center">
                    <span className="mr-2">📝</span>
                    Lưu ý
                  </h4>
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <ul className="text-sm text-blue-800 space-y-2">
                      <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span><strong>Type</strong> (tùy chọn): Có thể bỏ trống, hệ thống tự động nhận diện dựa trên dữ liệu</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span><strong>Image</strong> (tùy chọn): Đường dẫn đến hình ảnh minh họa cho câu hỏi</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span><strong>[#]</strong> là ký tự phân tách nhiều đáp án đúng trong CorrectAnswer</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span>Các cột <strong>Answer1-4</strong> để trống nếu là câu hỏi Form hoặc Writing</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span>Cột <strong>CorrectAnswer</strong> để trống nếu là câu hỏi Writing</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Word Format Guide */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
                <span className="text-2xl mr-2">📝</span>
                Hướng dẫn định dạng Word
              </h3>
              
              <div className="space-y-3 text-sm">
                <div>
                  <p className="font-semibold text-purple-700 mb-2">1. Trắc nghiệm 1 đáp án (Type: 1A):</p>
                  <pre className="bg-gray-50 p-3 rounded-lg border text-xs overflow-x-auto">
{`Question: Thủ đô của Việt Nam là gì?
Image:
A. Hồ Chí Minh
B. Hà Nội [#]
C. Đà Nẵng
D. Cần Thơ
Type: 1A`}
                  </pre>
                </div>

                <div>
                  <p className="font-semibold text-purple-700 mb-2">2. Trắc nghiệm 2 đáp án (Type: 2A):</p>
                  <pre className="bg-gray-50 p-3 rounded-lg border text-xs overflow-x-auto">
{`Question: Ngôn ngữ nào dùng cho web frontend?
Image:
A. HTML [#]
B. Python
C. JavaScript [#]
D. Java
Type: 2A`}
                  </pre>
                </div>

                <div>
                  <p className="font-semibold text-purple-700 mb-2">3. Điền khuyết (Type: Form):</p>
                  <pre className="bg-gray-50 p-3 rounded-lg border text-xs overflow-x-auto">
{`Question: Việt Nam có bao nhiêu tỉnh thành?
Image:
Answer: 63
Type: Form`}
                  </pre>
                </div>

                <div>
                  <p className="font-semibold text-purple-700 mb-2">4. Câu hỏi có đáp án là hình ảnh:</p>
                  <pre className="bg-gray-50 p-3 rounded-lg border text-xs overflow-x-auto">
{`Question: Ai trong đây là Skirk?
Image: path/to/image.png
A. [Hình ảnh A] [#]
B. [Hình ảnh B]
C. [Hình ảnh C]
D. [Hình ảnh D]
Type: 1A`}
                  </pre>
                </div>

                <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
                  <p className="font-semibold text-purple-800 mb-2">📌 Lưu ý:</p>
                  <ul className="list-disc list-inside space-y-1 text-purple-700">
                    <li>Đáp án đúng đánh dấu bằng <code className="bg-white px-1 rounded">[#]</code> (có thể đặt đầu hoặc cuối đáp án)</li>
                    <li>Image có thể để trống hoặc chứa đường dẫn ảnh</li>
                    <li>Type có thể đặt ở bất kỳ vị trí nào trong câu hỏi</li>
                    <li>Type: 1A (1 đáp án), 2A (2 đáp án), Form (điền khuyết)</li>
                    <li>Đáp án là hình ảnh: ghi mô tả trong ngoặc vuông [Hình ảnh A]</li>
                    <li>Khi có ảnh trong đáp án, nên đặt <code className="bg-white px-1 rounded">[#]</code> ở đầu: <code className="bg-white px-1 rounded">A. [#] [Hình ảnh A]</code></li>
                    <li>Mỗi câu hỏi cách nhau bằng 1 dòng trống</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Question Set Information */}
      {questions.length > 0 && !showQuestionsList && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b">
            <div>
              <h3 className="text-xl font-semibold text-gray-800 flex items-center gap-2">
                📋 Thông tin bộ câu hỏi
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                Điền đầy đủ thông tin trước khi lưu
              </p>
            </div>
            <button
              onClick={() => setShowQuestionsList(true)}
              className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-semibold transition-colors text-sm flex items-center gap-2"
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
            <div className="flex-1 w-full max-w-xl">
              <h3 className="text-xl font-semibold text-gray-800">📝 Xem lại và chỉnh sửa câu hỏi</h3>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 mt-2">
                <p className="text-sm text-gray-600 min-w-max">
                  Tổng số: <strong className="text-blue-600">{questions.length}</strong> câu hỏi
                </p>
                <div className="relative flex-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                    🔍
                  </span>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value)
                      setCurrentPage(1)
                    }}
                    placeholder="Tìm kiếm câu hỏi..."
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              {!isEditing && (
                <button
                  onClick={handleBackToUpload}
                  className="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg font-semibold transition-colors text-sm flex items-center gap-1"
                >
                  ← Trở lại
                </button>
              )}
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

          <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2" ref={questionListRef}>
            {currentQuestions.length > 0 ? (
              currentQuestions.map((q) => (
                <QuestionEditCard
                  key={q.originalIndex}
                  question={q}
                  index={q.originalIndex}
                  onEdit={(updated) => handleEditQuestion(q.originalIndex, updated)}
                  onDelete={() => handleDeleteQuestion(q.originalIndex)}
                  autoFocus={q.originalIndex === newQuestionIndex}
                />
              ))
            ) : (
              <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                Không tìm thấy câu hỏi nào phù hợp với "{searchTerm}"
              </div>
            )}
          </div>

          {/* Phân trang */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t gap-4">
              <span className="text-sm text-gray-600">
                Hiển thị trang <strong className="font-semibold">{currentPage}</strong> / {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Trước
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                    .map((p, i, arr) => {
                      if (i > 0 && arr[i - 1] !== p - 1) {
                        return (
                          <span key={`ellipsis-${p}`} className="px-2 text-gray-400">...</span>
                        )
                      }
                      return (
                        <button
                          key={p}
                          onClick={() => setCurrentPage(p)}
                          className={`w-8 h-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                            currentPage === p
                              ? 'bg-blue-600 text-white'
                              : 'text-gray-700 hover:bg-gray-100'
                          }`}
                        >
                          {p}
                        </button>
                      )
                  })}
                </div>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Sau
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row justify-between gap-3 pt-4 border-t">
            <div className="flex gap-2">
              {!isEditing && (
                <button
                  onClick={handleBackToUpload}
                  className="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg font-semibold transition-colors text-sm flex items-center gap-1"
                >
                  ← Trở lại
                </button>
              )}
              <button
                onClick={handleAddQuestion}
                className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg font-semibold transition-colors text-sm"
              >
                ➕ Thêm câu hỏi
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
