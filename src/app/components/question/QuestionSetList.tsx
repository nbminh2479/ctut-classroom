'use client'

import { useState, useEffect } from 'react'
import QuestionSetManager from './QuestionSetManager'
import GlassModal from '@/app/components/common/GlassModal'

interface QuestionSet {
  _id: string
  title: string
  description?: string
  subject: string
  tags?: string[]
  isPublic: boolean
  isLocked: boolean
  teacherId: string
  teacherName?: string
  totalQuestions: number
  createdAt: string
  updatedAt: string
  questions?: any[]
}

interface QuestionSetListProps {
  teacherId: string
  teacherName: string
}

export default function QuestionSetList({ teacherId, teacherName }: QuestionSetListProps) {
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([])
  const [filteredQuestionSets, setFilteredQuestionSets] = useState<QuestionSet[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingQuestionSet, setEditingQuestionSet] = useState<QuestionSet | null>(null)
  const [selectedQuestionSet, setSelectedQuestionSet] = useState<QuestionSet | null>(null)
  const [loadingQuestions, setLoadingQuestions] = useState(false)

  // Filters and search
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSubject, setSelectedSubject] = useState<string>('all')
  const [selectedOwnership, setSelectedOwnership] = useState<'all' | 'mine' | 'public'>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>('newest')

  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage] = useState(12)
  const [totalPages, setTotalPages] = useState(0)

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

  // Load danh sách bộ câu hỏi (bao gồm của giáo viên khác nếu public)
  const loadQuestionSets = async () => {
    setLoading(true)
    try {
      // Lấy cả bộ câu hỏi của mình và public của người khác
      const response = await fetch(`/api/question-set?teacherId=${teacherId}&includePublic=true&metadata=true`)
      const data = await response.json()

      if (response.ok) {
        setQuestionSets(Array.isArray(data) ? data : [])
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: 'Không thể tải danh sách bộ câu hỏi'
        })
      }
    } catch (error) {
      console.error('Error loading question sets:', error)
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

  useEffect(() => {
    loadQuestionSets()
  }, [teacherId])

  // Filter and search logic
  useEffect(() => {
    let filtered = [...questionSets]

    // Filter by ownership
    if (selectedOwnership === 'mine') {
      filtered = filtered.filter(qs => qs.teacherId === teacherId)
    } else if (selectedOwnership === 'public') {
      filtered = filtered.filter(qs => qs.teacherId !== teacherId && qs.isPublic)
    }

    // Filter by subject
    if (selectedSubject !== 'all') {
      filtered = filtered.filter(qs => qs.subject === selectedSubject)
    }

    // Search by title, description, tags
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(qs => 
        qs.title.toLowerCase().includes(query) ||
        qs.description?.toLowerCase().includes(query) ||
        qs.tags?.some(tag => tag.toLowerCase().includes(query)) ||
        qs.teacherName?.toLowerCase().includes(query)
      )
    }

    // Sort
    if (sortBy === 'newest') {
      filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    } else if (sortBy === 'oldest') {
      filtered.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    } else if (sortBy === 'name') {
      filtered.sort((a, b) => a.title.localeCompare(b.title))
    }

    setFilteredQuestionSets(filtered)
    setTotalPages(Math.ceil(filtered.length / itemsPerPage))
    setCurrentPage(1) // Reset to first page when filters change
  }, [questionSets, searchQuery, selectedSubject, selectedOwnership, sortBy, teacherId, itemsPerPage])

  // Get paginated data
  const getPaginatedData = () => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredQuestionSets.slice(startIndex, endIndex)
  }

  // Get unique subjects for filter
  const getUniqueSubjects = () => {
    const subjects = new Set(questionSets.map(qs => qs.subject))
    return Array.from(subjects).sort()
  }

  // Load chi tiết bộ câu hỏi khi edit
  const handleEditQuestionSet = async (questionSet: QuestionSet) => {
    setLoadingQuestions(true)
    try {
      const response = await fetch(`/api/question-set?teacherId=${teacherId}&questionSetId=${questionSet._id}`)
      const data = await response.json()

      if (response.ok && Array.isArray(data) && data.length > 0) {
        const questionSetData = data[0]
        // Đảm bảo questions luôn là array
        setEditingQuestionSet({
          ...questionSetData,
          questions: Array.isArray(questionSetData.questions) ? questionSetData.questions : []
        })
        setShowCreateForm(true)
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: 'Không thể tải thông tin bộ câu hỏi'
        })
      }
    } catch (error) {
      console.error('Error loading question set details:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi kết nối',
        message: 'Không thể kết nối đến server'
      })
    } finally {
      setLoadingQuestions(false)
    }
  }

  // View chi tiết bộ câu hỏi
  const handleViewQuestionSet = async (questionSet: QuestionSet) => {
    setLoadingQuestions(true)
    try {
      const response = await fetch(`/api/question-set?teacherId=${teacherId}&questionSetId=${questionSet._id}`)
      const data = await response.json()

      if (response.ok && Array.isArray(data) && data.length > 0) {
        setSelectedQuestionSet(data[0])
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: 'Không thể tải thông tin bộ câu hỏi'
        })
      }
    } catch (error) {
      console.error('Error loading question set details:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi kết nối',
        message: 'Không thể kết nối đến server'
      })
    } finally {
      setLoadingQuestions(false)
    }
  }

  // Xóa bộ câu hỏi
  const handleDeleteQuestionSet = async (questionSetId: string, title: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: `Bạn có chắc chắn muốn xóa bộ câu hỏi "${title}"? Hành động này không thể hoàn tác.`,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/question-set/${questionSetId}?teacherId=${teacherId}`, {
            method: 'DELETE'
          })

          const data = await response.json()

          if (response.ok) {
            setModal({
              isOpen: true,
              type: 'success',
              title: 'Xóa thành công',
              message: `Đã xóa bộ câu hỏi "${title}"`
            })
            loadQuestionSets()
          } else {
            setModal({
              isOpen: true,
              type: 'error',
              title: 'Lỗi',
              message: data.message || 'Không thể xóa bộ câu hỏi'
            })
          }
        } catch (error) {
          console.error('Error deleting question set:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi kết nối',
            message: 'Không thể kết nối đến server'
          })
        }
      }
    })
  }

  // Toggle public/private
  const handleTogglePublic = async (questionSet: QuestionSet) => {
    try {
      const response = await fetch(`/api/question-set/${questionSet._id}/toggle-public`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherId })
      })

      const data = await response.json()

      if (response.ok) {
        setModal({
          isOpen: true,
          type: 'success',
          title: 'Cập nhật thành công',
          message: `Đã chuyển bộ câu hỏi sang chế độ ${!questionSet.isPublic ? 'công khai' : 'riêng tư'}`
        })
        loadQuestionSets()
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: data.message || 'Không thể cập nhật trạng thái'
        })
      }
    } catch (error) {
      console.error('Error toggling public status:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi kết nối',
        message: 'Không thể kết nối đến server'
      })
    }
  }

  const handleSuccess = () => {
    setShowCreateForm(false)
    setEditingQuestionSet(null)
    loadQuestionSets()
  }

  if (showCreateForm) {
    return (
      <QuestionSetManager
        teacherId={teacherId}
        teacherName={teacherName}
        existingQuestionSet={editingQuestionSet ? {
          _id: editingQuestionSet._id,
          title: editingQuestionSet.title,
          description: editingQuestionSet.description,
          subject: editingQuestionSet.subject,
          tags: editingQuestionSet.tags,
          isPublic: editingQuestionSet.isPublic,
          questions: Array.isArray(editingQuestionSet.questions) ? editingQuestionSet.questions : []
        } : undefined}
        onSuccess={handleSuccess}
        onCancel={() => {
          setShowCreateForm(false)
          setEditingQuestionSet(null)
        }}
      />
    )
  }

  if (selectedQuestionSet) {
    return (
      <div className="w-full max-w-6xl mx-auto space-y-6 p-4 md:p-6 bg-white rounded-2xl shadow-lg">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b pb-4 gap-4">
          <div className="flex-1">
            <h2 className="text-xl md:text-2xl font-bold text-gray-800">{selectedQuestionSet.title}</h2>
            {selectedQuestionSet.description && (
              <p className="text-gray-600 mt-1 text-sm md:text-base">{selectedQuestionSet.description}</p>
            )}
            {selectedQuestionSet.teacherId !== teacherId && (
              <p className="text-sm text-blue-600 mt-2">
                👤 Tạo bởi: {selectedQuestionSet.teacherName || 'Giáo viên khác'}
              </p>
            )}
          </div>
          <button
            onClick={() => setSelectedQuestionSet(null)}
            className="w-full md:w-auto px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-semibold transition-colors"
          >
            ← Quay lại
          </button>
        </div>

        {/* Info */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <div className="bg-blue-50 rounded-lg p-3 md:p-4">
            <div className="text-xs md:text-sm text-blue-600 font-medium">Môn học</div>
            <div className="text-base md:text-lg font-bold text-blue-800">{selectedQuestionSet.subject}</div>
          </div>
          <div className="bg-purple-50 rounded-lg p-3 md:p-4">
            <div className="text-xs md:text-sm text-purple-600 font-medium">Số câu hỏi</div>
            <div className="text-base md:text-lg font-bold text-purple-800">{selectedQuestionSet.questions?.length || 0}</div>
          </div>
          <div className="bg-green-50 rounded-lg p-3 md:p-4">
            <div className="text-xs md:text-sm text-green-600 font-medium">Trạng thái</div>
            <div className="text-base md:text-lg font-bold text-green-800">{selectedQuestionSet.isPublic ? '🌍 Công khai' : '🔒 Riêng tư'}</div>
          </div>
          <div className="bg-orange-50 rounded-lg p-3 md:p-4">
            <div className="text-xs md:text-sm text-orange-600 font-medium">Ngày tạo</div>
            <div className="text-base md:text-lg font-bold text-orange-800">
              {new Date(selectedQuestionSet.createdAt).toLocaleDateString('vi-VN')}
            </div>
          </div>
        </div>

        {/* Questions List */}
        <div className="space-y-4">
          <h3 className="text-lg md:text-xl font-semibold text-gray-800">📝 Danh sách câu hỏi</h3>
          {selectedQuestionSet.questions && selectedQuestionSet.questions.length > 0 ? (
            <div className="space-y-3">
              {selectedQuestionSet.questions.map((q: any, index: number) => (
                <div key={index} className="bg-gray-50 rounded-lg p-3 md:p-4 border border-gray-200">
                  <div className="flex flex-col space-y-2">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="text-xs md:text-sm font-bold text-gray-500">Câu {index + 1}</span>
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${
                        q.type === '1A' ? 'bg-orange-100 text-orange-700' :
                        q.type === '2A' ? 'bg-purple-100 text-purple-700' :
                        q.type === 'Form' ? 'bg-green-100 text-green-700' :
                        'bg-pink-100 text-pink-700'
                      }`}>
                        {q.type || '1A'}
                      </span>
                    </div>
                    <div className="text-sm md:text-base text-gray-800 font-medium">{q.questionText || q.question}</div>
                    {q.answer && Array.isArray(q.answer) && q.answer.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                        {q.answer.map((ans: string, i: number) => (
                          <div key={i} className="text-xs md:text-sm text-gray-600 flex items-center space-x-2">
                            <span className="font-semibold">{String.fromCharCode(65 + i)}.</span>
                            <span>{ans}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {q.formAnswer && (
                      <div className="text-xs md:text-sm text-green-700 mt-2 bg-green-50 p-2 rounded">
                        <span className="font-semibold">Đáp án: </span>{q.formAnswer}
                      </div>
                    )}
                    {q.correctAnswer && (
                      <div className="text-xs md:text-sm text-blue-700 mt-2 bg-blue-50 p-2 rounded">
                        <span className="font-semibold">Đáp án đúng: </span>
                        {Array.isArray(q.correctAnswer) ? q.correctAnswer.join(', ') : q.correctAnswer}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">Không có câu hỏi nào</div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl p-4 md:p-6 shadow-lg text-white gap-4">
        <div className="flex-1">
          <h1 className="text-2xl md:text-3xl font-bold mb-2">📚 Quản lý bộ câu hỏi</h1>
          <p className="text-blue-100 text-sm md:text-base">Tạo, chỉnh sửa và quản lý các bộ câu hỏi của bạn</p>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="w-full md:w-auto px-6 py-3 bg-white text-blue-600 rounded-xl font-semibold hover:bg-blue-50 transition-colors shadow-lg transform hover:scale-105 whitespace-nowrap"
        >
          ➕ Tạo bộ câu hỏi mới
        </button>
      </div>

      {/* Filters and Search */}
      <div className="bg-white rounded-xl shadow-lg p-4 md:p-6 space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 Tìm kiếm theo tên, mô tả, tags, người tạo..."
            className="w-full px-4 py-3 pl-12 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <svg className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        {/* Filter Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Ownership Filter */}
          <select
            value={selectedOwnership}
            onChange={(e) => setSelectedOwnership(e.target.value as 'all' | 'mine' | 'public')}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          >
            <option value="all">👥 Tất cả bộ câu hỏi</option>
            <option value="mine">👤 Của tôi</option>
            <option value="public">🌍 Công khai</option>
          </select>

          {/* Subject Filter */}
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          >
            <option value="all">📚 Tất cả môn học</option>
            {getUniqueSubjects().map(subject => (
              <option key={subject} value={subject}>{subject}</option>
            ))}
          </select>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name')}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          >
            <option value="newest">⬇️ Mới nhất</option>
            <option value="oldest">⬆️ Cũ nhất</option>
            <option value="name">🔤 Tên A-Z</option>
          </select>

          {/* Clear Filters */}
          <button
            onClick={() => {
              setSearchQuery('')
              setSelectedSubject('all')
              setSelectedOwnership('all')
              setSortBy('newest')
            }}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors text-sm"
          >
            🔄 Xóa bộ lọc
          </button>
        </div>

        {/* Results Count */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
          <span>
            Hiển thị <strong>{getPaginatedData().length}</strong> / <strong>{filteredQuestionSets.length}</strong> bộ câu hỏi
            {searchQuery && <span className="ml-2 text-blue-600">(Đang tìm kiếm: "{searchQuery}")</span>}
          </span>
          {filteredQuestionSets.length > itemsPerPage && (
            <span className="text-gray-500">Trang {currentPage}/{totalPages}</span>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="text-center py-12">
          <div className="inline-flex items-center space-x-3">
            <svg className="animate-spin h-8 w-8 text-blue-600" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span className="text-gray-600 font-medium">Đang tải danh sách...</span>
          </div>
        </div>
      ) : filteredQuestionSets.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-lg p-8 md:p-12 text-center">
          <div className="text-6xl mb-4">
            {searchQuery || selectedSubject !== 'all' || selectedOwnership !== 'all' ? '🔍' : '📝'}
          </div>
          <h3 className="text-xl font-semibold text-gray-800 mb-2">
            {searchQuery || selectedSubject !== 'all' || selectedOwnership !== 'all' 
              ? 'Không tìm thấy bộ câu hỏi nào' 
              : 'Chưa có bộ câu hỏi nào'}
          </h3>
          <p className="text-gray-600 mb-6">
            {searchQuery || selectedSubject !== 'all' || selectedOwnership !== 'all'
              ? 'Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm'
              : 'Hãy tạo bộ câu hỏi đầu tiên của bạn'}
          </p>
          {!(searchQuery || selectedSubject !== 'all' || selectedOwnership !== 'all') && (
            <button
              onClick={() => setShowCreateForm(true)}
              className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-xl font-semibold hover:from-blue-600 hover:to-purple-700 transition-all shadow-lg transform hover:scale-105"
            >
              ➕ Tạo bộ câu hỏi mới
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Question Sets Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
            {getPaginatedData().map((qs) => (
              <div
                key={qs._id}
                className="bg-white rounded-xl shadow-lg hover:shadow-xl transition-shadow border border-gray-200 overflow-hidden flex flex-col"
              >
                {/* Header */}
                <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-4 text-white">
                  <h3 className="font-bold text-base md:text-lg mb-2 line-clamp-2 min-h-[3rem]">{qs.title}</h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs md:text-sm">
                    <span className="bg-white/20 px-2 py-1 rounded">{qs.subject}</span>
                    {qs.isPublic ? (
                      <span className="bg-green-500/50 px-2 py-1 rounded">🌍 Công khai</span>
                    ) : (
                      <span className="bg-gray-500/50 px-2 py-1 rounded">🔒 Riêng tư</span>
                    )}
                  </div>
                  {qs.teacherId !== teacherId && (
                    <div className="mt-2 text-xs bg-white/10 px-2 py-1 rounded">
                      👤 {qs.teacherName || 'Giáo viên khác'}
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="p-4 space-y-3 flex-1 flex flex-col">
                  {qs.description && (
                    <p className="text-sm text-gray-600 line-clamp-2 flex-1">{qs.description}</p>
                  )}
                  
                  <div className="flex items-center justify-between text-xs md:text-sm">
                    <span className="text-gray-600">
                      <span className="font-semibold text-blue-600">{qs.totalQuestions}</span> câu
                    </span>
                    <span className="text-gray-500">
                      {new Date(qs.createdAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>

                  {qs.tags && qs.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {qs.tags.slice(0, 3).map((tag, i) => (
                        <span key={i} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                          {tag}
                        </span>
                      ))}
                      {qs.tags.length > 3 && (
                        <span className="text-xs text-gray-500">+{qs.tags.length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-3 border-t">
                    <button
                      onClick={() => handleViewQuestionSet(qs)}
                      className="flex-1 px-3 py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs md:text-sm rounded-lg font-semibold transition-colors"
                    >
                      👁️ Xem
                    </button>
                    {qs.teacherId === teacherId && (
                      <>
                        <button
                          onClick={() => handleEditQuestionSet(qs)}
                          className="flex-1 px-3 py-2 bg-green-500 hover:bg-green-600 text-white text-xs md:text-sm rounded-lg font-semibold transition-colors"
                        >
                          ✏️ Sửa
                        </button>
                        <button
                          onClick={() => handleTogglePublic(qs)}
                          className="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 text-sm rounded-lg font-semibold transition-colors"
                          title={qs.isPublic ? 'Chuyển sang riêng tư' : 'Chuyển sang công khai'}
                        >
                          {qs.isPublic ? '🔒' : '🌍'}
                        </button>
                        <button
                          onClick={() => handleDeleteQuestionSet(qs._id, qs.title)}
                          className="px-3 py-2 bg-red-500 hover:bg-red-600 text-white text-sm rounded-lg font-semibold transition-colors"
                        >
                          🗑️
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-8">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="w-full sm:w-auto px-6 py-2 bg-white border border-gray-300 rounded-lg font-semibold hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ← Trang trước
              </button>
              
              <div className="flex items-center gap-2 overflow-x-auto max-w-full px-4">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                  // Show first, last, current, and adjacent pages
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`min-w-[2.5rem] px-3 py-2 rounded-lg font-semibold transition-colors ${
                          currentPage === page
                            ? 'bg-blue-600 text-white'
                            : 'bg-white border border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    )
                  } else if (
                    page === currentPage - 2 ||
                    page === currentPage + 2
                  ) {
                    return <span key={page} className="text-gray-500">...</span>
                  }
                  return null
                })}
              </div>

              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="w-full sm:w-auto px-6 py-2 bg-white border border-gray-300 rounded-lg font-semibold hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Trang sau →
              </button>
            </div>
          )}
        </>
      )}

      {loadingQuestions && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 shadow-2xl">
            <div className="flex items-center space-x-4">
              <svg className="animate-spin h-8 w-8 text-blue-600" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-gray-700 font-medium">Đang tải câu hỏi...</span>
            </div>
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
