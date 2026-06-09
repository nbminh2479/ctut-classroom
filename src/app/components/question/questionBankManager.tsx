'use client'

import React, { useState, useEffect } from 'react'

import { MdCloudUpload, MdPublic, MdLock, MdDelete, MdSearch, MdFilterList, MdFileUpload, MdArrowBack, MdArrowForward, MdEdit, MdSave } from 'react-icons/md'
import { useAuth } from '../../contexts/authContext'
import type { QuestionSet, Question } from '../../types'
import FileUploadModal from '../FileUploadModal'
import GlassModal from '../common/GlassModal'

interface Props {
  onQuestionSetSelect?: (questionSet: QuestionSet) => void
  onQuestionSetDetails?: (questionSet: QuestionSet) => void
  onQuestionSetImport?: (questionSet: QuestionSet) => void
}

export default function QuestionBankManager({ onQuestionSetSelect, onQuestionSetDetails, onQuestionSetImport }: Props) {
  const { user } = useAuth()
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([])
  const [filteredSets, setFilteredSets] = useState<QuestionSet[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterSubject, setFilterSubject] = useState('')
  const [filterOwner, setFilterOwner] = useState<'mine' | 'public'>('public')
  const [loading, setLoading] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [selectedQuestionSet, setSelectedQuestionSet] = useState<QuestionSet | null>(null)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [questionsPerPage] = useState(5)
  const [activeTab, setActiveTab] = useState<'overview' | 'edit'>('overview')

  // Edit form state
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    subject: '',
    tags: '',
    isPublic: false
  })
  const [isSaving, setIsSaving] = useState(false)

  // Question editing state
  const [editingQuestions, setEditingQuestions] = useState<{[key: string]: any}>({})
  const [savingQuestions, setSavingQuestions] = useState<{[key: string]: boolean}>({})
  const [uploadingImages, setUploadingImages] = useState<{[key: string]: boolean}>({})
  const [imageUploadSuccess, setImageUploadSuccess] = useState<{[key: string]: boolean}>({})
  const [loadingDetails, setLoadingDetails] = useState<{[key: string]: boolean}>({})

  const [questionSetsPerPage] = useState(6) // Phân trang cho danh sách bộ câu hỏi
  const [currentQuestionSetPage, setCurrentQuestionSetPage] = useState(1) // Trang hiện tại cho bộ câu hỏi
  const [newQuestionSet, setNewQuestionSet] = useState({
    title: '',
    description: '',
    subject: '',
    tags: '',
    isPublic: false
  })

  // FileUploadModal state
  const [showFileUploadModal, setShowFileUploadModal] = useState(false)
  const [uploadedQuestions, setUploadedQuestions] = useState<Question[]>([])
  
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
      // Create question set with classified questions
      const questionSetData = {
        title: title.trim(),
        description: description.trim(),
        subject: subject.trim(),
        tags: tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0),
        isPublic: isPublic,
        createdBy: user.id,
        questions: questions.map(q => ({
          questionText: q.question,
          questionType: q.type || '1A',
          answer1: q.answer?.[0] || '',
          answer2: q.answer?.[1] || '',
          answer3: q.answer?.[2] || '',
          answer4: q.answer?.[3] || '',
          correctAnswer: Array.isArray(q.correctAnswer) ? q.correctAnswer[0] : q.correctAnswer,
          correctAnswer2: Array.isArray(q.correctAnswer) ? q.correctAnswer[1] || '' : '',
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

  // Fetch question sets from API
  useEffect(() => {
    fetchQuestionSets()
  }, [user, filterOwner])

  const fetchQuestionSets = async () => {
    if (!user) return
    
    try {
      setLoading(true)
      let allData: any[] = []
      
      if (filterOwner === 'mine') {
        // Chỉ lấy bộ câu hỏi của mình (bao gồm cả private)
        const params = new URLSearchParams()
        params.set('teacherId', user.id)
        if (filterSubject) {
          params.set('subject', filterSubject)
        }
        
        const response = await fetch(`/api/question-set?${params}`)
        if (!response.ok) {
          throw new Error('Lỗi khi tải dữ liệu')
        }
        allData = await response.json()
        
      } else if (filterOwner === 'public') {
        // Chỉ lấy bộ câu hỏi public của tất cả người dùng
        const params = new URLSearchParams()
        params.set('isPublic', 'true')
        if (filterSubject) {
          params.set('subject', filterSubject)
        }
        
        const response = await fetch(`/api/question-set?${params}`)
        if (!response.ok) {
          throw new Error('Lỗi khi tải dữ liệu')
        }
        allData = await response.json()
        
      } 
      
      // Convert API data to our internal format
      const convertedData: QuestionSet[] = allData.map((set: any) => ({
        id: set._id,
        title: set.title,
        description: set.description,
        subject: set.subject,
        owner: set.teacherId,
        ownerName: set.teacherName,
        // For list view, we don't need to process questions in detail
        // Questions will be processed when user clicks "Chi tiết"
        questions: [], // Empty array for performance, will be populated when viewing details
        totalQuestions: set.totalQuestions || 0, // Add this field from API
        isPublic: set.isPublic,
        isLocked: set.isLocked || false, // Add isLocked field from API
        isEdit: set.teacherId === user.id,
        createdAt: new Date(set.createdAt),
        updatedAt: new Date(set.updatedAt),
        tags: set.tags || []
      }))
      
      setQuestionSets(convertedData)
    } catch (error) {
      console.error('Error fetching question sets:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi tải dữ liệu',
        message: 'Không thể tải danh sách bộ câu hỏi'
      })
    } finally {
      setLoading(false)
    }
  }

  // Filter and search
  useEffect(() => {
    let filtered = questionSets

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(set => 
        set.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        set.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        set.tags?.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
      )
    }

    // Filter by subject
    if (filterSubject) {
      filtered = filtered.filter(set => set.subject === filterSubject)
    }

    setFilteredSets(filtered)
  }, [questionSets, searchTerm, filterSubject])

  // Sync editForm with selectedQuestionSet when modal opens
  useEffect(() => {
    if (selectedQuestionSet && showDetailsModal) {
      setEditForm({
        title: selectedQuestionSet.title,
        description: selectedQuestionSet.description || '',
        subject: selectedQuestionSet.subject,
        tags: selectedQuestionSet.tags?.join(', ') || '',
        isPublic: selectedQuestionSet.isPublic
      })
    }
  }, [selectedQuestionSet, showDetailsModal])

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
        title: 'Lỗi tải file',
        message: error.message || 'Không thể tải lên bộ câu hỏi'
      })
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteQuestionSet = async (id: string) => {
    if (!user) return

    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: 'Bạn có chắc chắn muốn xóa bộ câu hỏi này?',
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/question-set/${id}?teacherId=${user.id}`, {
            method: 'DELETE'
          })

          if (!response.ok) {
            const errorData = await response.json()
            throw new Error(errorData.message || 'Lỗi khi xóa bộ câu hỏi')
          }

          fetchQuestionSets()
          setModal({
            isOpen: true,
            type: 'success',
            title: 'Thành công',
            message: 'Xóa bộ câu hỏi thành công!'
          })
        } catch (error: any) {
          console.error('Error deleting question set:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi xóa',
            message: error.message || 'Không thể xóa bộ câu hỏi'
          })
        }
      }
    })
  }

  const handleTogglePublic = async (id: string, currentIsPublic: boolean) => {
    if (!user) return

    try {
      const response = await fetch(`/api/question-set/${id}`, {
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
        throw new Error(errorData.message || 'Lỗi khi cập nhật bộ câu hỏi')
      }

      fetchQuestionSets()
    } catch (error: any) {
      console.error('Error updating question set:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi cập nhật',
        message: error.message || 'Không thể cập nhật bộ câu hỏi'
      })
    }
  }

  // *** UPLOAD ẢNH CHO CÂU HỎI ***
  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>, questionId: string) => {
    const file = event.target.files?.[0]
    if (!file || !selectedQuestionSet) return

    // Kiểm tra định dạng file
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Định dạng không hợp lệ',
        message: 'Chỉ chấp nhận file ảnh định dạng JPG, PNG, GIF, WEBP'
      })
      return
    }

    // Kiểm tra kích thước file (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'File quá lớn',
        message: 'Kích thước file không được vượt quá 5MB'
      })
      return
    }

    setUploadingImages(prev => ({ ...prev, [questionId]: true }))

    try {
      // Convert image to base64
      const reader = new FileReader()
      reader.onload = async () => {
        const base64Image = reader.result?.toString() || ''
        
        // Update question in database with base64 image
        const updatedQuestion = {
          questionId: questionId,
          image: base64Image,
          teacherId: user?.id
        }
        
        const response = await fetch(`/api/question-set/${selectedQuestionSet.id}/question`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updatedQuestion),
        })

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.message || 'Lỗi khi upload ảnh')
        }

        // Update editing state with base64 image
        setEditingQuestions(prev => ({
          ...prev,
          [questionId]: {
            ...prev[questionId],
            image: base64Image
          }
        }))

        // Show success indicator
        setImageUploadSuccess(prev => ({ ...prev, [questionId]: true }))
        setTimeout(() => {
          setImageUploadSuccess(prev => ({ ...prev, [questionId]: false }))
        }, 3000) // Hide after 3 seconds
      }
      
      reader.onerror = () => {
        throw new Error('Không thể đọc file ảnh')
      }
      
      reader.readAsDataURL(file)
      
    } catch (error: any) {
      console.error('Error uploading image:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi upload ảnh',
        message: error.message || 'Không thể upload ảnh'
      })
    } finally {
      setUploadingImages(prev => ({ ...prev, [questionId]: false }))
    }
  }

  const availableSubjects = [...new Set(questionSets.map(set => set.subject))].filter(Boolean)

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <MdCloudUpload className="text-blue-600" size={28} />
          <h2 className="text-2xl font-bold text-gray-800">Bộ câu hỏi</h2>
        </div>
        <button
          onClick={() => setShowFileUploadModal(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
        >
          <MdCloudUpload size={20} />
          Tải lên bộ câu hỏi
        </button>
      </div>

      {/* Bộ lọc và tìm kiếm */}
      <div className="bg-gray-50 rounded-lg p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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

          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Tất cả môn học</option>
            {availableSubjects.map(subject => (
              <option key={subject} value={subject}>{subject}</option>
            ))}
          </select>

          <select
            value={filterOwner}
            onChange={(e) => setFilterOwner(e.target.value as 'mine' | 'public')}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="mine">Của tôi</option>
            <option value="public">Công khai</option>
          </select>

          <div className="text-sm text-gray-600 flex items-center">
            <MdFilterList className="mr-2" />
            {filteredSets.length} bộ câu hỏi
          </div>
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="mt-2 text-gray-600">Đang tải dữ liệu...</p>
        </div>
      )}

      {/* Danh sách bộ câu hỏi với phân trang */}
      {!loading && (
        <>
          {(() => {
            const totalSets = filteredSets.length
            const totalPages = Math.ceil(totalSets / questionSetsPerPage)
            const startIndex = (currentQuestionSetPage - 1) * questionSetsPerPage
            const endIndex = Math.min(startIndex + questionSetsPerPage, totalSets)
            const currentSets = filteredSets.slice(startIndex, endIndex)
            
            return (
              <>
                {/* Grid danh sách bộ câu hỏi */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                  {currentSets.map(questionSet => (
                    <div key={questionSet.id} className="border border-gray-200 rounded-lg p-3 hover:shadow-md transition flex flex-col h-full min-h-[240px]">
                      {/* Header Section - Fixed height */}
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-gray-800 mb-1 text-sm sm:text-base line-clamp-2 h-10 flex items-start">
                            {questionSet.title}
                          </h3>
                          {/* Description Section - Reserve space */}
                          <div className="min-h-[16px] mb-2">
                            {questionSet.description && (
                              <p className="text-xs sm:text-sm text-gray-600 line-clamp-2">
                                {questionSet.description}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-gray-500 flex-wrap mb-1">
                            <span className="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded text-xs whitespace-nowrap">
                              {questionSet.subject || 'Chưa phân loại'}
                            </span>
                            <span className="hidden sm:inline">•</span>
                            <span className="truncate max-w-20 sm:max-w-none">
                              {questionSet.ownerName || 'Không rõ'}
                            </span>
                            <span className="hidden sm:inline">•</span>
                            <span className="font-medium text-blue-600 whitespace-nowrap">
                              {questionSet.totalQuestions || questionSet.questions.length || 0} câu
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center ml-2 flex-shrink-0">
                          {questionSet.isPublic ? (
                            <MdPublic className="text-green-600" size={16} title="Công khai" />
                          ) : (
                            <MdLock className="text-gray-400" size={16} title="Riêng tư" />
                          )}
                        </div>
                      </div>

                      {/* Tags Section - Reserve space */}
                      <div className="min-h-[20px] mb-2">
                        {questionSet.tags && questionSet.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {questionSet.tags.slice(0, 2).map(tag => (
                              <span key={tag} className="bg-gray-100 text-gray-700 text-xs px-2 py-1 rounded truncate max-w-16 sm:max-w-none">
                                {tag}
                              </span>
                            ))}
                            {questionSet.tags.length > 2 && (
                              <span className="text-gray-500 text-xs bg-gray-50 px-2 py-1 rounded">
                                +{questionSet.tags.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Lock Warning Section */}
                      {questionSet.owner === user?.id && questionSet.isLocked && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-2 mb-2">
                          <div className="flex items-start gap-2">
                            <MdLock className="text-red-600 mt-0.5 flex-shrink-0" size={14} />
                            <div>
                              <p className="text-red-800 text-xs font-medium mb-1">
                                Bộ câu hỏi đã bị khóa bởi Admin
                              </p>
                              <p className="text-red-700 text-xs">
                                Không thể chỉnh sửa hoặc sử dụng. Liên hệ Admin để được hỗ trợ.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Spacer to push content to bottom */}
                      <div className="flex-1"></div>

                      {/* Created Date */}
                      <div className="text-xs text-gray-500 mb-2">
                        Tạo: {questionSet.createdAt ? questionSet.createdAt.toLocaleDateString('vi-VN') : 'Không rõ'}
                      </div>

                      {/* Action Section - Always at bottom */}
                      <div className="mt-auto pt-2 border-t border-gray-100">
                        <div className="flex flex-col gap-1.5">
                          {/* Main Buttons - Fixed height */}
                          <div className="flex gap-2 min-h-[36px]">
                            <button
                              onClick={async () => {
                                try {
                                  setLoadingDetails(prev => ({ ...prev, [questionSet.id]: true }))
                                  
                                  // Fetch full question set details with all questions and images
                                  const response = await fetch(`/api/question-set/${questionSet.id}`)
                                  if (response.ok) {
                                    const fullQuestionSetData = await response.json()
                                    
                                    // Navigate with full data loaded (images will be in the fetched data)
                                    window.location.href = `/new-test?importQuestionSet=${questionSet.id}`
                                  } else {
                                    console.error('Failed to load question set details')
                                    // Fallback to original behavior
                                    window.location.href = `/new-test?importQuestionSet=${questionSet.id}`
                                  }
                                } catch (error) {
                                  console.error('Error loading question set for import:', error)
                                  // Fallback to original behavior
                                  window.location.href = `/new-test?importQuestionSet=${questionSet.id}`
                                } finally {
                                  setLoadingDetails(prev => ({ ...prev, [questionSet.id]: false }))
                                }
                              }}
                              disabled={loadingDetails[questionSet.id] || questionSet.isLocked}
                              className={`flex-1 px-3 py-2 rounded text-xs sm:text-sm transition font-medium disabled:opacity-50 disabled:cursor-not-allowed text-center ${
                                questionSet.isLocked 
                                  ? 'bg-gray-400 text-white' 
                                  : 'bg-blue-600 text-white hover:bg-blue-700'
                              }`}
                              title={questionSet.isLocked ? "Bộ câu hỏi đã bị khóa" : "Chọn bộ câu hỏi này"}
                            >
                              {loadingDetails[questionSet.id] ? 'Đang tải...' : (questionSet.isLocked ? 'Đã khóa' : 'Chọn')}
                            </button>
                           
                            <button
                              onClick={async () => {
                                setLoadingDetails(prev => ({ ...prev, [questionSet.id]: true }))
                                try {
                                  // Fetch full question set details with all questions
                                  const response = await fetch(`/api/question-set/${questionSet.id}`)
                                  if (response.ok) {
                                    const fullQuestionSetData = await response.json()
                                    
                                    // Convert to our format with full question processing
                                    const fullQuestionSet: QuestionSet = {
                                      ...questionSet,
                                      questions: fullQuestionSetData.questions?.map((q: any) => {
                                        const answers = [q.answer1, q.answer2, q.answer3, q.answer4].filter(Boolean)
                                        return {
                                          id: q._id,
                                          question: q.questionText,
                                          answer: answers,
                                          correctAnswer: q.correctAnswer || '',
                                          image: q.image || '',
                                          level: q.level === 'remember' ? 'understand' : q.level === 'apply' ? 'apply' : 'analyze'
                                        }
                                      }) || []
                                    }
                                    
                                    setSelectedQuestionSet(fullQuestionSet)
                                    setShowDetailsModal(true)
                                  } else {
                                    setModal({
                                      isOpen: true,
                                      type: 'error',
                                      title: 'Lỗi tải dữ liệu',
                                      message: 'Không thể tải chi tiết bộ câu hỏi'
                                    })
                                  }
                                } catch (error) {
                                  console.error('Error fetching question set details:', error)
                                  setModal({
                                    isOpen: true,
                                    type: 'error',
                                    title: 'Lỗi',
                                    message: 'Có lỗi xảy ra khi tải chi tiết bộ câu hỏi'
                                  })
                                } finally {
                                  setLoadingDetails(prev => ({ ...prev, [questionSet.id]: false }))
                                }
                              }}
                              disabled={loadingDetails[questionSet.id]}
                              className="flex-1 bg-green-600 text-white px-3 py-2 rounded text-xs sm:text-sm hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed text-center"
                              title="Xem chi tiết bộ câu hỏi"
                            >
                              {loadingDetails[questionSet.id] ? 'Đang tải...' : 'Chi tiết'}
                            </button>
                          </div>

                          {/* Owner Actions - Always reserve space */}
                          <div className="flex justify-center gap-2 min-h-[32px]">
                            {questionSet.owner === user?.id ? (
                              <>
                                <button
                                  onClick={() => handleTogglePublic(questionSet.id, questionSet.isPublic)}
                                  disabled={questionSet.isLocked}
                                  className={`p-2 rounded-md text-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center ${
                                    questionSet.isLocked 
                                      ? 'text-gray-400 bg-gray-100' 
                                      : questionSet.isPublic 
                                        ? 'text-green-600 bg-green-50 hover:bg-green-100' 
                                        : 'text-gray-600 bg-gray-50 hover:bg-gray-100'
                                  }`}
                                  title={questionSet.isLocked ? 'Không thể thay đổi vì đã bị khóa' : questionSet.isPublic ? 'Chuyển về riêng tư' : 'Chia sẻ công khai'}
                                >
                                  {questionSet.isPublic ? <MdPublic size={16} /> : <MdLock size={16} />}
                                </button>
                                <button
                                  onClick={() => handleDeleteQuestionSet(questionSet.id)}
                                  disabled={questionSet.isLocked}
                                  className={`p-2 rounded-md text-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center ${
                                    questionSet.isLocked ? 'text-gray-400 bg-gray-100' : 'text-red-600 bg-red-50 hover:bg-red-100'
                                  }`}
                                  title={questionSet.isLocked ? 'Không thể xóa vì đã bị khóa' : 'Xóa bộ câu hỏi'}
                                >
                                  <MdDelete size={16} />
                                </button>
                              </>
                            ) : (
                              // Empty space to maintain consistent layout
                              <div className="flex gap-2">
                                <div className="w-8 h-8"></div>
                                <div className="w-8 h-8"></div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Phân trang cho bộ câu hỏi */}
                {totalPages > 1 && (
                  <div className="flex flex-col items-center gap-4">
                    {/* Mobile pagination - Simple */}
                    <div className="sm:hidden flex items-center justify-between w-full">
                      <button
                        onClick={() => setCurrentQuestionSetPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentQuestionSetPage === 1}
                        className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ‹ Trước
                      </button>
                      
                      <span className="text-sm text-gray-600">
                        Trang {currentQuestionSetPage} / {totalPages}
                      </span>
                      
                      <button
                        onClick={() => setCurrentQuestionSetPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentQuestionSetPage === totalPages}
                        className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        Sau ›
                      </button>
                    </div>

                    {/* Desktop pagination - Full */}
                    <div className="hidden sm:flex items-center gap-2">
                      <button
                        onClick={() => setCurrentQuestionSetPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentQuestionSetPage === 1}
                        className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition"
                      >
                        ‹ Trước
                      </button>
                      
                      <div className="flex items-center gap-1">
                        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                          let page;
                          if (totalPages <= 5) {
                            page = i + 1;
                          } else if (currentQuestionSetPage <= 3) {
                            page = i + 1;
                          } else if (currentQuestionSetPage >= totalPages - 2) {
                            page = totalPages - 4 + i;
                          } else {
                            page = currentQuestionSetPage - 2 + i;
                          }
                          
                          return (
                            <button
                              key={page}
                              onClick={() => setCurrentQuestionSetPage(page)}
                              className={`px-3 py-2 text-sm rounded-lg transition ${
                                page === currentQuestionSetPage 
                                  ? 'bg-blue-600 text-white' 
                                  : 'border hover:bg-gray-50'
                              }`}
                            >
                              {page}
                            </button>
                          );
                        })}
                      </div>
                      
                      <button
                        onClick={() => setCurrentQuestionSetPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentQuestionSetPage === totalPages}
                        className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition"
                      >
                        Sau ›
                      </button>
                    </div>
                    
                    <div className="text-xs sm:text-sm text-gray-500 text-center">
                      Hiển thị {startIndex + 1} - {endIndex} trong tổng số {totalSets} bộ câu hỏi
                    </div>
                  </div>
                )}
              </>
            )
          })()}
        </>
      )}

      {filteredSets.length === 0 && !loading && (
        <div className="text-center py-12 text-gray-500">
          <MdSearch size={48} className="mx-auto mb-4 text-gray-300" />
          <p>Không tìm thấy bộ câu hỏi nào</p>
          {filterOwner === 'public' && (
            <p className="text-sm mt-2">Chưa có bộ câu hỏi công khai nào. Hãy tạo và chia sẻ bộ câu hỏi của bạn!</p>
          )}
        </div>
      )}


      {/* Modal tải lên bộ câu hỏi - Glass Morphism Effect */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          {/* Glass Morphism Background Effect - tạo hiệu ứng mờ trong suốt */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-blue-500/3 to-slate-500/5 backdrop-blur-md">
            {/* Animated floating elements với hiệu ứng glass */}
            <div className="absolute top-20 left-20 w-24 h-24 bg-white/10 rounded-full blur-xl animate-pulse"></div>
            <div className="absolute bottom-20 right-20 w-32 h-32 bg-blue-400/10 rounded-full blur-xl animate-pulse delay-1000"></div>
          </div>
          
          <div className="relative bg-white/80 backdrop-blur-xl rounded-2xl p-4 sm:p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-white/30">
            {/* Glass shine effect - hiệu ứng ánh sáng glass */}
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


      {/* Modal xem chi tiết bộ câu hỏi - Glass Morphism Effect */}
      {showDetailsModal && selectedQuestionSet && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4">
          {/* Glass Morphism Background Effect - tạo hiệu ứng mờ trong suốt */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-blue-500/3 to-slate-500/5 backdrop-blur-md">
            {/* Animated floating elements với hiệu ứng glass */}
            <div className="absolute top-10 left-10 w-32 h-32 bg-white/10 rounded-full blur-xl animate-pulse"></div>
            <div className="absolute top-32 right-20 w-24 h-24 bg-blue-400/10 rounded-full blur-xl animate-pulse delay-1000"></div>
            <div className="absolute bottom-20 left-32 w-40 h-40 bg-white/8 rounded-full blur-xl animate-pulse delay-2000"></div>
            <div className="absolute bottom-32 right-10 w-28 h-28 bg-blue-400/8 rounded-full blur-xl animate-pulse delay-500"></div>
          </div>
          
          {/* Main Modal with Glass Effect */}
          <div className="relative bg-white/80 backdrop-blur-xl rounded-2xl max-w-4xl w-full h-[95vh] sm:h-[90vh] overflow-hidden shadow-2xl border border-white/40 flex flex-col">
            {/* Glass shine effect - hiệu ứng ánh sáng glass */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-white/10 to-transparent rounded-2xl pointer-events-none"></div>
            <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"></div>
            <div className="absolute top-0 left-0 w-px h-full bg-gradient-to-b from-white/60 via-white/20 to-transparent"></div>
            
            {/* Blue header like in image 2 */}
            <div className="relative bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4 sm:p-6 flex-shrink-0 z-10">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold">{selectedQuestionSet.title}</h3>
                  <div className="flex items-center gap-4 mt-2 text-blue-100 text-sm">
                    <span className="flex items-center gap-1">
                      ⏱️ {selectedQuestionSet.questions.length} câu hỏi
                    </span>
                    <span className="flex items-center gap-1">
                      👥 {selectedQuestionSet.ownerName}
                    </span>
                    <span className="flex items-center gap-1">
                      📅 Tạo: {new Date().toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowDetailsModal(false)
                    setSelectedQuestionSet(null)
                    setCurrentPage(1)
                  }}
                  className="text-white hover:text-blue-200 text-xl w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-all duration-200"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Basic info section - only tags kept */}
            <div className="relative p-4 sm:p-6 flex-shrink-0 z-10">
              {selectedQuestionSet.tags && selectedQuestionSet.tags.length > 0 && (
                <div className="bg-white/60 backdrop-blur-sm rounded-xl p-4 mb-4 border border-white/40">
                  <div className="flex flex-wrap gap-2">
                    {selectedQuestionSet.tags.map(tag => (
                      <span key={tag} className="bg-blue-500/20 text-blue-800 text-xs px-3 py-2 rounded-full backdrop-blur-sm border border-blue-300/30 font-medium">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Questions list section */}
            <div className="relative flex-1 flex flex-col min-h-0 z-10">
              {/* Tab navigation */}
              <div className="px-4 sm:px-6 mb-4 flex-shrink-0">
                <div className="flex border-b border-gray-200">
                  <button
                    onClick={() => setActiveTab('overview')}
                    className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === 'overview'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    📋 Tổng quan
                  </button>
                  {/* Only show edit tab if user is the owner */}
                  {user && selectedQuestionSet.owner === user.id && (
                    <button
                      onClick={() => setActiveTab('edit')}
                      className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
                        activeTab === 'edit'
                          ? 'border-blue-500 text-blue-600'
                          : 'border-transparent text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      ✏️ Chỉnh sửa
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable content with proper height constraints */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-6 min-h-0">
                {activeTab === 'overview' ? (
                  // Overview tab - Questions list
                  (() => {
                    const totalQuestions = selectedQuestionSet.questions.length
                    const totalPages = Math.ceil(totalQuestions / questionsPerPage)
                    const startIndex = (currentPage - 1) * questionsPerPage
                    const endIndex = Math.min(startIndex + questionsPerPage, totalQuestions)
                    const currentQuestions = selectedQuestionSet.questions.slice(startIndex, endIndex)
                  
                  return (
                    <>
                      <div className="space-y-3">
                        {currentQuestions.map((question, index) => {
                          const questionNumber = startIndex + index + 1
                          return (
                            <div key={question.id} className="relative bg-white/70 backdrop-blur-sm border border-white/50 rounded-xl p-4 hover:bg-white/80 transition-all duration-200">
                              {/* Glass shine effect */}
                              <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-slate-50/10 to-blue-50/10 rounded-xl pointer-events-none"></div>
                              
                              {/* Question content */}
                              <div className="relative z-10">
                                <div className="flex items-start gap-3 mb-3">
                                  <span className="bg-blue-600 text-white text-sm font-medium px-3 py-1 rounded-full flex-shrink-0">
                                    {questionNumber}
                                  </span>
                                  <div className="flex-1">
                                    <h6 className="font-medium text-gray-800 text-sm sm:text-base mb-2">
                                      {question.question}
                                    </h6>
                                    {question.image && (
                                      <div className="mb-3 flex justify-center">
                                        <img 
                                          src={question.image} 
                                          alt={`Câu ${questionNumber}`}
                                          loading="lazy"
                                          decoding="async"
                                          fetchPriority="low"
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
                                
                                <div className="grid grid-cols-1 gap-2 ml-12">
                                  {question.answer.map((answer, ansIndex) => {
                                    const isCorrect = question.correctAnswer && 
                                      (typeof question.correctAnswer === 'string' 
                                        ? answer.trim() === question.correctAnswer.trim()
                                        : Array.isArray(question.correctAnswer) && question.correctAnswer.includes(answer.trim())
                                      )
                                    
                                    return (
                                      <div 
                                        key={ansIndex} 
                                        className={`p-3 rounded-lg text-sm border backdrop-blur-sm transition-all duration-200 ${
                                          isCorrect
                                            ? 'bg-green-50/90 text-green-800 border-green-200/80 shadow-sm' 
                                            : 'bg-white/50 text-gray-700 border-white/50 hover:bg-white/60'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center gap-2">
                                            <span className="break-words">{answer}</span>
                                          </div>
                                          {isCorrect && (
                                            <span className="text-green-600 font-bold">✓</span>
                                          )}
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                      {/* Pagination */}
                      {totalPages > 1 && (
                        <div className="flex flex-col items-center gap-4 mt-6">
                          {/* Mobile pagination */}
                          <div className="sm:hidden flex items-center justify-between w-full">
                            <button
                              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                              disabled={currentPage === 1}
                              className="px-3 py-2 text-sm bg-white/60 backdrop-blur-sm border border-white/50 rounded-lg disabled:opacity-50 hover:bg-white/70 transition"
                            >
                              ‹ Trước
                            </button>
                            <span className="text-sm text-gray-600 bg-white/40 px-3 py-2 rounded-lg backdrop-blur-sm">
                              {currentPage} / {totalPages}
                            </span>
                            <button
                              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                              disabled={currentPage === totalPages}
                              className="px-3 py-2 text-sm bg-white/60 backdrop-blur-sm border border-white/50 rounded-lg disabled:opacity-50 hover:bg-white/70 transition"
                            >
                              Sau ›
                            </button>
                          </div>

                          {/* Desktop pagination */}
                          <div className="hidden sm:flex items-center gap-2">
                            <button
                              onClick={() => setCurrentPage(1)}
                              disabled={currentPage === 1}
                              className="px-3 py-2 text-sm bg-white/60 backdrop-blur-sm border border-white/50 rounded-lg disabled:opacity-50 hover:bg-white/70 transition"
                            >
                              ‹‹ Đầu
                            </button>
                            <button
                              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                              disabled={currentPage === 1}
                              className="px-3 py-2 text-sm bg-white/60 backdrop-blur-sm border border-white/50 rounded-lg disabled:opacity-50 hover:bg-white/70 transition"
                            >
                              ‹ Trước
                            </button>
                            
                            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                              let page = i + 1;
                              if (totalPages > 5) {
                                if (currentPage <= 3) {
                                  page = i + 1;
                                } else if (currentPage >= totalPages - 2) {
                                  page = totalPages - 4 + i;
                                } else {
                                  page = currentPage - 2 + i;
                                }
                              }
                              
                              return (
                                <button
                                  key={page}
                                  onClick={() => setCurrentPage(page)}
                                  className={`px-3 py-2 text-sm rounded-lg transition backdrop-blur-sm border ${
                                    page === currentPage 
                                      ? 'bg-blue-600 text-white border-blue-500' 
                                      : 'bg-white/60 border-white/50 hover:bg-white/70'
                                  }`}
                                >
                                  {page}
                                </button>
                              );
                            })}
                            
                            <button
                              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                              disabled={currentPage === totalPages}
                              className="px-3 py-2 text-sm bg-white/60 backdrop-blur-sm border border-white/50 rounded-lg disabled:opacity-50 hover:bg-white/70 transition"
                            >
                              Sau ›
                            </button>
                            <button
                              onClick={() => setCurrentPage(totalPages)}
                              disabled={currentPage === totalPages}
                              className="px-3 py-2 text-sm bg-white/60 backdrop-blur-sm border border-white/50 rounded-lg disabled:opacity-50 hover:bg-white/70 transition"
                            >
                              Cuối ››
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )
                })() ) : (
                  // Edit tab - Question set metadata editing
                  <div className="space-y-6">
                    {/* Basic info edit form */}
                    <div className="bg-white/70 backdrop-blur-sm border border-white/50 rounded-xl p-6">
                      <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                        <MdEdit className="mr-2" />
                        Chỉnh sửa thông tin bộ câu hỏi
                      </h3>
                      
                      <div className="space-y-4">
                        {/* Title */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Tiêu đề
                          </label>
                          <input
                            type="text"
                            value={editForm.title || selectedQuestionSet.title}
                            onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/90 text-gray-900"
                            placeholder="Nhập tiêu đề bộ câu hỏi"
                          />
                        </div>
                        
                        {/* Description */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Mô tả
                          </label>
                          <textarea
                            value={editForm.description || selectedQuestionSet.description}
                            onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                            rows={3}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/90 text-gray-900"
                            placeholder="Nhập mô tả chi tiết"
                          />
                        </div>
                        
                        {/* Subject */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Môn học
                          </label>
                          <input
                            type="text"
                            value={editForm.subject || selectedQuestionSet.subject}
                            onChange={(e) => setEditForm(prev => ({ ...prev, subject: e.target.value }))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/90 text-gray-900"
                            placeholder="Nhập tên môn học"
                          />
                        </div>
                        
                        {/* Tags */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Tags (cách nhau bằng dấu phẩy)
                          </label>
                          <input
                            type="text"
                            value={editForm.tags || (selectedQuestionSet.tags ? selectedQuestionSet.tags.join(', ') : '')}
                            onChange={(e) => setEditForm(prev => ({ ...prev, tags: e.target.value }))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/90 text-gray-900"
                            placeholder="Nhập các tag cách nhau bằng dấu phẩy"
                          />
                        </div>
                        
                        {/* Public/Private */}
                        <div>
                          <label className="flex items-center space-x-2">
                            <input
                              type="checkbox"
                              checked={editForm.isPublic !== undefined ? editForm.isPublic : selectedQuestionSet.isPublic}
                              onChange={(e) => setEditForm(prev => ({ ...prev, isPublic: e.target.checked }))}
                              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                            />
                            <span className="text-sm font-medium text-gray-700">
                              Công khai (cho phép người khác xem và sử dụng)
                            </span>
                          </label>
                        </div>
                        
                        {/* Save button */}
                        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                          <button
                            onClick={() => {
                              setEditForm({
                                title: '',
                                description: '',
                                subject: '',
                                tags: '',
                                isPublic: false
                              })
                            }}
                            className="px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                          >
                            Hủy bỏ
                          </button>
                          <button
                            onClick={async () => {
                              setIsSaving(true)
                              try {
                                const updatedData = {
                                  title: editForm.title || selectedQuestionSet.title,
                                  description: editForm.description || selectedQuestionSet.description,
                                  subject: editForm.subject || selectedQuestionSet.subject,
                                  tags: editForm.tags ? editForm.tags.split(',').map(tag => tag.trim()) : selectedQuestionSet.tags,
                                  isPublic: editForm.isPublic !== undefined ? editForm.isPublic : selectedQuestionSet.isPublic,
                                  teacherId: user?.id
                                }
                                
                                const response = await fetch(`/api/question-set/${selectedQuestionSet.id}`, {
                                  method: 'PUT',
                                  headers: {
                                    'Content-Type': 'application/json',
                                  },
                                  body: JSON.stringify(updatedData),
                                })
                                
                                if (response.ok) {
                                  // Update local state
                                  setSelectedQuestionSet(prev => prev ? { ...prev, ...updatedData } : null)
                                  // Refresh question sets list
                                  fetchQuestionSets()
                                  setModal({
                                    isOpen: true,
                                    type: 'success',
                                    title: 'Thành công',
                                    message: 'Cập nhật thành công!'
                                  })
                                } else {
                                  setModal({
                                    isOpen: true,
                                    type: 'error',
                                    title: 'Lỗi cập nhật',
                                    message: 'Có lỗi xảy ra khi cập nhật'
                                  })
                                }
                              } catch (error) {
                                console.error('Error updating question set:', error)
                                setModal({
                                  isOpen: true,
                                  type: 'error',
                                  title: 'Lỗi',
                                  message: 'Có lỗi xảy ra khi cập nhật'
                                })
                              } finally {
                                setIsSaving(false)
                              }
                            }}
                            disabled={isSaving}
                            className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
                          >
                            <MdSave className="w-4 h-4" />
                            {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Individual Questions Editing */}
                    <div className="bg-white/70 backdrop-blur-sm border border-white/50 rounded-xl p-6">
                      <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                        <MdEdit className="mr-2" />
                        Chỉnh sửa từng câu hỏi
                      </h3>
                      
                      <div className="space-y-4">
                        {selectedQuestionSet.questions.map((question, questionIndex) => {
                          const questionId = question.id || `question-${questionIndex}`
                          const isEditing = editingQuestions[questionId]
                          const isSavingQuestion = savingQuestions[questionId]
                          
                          return (
                            <div key={questionId} className="border border-gray-200 rounded-lg p-4">
                              <div className="flex items-center justify-between mb-3">
                                <h4 className="font-medium text-gray-800">
                                  Câu {questionIndex + 1}
                                </h4>
                                <button
                                  onClick={() => {
                                    if (isEditing) {
                                      // Cancel editing
                                      setEditingQuestions(prev => {
                                        const newState = { ...prev }
                                        delete newState[questionId]
                                        return newState
                                      })
                                    } else {
                                      // Start editing
                                      setEditingQuestions(prev => ({
                                        ...prev,
                                        [questionId]: {
                                          question: question.question,
                                          answers: [...question.answer],
                                          correctAnswer: question.correctAnswer,
                                          image: question.image || ''
                                        }
                                      }))
                                    }
                                  }}
                                  className={`px-3 py-1 rounded text-sm transition-colors ${
                                    isEditing 
                                      ? 'bg-gray-500 text-white hover:bg-gray-600' 
                                      : 'bg-blue-500 text-white hover:bg-blue-600'
                                  }`}
                                >
                                  {isEditing ? 'Hủy' : 'Chỉnh sửa'}
                                </button>
                              </div>
                              
                              {isEditing ? (
                                // Edit mode
                                <div className="space-y-3">
                                  {/* Question text */}
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                      Nội dung câu hỏi
                                    </label>
                                    <textarea
                                      value={isEditing.question}
                                      onChange={(e) => setEditingQuestions(prev => ({
                                        ...prev,
                                        [questionId]: {
                                          ...prev[questionId],
                                          question: e.target.value
                                        }
                                      }))}
                                      rows={2}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/90 text-gray-900"
                                    />
                                  </div>

                                  {/* Image Upload */}
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                      Hình ảnh câu hỏi
                                    </label>
                                    <div className="space-y-2">
                                      <div className="relative">
                                        <input
                                          type="file"
                                          accept="image/*"
                                          onChange={(e) => handleImageUpload(e, questionId)}
                                          className="hidden"
                                          id={`image-upload-${questionId}`}
                                          disabled={uploadingImages[questionId]}
                                        />
                                        <label
                                          htmlFor={`image-upload-${questionId}`}
                                          className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/90 text-gray-900 cursor-pointer flex items-center justify-center text-sm ${
                                            uploadingImages[questionId] ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-50'
                                          }`}
                                        >
                                          {uploadingImages[questionId] ? 'Đang tải...' : 'Chọn ảnh để tải lên'}
                                        </label>
                                      </div>
                                      {uploadingImages[questionId] && (
                                        <div className="text-sm text-blue-600">
                                          Đang tải ảnh lên...
                                        </div>
                                      )}
                                      {imageUploadSuccess[questionId] && (
                                        <div className="text-sm text-green-600">
                                          ✓ Upload ảnh thành công!
                                        </div>
                                      )}
                                      {(isEditing.image || question.image) && (
                                        <div className="mt-2">
                                          <img 
                                            src={isEditing.image || question.image} 
                                            alt="Question image"
                                            loading="lazy"
                                            decoding="async"
                                            fetchPriority="low"
                                            className="max-w-xs h-auto border border-gray-300 rounded-lg"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingQuestions(prev => ({
                                                ...prev,
                                                [questionId]: {
                                                  ...prev[questionId],
                                                  image: ''
                                                }
                                              }));
                                            }}
                                            className="mt-1 text-sm text-red-600 hover:text-red-800"
                                          >
                                            Xóa ảnh
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  
                                  {/* Answers */}
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                      Các đáp án
                                    </label>
                                    <div className="space-y-2">
                                      {isEditing.answers.map((answer: string, answerIndex: number) => (
                                        <div key={answerIndex} className="flex items-center gap-2">
                                          <input
                                            type="text"
                                            value={answer}
                                            onChange={(e) => setEditingQuestions(prev => ({
                                              ...prev,
                                              [questionId]: {
                                                ...prev[questionId],
                                                answers: prev[questionId].answers.map((a: string, i: number) => 
                                                  i === answerIndex ? e.target.value : a
                                                )
                                              }
                                            }))}
                                            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/90 text-gray-900"
                                          />
                                          <input
                                            type="radio"
                                            name={`correct-${questionId}`}
                                            checked={isEditing.correctAnswer === answer}
                                            onChange={() => setEditingQuestions(prev => ({
                                              ...prev,
                                              [questionId]: {
                                                ...prev[questionId],
                                                correctAnswer: answer
                                              }
                                            }))}
                                            className="w-4 h-4 text-green-600"
                                            title="Đáp án đúng"
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                  
                                  {/* Save button */}
                                  <div className="flex justify-end">
                                    <button
                                      onClick={async () => {
                                        setSavingQuestions(prev => ({ ...prev, [questionId]: true }))
                                        try {
                                          const updatedQuestion = {
                                            questionId: questionId,
                                            questionText: isEditing.question,
                                            answer1: isEditing.answers[0] || '',
                                            answer2: isEditing.answers[1] || '',
                                            answer3: isEditing.answers[2] || '',
                                            answer4: isEditing.answers[3] || '',
                                            correctAnswer: isEditing.correctAnswer,
                                            image: isEditing.image || '',
                                            teacherId: user?.id
                                          }
                                          
                                          const response = await fetch(`/api/question-set/${selectedQuestionSet.id}/question`, {
                                            method: 'PUT',
                                            headers: {
                                              'Content-Type': 'application/json',
                                            },
                                            body: JSON.stringify(updatedQuestion),
                                          })
                                          
                                          if (response.ok) {
                                            // Update local state
                                            setSelectedQuestionSet(prev => {
                                              if (!prev) return null
                                              return {
                                                ...prev,
                                                questions: prev.questions.map(q => 
                                                  (q.id || `question-${prev.questions.indexOf(q)}`) === questionId 
                                                    ? {
                                                        ...q,
                                                        question: isEditing.question,
                                                        answer: isEditing.answers,
                                                        correctAnswer: isEditing.correctAnswer,
                                                        image: isEditing.image || ''
                                                      }
                                                    : q
                                                )
                                              }
                                            })
                                            
                                            // Exit edit mode
                                            setEditingQuestions(prev => {
                                              const newState = { ...prev }
                                              delete newState[questionId]
                                              return newState
                                            })
                                            
                                            // Refresh question sets list and update selectedQuestionSet
                                            await fetchQuestionSets()
                                            
                                            // Refetch the updated question set details to refresh modal
                                            if (selectedQuestionSet?.id) {
                                              try {
                                                const response = await fetch(`/api/question-set/${selectedQuestionSet.id}`)
                                                if (response.ok) {
                                                  const updatedQuestionSetData = await response.json()
                                                  
                                                  // Convert API data format to match our component
                                                  const convertedQuestionSet: QuestionSet = {
                                                    id: updatedQuestionSetData._id,
                                                    title: updatedQuestionSetData.title,
                                                    description: updatedQuestionSetData.description,
                                                    subject: updatedQuestionSetData.subject,
                                                    questions: updatedQuestionSetData.questions.map((q: any, index: number) => ({
                                                      id: q._id || `question-${index}`,
                                                      question: q.questionText,
                                                      answer: [q.answer1, q.answer2, q.answer3, q.answer4].filter(Boolean),
                                                      correctAnswer: q.correctAnswer,
                                                      image: q.image || ''
                                                    })),
                                                    tags: updatedQuestionSetData.tags || [],
                                                    isPublic: updatedQuestionSetData.isPublic,
                                                    owner: updatedQuestionSetData.teacherId,
                                                    ownerName: updatedQuestionSetData.teacherName || 'Unknown',
                                                    isEdit: selectedQuestionSet.isEdit,
                                                    createdAt: new Date(updatedQuestionSetData.createdAt || Date.now()),
                                                    updatedAt: new Date(updatedQuestionSetData.updatedAt || Date.now())
                                                  }
                                                  
                                                  setSelectedQuestionSet(convertedQuestionSet)
                                                }
                                              } catch (error) {
                                                console.error('Error refetching question set:', error)
                                              }
                                            }
                                            
                                            setModal({
                                              isOpen: true,
                                              type: 'success',
                                              title: 'Thành công',
                                              message: 'Cập nhật câu hỏi thành công!'
                                            })
                                          } else {
                                            setModal({
                                              isOpen: true,
                                              type: 'error',
                                              title: 'Lỗi cập nhật',
                                              message: 'Có lỗi xảy ra khi cập nhật câu hỏi'
                                            })
                                          }
                                        } catch (error) {
                                          console.error('Error updating question:', error)
                                          setModal({
                                            isOpen: true,
                                            type: 'error',
                                            title: 'Lỗi',
                                            message: 'Có lỗi xảy ra khi cập nhật câu hỏi'
                                          })
                                        } finally {
                                          setSavingQuestions(prev => ({ ...prev, [questionId]: false }))
                                        }
                                      }}
                                      disabled={isSavingQuestion}
                                      className="px-4 py-2 bg-green-600 text-white hover:bg-green-700 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
                                    >
                                      <MdSave className="w-4 h-4" />
                                      {isSavingQuestion ? 'Đang lưu...' : 'Lưu câu hỏi'}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                // View mode
                                <div>
                                  <div className="font-medium text-gray-800 mb-3">
                                    {question.question}
                                  </div>
                                  {question.image && typeof question.image === 'string' && question.image.trim() && (
                                    <div className="mb-3">
                                      <img 
                                        src={question.image} 
                                        alt="Question image"
                                        loading="lazy"
                                        decoding="async"
                                        fetchPriority="low"
                                        className="max-w-xs h-auto border border-gray-300 rounded-lg"
                                        onError={(e) => {
                                          e.currentTarget.style.display = 'none'
                                        }}
                                      />
                                    </div>
                                  )}
                                  <div className="grid grid-cols-1 gap-2">
                                    {question.answer.map((answer, ansIndex) => {
                                      const isCorrect = question.correctAnswer && 
                                        (typeof question.correctAnswer === 'string' 
                                          ? answer.trim() === question.correctAnswer.trim()
                                          : Array.isArray(question.correctAnswer) && question.correctAnswer.includes(answer.trim())
                                        )
                                      
                                      return (
                                        <div 
                                          key={ansIndex} 
                                          className={`p-2 rounded text-sm ${
                                            isCorrect
                                              ? 'bg-green-50 text-green-800 border border-green-200' 
                                              : 'bg-gray-50 text-gray-700 border border-gray-200'
                                          }`}
                                        >
                                          <span className="ml-2">{answer}</span>
                                          {isCorrect && (
                                            <span className="ml-2 text-green-600 font-bold">✓</span>
                                          )}
                                        </div>
                                      )
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom action buttons */}
            <div className="relative flex flex-col sm:flex-row justify-end gap-3 p-4 sm:p-6 border-t border-white/40 flex-shrink-0 z-10 bg-white/40 backdrop-blur-sm">
              <button
                onClick={() => {
                  setShowDetailsModal(false)
                  setSelectedQuestionSet(null)
                  setCurrentPage(1)
                  setActiveTab('overview')
                  setEditForm({
                    title: '',
                    description: '',
                    subject: '',
                    tags: '',
                    isPublic: false
                  })
                }}
                className="px-6 py-2 text-gray-700 bg-white/60 backdrop-blur-sm border border-white/50 rounded-xl hover:bg-white/70 transition-all duration-200"
              >
                Đóng
              </button>
              <button
                onClick={() => {
                  console.log('Selected question set:', selectedQuestionSet)
                  window.location.href = `/new-test?importQuestionSet=${selectedQuestionSet.id}`
                }}
                className="px-6 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium shadow-lg"
              >
                Chọn bộ câu hỏi này
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FileUploadModal - New modal for uploading files with classification */}
      <FileUploadModal
        isOpen={showFileUploadModal}
        onClose={() => setShowFileUploadModal(false)}
        onQuestionsUploaded={handleQuestionsUploaded}
      />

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
