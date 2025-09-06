'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { MdClose, MdPerson, MdEmail, MdBadge, MdDateRange, MdSchool, MdInfo, MdQuiz, MdAssignment, MdSearch, MdFilterList, MdPublic, MdLock, MdLockOpen, MdTimer, MdPeople, MdVisibility, MdVisibilityOff, MdWarning, MdCheckCircle, MdCancel, MdSchedule, MdEdit } from 'react-icons/md'

interface QuestionSet {
  id: string
  title: string
  description?: string
  subject: string
  tags?: string[]
  questionCount: number
  isPublic: boolean
  isLocked: boolean
  createdAt: string
  ownerName: string
  // Questions will be loaded lazily when viewing details
  questions?: any[]
  hasDetails?: boolean // Flag to track if details are loaded
}

interface Test {
  id: string
  title: string
  description?: string
  duration: number
  totalQuestions: number
  passingScore?: number
  allowReview: boolean
  showResults: boolean
  isPublic: boolean
  maxAttempts?: number
  startDate?: Date
  endDate?: Date
  password?: string
  createdAt: string
  updatedAt?: string
  isHidden?: boolean
}

interface User {
  _id: string
  username: string
  email: string
  fullName: string
  role: 'teacher' | 'student' | 'admin'
  createdAt: string
  updatedAt?: string
  isActive: boolean
  hadIsActiveField?: boolean // Flag để biết user có thuộc tính isActive ban đầu không
}

interface Props {
  user: User | null
  isOpen: boolean
  onClose: () => void
}

export default function UserDetailModal({ user, isOpen, onClose }: Props) {
  const { user: currentUser } = useAuth() // User hiện tại đang đăng nhập
  const [activeTab, setActiveTab] = useState<'info' | 'question-sets' | 'tests'>('info')
  
  // Question sets state
  const [questionSets, setQuestionSets] = useState<QuestionSet[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterSubject, setFilterSubject] = useState('')
  const [filterPublic, setFilterPublic] = useState('')
  const [filterLocked, setFilterLocked] = useState('')
  const [loadingQuestionSets, setLoadingQuestionSets] = useState(false)
  
  // Tests state
  const [tests, setTests] = useState<Test[]>([])
  const [testsSearchTerm, setTestsSearchTerm] = useState('')
  const [testsFilterStatus, setTestsFilterStatus] = useState('')
  const [loadingTests, setLoadingTests] = useState(false)
  
  // Question set detail modal state
  const [showQuestionSetModal, setShowQuestionSetModal] = useState(false)
  const [selectedQuestionSetDetail, setSelectedQuestionSetDetail] = useState<any>(null)
  const [loadingQuestionSetDetail, setLoadingQuestionSetDetail] = useState(false)
  const [currentQuestionPage, setCurrentQuestionPage] = useState(1)
  const [loadingDetailsState, setLoadingDetailsState] = useState<{[key: string]: boolean}>({})
  const questionsPerPage = 5

  // Test detail modal state
  const [showTestModal, setShowTestModal] = useState(false)
  const [selectedTestDetail, setSelectedTestDetail] = useState<any>(null)
  const [loadingTestDetail, setLoadingTestDetail] = useState(false)
  const [testModalActiveTab, setTestModalActiveTab] = useState<'info' | 'students' | 'violations'>('info')

  // Fetch question sets when user changes or tab is switched to question-sets
  useEffect(() => {
    if (user && user.role === 'teacher' && activeTab === 'question-sets') {
      fetchQuestionSets()
    }
  }, [user, activeTab])

  // Fetch tests when user changes or tab is switched to tests
  useEffect(() => {
    if (user && user.role === 'teacher' && activeTab === 'tests') {
      fetchTests()
    }
  }, [user, activeTab])

  const fetchQuestionSets = async () => {
    if (!user || user.role !== 'teacher') return
    
    try {
      setLoadingQuestionSets(true)
      const params = new URLSearchParams()
      params.set('teacherId', user._id) // Use user._id as teacherId
      params.set('metadata', 'true') // NEW: Request only metadata for performance
      
      // Nếu người đang xem là admin, thêm flag isAdmin để có thể xem tất cả
      if (currentUser && currentUser.role === 'admin') {
        params.set('isAdmin', 'true')
      }
      
      const response = await fetch(`/api/question-set?${params}`)
      if (!response.ok) {
        throw new Error('Lỗi khi tải dữ liệu bộ câu hỏi')
      }
      
      const data = await response.json()
      
      // Convert API data to our interface format - only metadata
      const convertedData: QuestionSet[] = data.map((set: any) => ({
        id: set._id,
        title: set.title,
        description: set.description || '',
        subject: set.subject,
        tags: set.tags || [],
        questionCount: set.totalQuestions || set.questions?.length || 0,
        isPublic: set.isPublic,
        isLocked: set.isLocked || false,
        createdAt: formatDateTime(set.createdAt),
        ownerName: set.teacherName || user.fullName,
        // Questions will be loaded lazily when viewing details
        questions: [],
        hasDetails: false
      }))
      
      setQuestionSets(convertedData)
    } catch (error) {
      console.error('Error fetching question sets:', error)
      alert('Không thể tải danh sách bộ câu hỏi')
    } finally {
      setLoadingQuestionSets(false)
    }
  }

  const fetchTests = async () => {
    if (!user || user.role !== 'teacher') return
    
    try {
      setLoadingTests(true)
      const params = new URLSearchParams()
      params.set('teacherId', user._id) // Use user._id as teacherId
      params.set('includeHidden', 'true') // Include hidden tests
      
      const response = await fetch(`/api/teacher/tests?${params}`)
      if (!response.ok) {
        throw new Error('Lỗi khi tải dữ liệu bài kiểm tra')
      }
      
      const data = await response.json()
      
      // Convert API data to our interface format
      const convertedData: Test[] = data.map((test: any) => ({
        id: test.id,
        title: test.title,
        description: test.description || '',
        duration: test.duration,
        totalQuestions: test.totalQuestions,
        passingScore: test.passingScore,
        allowReview: test.allowReview,
        showResults: test.showResults,
        isPublic: test.isPublic,
        maxAttempts: test.maxAttempts,
        startDate: test.startDate ? new Date(test.startDate) : undefined,
        endDate: test.endDate ? new Date(test.endDate) : undefined,
        password: test.password,
        createdAt: formatDateTime(test.createdAt),
        updatedAt: test.updatedAt ? formatDateTime(test.updatedAt) : undefined,
        isHidden: test.isHidden || false
      }))
      
      setTests(convertedData)
    } catch (error) {
      console.error('Error fetching tests:', error)
      alert('Không thể tải danh sách bài kiểm tra')
    } finally {
      setLoadingTests(false)
    }
  }

  // *** NEW: Lazy load question set details ***
  const handleViewQuestionSetDetails = async (questionSet: QuestionSet) => {
    // Check if details are already loaded
    if (questionSet.hasDetails && questionSet.questions && questionSet.questions.length > 0) {
      setSelectedQuestionSetDetail(questionSet)
      setShowQuestionSetModal(true)
      setCurrentQuestionPage(1)
      return
    }

    try {
      setLoadingDetailsState(prev => ({ ...prev, [questionSet.id]: true }))
      
      const response = await fetch(`/api/question-set/${questionSet.id}`)
      if (!response.ok) {
        throw new Error('Lỗi khi tải chi tiết bộ câu hỏi')
      }
      
      const fullData = await response.json()
      console.log('Full question set data:', fullData) // Debug log
      
      // Create detailed question set with full questions data
      const detailedQuestionSet = {
        ...questionSet,
        questions: fullData.questions?.map((q: any) => {
          // Handle different question formats
          let answers = []
          if (q.answer1 || q.answer2 || q.answer3 || q.answer4) {
            // Format 1: answer1, answer2, answer3, answer4
            answers = [q.answer1, q.answer2, q.answer3, q.answer4].filter(Boolean)
          } else if (q.answers && Array.isArray(q.answers)) {
            // Format 2: answers array
            answers = q.answers
          } else if (q.answer && Array.isArray(q.answer)) {
            // Format 3: answer array
            answers = q.answer
          }
          
          return {
            id: q._id,
            question: q.questionText || q.question,
            answer: answers,
            correctAnswer: q.correctAnswer || '',
            image: q.image || '',
            level: q.level || 'understand'
          }
        }) || [],
        hasDetails: true
      }
      
      console.log('Processed question set:', detailedQuestionSet) // Debug log
      
      // Update the question set in the list with detailed data
      setQuestionSets(prev => prev.map(qs => 
        qs.id === questionSet.id ? detailedQuestionSet : qs
      ))
      
      setSelectedQuestionSetDetail(detailedQuestionSet)
      setShowQuestionSetModal(true)
      setCurrentQuestionPage(1)
      
    } catch (error) {
      console.error('Error fetching question set details:', error)
      const errorMessage = error instanceof Error ? error.message : 'Lỗi không xác định'
      alert('Không thể tải chi tiết bộ câu hỏi: ' + errorMessage)
    } finally {
      setLoadingDetailsState(prev => ({ ...prev, [questionSet.id]: false }))
    }
  }

  const fetchQuestionSetDetail = async (questionSetId: string) => {
    try {
      setLoadingQuestionSetDetail(true)
      const response = await fetch(`/api/question-set/${questionSetId}`)
      if (!response.ok) {
        throw new Error('Lỗi khi tải chi tiết bộ câu hỏi')
      }
      
      const data = await response.json()
      setSelectedQuestionSetDetail(data)
      setCurrentQuestionPage(1) // Reset to first page
    } catch (error) {
      console.error('Error fetching question set detail:', error)
      alert('Không thể tải chi tiết bộ câu hỏi')
    } finally {
      setLoadingQuestionSetDetail(false)
    }
  }

  const fetchTestDetail = async (testId: string) => {
    try {
      setLoadingTestDetail(true)
      const response = await fetch(`/api/teacher/tests/${testId}`)
      if (!response.ok) {
        throw new Error('Lỗi khi tải chi tiết bài kiểm tra')
      }
      
      const data = await response.json()
      setSelectedTestDetail(data)
      setTestModalActiveTab('info') // Reset to first tab
    } catch (error) {
      console.error('Error fetching test detail:', error)
      alert('Không thể tải chi tiết bài kiểm tra')
    } finally {
      setLoadingTestDetail(false)
    }
  }

  // Toggle lock/unlock function (Admin only)
  const handleToggleLock = async (questionSetId: string, currentIsLocked: boolean) => {
    if (!currentUser || currentUser.role !== 'admin') return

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
      setQuestionSets(prev => prev.map(qs => 
        qs.id === questionSetId ? { ...qs, isLocked: !currentIsLocked } : qs
      ))
      
      // Update selected detail if it's the same question set
      if (selectedQuestionSetDetail && selectedQuestionSetDetail._id === questionSetId) {
        setSelectedQuestionSetDetail((prev: any) => ({ ...prev, isLocked: !currentIsLocked }))
      }
      
      alert(`Đã ${!currentIsLocked ? 'khóa' : 'mở khóa'} bộ câu hỏi!`)
    } catch (error: any) {
      console.error('Error toggling lock status:', error)
      alert(error.message || 'Không thể cập nhật trạng thái khóa')
    }
  }
  
  // *** FIX: Không early return để tránh hook order issues ***
  // if (!isOpen || !user) return null

  const getRoleDisplay = (role: string) => {
    switch (role) {
      case 'teacher': return 'Giáo viên'
      case 'student': return 'Học sinh'
      case 'admin': return 'Quản trị viên'
      default: return role
    }
  }

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'teacher': return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'student': return 'bg-green-100 text-green-800 border-green-200'
      case 'admin': return 'bg-red-100 text-red-800 border-red-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatDateTime = (dateString: string | Date) => {
    const date = typeof dateString === 'string' ? new Date(dateString) : dateString
    return date.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // Helper function để đảm bảo isActive được xử lý đúng
  const getUserStatus = (user: User) => {
    // Nếu isActive là true thì kích hoạt, ngược lại (false hoặc undefined) thì tạm khóa
    return user.isActive === true
  }

  // *** FIX: Conditional rendering để tránh hook order issues ***
  if (!isOpen || !user) {
    return null
  }

  return (
    <>
      <div className="fixed inset-0 backdrop-blur-md bg-black/20 flex items-center justify-center z-50 p-4">
        <div className="bg-white/95 backdrop-blur-sm border border-white/20 rounded-2xl shadow-xl w-[1200px] h-[750px] overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold">Chi tiết tài khoản</h2>
                <p className="text-blue-100 mt-1">{user.fullName}</p>
              </div>
              <button
                onClick={onClose}
                className="text-white hover:text-gray-200 p-2 rounded-full hover:bg-black hover:bg-opacity-20 transition"
              >
                <MdClose size={24} />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="border-b border-gray-200">
            <nav className="flex">
              <button
                onClick={() => setActiveTab('info')}
                className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                  activeTab === 'info'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <MdInfo />
                  Thông tin tài khoản
                </div>
              </button>
              
              {user.role === 'teacher' && (
                <>
                  <button
                    onClick={() => setActiveTab('question-sets')}
                    className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                      activeTab === 'question-sets'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <MdQuiz />
                      Bộ câu hỏi
                    </div>
                  </button>
                  <button
                    onClick={() => setActiveTab('tests')}
                    className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                      activeTab === 'tests'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <MdAssignment />
                      Bài kiểm tra
                    </div>
                  </button>
                </>
              )}
            </nav>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto h-[550px]">
            {renderTabContent()}
          </div>
        </div>
      </div>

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
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {/* Toggle lock/unlock button - Admin only */}
                  {currentUser?.role === 'admin' && (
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
              {loadingQuestionSetDetail ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                </div>
              ) : (
                <>
                  {/* Question Set Info */}
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="font-medium text-gray-600">Môn học:</span>
                        <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                          {selectedQuestionSetDetail.subject}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-gray-600">Trạng thái:</span>
                        <span className={`ml-2 px-2 py-1 rounded text-xs ${
                          selectedQuestionSetDetail.isPublic 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {selectedQuestionSetDetail.isPublic ? 'Công khai' : 'Riêng tư'}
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
                                // Use the processed answer array from our conversion
                                const answers = question.answer || []
                                
                                return (
                                  <div key={question.id || question._id || index} className="bg-white border border-gray-200 rounded-lg p-6">
                                    {/* Question Header */}
                                    <div className="flex items-start gap-3 mb-4">
                                      <span className="bg-blue-600 text-white text-sm font-medium px-3 py-1 rounded-full flex-shrink-0">
                                        {questionNumber}
                                      </span>
                                      <div className="flex-1">
                                        <p className="text-gray-800 font-medium">{question.question || question.questionText}</p>
                                      </div>
                                    </div>
                                    
                                    {/* Image - Centered */}
                                    {question.image && (
                                      <div className="flex justify-center mb-4">
                                        <img 
                                          src={question.image} 
                                          alt="Question" 
                                          className="max-w-md max-h-64 rounded-lg border shadow-sm"
                                        />
                                      </div>
                                    )}
                                    
                                    {/* Answers */}
                                    <div className="grid grid-cols-1 gap-2 ml-12">
                                      {answers.length > 0 ? answers.map((answer: string, ansIndex: number) => {
                                        const isCorrect = answer === question.correctAnswer
                                        return (
                                          <div 
                                            key={ansIndex} 
                                            className={`p-3 rounded-lg text-sm border ${
                                              isCorrect
                                                ? 'bg-green-50 text-green-800 border-green-200' 
                                                : 'bg-gray-50 text-gray-700 border-gray-200'
                                            }`}
                                          >
                                            <div className="flex items-center justify-between">
                                              <span>{answer}</span>
                                              {isCorrect && (
                                                <span className="text-green-600 font-bold">✓ Đáp án đúng</span>
                                              )}
                                            </div>
                                          </div>
                                        )
                                      }) : (
                                        <div className="p-3 bg-yellow-50 text-yellow-800 border border-yellow-200 rounded-lg text-sm">
                                          Câu hỏi này chưa có đáp án
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>

                            {/* Pagination */}
                            {totalPages > 1 && (
                              <div className="flex justify-center items-center gap-2 mt-6">
                                <button
                                  onClick={() => setCurrentQuestionPage(1)}
                                  disabled={currentQuestionPage === 1}
                                  className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50"
                                >
                                  ‹‹ Đầu
                                </button>
                                <button
                                  onClick={() => setCurrentQuestionPage(prev => Math.max(prev - 1, 1))}
                                  disabled={currentQuestionPage === 1}
                                  className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50"
                                >
                                  ‹ Trước
                                </button>
                                
                                <div className="flex items-center gap-1">
                                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                                    let page = i + 1;
                                    if (totalPages > 5) {
                                      if (currentQuestionPage <= 3) {
                                        page = i + 1;
                                      } else if (currentQuestionPage >= totalPages - 2) {
                                        page = totalPages - 4 + i;
                                      } else {
                                        page = currentQuestionPage - 2 + i;
                                      }
                                    }
                                    
                                    return (
                                      <button
                                        key={page}
                                        onClick={() => setCurrentQuestionPage(page)}
                                        className={`px-3 py-2 text-sm rounded-lg ${
                                          page === currentQuestionPage 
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
                                  onClick={() => setCurrentQuestionPage(prev => Math.min(prev + 1, totalPages))}
                                  disabled={currentQuestionPage === totalPages}
                                  className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50"
                                >
                                  Sau ›
                                </button>
                                <button
                                  onClick={() => setCurrentQuestionPage(totalPages)}
                                  disabled={currentQuestionPage === totalPages}
                                  className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50"
                                >
                                  Cuối ››
                                </button>
                              </div>
                            )}

                            <div className="text-center text-sm text-gray-500 mt-4">
                              Hiển thị {startIndex + 1} - {endIndex} của {totalQuestions} câu hỏi
                            </div>
                          </>
                        )
                      })()}
                    </>
                  ) : (
                    <div className="text-center py-12 text-gray-500">
                      <MdQuiz size={48} className="mx-auto mb-4 text-gray-300" />
                      <p>Bộ câu hỏi này chưa có câu hỏi nào</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Test Detail Modal */}
      {showTestModal && selectedTestDetail && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/20 flex items-center justify-center z-[60] p-4">
          <div className="bg-white/95 backdrop-blur-sm border border-white/20 rounded-2xl shadow-xl w-[1200px] h-[750px] overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold">{selectedTestDetail.test.title}</h2>
                  <p className="text-blue-100 mt-1">
                    {selectedTestDetail.test.totalQuestions} câu hỏi • {selectedTestDetail.test.duration} phút • Tạo: {new Date(selectedTestDetail.test.createdAt).toLocaleDateString('vi-VN')}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowTestModal(false)
                    setSelectedTestDetail(null)
                    setTestModalActiveTab('info')
                  }}
                  className="text-white hover:text-gray-200 p-2 rounded-full hover:bg-black hover:bg-opacity-20 transition"
                >
                  <MdClose size={24} />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-200">
              <nav className="flex">
                <button
                  onClick={() => setTestModalActiveTab('info')}
                  className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                    testModalActiveTab === 'info'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <MdInfo />
                    Thông tin bài kiểm tra
                  </div>
                </button>
                <button
                  onClick={() => setTestModalActiveTab('students')}
                  className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                    testModalActiveTab === 'students'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                  title="Danh sách học sinh đã làm bài (không bao gồm giáo viên ra đề)"
                >
                  Học sinh ({selectedTestDetail.stats.totalStudents})
                </button>
                <button
                  onClick={() => setTestModalActiveTab('violations')}
                  className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                    testModalActiveTab === 'violations'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <MdWarning />
                    Vi phạm ({selectedTestDetail.attempts.filter((attempt: any) => 
                      attempt.warningCount > 0 || (Array.isArray(attempt.violations) && attempt.violations.length > 0)
                    ).length})
                  </div>
                </button>
              </nav>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto h-[580px]">
              {loadingTestDetail ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                </div>
              ) : (
                <>
                  {testModalActiveTab === 'info' && (
                    <div className="space-y-6">
                      {/* Stats Cards */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-blue-50 p-4 rounded-lg">
                          <div className="flex items-center gap-3">
                            <MdPeople className="text-blue-600" size={24} />
                            <div>
                              <div className="text-2xl font-bold text-blue-600">{selectedTestDetail.stats.totalStudents}</div>
                              <div className="text-sm text-gray-600">Học sinh làm bài</div>
                              <div className="text-xs text-gray-500">(Không bao gồm giáo viên)</div>
                            </div>
                          </div>
                        </div>
                        
                        <div className="bg-green-50 p-4 rounded-lg">
                          <div className="flex items-center gap-3">
                            <MdCheckCircle className="text-green-600" size={24} />
                            <div>
                              <div className="text-2xl font-bold text-green-600">{selectedTestDetail.stats.completed}</div>
                              <div className="text-sm text-gray-600">Đã hoàn thành</div>
                            </div>
                          </div>
                        </div>
                        
                        <div className="bg-yellow-50 p-4 rounded-lg">
                          <div className="flex items-center gap-3">
                            <MdSchedule className="text-yellow-600" size={24} />
                            <div>
                              <div className="text-2xl font-bold text-yellow-600">{selectedTestDetail.stats.inProgress}</div>
                              <div className="text-sm text-gray-600">Đang làm bài</div>
                            </div>
                          </div>
                        </div>
                        
                        <div className="bg-red-50 p-4 rounded-lg">
                          <div className="flex items-center gap-3">
                            <MdCancel className="text-red-600" size={24} />
                            <div>
                              <div className="text-2xl font-bold text-red-600">{selectedTestDetail.stats.timeUp}</div>
                              <div className="text-sm text-gray-600">Hết thời gian</div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Score Statistics */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <h3 className="font-semibold mb-2">Điểm trung bình</h3>
                          <div className="text-3xl font-bold text-blue-600">
                            {selectedTestDetail.stats.averageScore.toFixed(1)}/10
                          </div>
                        </div>
                        
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <h3 className="font-semibold mb-2">Tỷ lệ đạt</h3>
                          <div className="text-3xl font-bold text-green-600">
                            {selectedTestDetail.stats.passRate.toFixed(1)}%
                          </div>
                        </div>
                      </div>

                      {/* Test Settings */}
                      <div className="bg-white border border-gray-200 rounded-lg p-6">
                        <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                          <MdTimer />
                          Cài đặt bài kiểm tra
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          <div className="text-sm">
                            <span className="font-medium text-gray-600">Thời gian:</span>
                            <div className="text-gray-800">{selectedTestDetail.test.duration} phút</div>
                          </div>
                          <div className="text-sm">
                            <span className="font-medium text-gray-600">Số câu hỏi:</span>
                            <div className="text-gray-800">{selectedTestDetail.test.totalQuestions} câu</div>
                          </div>
                          <div className="text-sm">
                            <span className="font-medium text-gray-600">Điểm đạt:</span>
                            <div className="text-gray-800">{selectedTestDetail.test.passingScore || 50}%</div>
                          </div>
                          <div className="text-sm">
                            <span className="font-medium text-gray-600">Số lần làm:</span>
                            <div className="text-gray-800">
                              {selectedTestDetail.test.maxAttempts === -1 ? 'Không giới hạn' : selectedTestDetail.test.maxAttempts}
                            </div>
                          </div>
                          <div className="text-sm">
                            <span className="font-medium text-gray-600">Xem lại đáp án:</span>
                            <div className="text-gray-800">
                              {selectedTestDetail.test.allowReview ? 'Có' : 'Không'}
                            </div>
                          </div>
                          <div className="text-sm">
                            <span className="font-medium text-gray-600">Hiển thị kết quả:</span>
                            <div className="text-gray-800">
                              {selectedTestDetail.test.showResults ? 'Ngay lập tức' : 'Không hiển thị'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {testModalActiveTab === 'students' && (
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold">Danh sách học sinh ({selectedTestDetail.stats.totalStudents})</h3>
                      
                      {selectedTestDetail.attempts.length === 0 ? (
                        <div className="text-center py-12 text-gray-500">
                          <MdPeople size={48} className="mx-auto mb-4 text-gray-300" />
                          <p>Chưa có học sinh nào làm bài</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {selectedTestDetail.attempts.map((attempt: any, index: number) => (
                            <div key={attempt.id} className="bg-white border rounded-lg p-4">
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <h4 className="font-medium text-gray-900">{attempt.studentName}</h4>
                                  <p className="text-sm text-gray-600">ID: {attempt.studentId}</p>
                                  <p className="text-xs text-gray-500">
                                    Bắt đầu: {new Date(attempt.startTime).toLocaleString('vi-VN')}
                                    {attempt.endTime && ` • Kết thúc: ${new Date(attempt.endTime).toLocaleString('vi-VN')}`}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <div className={`inline-block px-2 py-1 text-xs font-medium rounded-full ${
                                    attempt.status === 'completed' ? 'bg-green-100 text-green-800' :
                                    attempt.status === 'in-progress' ? 'bg-blue-100 text-blue-800' :
                                    'bg-red-100 text-red-800'
                                  }`}>
                                    {attempt.status === 'completed' ? 'Đã hoàn thành' :
                                     attempt.status === 'in-progress' ? 'Đang làm bài' : 'Hết thời gian'}
                                  </div>
                                  {attempt.score !== null && (
                                    <div className="text-lg font-bold text-gray-900 mt-1">
                                      {attempt.score}/10
                                    </div>
                                  )}
                                  {attempt.score !== null && (
                                    <div className="text-sm text-gray-600">
                                      {attempt.correctAnswers}/{attempt.totalQuestions} đúng
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {testModalActiveTab === 'violations' && (
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <MdWarning className="text-red-600" />
                        Vi phạm ({selectedTestDetail.attempts.filter((attempt: any) => 
                          attempt.warningCount > 0 || (Array.isArray(attempt.violations) && attempt.violations.length > 0)
                        ).length})
                      </h3>
                      
                      {(() => {
                        const violationAttempts = selectedTestDetail.attempts.filter((attempt: any) => 
                          attempt.warningCount > 0 || (Array.isArray(attempt.violations) && attempt.violations.length > 0)
                        )
                        
                        if (violationAttempts.length === 0) {
                          return (
                            <div className="text-center py-12 text-gray-500">
                              <MdCheckCircle size={48} className="mx-auto mb-4 text-green-300" />
                              <p>Không có vi phạm nào được ghi nhận</p>
                              <p className="text-sm mt-2">Tất cả học sinh đều tuân thủ quy định làm bài</p>
                            </div>
                          )
                        }
                        
                        return (
                          <div className="space-y-3">
                            {violationAttempts.map((attempt: any) => (
                              <div key={attempt.id} className="bg-red-50 border border-red-200 rounded-lg p-4">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <h4 className="font-medium text-red-900">{attempt.studentName}</h4>
                                    <p className="text-sm text-red-700">ID: {attempt.studentId}</p>
                                    <p className="text-xs text-red-600">
                                      {new Date(attempt.startTime).toLocaleString('vi-VN')}
                                    </p>
                                  </div>
                                  <div className="text-right">
                                    <div className="text-lg font-bold text-red-600">
                                      {attempt.warningCount} cảnh báo
                                    </div>
                                  </div>
                                </div>
                                
                                {Array.isArray(attempt.violations) && attempt.violations.length > 0 && (
                                  <div className="mt-3 pt-3 border-t border-red-200">
                                    <h5 className="text-sm font-medium text-red-800 mb-2">Chi tiết vi phạm:</h5>
                                    <ul className="text-sm text-red-700 space-y-1">
                                      {attempt.violations.map((violation: string, idx: number) => (
                                        <li key={idx} className="flex items-start gap-2">
                                          <span className="text-red-500">•</span>
                                          <span>{violation}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )
                      })()}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )

  function renderTabContent() {
    switch (activeTab) {
      case 'info':
        return renderAccountInfo()
      case 'question-sets':
        return renderQuestionSets()
      case 'tests':
        return renderTests()
      default:
        return renderAccountInfo()
    }
  }

  function renderAccountInfo() {
    if (!user) return null
    
    return (
      <div className="space-y-6">
        {/* Avatar và thông tin cơ bản - Canh giữa */}
        <div className="flex flex-col items-center text-center">
          <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mb-4">
            {user.role === 'teacher' ? (
              <MdSchool size={32} className="text-white" />
            ) : (
              <MdPerson size={32} className="text-white" />
            )}
          </div>
          <h3 className="text-xl font-semibold text-gray-800 mb-2">{user.fullName}</h3>
          <span className={`inline-flex px-4 py-2 text-sm font-semibold rounded-full border ${getRoleColor(user.role)}`}>
            {getRoleDisplay(user.role)}
          </span>
        </div>

        {/* Thông tin chi tiết - Dạng ô chữ nhật viền xám */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-gray-300 rounded-lg p-4 bg-white">
            <div className="flex items-center gap-3">
              <MdBadge className="text-gray-500" size={20} />
              <div>
                <div className="text-sm text-gray-600 font-medium">Tên đăng nhập</div>
                <div className="text-gray-800 mt-1">@{user.username}</div>
              </div>
            </div>
          </div>

          <div className="border border-gray-300 rounded-lg p-4 bg-white">
            <div className="flex items-center gap-3">
              <MdEmail className="text-gray-500" size={20} />
              <div>
                <div className="text-sm text-gray-600 font-medium">Email</div>
                <div className="text-gray-800 mt-1">{user.email}</div>
              </div>
            </div>
          </div>

          <div className="border border-gray-300 rounded-lg p-4 bg-white">
            <div className="flex items-center gap-3">
              <MdDateRange className="text-gray-500" size={20} />
              <div>
                <div className="text-sm text-gray-600 font-medium">Ngày tạo tài khoản</div>
                <div className="text-gray-800 mt-1">{formatDate(user.createdAt)}</div>
              </div>
            </div>
          </div>

          {user.updatedAt && (
            <div className="border border-gray-300 rounded-lg p-4 bg-white">
              <div className="flex items-center gap-3">
                <MdDateRange className="text-gray-500" size={20} />
                <div>
                  <div className="text-sm text-gray-600 font-medium">Cập nhật lần cuối</div>
                  <div className="text-gray-800 mt-1">{formatDate(user.updatedAt)}</div>
                </div>
              </div>
            </div>
          )}

          {/* Trạng thái tài khoản */}
          <div className="border border-gray-300 rounded-lg p-4 bg-white">
            <div className="flex items-center gap-3">
              <div className={`w-4 h-4 rounded-full ${getUserStatus(user) ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <div className="flex-1">
                <div className="text-sm text-gray-600 font-medium">Trạng thái</div>
                <div className={`text-gray-800 mt-1 font-medium ${getUserStatus(user) ? 'text-green-600' : 'text-red-600'}`}>
                  {getUserStatus(user) ? 'Hoạt động' : 'Tạm khóa'}
                </div>
                {user.hadIsActiveField === false && (
                  <div className="text-xs text-amber-600 mt-1">
                    ⚠️ Thuộc tính trạng thái chưa được thiết lập ban đầu
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ID tài khoản */}
          <div className="border border-gray-300 rounded-lg p-4 bg-white">
            <div className="flex items-center gap-3">
              <MdBadge className="text-gray-500" size={20} />
              <div>
                <div className="text-sm text-gray-600 font-medium">ID tài khoản</div>
                <div className="text-gray-800 mt-1 text-xs font-mono">{user._id}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Thông tin bổ sung */}
        {user.hadIsActiveField === false && (
          <div className="border border-amber-300 rounded-lg p-4 bg-amber-50">
            <div className="text-amber-700 text-sm">
              <strong>Lưu ý:</strong> Tài khoản này chưa có thuộc tính trạng thái được thiết lập ban đầu.
            </div>
          </div>
        )}
      </div>
    )
  }

  function renderQuestionSets() {
    if (!user || user.role !== 'teacher') {
      return (
        <div className="text-center py-12 text-gray-500">
          <MdQuiz size={48} className="mx-auto mb-4 text-gray-300" />
          <p>Chức năng này chỉ dành cho giáo viên</p>
        </div>
      )
    }

    // Loading state
    if (loadingQuestionSets) {
      return (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải bộ câu hỏi...</p>
        </div>
      )
    }

    // Generate subjects list from actual data
    const subjects = ['Tất cả môn học', ...new Set(questionSets.map(qs => qs.subject))]
    const publicOptions = ['Công khai', 'Riêng tư']

    // Filter question sets based on search and filters
    const filteredQuestionSets = questionSets.filter(qs => {
      const matchesSearch = searchTerm === '' || qs.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (qs.description && qs.description.toLowerCase().includes(searchTerm.toLowerCase()))
      const matchesSubject = filterSubject === '' || qs.subject === filterSubject
      const matchesPublic = filterPublic === '' || 
        (filterPublic === 'Công khai' && qs.isPublic) || 
        (filterPublic === 'Riêng tư' && !qs.isPublic)
      const matchesLocked = filterLocked === '' || 
        (filterLocked === 'Đã khóa' && qs.isLocked) || 
        (filterLocked === 'Chưa khóa' && !qs.isLocked)
      
      return matchesSearch && matchesSubject && matchesPublic && matchesLocked
    })

    return (
      <div className="space-y-6">
        {/* Search and Filter Row */}
        <div className="flex gap-4 items-center">
          {/* Search Input */}
          <div className="relative flex-1">
            <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Tìm kiếm bộ câu hỏi..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Subject Filter */}
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 bg-white min-w-48"
          >
            {subjects.map(subject => (
              <option key={subject} value={subject === 'Tất cả môn học' ? '' : subject}>
                {subject}
              </option>
            ))}
          </select>

          {/* Public Filter */}
          <select
            value={filterPublic}
            onChange={(e) => setFilterPublic(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 bg-white min-w-32"
          >
            <option value="">Tất cả</option>
            {publicOptions.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>

          {/* Lock Filter */}
          <select
            value={filterLocked}
            onChange={(e) => setFilterLocked(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 bg-white min-w-32"
          >
            <option value="">Tất cả</option>
            <option value="Đã khóa">Đã khóa</option>
            <option value="Chưa khóa">Chưa khóa</option>
          </select>

          {/* Count */}
          <div className="flex items-center text-gray-600 whitespace-nowrap">
            <MdFilterList className="mr-1" size={20} />
            {filteredQuestionSets.length} bộ câu hỏi
          </div>
        </div>

        {/* Question Sets Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredQuestionSets.map(questionSet => (
            <div key={questionSet.id} className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow">
              {/* Header with Public Icon Only */}
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-800 flex-1 mr-2">
                  {questionSet.title}
                </h3>
                {questionSet.isPublic ? (
                  <MdPublic className="text-green-600 flex-shrink-0" size={20} title="Công khai" />
                ) : (
                  <MdLock className="text-gray-500 flex-shrink-0" size={20} title="Riêng tư" />
                )}
              </div>

              {/* Description */}
              {questionSet.description && (
                <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                  {questionSet.description}
                </p>
              )}

              {/* Subject and Owner Info */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-sm">
                  <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded font-medium">
                    {questionSet.subject}
                  </span>
                  <span className="text-gray-500">•</span>
                  <span className="text-gray-600">{questionSet.ownerName}</span>
                  <span className="text-gray-500">•</span>
                  <span className="text-blue-600 font-medium">{questionSet.questionCount} câu</span>
                </div>
              </div>

              {/* Tags */}
              {questionSet.tags && questionSet.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-4">
                  {questionSet.tags.map((tag, index) => (
                    <span key={index} className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Created Date */}
              <div className="text-xs text-gray-500 mb-4">
                Tạo: {questionSet.createdAt}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => handleViewQuestionSetDetails(questionSet)}
                  disabled={loadingDetailsState[questionSet.id]}
                  className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Xem chi tiết bộ câu hỏi"
                >
                  {loadingDetailsState[questionSet.id] ? 'Đang tải...' : 'Xem chi tiết'}
                </button>
                <button
                  onClick={() => handleToggleLock(questionSet.id, questionSet.isLocked)}
                  className={`px-4 py-2 rounded-lg transition font-medium text-sm ${
                    questionSet.isLocked 
                      ? 'bg-red-100 text-red-700 hover:bg-red-200' 
                      : 'bg-green-100 text-green-700 hover:bg-green-200'
                  }`}
                  title={questionSet.isLocked ? 'Mở khóa' : 'Khóa'}
                >
                  <MdLock size={18} className={questionSet.isLocked ? 'text-red-600' : 'text-green-600'} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {filteredQuestionSets.length === 0 && questionSets.length > 0 && (
          <div className="text-center py-12 text-gray-500">
            <MdQuiz size={48} className="mx-auto mb-4 text-gray-300" />
            <p className="text-lg mb-2">Không tìm thấy bộ câu hỏi nào</p>
            <p className="text-sm">Thử thay đổi bộ lọc tìm kiếm</p>
          </div>
        )}

        {/* No Question Sets */}
        {questionSets.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <MdQuiz size={48} className="mx-auto mb-4 text-gray-300" />
            <p className="text-lg mb-2">Chưa có bộ câu hỏi nào</p>
            <p className="text-sm">Giáo viên này chưa tạo bộ câu hỏi nào</p>
          </div>
        )}
      </div>
    )
  }

  function renderTests() {
    if (!user || user.role !== 'teacher') {
      return (
        <div className="text-center py-12 text-gray-500">
          <MdAssignment size={48} className="mx-auto mb-4 text-gray-300" />
          <p>Chức năng này chỉ dành cho giáo viên</p>
        </div>
      )
    }

    // Loading state
    if (loadingTests) {
      return (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải bài kiểm tra...</p>
        </div>
      )
    }

    // Generate status list for filtering
    const statusOptions = ['Tất cả trạng thái', 'Đang hoạt động', 'Đã hết hạn', 'Sắp diễn ra', 'Đã ẩn']

    // Helper function to get test status
    const getTestStatus = (test: Test) => {
      const now = new Date()
      
      if (test.isHidden) return 'Đã ẩn'
      
      if (test.startDate && now < test.startDate) return 'Sắp diễn ra'
      if (test.endDate && now > test.endDate) return 'Đã hết hạn'
      
      return 'Đang hoạt động'
    }

    // Filter tests based on search and filters
    const filteredTests = tests.filter(test => {
      const matchesSearch = testsSearchTerm === '' || 
        test.title.toLowerCase().includes(testsSearchTerm.toLowerCase()) ||
        (test.description && test.description.toLowerCase().includes(testsSearchTerm.toLowerCase()))
      
      const testStatus = getTestStatus(test)
      const matchesStatus = testsFilterStatus === '' || testsFilterStatus === 'Tất cả trạng thái' || testStatus === testsFilterStatus
      
      return matchesSearch && matchesStatus
    })

    return (
      <div className="space-y-6">
        {/* Search and Filter Row */}
        <div className="flex gap-4 items-center">
          {/* Search Input */}
          <div className="relative flex-1">
            <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Tìm kiếm bài kiểm tra..."
              value={testsSearchTerm}
              onChange={(e) => setTestsSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Status Filter */}
          <select
            value={testsFilterStatus}
            onChange={(e) => setTestsFilterStatus(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 bg-white min-w-48"
          >
            {statusOptions.map(status => (
              <option key={status} value={status === 'Tất cả trạng thái' ? '' : status}>
                {status}
              </option>
            ))}
          </select>

          {/* Count */}
          <div className="flex items-center text-gray-600 whitespace-nowrap">
            <MdFilterList className="mr-1" size={20} />
            {filteredTests.length} bài kiểm tra
          </div>
        </div>

        {/* Tests Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredTests.map(test => {
            const status = getTestStatus(test)
            const statusColor = {
              'Đang hoạt động': 'bg-green-100 text-green-800',
              'Đã hết hạn': 'bg-red-100 text-red-800',
              'Sắp diễn ra': 'bg-blue-100 text-blue-800',
              'Đã ẩn': 'bg-gray-100 text-gray-800'
            }[status] || 'bg-gray-100 text-gray-800'

            return (
              <div key={test.id} className={`bg-white border rounded-lg p-6 hover:shadow-md transition-shadow ${
                test.isHidden ? 'border-orange-300 bg-orange-50' : 'border-gray-200'
              }`}>
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className={`text-lg font-semibold mb-2 ${test.isHidden ? 'text-orange-800' : 'text-gray-800'}`}>
                      {test.title}
                    </h3>
                    <span className={`inline-block px-2 py-1 text-xs font-medium rounded-full ${statusColor}`}>
                      {status}
                    </span>
                  </div>
                  {test.isPublic ? (
                    <MdPublic className="text-green-600 flex-shrink-0" size={20} title="Công khai" />
                  ) : (
                    <MdLock className="text-gray-500 flex-shrink-0" size={20} title="Riêng tư" />
                  )}
                </div>

                {/* Test Info */}
                <div className="grid grid-cols-2 gap-4 mb-4 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <MdTimer size={16} />
                    <span>{test.duration} phút</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <MdPeople size={16} />
                    <span>{test.totalQuestions} câu hỏi</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <MdBadge size={16} />
                    <span>Điểm qua: {test.passingScore || 50}%</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {test.allowReview ? <MdVisibility size={16} /> : <MdVisibilityOff size={16} />}
                    <span>{test.allowReview ? 'Cho xem lại' : 'Không xem lại'}</span>
                  </div>
                </div>

                {/* Date Range */}
                {(test.startDate || test.endDate) && (
                  <div className="text-xs text-gray-500 mb-4 p-2 bg-gray-50 rounded">
                    {test.startDate && (
                      <div>Bắt đầu: {formatDateTime(test.startDate)}</div>
                    )}
                    {test.endDate && (
                      <div>Kết thúc: {formatDateTime(test.endDate)}</div>
                    )}
                  </div>
                )}

                {/* Created Date */}
                <div className="text-xs text-gray-500 mb-4">
                  {test.isHidden ? `Ẩn: ${test.createdAt}` : `Tạo: ${test.createdAt}`}
                </div>

                {/* Security Info */}
                <div className="flex items-center gap-4 text-xs text-gray-500 mb-4">
                  {test.password && (
                    <span className="flex items-center gap-1">
                      <MdLock size={12} />
                      Có mật khẩu
                    </span>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      fetchTestDetail(test.id)
                      setShowTestModal(true)
                    }}
                    className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium text-sm"
                  >
                    Xem chi tiết
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Empty State */}
        {filteredTests.length === 0 && tests.length > 0 && (
          <div className="text-center py-12 text-gray-500">
            <MdAssignment size={48} className="mx-auto mb-4 text-gray-300" />
            <p className="text-lg mb-2">Không tìm thấy bài kiểm tra nào</p>
            <p className="text-sm">Thử thay đổi bộ lọc tìm kiếm</p>
          </div>
        )}

        {/* No Tests */}
        {tests.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <MdAssignment size={48} className="mx-auto mb-4 text-gray-300" />
            <p className="text-lg mb-2">Chưa có bài kiểm tra nào</p>
            <p className="text-sm">Giáo viên này chưa tạo bài kiểm tra nào</p>
          </div>
        )}
      </div>
    )
  }
}
