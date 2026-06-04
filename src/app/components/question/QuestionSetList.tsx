'use client'

import React, { useState, useEffect, useCallback } from 'react'
import QuestionSetManager from './QuestionSetManager'
import GlassModal from '@/app/components/common/GlassModal'
import { convertIdFormatToImgTag } from '@/lib/answerImageId'
import { MdBook, MdSearch, MdVisibility, MdPublic, MdLock, MdEdit, MdDelete, MdAdd, MdClose } from 'react-icons/md'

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

// Helper to convert [IMG:uuid] to <img> tags for display and preserve HTML formatting (sup, sub)
const renderWithImages = (content: string, imageMap?: Record<string, string>) => {
  if (!content) return ''
  
  // Convert [IMG:uuid] format to <img> tags
  if (content.includes('[IMG:')) {
    return convertIdFormatToImgTag(content, imageMap || {})
  }
  
  // Already has <img> tags, <sup>, <sub>, or plain text - return as-is to be rendered with dangerouslySetInnerHTML
  return content
}

export default function QuestionSetList({ teacherId, teacherName }: QuestionSetListProps) {
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingQuestionSet, setEditingQuestionSet] = useState<QuestionSet | null>(null)
  const [selectedQuestionSet, setSelectedQuestionSet] = useState<QuestionSet | null>(null)
  const [loadingDetailsState, setLoadingDetailsState] = useState<{[key: string]: boolean}>({})
  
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
  const itemsPerPage = 6 // Giống admin: 6 cards per page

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

  // Load danh sách bộ câu hỏi (chỉ metadata, không load questions) - Giống admin
  const loadQuestionSets = useCallback(async () => {
    setLoading(true)
    try {
      // metadata=true để chỉ lấy thông tin cơ bản, không load questions (performance optimization)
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
  }, [teacherId])

  useEffect(() => {
    loadQuestionSets()
  }, [loadQuestionSets])

  const [prevFilterState, setPrevFilterState] = useState({
    searchQuery: '',
    selectedSubject: 'all',
    selectedOwnership: 'all',
    sortBy: 'newest'
  })

  if (
    searchQuery !== prevFilterState.searchQuery ||
    selectedSubject !== prevFilterState.selectedSubject ||
    selectedOwnership !== prevFilterState.selectedOwnership ||
    sortBy !== prevFilterState.sortBy
  ) {
    setPrevFilterState({ searchQuery, selectedSubject, selectedOwnership, sortBy })
    setCurrentPage(1) // Reset to first page when filters change
  }

  // Filter and search logic
  const filteredQuestionSets = React.useMemo(() => {
    let filtered = [...questionSets]

    // Filter by ownership
    if (selectedOwnership === 'mine') {
      // Chỉ hiện bộ câu hỏi của mình
      filtered = filtered.filter(qs => qs.teacherId === teacherId)
    } else if (selectedOwnership === 'public') {
      // Hiện tất cả bộ câu hỏi công khai (của mình + của người khác), không bị khóa
      filtered = filtered.filter(qs => qs.isPublic && !qs.isLocked)
    } else {
      // Khi xem tất cả, ẩn bộ câu hỏi công khai bị khóa (trừ của chính mình)
      filtered = filtered.filter(qs => {
        if (qs.teacherId === teacherId) return true // Luôn hiện bộ câu hỏi của mình
        return qs.isPublic && !qs.isLocked // Với bộ câu hỏi của người khác, chỉ hiện nếu công khai và không bị khóa
      })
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

    return filtered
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

  // *** LAZY LOADING: Load chi tiết bộ câu hỏi on demand - Giống admin ***
  const handleViewQuestionSetDetails = async (questionSet: QuestionSet) => {
    // Check if details are already loaded
    if (questionSet.questions && questionSet.questions.length > 0) {
      setSelectedQuestionSet(questionSet)
      setQuestionDetailPage(1)
      return
    }

    try {
      setLoadingDetailsState(prev => ({ ...prev, [questionSet._id]: true }))
      
      const response = await fetch(`/api/question-set/${questionSet._id}`)
      if (!response.ok) {
        throw new Error('Failed to fetch question set detail')
      }
      
      const fullData = await response.json()
      
      // Update the question set in the list with detailed data
      setQuestionSets(prev => prev.map(qs => 
        qs._id === questionSet._id ? { ...qs, questions: fullData.questions || [] } : qs
      ))
      
      setSelectedQuestionSet(fullData)
      setQuestionDetailPage(1)
      
    } catch (error) {
      console.error('Error fetching question set details:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Không thể tải chi tiết bộ câu hỏi'
      })
    } finally {
      setLoadingDetailsState(prev => ({ ...prev, [questionSet._id]: false }))
    }
  }

  // Load chi tiết bộ câu hỏi khi edit
  const handleEditQuestionSet = async (questionSet: QuestionSet) => {
    setLoadingDetailsState(prev => ({ ...prev, [questionSet._id]: true }))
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
      setLoadingDetailsState(prev => ({ ...prev, [questionSet._id]: false }))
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
    <div className="w-full max-w-7xl mx-auto space-y-6 p-4 md:p-6">
      {/* Header and Search Bar - Giống Admin */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MdBook className="text-blue-600 text-4xl" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Quản lý bộ câu hỏi</h1>
            <p className="text-gray-600 text-sm">Quản lý ngân hàng câu hỏi của bạn</p>
          </div>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-all shadow-md flex items-center gap-2"
        >
          <MdAdd size={20} />
          Tải lên bộ câu hỏi
        </button>
      </div>

      {/* Filters and Search - Giống Admin */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search */}
          <div className="lg:col-span-1">
            <div className="relative">
              <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Tìm kiếm bộ câu hỏi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
          
          <div>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">Tất cả môn học</option>
              {getUniqueSubjects().map(subject => (
                <option key={subject} value={subject}>{subject}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={selectedOwnership}
              onChange={(e) => setSelectedOwnership(e.target.value as 'all' | 'mine' | 'public')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">Tất cả quyền truy cập</option>
              <option value="mine">Của tôi</option>
              <option value="public">Công khai</option>
            </select>
          </div>

          <div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="newest">Mới nhất</option>
              <option value="oldest">Cũ nhất</option>
              <option value="name">Theo tên</option>
            </select>
          </div>
        </div>

       
      </div>

      {/* Stats Summary - Giống Admin */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
          <div className="text-2xl font-bold text-blue-600">
            {questionSets.length}
          </div>
          <div className="text-blue-700 text-sm">Tổng bộ câu hỏi</div>
        </div>
        <div className="bg-green-50 rounded-lg p-4 border border-green-200">
          <div className="text-2xl font-bold text-green-600">
            {questionSets.filter(qs => qs.isPublic).length}
          </div>
          <div className="text-green-700 text-sm">Công khai</div>
        </div>
        <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
          <div className="text-2xl font-bold text-purple-600">
            {questionSets.filter(qs => !qs.isPublic).length}
          </div>
          <div className="text-purple-700 text-sm">Riêng tư</div>
        </div>
        <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
          <div className="text-2xl font-bold text-orange-600">
            {getUniqueSubjects().length}
          </div>
          <div className="text-orange-700 text-sm">Môn học</div>
        </div>
      </div>

      {/* Question Sets Grid - Giống Admin */}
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
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {getPaginatedData().map((questionSet) => (
              <div key={questionSet._id} className="bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow flex flex-col">
                <div className="p-6 flex-1 flex flex-col">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="text-xl font-bold text-gray-900 mb-3 line-clamp-2">
                        {questionSet.title}
                      </h3>
                      <div className="flex items-center justify-between">
                        <p className="text-base text-gray-600 font-medium">
                          {questionSet.subject}
                        </p>
                        <div className="flex flex-col gap-1">
                          {questionSet.isLocked && (
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                              <MdLock size={16} className="mr-1" />
                              Bị khóa
                            </span>
                          )}
                          <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                            questionSet.isPublic 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {questionSet.isPublic ? 'Công khai' : 'Riêng tư'}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 ml-2">
                      {questionSet.isPublic ? (
                        <MdPublic className="text-green-600" size={20} title="Công khai" />
                      ) : (
                        <MdLock className="text-gray-400" size={20} title="Riêng tư" />
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-gray-600 text-base mb-4 line-clamp-2">
                    {questionSet.description || 'Không có mô tả'}
                  </p>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-4 mb-4 text-base">
                    <div>
                      <span className="text-gray-500 text-sm">Số câu hỏi:</span>
                      <div className="font-bold text-blue-600 text-lg">{questionSet.totalQuestions}</div>
                    </div>
                    <div>
                      <span className="text-gray-500 text-sm">Tạo bởi:</span>
                      <div className="font-semibold flex items-center gap-1 text-base">
                        <span className="truncate">{questionSet.teacherName || teacherName}</span>
                      </div>
                    </div>
                  </div>

                  {/* Tags */}
                  {questionSet.tags && questionSet.tags.length > 0 && (
                    <div className="mb-4">
                      <div className="flex flex-wrap gap-2">
                        {questionSet.tags.slice(0, 3).map((tag, index) => (
                          <span key={index} className="px-3 py-1 text-sm bg-blue-100 text-blue-800 rounded-full font-medium">
                            {tag}
                          </span>
                        ))}
                        {questionSet.tags.length > 3 && (
                          <span className="px-3 py-1 text-sm bg-gray-100 text-gray-600 rounded-full font-medium">
                            +{questionSet.tags.length - 3}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Dates */}
                  <div className="text-sm text-gray-500 mb-4 space-y-1">
                    <div>Tạo: {new Date(questionSet.createdAt).toLocaleDateString('vi-VN')}</div>
                    <div>Cập nhật: {new Date(questionSet.updatedAt).toLocaleDateString('vi-VN')}</div>
                  </div>

                  {/* Spacer để đẩy button xuống dưới */}
                  <div className="flex-1"></div>

                  {/* Actions - Luôn ở dưới cùng */}
                  <div className="pt-4 border-t border-gray-100 mt-auto space-y-2">
                    {questionSet.isLocked ? (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-center">
                        <p className="text-sm text-red-800 font-medium">🔒 Bộ câu hỏi đã bị khóa</p>
                        <p className="text-xs text-red-600 mt-1">Không thể sử dụng để tạo bài kiểm tra</p>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleViewQuestionSetDetails(questionSet)}
                        disabled={loadingDetailsState[questionSet._id]}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                        title="Xem chi tiết bộ câu hỏi"
                      >
                        <MdVisibility size={18} />
                        {loadingDetailsState[questionSet._id] ? 'Đang tải...' : 'Xem chi tiết'}
                      </button>
                    )}
                    
                    {/* Chỉ hiện nút chỉnh sửa và xóa nếu là người tạo */}
                    {questionSet.teacherId === teacherId && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEditQuestionSet(questionSet)}
                          disabled={loadingDetailsState[questionSet._id]}
                          className="flex-1 bg-gray-100 hover:bg-gray-200 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-gray-700 px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                          title="Chỉnh sửa"
                        >
                          <MdEdit size={18} />
                          Chỉnh sửa
                        </button>
                        <button
                          onClick={() => handleDeleteQuestionSet(questionSet._id, questionSet.title)}
                          className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                          title="Xóa"
                        >
                          <MdDelete size={18} />
                          Xóa
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {getPaginatedData().length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <MdBook size={48} className="mx-auto mb-4 text-gray-300" />
              <p>Không tìm thấy bộ câu hỏi nào</p>
              <p className="text-sm mt-2">Thử thay đổi bộ lọc tìm kiếm</p>
            </div>
          )}

          {/* Pagination - Giống Admin */}
          {totalPages > 1 && (
            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6 rounded-lg shadow-sm">
              <div className="flex-1 flex justify-between sm:hidden">
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Trước
                </button>
                <span className="text-sm text-gray-700 flex items-center">
                  Trang {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Sau
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Hiển thị{' '}
                    <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span>
                    {' '}đến{' '}
                    <span className="font-medium">{Math.min(currentPage * itemsPerPage, filteredQuestionSets.length)}</span>
                    {' '}trong{' '}
                    <span className="font-medium">{filteredQuestionSets.length}</span>
                    {' '}bộ câu hỏi
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                    <button
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      ‹
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter(page => 
                        page === 1 || 
                        page === totalPages || 
                        (page >= currentPage - 2 && page <= currentPage + 2)
                      )
                      .map((page, idx, arr) => (
                        <React.Fragment key={page}>
                          {idx > 0 && arr[idx - 1] !== page - 1 && (
                            <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                              ...
                            </span>
                          )}
                          <button
                            onClick={() => setCurrentPage(page)}
                            className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                              currentPage === page
                                ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                                : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                            }`}
                          >
                            {page}
                          </button>
                        </React.Fragment>
                      ))}
                    <button
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      ›
                    </button>
                  </nav>
                </div>
              </div>
            </div>
          )}
        </>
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
