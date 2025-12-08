'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import GlassModal from '@/app/components/common/GlassModal'
import FileUploadModal from '@/app/components/FileUploadModal'
import QuestionSetManager from '@/app/components/question/QuestionSetManager'
import { Question } from '@/app/types'
import { MdBook, MdSearch, MdVisibility, MdPublic, MdLock, MdLockOpen, MdSchool, MdClose, MdAdd, MdCloudUpload, MdFileUpload, MdEdit, MdCreate } from 'react-icons/md'
import { useMediaQuery } from '@mui/material'

interface QuestionSet {
  _id: string
  title: string
  description: string
  subject: string
  teacherName: string
  tags?: string[]
  totalQuestions: number
  questions?: any[]
  isPublic: boolean
  isLocked: boolean
  teacherId: string
  createdAt: string
  updatedAt: string
}

interface QuestionSetDetail {
  _id: string
  title: string
  description: string
  subject: string
  teacherName: string
  teacherUsername?: string
  tags?: string[]
  totalQuestions: number
  questions: any[]
  isPublic: boolean
  isLocked: boolean
  teacherId: string
  createdAt: string
  updatedAt: string
}

export default function AdminQuestionBankPage() {
  const { user } = useAuth()
  const isMobile = useMediaQuery('(max-width: 768px)')
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [publicFilter, setPublicFilter] = useState<'all' | 'public' | 'private' | 'mine'>('all')
  const [lockFilter, setLockFilter] = useState<'all' | 'locked' | 'unlocked'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const [setsPerPage] = useState(8) // 8 bộ câu hỏi mỗi trang
  
  // Modal states
  const [showQuestionSetModal, setShowQuestionSetModal] = useState(false)
  const [selectedQuestionSetDetail, setSelectedQuestionSetDetail] = useState<QuestionSetDetail | null>(null)
  const [loadingQuestionSetId, setLoadingQuestionSetId] = useState<string | null>(null)
  const [loadingDetailsState, setLoadingDetailsState] = useState<{[key: string]: boolean}>({})
  const [currentQuestionPage, setCurrentQuestionPage] = useState(1)
  const questionsPerPage = 5

  // Upload states
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showFileUploadModal, setShowFileUploadModal] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [newQuestionSet, setNewQuestionSet] = useState({
    title: '',
    description: '',
    subject: '',
    tags: '',
    isPublic: false
  })
  
  // Modal state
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

  // Handle success from QuestionSetManager
  const handleQuestionSetSuccess = () => {
    setShowCreateForm(false)
    fetchQuestionSets()
    setModal({
      isOpen: true,
      type: 'success',
      title: 'Thành công',
      message: 'Bộ câu hỏi đã được tạo/cập nhật thành công!'
    })
  }

  // Handle questions from FileUploadModal
  const handleQuestionsUploaded = async (questions: Question[], configType: 'simple' | 'advanced', hasWritingQuestions: boolean) => {
    console.log('📝 Questions received from FileUploadModal:', {
      count: questions.length,
      configType,
      hasWritingQuestions
    })
    
    if (!user) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Yêu cầu đăng nhập',
        message: 'Vui lòng đăng nhập để tải lên câu hỏi'
      })
      return
    }

    // Show modal to get metadata for creating question set
    const title = prompt('Nhập tên bộ câu hỏi:')
    if (!title || !title.trim()) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu thông tin',
        message: 'Tên bộ câu hỏi không được để trống'
      })
      return
    }

    const subject = prompt('Nhập môn học:') || 'Chung'
    const description = prompt('Nhập mô tả (tùy chọn):') || ''
    const tags = prompt('Nhập thẻ tag (cách nhau bằng dấu phẩy, tùy chọn):') || ''
    const isPublic = confirm('Bạn có muốn công khai bộ câu hỏi này không?')

    try {
      // Create question set with questions - convert to API format
      const questionSetData = {
        title: title.trim(),
        description: description.trim(),
        subject: subject.trim(),
        tags: tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0),
        isPublic: isPublic,
        teacherId: user.id,
        questions: questions.map(q => ({
          question: q.question,
          questionType: q.type || '1A',
          answer: q.answer || [],
          correctAnswer: Array.isArray(q.correctAnswer) ? q.correctAnswer[0] : q.correctAnswer,
          formAnswer: q.formAnswer || '',
          level: q.level || 'understand',
          subject: q.subject || subject,
          difficulty: q.difficulty || 'medium',
          image: q.image || ''
        }))
      }

      const response = await fetch('/api/question-set', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(questionSetData)
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'Lỗi khi tạo bộ câu hỏi')
      }

      setModal({
        isOpen: true,
        type: 'success',
        title: 'Thành công',
        message: 'Tạo bộ câu hỏi thành công!'
      })
      fetchQuestionSets() // Refresh the list
      setShowFileUploadModal(false)
    } catch (error: any) {
      console.error('Error creating question set:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: error.message || 'Không thể tạo bộ câu hỏi'
      })
    }
  }

  // Fetch all question sets from database (metadata only for performance)
  const fetchQuestionSets = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      
      // For admin, fetch all question sets with admin privilege - metadata only
      const response = await fetch('/api/question-set?isAdmin=true&metadata=true')
      
      if (!response.ok) {
        throw new Error('Failed to fetch question sets')
      }
      
      const data = await response.json()
      
      // Convert database format to component format - only metadata
      const convertedData = data.map((item: any) => ({
        _id: item._id,
        title: item.title,
        description: item.description,
        subject: item.subject,
        teacherName: item.teacherName,
        tags: item.tags || [],
        totalQuestions: item.totalQuestions || 0, // Get from metadata
        questions: [], // Empty array for performance, will be loaded when viewing details
        isPublic: item.isPublic,
        isLocked: item.isLocked || false, // Default to false if not set
        teacherId: item.teacherId,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt
      }))
      
      setQuestionSets(convertedData)
    } catch (error) {
      console.error('Error fetching question sets:', error)
      setError('Không thể tải danh sách bộ câu hỏi')
    } finally {
      setLoading(false)
    }
  }, [])

  // *** LAZY LOADING: Load question set details on demand ***
  const handleViewQuestionSetDetails = async (questionSet: QuestionSet) => {
    // Check if details are already loaded (by checking if questions array is not empty)
    if (questionSet.questions && questionSet.questions.length > 0) {
      setSelectedQuestionSetDetail({
        ...questionSet,
        questions: questionSet.questions
      })
      setShowQuestionSetModal(true)
      setCurrentQuestionPage(1)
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
      
      setSelectedQuestionSetDetail(fullData)
      setShowQuestionSetModal(true)
      setCurrentQuestionPage(1)
      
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

  // Fetch question set detail
  const fetchQuestionSetDetail = async (id: string) => {
    try {
      setLoadingQuestionSetId(id)
      const response = await fetch(`/api/question-set/${id}`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch question set detail')
      }
      
      const data = await response.json()
      setSelectedQuestionSetDetail(data)
      setShowQuestionSetModal(true)
    } catch (error) {
      console.error('Error fetching question set detail:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Không thể tải chi tiết bộ câu hỏi'
      })
    } finally {
      setLoadingQuestionSetId(null)
    }
  }

  // Handle view detail click
  const handleViewDetail = (questionSetId: string) => {
    fetchQuestionSetDetail(questionSetId)
  }

  // Upload functions
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setSelectedFile(file)
    }
  }

  const handleUploadQuestionSet = async () => {
    if (!user || !selectedFile || !newQuestionSet.title.trim()) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu thông tin',
        message: 'Vui lòng điền đầy đủ thông tin và chọn file'
      })
      return
    }

    try {
      setUploading(true)
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append('title', newQuestionSet.title.trim())
      formData.append('description', newQuestionSet.description.trim())
      formData.append('subject', newQuestionSet.subject)
      formData.append('tags', newQuestionSet.tags)
      formData.append('isPublic', newQuestionSet.isPublic.toString())
      formData.append('teacherId', user.id)

      const response = await fetch('/api/question-set', {
        method: 'POST',
        body: formData
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'Lỗi khi tải lên bộ câu hỏi')
      }

      setShowUploadModal(false)
      setSelectedFile(null)
      setNewQuestionSet({
        title: '',
        description: '',
        subject: '',
        tags: '',
        isPublic: false
      })
      fetchQuestionSets()
      setModal({
        isOpen: true,
        type: 'success',
        title: 'Thành công',
        message: 'Tải lên bộ câu hỏi thành công!'
      })
    } catch (error: any) {
      console.error('Error uploading question set:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: error.message || 'Không thể tải lên bộ câu hỏi'
      })
    } finally {
      setUploading(false)
    }
  }

  // Toggle public/private function
  const handleTogglePublic = async (questionSetId: string, currentIsPublic: boolean) => {
    if (!user) return

    try {
      const response = await fetch(`/api/question-set/${questionSetId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          isPublic: !currentIsPublic,
          teacherId: user.id
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'Lỗi khi cập nhật quyền truy cập')
      }

      // Update local state
      setSelectedQuestionSetDetail(prev => prev ? { ...prev, isPublic: !currentIsPublic } : null)
      fetchQuestionSets()
      setModal({
        isOpen: true,
        type: 'success',
        title: 'Thành công',
        message: `Đã ${!currentIsPublic ? 'công khai' : 'chuyển thành riêng tư'} bộ câu hỏi!`
      })
    } catch (error: any) {
      console.error('Error toggling public status:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: error.message || 'Không thể cập nhật quyền truy cập'
      })
    }
  }

  // Toggle lock/unlock function (Admin only)
  const handleToggleLock = async (questionSetId: string, currentIsLocked: boolean) => {
    if (!user || user.role !== 'admin') return

    try {
      const response = await fetch(`/api/question-set/${questionSetId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          isLocked: !currentIsLocked
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'Lỗi khi cập nhật trạng thái khóa')
      }

      // Update local state
      setSelectedQuestionSetDetail(prev => prev ? { ...prev, isLocked: !currentIsLocked } : null)
      setQuestionSets(prev => prev.map(qs => 
        qs._id === questionSetId ? { ...qs, isLocked: !currentIsLocked } : qs
      ))
      setModal({
        isOpen: true,
        type: 'success',
        title: 'Thành công',
        message: `Đã ${!currentIsLocked ? 'khóa' : 'mở khóa'} bộ câu hỏi!`
      })
    } catch (error: any) {
      console.error('Error toggling lock status:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: error.message || 'Không thể cập nhật trạng thái khóa'
      })
    }
  }

  // Format date function
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    })
  }

  // All effects must be called before any conditional returns
  useEffect(() => {
    fetchQuestionSets()
  }, [])

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, subjectFilter, publicFilter, lockFilter])

  // Kiểm tra quyền admin
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Truy cập bị từ chối</h1>
          <p className="text-gray-600">Bạn không có quyền truy cập trang này.</p>
        </div>
      </div>
    )
  }

  const subjects = [...new Set(questionSets.map(qs => qs.subject))]

  const filteredQuestionSets = questionSets.filter(qs => {
    const matchesSearch = qs.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         qs.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         qs.teacherName?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesSubject = subjectFilter === 'all' || qs.subject === subjectFilter
    
    // Logic filter cho quyền truy cập
    let matchesPublic = true
    if (publicFilter === 'public') {
      matchesPublic = qs.isPublic
    } else if (publicFilter === 'private') {
      // Riêng tư: chỉ hiển thị bộ câu hỏi riêng tư KHÔNG phải của admin
      matchesPublic = !qs.isPublic && qs.teacherId !== user?.id
    } else if (publicFilter === 'mine') {
      // Của tôi: chỉ hiển thị bộ câu hỏi do admin này tạo
      matchesPublic = qs.teacherId === user?.id
    }
    
    // Logic filter cho trạng thái khóa
    let matchesLock = true
    if (lockFilter === 'locked') {
      matchesLock = qs.isLocked === true
    } else if (lockFilter === 'unlocked') {
      matchesLock = qs.isLocked === false
    }
    
    return matchesSearch && matchesSubject && matchesPublic && matchesLock
  })

  // Pagination logic
  const totalPages = Math.ceil(filteredQuestionSets.length / setsPerPage)
  const startIndex = (currentPage - 1) * setsPerPage
  const endIndex = startIndex + setsPerPage
  const currentQuestionSets = filteredQuestionSets.slice(startIndex, endIndex)

  if (loading) {
    return (
      <div className="h-screen flex">
        <main className={isMobile 
          ? 'flex-grow bg-gray-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
          : 'flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
        }>
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-gray-600">Đang tải dữ liệu...</p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  if (error) {
    return (
      <div className="h-screen flex">
        <main className={isMobile 
          ? 'flex-grow bg-gray-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
          : 'flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
        }>
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="text-red-600 mb-4">⚠️</div>
              <p className="text-red-600">{error}</p>
              <button 
                onClick={fetchQuestionSets}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Thử lại
              </button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // Render QuestionSetManager nếu đang soạn câu hỏi
  if (showCreateForm) {
    return (
      <div className="h-screen flex">
        <main className={isMobile 
          ? 'flex-grow bg-gray-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
          : 'flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
        }>
          <QuestionSetManager
            teacherId={user?.id || ''}
            teacherName={user?.fullName || 'Admin'}
            onSuccess={handleQuestionSetSuccess}
            onCancel={() => setShowCreateForm(false)}
          />
        </main>
      </div>
    )
  }

  return (
    <div className="h-screen flex">
      <main className={isMobile 
        ? 'flex-grow bg-gray-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
        : 'flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
      }>
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <MdBook className="text-green-600" size={32} />
            <h1 className="text-2xl font-semibold">Quản lý ngân hàng câu hỏi</h1>
          </div>
          
          <button
            onClick={() => setShowCreateForm(true)}
            className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition flex items-center gap-2"
          >
            <MdCloudUpload size={20} />
            Tải lên bộ câu hỏi
          </button>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg p-4 mb-6 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <div className="relative">
                <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Tìm kiếm bộ câu hỏi..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            
            <div>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">Tất cả môn học</option>
                {subjects.map(subject => (
                  <option key={subject} value={subject}>{subject}</option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={publicFilter}
                onChange={(e) => setPublicFilter(e.target.value as 'all' | 'public' | 'private' | 'mine')}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">Tất cả quyền truy cập</option>
                <option value="public">Công khai</option>
                <option value="private">Riêng tư</option>
                <option value="mine">Admin tải lên</option>
              </select>
            </div>

            <div>
              <select
                value={lockFilter}
                onChange={(e) => setLockFilter(e.target.value as 'all' | 'locked' | 'unlocked')}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="unlocked">🔓 Mở khóa</option>
                <option value="locked">🔒 Đã khóa</option>
              </select>
            </div>

            <div className="text-sm text-gray-600 flex items-center">
              Tổng: {filteredQuestionSets.length} bộ câu hỏi
            </div>
          </div>
        </div>

        {/* Stats Summary */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-5 gap-4">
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
          <div className="bg-red-50 rounded-lg p-4 border border-red-200">
            <div className="text-2xl font-bold text-red-600">
              {questionSets.filter(qs => qs.isLocked).length}
            </div>
            <div className="text-red-700 text-sm">Đã khóa</div>
          </div>
          <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
            <div className="text-2xl font-bold text-orange-600">
              {subjects.length}
            </div>
            <div className="text-orange-700 text-sm">Môn học</div>
          </div>
        </div>
        <br />

        {/* Question Sets Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {currentQuestionSets.map((questionSet) => (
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
                      <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                        questionSet.isPublic 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {questionSet.isPublic ? 'Công khai' : 'Riêng tư'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 ml-2">
                    {questionSet.isPublic ? (
                      <MdPublic className="text-green-600" size={20} title="Công khai" />
                    ) : (
                      <MdLock className="text-gray-400" size={20} title="Riêng tư" />
                    )}
                    {questionSet.isLocked && (
                      <MdLock className="text-red-500" size={18} title="Đã khóa" />
                    )}
                  </div>
                </div>

                {/* Description */}
                <p className="text-gray-600 text-base mb-4 line-clamp-2">
                  {questionSet.description}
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
                      <MdSchool size={16} className="text-blue-600" />
                      <span className="truncate">{questionSet.teacherName}</span>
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
                <div className="pt-4 border-t border-gray-100 mt-auto">
                  <button
                    onClick={() => handleViewQuestionSetDetails(questionSet)}
                    disabled={loadingDetailsState[questionSet._id]}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                    title="Xem chi tiết bộ câu hỏi"
                  >
                    <MdVisibility size={18} />
                    {loadingDetailsState[questionSet._id] ? 'Đang tải...' : 'Xem chi tiết'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {currentQuestionSets.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <MdBook size={48} className="mx-auto mb-4 text-gray-300" />
            <p>Không tìm thấy bộ câu hỏi nào</p>
            <p className="text-sm mt-2">Thử thay đổi bộ lọc tìm kiếm</p>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6 mt-6 rounded-lg shadow-sm">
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
                  <span className="font-medium">{startIndex + 1}</span>
                  {' '}đến{' '}
                  <span className="font-medium">{Math.min(endIndex, filteredQuestionSets.length)}</span>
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
      </main>

      {/* Question Set Detail Modal */}
      {showQuestionSetModal && selectedQuestionSetDetail && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/20 flex items-center justify-center z-[60] p-4">
          <div className="bg-white/95 backdrop-blur-sm border border-white/20 rounded-2xl shadow-xl w-[1200px] h-[750px] overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold">{selectedQuestionSetDetail.title}</h2>
                  <p className="text-blue-100 mt-1">
                    {selectedQuestionSetDetail.questions?.length || 0} câu hỏi • {selectedQuestionSetDetail.teacherName}
                    {selectedQuestionSetDetail.teacherUsername && (
                      <span> • @{selectedQuestionSetDetail.teacherUsername}</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {/* Toggle public/private button - only show if admin owns this question set */}
                  {selectedQuestionSetDetail.teacherId === user?.id && (
                    <button
                      onClick={() => handleTogglePublic(selectedQuestionSetDetail._id, selectedQuestionSetDetail.isPublic)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        selectedQuestionSetDetail.isPublic
                          ? 'bg-green-500 hover:bg-green-600 text-white'
                          : 'bg-gray-500 hover:bg-gray-600 text-white'
                      }`}
                      title="Thay đổi quyền truy cập"
                    >
                      {selectedQuestionSetDetail.isPublic ? (
                        <>
                          <MdPublic size={16} />
                          Công khai
                        </>
                      ) : (
                        <>
                          <MdLock size={16} />
                          Riêng tư
                        </>
                      )}
                      <MdEdit size={14} />
                    </button>
                  )}
                  
                  {/* Toggle lock/unlock button - Admin only */}
                  {user?.role === 'admin' && (
                    <button
                      onClick={() => handleToggleLock(selectedQuestionSetDetail._id, selectedQuestionSetDetail.isLocked)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        selectedQuestionSetDetail.isLocked
                          ? 'bg-red-500 hover:bg-red-600 text-white'
                          : 'bg-orange-500 hover:bg-orange-600 text-white'
                      }`}
                      title={selectedQuestionSetDetail.isLocked ? "Mở khóa bộ câu hỏi" : "Khóa bộ câu hỏi"}
                    >
                      {selectedQuestionSetDetail.isLocked ? (
                        <>
                          <MdLock size={16} />
                          Đã khóa
                        </>
                      ) : (
                        <>
                          <MdLockOpen size={16} />
                          Mở khóa
                        </>
                      )}
                      <MdEdit size={14} />
                    </button>
                  )}
                  
                  <button
                    onClick={() => {
                      setShowQuestionSetModal(false)
                      setSelectedQuestionSetDetail(null)
                      setCurrentQuestionPage(1)
                    }}
                    className="text-white hover:text-gray-200 p-2 rounded-full hover:bg-black hover:bg-opacity-20 transition"
                  >
                    <MdClose size={24} />
                  </button>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto h-[630px]">
              {loadingQuestionSetId ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                </div>
              ) : (
                <>
                  {/* Question Set Info */}
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="font-medium text-gray-600">Môn học:</span>
                        <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                          {selectedQuestionSetDetail.subject}
                        </span>
                      </div>
                      
                      <div>
                        <span className="font-medium text-gray-600">Khóa:</span>
                        <span className={`ml-2 px-2 py-1 rounded text-xs ${
                          selectedQuestionSetDetail.isLocked 
                            ? 'bg-red-100 text-red-800' 
                            : 'bg-orange-100 text-orange-800'
                        }`}>
                          {selectedQuestionSetDetail.isLocked ? 'Đã khóa' : 'Mở khóa'}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-gray-600">Ngày tạo:</span>
                        <span className="ml-2">{formatDate(selectedQuestionSetDetail.createdAt)}</span>
                      </div>
                    </div>
                    {/* Thêm thông tin người tạo */}
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <span className="font-medium text-gray-600">Người tạo:</span>
                      <span className="ml-2 text-gray-800">{selectedQuestionSetDetail.teacherName}</span>
                      {selectedQuestionSetDetail.teacherUsername && (
                        <span className="ml-2 text-gray-500">(@{selectedQuestionSetDetail.teacherUsername})</span>
                      )}
                    </div>
                    {selectedQuestionSetDetail.description && (
                      <div className="mt-3">
                        <span className="font-medium text-gray-600">Mô tả:</span>
                        <p className="text-gray-700 mt-1">{selectedQuestionSetDetail.description}</p>
                      </div>
                    )}
                  </div>

                  {/* Questions List */}
              {selectedQuestionSetDetail.questions && selectedQuestionSetDetail.questions.length > 0 ? (
                <>
                  {(() => {
                    const totalQuestions = selectedQuestionSetDetail.questions.length
                    const totalPages = Math.ceil(totalQuestions / questionsPerPage)
                    const startIndex = (currentQuestionPage - 1) * questionsPerPage
                    const endIndex = Math.min(startIndex + questionsPerPage, totalQuestions)
                    const currentQuestions = selectedQuestionSetDetail.questions.slice(startIndex, endIndex)

                    return (
                      <>
                        <div className="space-y-4">
                          {currentQuestions.map((question: any, index: number) => {
                            const questionNumber = startIndex + index + 1
                            // API returns question.answer as ARRAY, not answer1/answer2/answer3/answer4
                            const answers = Array.isArray(question.answer) ? question.answer : []
                            
                            return (
                              <div key={question._id || index} className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
                                {/* Question Header */}
                                <div className="flex items-start gap-3 mb-3">
                                  <span className="bg-blue-600 text-white text-sm font-medium px-3 py-1 rounded-full flex-shrink-0">
                                    Câu {questionNumber}
                                  </span>
                                  <div className="flex-1">
                                    <h6 className="font-medium text-gray-800 text-sm sm:text-base mb-2">
                                      {question.question || question.questionText}
                                    </h6>
                                    
                                    {/* Image - exactly like questionBankManager */}
                                    {question.image && (
                                      <div className="mb-3 flex justify-center">
                                        <img 
                                          src={question.image} 
                                          alt={`Câu ${questionNumber}`}
                                          className="max-w-xs sm:max-w-sm max-h-32 object-contain rounded-lg shadow-sm border"
                                          style={{ 
                                            maxHeight: '120px',
                                            width: 'auto' 
                                          }}
                                        />
                                      </div>
                                    )}
                                  </div>
                                </div>
                                
                                {/* Answers - exactly like questionBankManager */}
                                {answers.length > 0 ? (
                                  <div className="grid grid-cols-1 gap-2 ml-12">
                                    {answers.map((answer: string, ansIndex: number) => {
                                      // correctAnswer can be string or array
                                      const isCorrect = question.correctAnswer && 
                                        (typeof question.correctAnswer === 'string' 
                                          ? answer.trim() === question.correctAnswer.trim()
                                          : Array.isArray(question.correctAnswer) && question.correctAnswer.includes(answer.trim())
                                        )
                                      
                                      return (
                                        <div 
                                          key={ansIndex} 
                                          className={`p-3 rounded-lg text-sm border-2 transition-all ${
                                            isCorrect
                                              ? 'bg-green-50 border-green-300 text-green-900 font-medium' 
                                              : 'bg-gray-50 border-gray-200 text-gray-700'
                                          }`}
                                        >
                                          <div className="flex items-center justify-between">
                                            {/* Use dangerouslySetInnerHTML for answers with <img> tags */}
                                            <span dangerouslySetInnerHTML={{ __html: answer }} />
                                            {isCorrect && (
                                              <span className="ml-2 text-green-600 font-bold text-lg">✓</span>
                                            )}
                                          </div>
                                        </div>
                                      )
                                    })}
                                  </div>
                                ) : (
                                  <div className="ml-12 bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
                                    ⚠️ Câu hỏi này chưa có đáp án
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>                            {/* Pagination */}
                            {totalPages > 1 && (
                              <div className="flex justify-center items-center gap-2 mt-6">
                                <button
                                  onClick={() => setCurrentQuestionPage(prev => Math.max(prev - 1, 1))}
                                  disabled={currentQuestionPage === 1}
                                  className="px-3 py-1 text-sm bg-gray-100 text-gray-600 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  Trước
                                </button>
                                
                                <span className="text-sm text-gray-600">
                                  Trang {currentQuestionPage} / {totalPages}
                                </span>
                                
                                <button
                                  onClick={() => setCurrentQuestionPage(prev => Math.min(prev + 1, totalPages))}
                                  disabled={currentQuestionPage === totalPages}
                                  className="px-3 py-1 text-sm bg-gray-100 text-gray-600 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  Sau
                                </button>
                              </div>
                            )}
                          </>
                        )
                      })()}
                    </>
                  ) : (
                    <div className="text-center py-12 text-gray-500">
                      <MdBook size={48} className="mx-auto mb-4 text-gray-300" />
                      <p>Bộ câu hỏi này chưa có câu hỏi nào</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

        {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          {/* Glass Morphism Background Effect */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-blue-500/3 to-slate-500/5 backdrop-blur-md">
            <div className="absolute top-20 left-20 w-24 h-24 bg-white/10 rounded-full blur-xl animate-pulse"></div>
            <div className="absolute bottom-20 right-20 w-32 h-32 bg-blue-400/10 rounded-full blur-xl animate-pulse delay-1000"></div>
          </div>
          
          <div className="relative bg-white/80 backdrop-blur-xl rounded-2xl p-4 sm:p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-white/30">
            {/* Glass shine effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-white/10 to-transparent rounded-2xl pointer-events-none"></div>
            <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"></div>
            <div className="absolute top-0 left-0 w-px h-full bg-gradient-to-b from-white/60 via-white/20 to-transparent"></div>
            
            <h3 className="relative text-lg sm:text-xl font-bold mb-4 text-gray-800 z-10">Tải lên bộ câu hỏi mới</h3>
            
            <div className="relative space-y-4 z-10">
              <div>
                <label className="block text-sm font-medium text-gray-800 mb-2">
                  Tên bộ câu hỏi *
                </label>
                <input
                  type="text"
                  value={newQuestionSet.title}
                  onChange={(e) => setNewQuestionSet(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full bg-white/60 backdrop-blur-sm border border-white/40 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500 focus:bg-white/80 transition-all duration-200"
                  placeholder="Nhập tên bộ câu hỏi..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-800 mb-2">
                  Mô tả
                </label>
                <textarea
                  value={newQuestionSet.description}
                  onChange={(e) => setNewQuestionSet(prev => ({ ...prev, description: e.target.value }))}
                  rows={3}
                  className="w-full bg-white/60 backdrop-blur-sm border border-white/40 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500 focus:bg-white/80 transition-all duration-200"
                  placeholder="Mô tả về bộ câu hỏi..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-800 mb-2">
                  Môn học *
                </label>
                <input
                  type="text"
                  value={newQuestionSet.subject}
                  onChange={(e) => setNewQuestionSet(prev => ({ ...prev, subject: e.target.value }))}
                  className="w-full bg-white/60 backdrop-blur-sm border border-white/40 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500 focus:bg-white/80 transition-all duration-200"
                  placeholder="Nhập tên môn học..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-800 mb-2">
                  Tags (cách nhau bằng dấu phẩy)
                </label>
                <input
                  type="text"
                  value={newQuestionSet.tags}
                  onChange={(e) => setNewQuestionSet(prev => ({ ...prev, tags: e.target.value }))}
                  className="w-full bg-white/60 backdrop-blur-sm border border-white/40 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500 focus:bg-white/80 transition-all duration-200"
                  placeholder="Ví dụ: khó, lý thuyết, bài tập"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-800 mb-2">
                  File Excel *
                </label>
                <div className="border-2 border-dashed border-white/40 bg-white/30 backdrop-blur-sm rounded-lg p-4 text-center hover:bg-white/40 transition-all duration-200">
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <MdFileUpload className="mx-auto text-gray-600 mb-2" size={28} />
                    <div className="text-sm text-gray-700 font-medium">
                      {selectedFile ? selectedFile.name : 'Chọn file Excel'}
                    </div>
                    <div className="text-xs text-gray-600 mt-1">
                      Hỗ trợ file .xlsx, .xls
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isPublic"
                  checked={newQuestionSet.isPublic}
                  onChange={(e) => setNewQuestionSet(prev => ({ ...prev, isPublic: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="isPublic" className="text-sm text-gray-800">
                  Chia sẻ công khai (các giáo viên khác có thể sử dụng)
                </label>
              </div>
            </div>

            <div className="relative flex flex-col sm:flex-row gap-3 justify-end mt-6 z-10">
              <button
                onClick={() => {
                  setShowUploadModal(false)
                  setSelectedFile(null)
                  setNewQuestionSet({
                    title: '',
                    description: '',
                    subject: '',
                    tags: '',
                    isPublic: false
                  })
                }}
                className="px-4 py-2 text-gray-700 bg-white/30 backdrop-blur-sm border border-white/40 rounded-lg hover:bg-white/40 transition-all duration-200 text-sm"
                disabled={uploading}
              >
                Hủy
              </button>
              <button
                onClick={handleUploadQuestionSet}
                className="px-4 py-2 bg-blue-600/80 backdrop-blur-sm text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 transition-all duration-200 text-sm font-medium border border-blue-500/30"
                disabled={uploading || !selectedFile || !newQuestionSet.title.trim() || !newQuestionSet.subject}
              >
                {uploading ? 'Đang tải lên...' : 'Tải lên'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FileUploadModal */}
      <FileUploadModal
        isOpen={showFileUploadModal}
        onClose={() => setShowFileUploadModal(false)}
        onQuestionsUploaded={handleQuestionsUploaded}
      />

      {/* Glass Modal */}
      <GlassModal
        isOpen={modal.isOpen}
        onClose={() => setModal({ ...modal, isOpen: false })}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
      />
    </div>
  )
}
