'use client'

import { useState, useEffect } from 'react'
import QuestionSetManager from './QuestionSetManager'
import GlassModal from '@/app/components/common/GlassModal'
import { convertIdFormatToImgTag } from '@/lib/answerImageId'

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

// Helper to convert [IMG:uuid] to <img> tags for display
const renderWithImages = (content: string, imageMap?: Record<string, string>) => {
  if (!content) return ''
  
  // Convert [IMG:uuid] format to <img> tags
  if (content.includes('[IMG:')) {
    return convertIdFormatToImgTag(content, imageMap || {})
  }
  
  // Already has <img> tags or plain text
  return content
}

export default function QuestionSetList({ teacherId, teacherName }: QuestionSetListProps) {
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([])
  const [filteredQuestionSets, setFilteredQuestionSets] = useState<QuestionSet[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingQuestionSet, setEditingQuestionSet] = useState<QuestionSet | null>(null)
  const [selectedQuestionSet, setSelectedQuestionSet] = useState<QuestionSet | null>(null)
  const [loadingQuestions, setLoadingQuestions] = useState(false)
  
  // Pagination for question detail view
  const [questionDetailPage, setQuestionDetailPage] = useState(1)
  const questionsPerPage = 5

  // Filters and search
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSubject, setSelectedSubject] = useState<string>('all')
  const [selectedOwnership, setSelectedOwnership] = useState<'all' | 'mine' | 'public'>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>('newest')

  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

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

  // Load danh sách bộ câu hỏi (chỉ metadata, không load questions)
  const loadQuestionSets = async () => {
    setLoading(true)
    try {
      // metadata=true để chỉ lấy thông tin cơ bản, không load questions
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
    setCurrentPage(1) // Reset to first page when filters change
  }, [questionSets, searchQuery, selectedSubject, selectedOwnership, sortBy, teacherId])

  // Get paginated data
  const getPaginatedData = () => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredQuestionSets.slice(startIndex, endIndex)
  }

  const totalPages = Math.ceil(filteredQuestionSets.length / itemsPerPage)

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
    setQuestionDetailPage(1) // Reset to first page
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
    setSelectedQuestionSet(null) // Close detail view if open
    loadQuestionSets()
  }

  // Chọn bộ câu hỏi để tạo bài kiểm tra
  const handleUseForTest = async (questionSet: QuestionSet) => {
    // Load full questions if not already loaded
    let fullQuestionSet = questionSet
    
    if (!questionSet.questions || questionSet.questions.length === 0) {
      try {
        const response = await fetch(`/api/question-set?teacherId=${teacherId}&questionSetId=${questionSet._id}`)
        const data = await response.json()
        if (response.ok && Array.isArray(data) && data.length > 0) {
          fullQuestionSet = data[0]
        }
      } catch (error) {
        console.error('Error loading questions:', error)
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: 'Không thể tải câu hỏi'
        })
        return
      }
    }
    
    // Store questionSet in sessionStorage for new-test page
    sessionStorage.setItem('selectedQuestionSet', JSON.stringify(fullQuestionSet))
    // Navigate to new-test page
    window.location.href = '/new-test'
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
            <div className="flex flex-wrap items-center gap-3 mt-2">
              <p className="text-sm text-blue-600">
                👤 Người tạo: {selectedQuestionSet.teacherName || 'Không rõ'}
              </p>
              {selectedQuestionSet.tags && selectedQuestionSet.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {selectedQuestionSet.tags.map((tag, idx) => (
                    <span key={idx} className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handleUseForTest(selectedQuestionSet)}
              className="w-full md:w-auto px-4 py-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-lg font-semibold transition-all shadow-md"
            >
              ✓ Chọn
            </button>
            <button
              onClick={() => setSelectedQuestionSet(null)}
              className="w-full md:w-auto px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-semibold transition-colors"
            >
              ← Quay lại
            </button>
          </div>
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
          <div className="flex items-center justify-between">
            <h3 className="text-lg md:text-xl font-semibold text-gray-800">📝 Danh sách câu hỏi</h3>
            <div className="text-sm text-gray-600">
              Hiển thị {Math.min((questionDetailPage - 1) * questionsPerPage + 1, selectedQuestionSet.questions?.length || 0)} - {Math.min(questionDetailPage * questionsPerPage, selectedQuestionSet.questions?.length || 0)} / {selectedQuestionSet.questions?.length || 0}
            </div>
          </div>
          {selectedQuestionSet.questions && selectedQuestionSet.questions.length > 0 ? (
            <>
              <div className="space-y-3">
                {selectedQuestionSet.questions
                  .slice((questionDetailPage - 1) * questionsPerPage, questionDetailPage * questionsPerPage)
                  .map((q: any, idx: number) => {
                    const index = (questionDetailPage - 1) * questionsPerPage + idx
                    return (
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
                    {/* Question Text with HTML support for embedded images */}
                    <div 
                      className="text-sm md:text-base text-gray-800 font-medium prose max-w-none"
                      dangerouslySetInnerHTML={{ __html: renderWithImages(q.questionText || q.question || '', q.imageMap) }}
                    />
                    {q.answer && Array.isArray(q.answer) && q.answer.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                        {q.answer.map((ans: string, i: number) => {
                          const rendered = renderWithImages(ans, q.imageMap)
                          const hasImage = /<img[^>]*>/.test(rendered)
                          const textOnly = rendered.replace(/<img[^>]*>/g, '').trim()
                          const imageMatches = rendered.match(/<img[^>]*>/g) || []
                          
                          return (
                            <div key={i} className="text-xs md:text-sm text-gray-600 flex items-start gap-2">
                              <span className="font-semibold flex-shrink-0">{String.fromCharCode(65 + i)}.</span>
                              <div className="flex-1">
                                {/* Text trên */}
                                {textOnly && (
                                  <div className="mb-1">{textOnly}</div>
                                )}
                                {/* Ảnh dưới */}
                                {hasImage && (
                                  <div 
                                    className="prose-sm max-w-none"
                                    dangerouslySetInnerHTML={{ __html: imageMatches.join('') }}
                                  />
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                    {q.formAnswer && (
                      <div className="text-xs md:text-sm text-green-700 mt-2 bg-green-50 p-2 rounded">
                        <span className="font-semibold">Đáp án: </span>
                        <div 
                          className="inline prose-sm max-w-none"
                          dangerouslySetInnerHTML={{ __html: renderWithImages(q.formAnswer, q.imageMap) }}
                        />
                      </div>
                    )}
                    {q.correctAnswer && (
                      <div className="text-xs md:text-sm text-blue-700 mt-2 bg-blue-50 p-2 rounded">
                        <span className="font-semibold">Đáp án đúng: </span>
                        {Array.isArray(q.correctAnswer) ? (
                          <div className="flex flex-wrap gap-3 mt-1">
                            {q.correctAnswer.map((ans: string, idx: number) => {
                              const rendered = renderWithImages(ans, q.imageMap)
                              const hasImage = /<img[^>]*>/.test(rendered)
                              const textOnly = rendered.replace(/<img[^>]*>/g, '').trim()
                              const imageMatches = rendered.match(/<img[^>]*>/g) || []
                              
                              return (
                                <div key={idx} className="flex flex-col">
                                  {textOnly && <div className="mb-1">{textOnly}</div>}
                                  {hasImage && (
                                    <div 
                                      className="prose-sm max-w-none"
                                      dangerouslySetInnerHTML={{ __html: imageMatches.join('') }}
                                    />
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          (() => {
                            const ans = q.correctAnswer as string
                            const rendered = renderWithImages(ans, q.imageMap)
                            const hasImage = /<img[^>]*>/.test(rendered)
                            const textOnly = rendered.replace(/<img[^>]*>/g, '').trim()
                            const imageMatches = rendered.match(/<img[^>]*>/g) || []
                            
                            return (
                              <div className="flex flex-col mt-1">
                                {textOnly && <div className="mb-1">{textOnly}</div>}
                                {hasImage && (
                                  <div 
                                    className="prose-sm max-w-none"
                                    dangerouslySetInnerHTML={{ __html: imageMatches.join('') }}
                                  />
                                )}
                              </div>
                            )
                          })()
                        )}
                      </div>
                    )}
                  </div>
                </div>
                  )
                })}
              </div>
              
              {/* Pagination for questions */}
              {selectedQuestionSet.questions && selectedQuestionSet.questions.length > questionsPerPage && (
                <div className="flex items-center justify-center gap-2 pt-4 border-t">
                  <button
                    onClick={() => setQuestionDetailPage(prev => Math.max(1, prev - 1))}
                    disabled={questionDetailPage === 1}
                    className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                  >
                    ←
                  </button>
                  <span className="text-sm text-gray-600">
                    Trang {questionDetailPage} / {Math.ceil((selectedQuestionSet.questions?.length || 0) / questionsPerPage)}
                  </span>
                  <button
                    onClick={() => setQuestionDetailPage(prev => Math.min(Math.ceil((selectedQuestionSet.questions?.length || 0) / questionsPerPage), prev + 1))}
                    disabled={questionDetailPage >= Math.ceil((selectedQuestionSet.questions?.length || 0) / questionsPerPage)}
                    className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                  >
                    →
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-8 text-gray-500">Không có câu hỏi nào</div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-4 p-4 md:p-6">
      {/* Filters and Search - Compact */}
      <div className="bg-white rounded-xl shadow-md p-4 md:p-5 space-y-4">
        {/* Top Bar: Search + Create Button */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="🔍 Tìm kiếm theo tên, mô tả, tags, người tạo..."
              className="w-full px-4 py-3 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
            />
            <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <button
            onClick={() => setShowCreateForm(true)}
            className="px-5 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-600 hover:to-blue-700 text-white rounded-lg font-semibold transition-all shadow-md text-base whitespace-nowrap"
          >
            ➕ Tạo mới
          </button>
        </div>

        {/* Filter Options - Compact */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Ownership Filter */}
          <select
            value={selectedOwnership}
            onChange={(e) => setSelectedOwnership(e.target.value as 'all' | 'mine' | 'public')}
            className="px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-s"
          >
            <option value="all">👥 Tất cả</option>
            <option value="mine">👤 Của tôi</option>
            <option value="public">🌍 Công khai</option>
          </select>

          {/* Subject Filter */}
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-s"
          >
            <option value="all">📚 Môn học</option>
            {getUniqueSubjects().map(subject => (
              <option key={subject} value={subject}>{subject}</option>
            ))}
          </select>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name')}
            className="px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-s"
          >
            <option value="newest">⬇️ Mới nhất</option>
            <option value="oldest">⬆️ Cũ nhất</option>
            <option value="name">🔤 A-Z</option>
          </select>

          {/* Clear Filters */}
          <button
            onClick={() => {
              setSearchQuery('')
              setSelectedSubject('all')
              setSelectedOwnership('all')
              setSortBy('newest')
            }}
            className="px-2 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors text-s"
          >
             Xóa lọc
          </button>
        </div>

        {/* Results Count - Compact */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-gray-600">
              <strong className="text-blue-600">{getPaginatedData().length}</strong>/<strong>{filteredQuestionSets.length}</strong> bộ câu hỏi
            </span>
            {searchQuery && (
              <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">
                🔍 "{searchQuery}"
              </span>
            )}
          </div>
          {totalPages > 1 && (
            <span className="px-2 py-1 bg-gradient-to-r from-blue-50 to-purple-50 text-blue-700 rounded-full text-xs font-semibold">
              📄 {currentPage}/{totalPages}
            </span>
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
          {/* Question Sets Grid - Optimized for many items */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
            {getPaginatedData().map((qs) => (
              <div
                key={qs._id}
                className="bg-white rounded-lg shadow-md hover:shadow-2xl transition-all duration-300 border border-gray-200 overflow-hidden flex flex-col group hover:-translate-y-1"
              >
                {/* Header */}
                <div className="p-4 border-b bg-gradient-to-r from-blue-600 to-blue-700 border-blue-600">
                  <h3 className="font-semibold text-white text-base mb-2 line-clamp-2 min-h-[2.5rem]">
                    {qs.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="bg-white/90 px-2 py-1 rounded text-blue-700 font-medium">
                      {qs.subject}
                    </span>
                    {qs.isPublic && (
                      <span className="text-white text-xs bg-white/20 px-2 py-1 rounded">Công khai</span>
                    )}
                  </div>
                </div>

                {/* Content */}
                <div className="p-4 flex-1 flex flex-col space-y-3">
                  {/* Description */}
                  {qs.description && (
                    <p className="text-sm text-gray-600 line-clamp-2 flex-1">
                      {qs.description}
                    </p>
                  )}
                  
                  {/* Metadata */}
                  <div className="space-y-2 text-xs text-gray-500">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        {qs.totalQuestions} câu hỏi
                      </span>
                      <span>
                        {new Date(qs.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                    {qs.teacherId !== teacherId && qs.teacherName && (
                      <div className="flex items-center gap-1 text-blue-600">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        {qs.teacherName}
                      </div>
                    )}
                  </div>

                  {/* Tags */}
                  {qs.tags && qs.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {qs.tags.slice(0, 3).map((tag, i) => (
                        <span key={i} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                          {tag}
                        </span>
                      ))}
                      {qs.tags.length > 3 && (
                        <span className="text-xs text-gray-400">+{qs.tags.length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2 pt-3 border-t border-gray-100">
                    <button
                      onClick={() => handleViewQuestionSet(qs)}
                      className="flex-1 px-3 py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs font-medium rounded transition-colors"
                      title="Xem chi tiết"
                    >
                      Xem
                    </button>
                    <button
                      onClick={() => handleUseForTest(qs)}
                      className="flex-1 px-3 py-2 bg-green-500 hover:bg-green-600 text-white text-xs font-medium rounded transition-colors"
                      title="Chọn để tạo bài kiểm tra"
                    >
                      Chọn
                    </button>
                    {qs.teacherId === teacherId && (
                      <>
                        <button
                          onClick={() => handleEditQuestionSet(qs)}
                          className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded transition-colors"
                          title="Chỉnh sửa"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeleteQuestionSet(qs._id, qs.title)}
                          className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-medium rounded transition-colors"
                          title="Xóa"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination - Enhanced */}
          {totalPages > 1 && (
            <div className="bg-white rounded-xl shadow-md p-6 mt-6">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-gray-100 to-gray-200 hover:from-gray-200 hover:to-gray-300 text-gray-700 rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
                >
                  ← Trang trước
                </button>
                
                <div className="flex items-center gap-2 flex-wrap justify-center">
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
                          className={`min-w-[3rem] px-4 py-3 rounded-xl font-bold transition-all shadow-sm hover:shadow-md ${
                            currentPage === page
                              ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white scale-110'
                              : 'bg-white border-2 border-gray-200 hover:border-blue-300 text-gray-700'
                          }`}
                        >
                          {page}
                        </button>
                      )
                    } else if (
                      page === currentPage - 2 ||
                      page === currentPage + 2
                    ) {
                      return <span key={page} className="text-gray-400 font-bold px-2">•••</span>
                    }
                    return null
                  })}
                </div>

                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-gray-100 to-gray-200 hover:from-gray-200 hover:to-gray-300 text-gray-700 rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
                >
                  Trang sau →
                </button>
              </div>
              
              <div className="text-center mt-4 text-sm text-gray-600">
                Trang <strong className="text-blue-600">{currentPage}</strong> / <strong>{totalPages}</strong>
                <span className="mx-2">•</span>
                Tổng <strong className="text-purple-600">{filteredQuestionSets.length}</strong> bộ câu hỏi
              </div>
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
