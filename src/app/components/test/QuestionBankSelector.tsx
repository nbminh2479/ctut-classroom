'use client'

import { useState, useEffect, useCallback } from 'react'
import { MdBook, MdSearch, MdPublic, MdLock, MdVisibility } from 'react-icons/md'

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
}

interface QuestionBankSelectorProps {
  teacherId: string
  teacherName: string
  onSelectQuestionSet: (questionSetId: string) => void
}

export default function QuestionBankSelector({ teacherId, teacherName, onSelectQuestionSet }: QuestionBankSelectorProps) {
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([])
  const [filteredQuestionSets, setFilteredQuestionSets] = useState<QuestionSet[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingId, setLoadingId] = useState<string | null>(null)

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSubject, setSelectedSubject] = useState<string>('all')
  const [selectedOwnership, setSelectedOwnership] = useState<'all' | 'mine' | 'public'>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>('newest')

  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 6

  // Load question sets
  const loadQuestionSets = useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/question-set?teacherId=${teacherId}&includePublic=true&metadata=true`)
      const data = await response.json()

      if (response.ok) {
        setQuestionSets(Array.isArray(data) ? data : [])
      }
    } catch (error) {
      console.error('Error loading question sets:', error)
    } finally {
      setLoading(false)
    }
  }, [teacherId])

  useEffect(() => {
    loadQuestionSets()
  }, [loadQuestionSets])

  // Apply filters
  useEffect(() => {
    let filtered = [...questionSets]

    // Luôn ẩn bộ câu hỏi bị khóa
    filtered = filtered.filter(qs => !qs.isLocked)

    // Filter by ownership
    if (selectedOwnership === 'mine') {
      // Chỉ hiện bộ câu hỏi của mình
      filtered = filtered.filter(qs => qs.teacherId === teacherId)
    } else if (selectedOwnership === 'public') {
      // Hiện tất cả bộ câu hỏi công khai (của mình + của người khác)
      filtered = filtered.filter(qs => qs.isPublic)
    } else {
      // Hiện tất cả: bộ của mình + bộ công khai của người khác
      filtered = filtered.filter(qs => {
        if (qs.teacherId === teacherId) return true
        return qs.isPublic
      })
    }

    // Filter by subject
    if (selectedSubject !== 'all') {
      filtered = filtered.filter(qs => qs.subject === selectedSubject)
    }

    // Search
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
    setCurrentPage(1)
  }, [questionSets, searchQuery, selectedSubject, selectedOwnership, sortBy, teacherId])

  // Pagination
  const getPaginatedData = () => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredQuestionSets.slice(startIndex, endIndex)
  }

  const totalPages = Math.ceil(filteredQuestionSets.length / itemsPerPage)

  // Get unique subjects
  const getUniqueSubjects = () => {
    const subjects = new Set(questionSets.map(qs => qs.subject))
    return Array.from(subjects).sort()
  }

  // Handle select question set
  const handleSelectQuestionSet = async (questionSetId: string) => {
    setLoadingId(questionSetId)
    try {
      const response = await fetch(`/api/question-set?teacherId=${teacherId}&questionSetId=${questionSetId}`)
      const data = await response.json()

      if (response.ok && Array.isArray(data) && data.length > 0) {
        const questionSetData = data[0]
        
        // Store in sessionStorage for the new-test page to pick up
        sessionStorage.setItem('selectedQuestionSet', JSON.stringify(questionSetData))
        
        // Call callback
        onSelectQuestionSet(questionSetId)
      }
    } catch (error) {
      console.error('Error loading question set:', error)
      alert('Không thể tải bộ câu hỏi')
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div className="mt-10 w-full max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2 mb-2">
          <MdBook className="text-blue-600" size={28} />
          Ngân hàng câu hỏi
        </h2>
        <p className="text-gray-600 text-sm">
          Chọn bộ câu hỏi có sẵn để tạo bài kiểm tra nhanh chóng
        </p>
      </div>

      {/* Filters - Always visible */}
      <div className="bg-white/90 backdrop-blur-lg rounded-xl shadow-md border border-white/20 p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Search */}
          <div className="md:col-span-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">Tìm kiếm</label>
            <div className="relative">
              <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Tìm kiếm bộ câu hỏi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Subject Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Môn học</label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">Tất cả môn học</option>
              {getUniqueSubjects().map(subject => (
                <option key={subject} value={subject}>{subject}</option>
              ))}
            </select>
          </div>

          {/* Ownership Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Quyền truy cập</label>
            <select
              value={selectedOwnership}
              onChange={(e) => setSelectedOwnership(e.target.value as 'all' | 'mine' | 'public')}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">Tất cả</option>
              <option value="mine">Của tôi</option>
              <option value="public">Công khai</option>
            </select>
          </div>

          {/* Sort */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Sắp xếp</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name')}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="newest">Mới nhất</option>
              <option value="oldest">Cũ nhất</option>
              <option value="name">Tên A-Z</option>
            </select>
          </div>
        </div>

        {/* Results count */}
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-sm text-gray-600">
            Tìm thấy <span className="font-semibold text-blue-600">{filteredQuestionSets.length}</span> bộ câu hỏi
          </p>
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="bg-white/90 backdrop-blur-lg rounded-xl shadow-md border border-white/20 p-12 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải danh sách bộ câu hỏi...</p>
        </div>
      ) : (
        <>
          {/* Question Sets Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
            {getPaginatedData().map((questionSet) => (
              <div
                key={questionSet._id}
                className="bg-white/90 backdrop-blur-lg rounded-xl shadow-md border border-white/20 hover:shadow-lg transition-all duration-300 p-5 flex flex-col"
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-bold text-gray-900 text-lg line-clamp-2 flex-1 pr-2">
                    {questionSet.title}
                  </h3>
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium flex-shrink-0 ${
                    questionSet.isPublic ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    {questionSet.isPublic ? (
                      <>
                        <MdPublic size={14} className="mr-1" />
                        Công khai
                      </>
                    ) : (
                      <>
                        <MdLock size={14} className="mr-1" />
                        Riêng tư
                      </>
                    )}
                  </span>
                </div>

                {/* Subject */}
                <p className="text-sm text-blue-600 font-semibold mb-2">{questionSet.subject}</p>

                {/* Description */}
                {questionSet.description && (
                  <p className="text-sm text-gray-600 mb-3 line-clamp-2">{questionSet.description}</p>
                )}

                {/* Tags */}
                {questionSet.tags && questionSet.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {questionSet.tags.slice(0, 2).map((tag, index) => (
                      <span key={index} className="px-2 py-1 text-xs bg-blue-50 text-blue-700 rounded-full">
                        {tag}
                      </span>
                    ))}
                    {questionSet.tags.length > 2 && (
                      <span className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded-full">
                        +{questionSet.tags.length - 2}
                      </span>
                    )}
                  </div>
                )}

                {/* Stats */}
                <div className="grid grid-cols-2 gap-3 mb-4 pt-3 border-t border-gray-100">
                  <div>
                    <span className="text-xs text-gray-500">Số câu hỏi:</span>
                    <div className="font-bold text-blue-600 text-lg">{questionSet.totalQuestions}</div>
                  </div>
                  <div>
                    <span className="text-xs text-gray-500">Tạo bởi:</span>
                    <div className="font-semibold text-gray-700 text-sm truncate">
                      {questionSet.teacherName || teacherName}
                    </div>
                  </div>
                </div>

                {/* Date */}
                <div className="text-xs text-gray-500 mb-4">
                  Cập nhật: {new Date(questionSet.updatedAt).toLocaleDateString('vi-VN')}
                </div>

                {/* Spacer */}
                <div className="flex-1"></div>

                {/* Select Button */}
                <button
                  onClick={() => handleSelectQuestionSet(questionSet._id)}
                  disabled={loadingId === questionSet._id}
                  className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-blue-400 disabled:to-blue-500 text-white px-4 py-3 rounded-lg font-semibold transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                >
                  <MdVisibility size={18} />
                  {loadingId === questionSet._id ? 'Đang tải...' : 'Chọn bộ câu hỏi'}
                </button>
              </div>
            ))}
          </div>

          {/* No Results */}
          {getPaginatedData().length === 0 && (
            <div className="bg-white/90 backdrop-blur-lg rounded-xl shadow-md border border-white/20 p-12 text-center text-gray-500">
              <MdBook size={64} className="mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium text-gray-700">Không tìm thấy bộ câu hỏi nào</p>
              <p className="text-sm mt-2">Thử thay đổi bộ lọc tìm kiếm hoặc tạo bộ câu hỏi mới</p>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="bg-white/90 backdrop-blur-lg rounded-xl shadow-md border border-white/20 p-4">
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Hiển thị {(currentPage - 1) * itemsPerPage + 1} - {Math.min(currentPage * itemsPerPage, filteredQuestionSets.length)} của {filteredQuestionSets.length} bộ câu hỏi
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    ← Trước
                  </button>
                  <span className="text-sm text-gray-600 px-3">
                    Trang {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Sau →
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
