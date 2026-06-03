'use client'
import React, { useState, useEffect } from 'react'
import { useMediaQuery } from '@mui/material'
import { useRouter } from 'next/navigation'
import { MdAdd, MdEdit, MdDelete, MdVisibility, MdBarChart, MdPeople, MdTimer, MdPublic, MdLock, MdWarning, MdSchedule, MdFileDownload, MdPlayArrow, MdGrade } from 'react-icons/md'
import { useAuth } from '@/app/contexts/authContext'
import TestDetailModal from '../../components/test/testDetailModal'
import ExportScoreComponent from '../../components/ui/exportScoreComponent'
import type { TestConfig} from '@/app/types'

interface TestAttempt {
  id: string
  studentId: string
  studentName: string
  startTime: string
  endTime?: string
  status: 'in-progress' | 'completed' | 'time-up'
  score?: number
  correctAnswers?: number
  totalQuestions?: number
  warningCount: number
  violations: string[]
  ipAddress?: string
  userAgent?: string
}

interface TestStats {
  totalStudents: number
  inProgress: number
  completed: number
  timeUp: number
  averageScore: number
  passRate: number
}

interface TestDetail {
  test: TestConfig
  attempts: TestAttempt[]
  stats: TestStats
}

function Page() {
  const isMobile = useMediaQuery('(max-width: 768px)')
  const { user } = useAuth()
  const router = useRouter()
  const [tests, setTests] = useState<TestConfig[]>([])
  const [selectedTest, setSelectedTest] = useState<TestDetail | null>(null)
  const [showTestDetail, setShowTestDetail] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [exportTestId, setExportTestId] = useState<string>('')
  const [exportTestTitle, setExportTestTitle] = useState<string>('')
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'upcoming' | 'expired'>('all')
  const [showHidden, setShowHidden] = useState(false)
  const [loading, setLoading] = useState(true)
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const [testsPerPage] = useState(8) // 8 tests per page (4x2 grid)

  const [classrooms, setClassrooms] = useState<any[]>([])
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card')

  const classroomsMap = React.useMemo(() => {
    const map: Record<string, string> = {}
    classrooms.forEach(c => {
      map[c._id || c.id] = c.name
    })
    return map
  }, [classrooms])


  // Debug user info
  useEffect(() => {
    // User info logging removed for security
  }, [user])

  // Fetch tests từ database
  useEffect(() => {
    const fetchTests = async () => {
      if (!user?.id) {
        console.log('User not logged in or no user ID')
        setLoading(false)
        return
      }

      // Kiểm tra role - chỉ giáo viên mới được truy cập
      if (user.role !== 'teacher') {
        console.log('Access denied: User is not a teacher')
        router.push('/dashboard')
        return
      }
      
      try {
        setLoading(true)
        const response = await fetch(`/api/teacher/tests?teacherId=${user.id}&includeHidden=${showHidden}`)
        
        if (response.ok) {
          const data = await response.json()
          setTests(data)
        } else {
          const errorText = await response.text()
          console.error('Failed to fetch tests:', errorText)
        }

        // Tải danh sách lớp học để hiển thị tên
        const classroomsResponse = await fetch(`/api/classroom?teacherId=${user.id}`)
        if (classroomsResponse.ok) {
          const classroomsData = await classroomsResponse.json()
          setClassrooms(classroomsData.classrooms || [])
        }
      } catch (error) {
        console.error('Error fetching tests:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchTests()
  }, [user?.id, showHidden])

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, filterStatus, showHidden])

  // Kiểm tra quyền truy cập - chỉ hiển thị cho giáo viên
  if (!user) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <p className="text-gray-600">Đang tải...</p>
        </div>
      </div>
    )
  }

  if (user.role !== 'teacher') {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Truy cập bị từ chối</h2>
          <p className="text-gray-600 mb-4">Trang này chỉ dành cho giáo viên</p>
          <button 
            onClick={() => router.push('/dashboard')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
          >
            Quay về Dashboard
          </button>
        </div>
      </div>
    )
  }

  const handleCreateNewTest = () => {
    router.push('/new-test')
  }

  const filteredTests = tests
    .filter(test => {
      const matchesSearch = test.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           test.description?.toLowerCase().includes(searchTerm.toLowerCase())
      
      if (!matchesSearch) return false

      const now = new Date()
      // Chuyển đổi startDate và endDate thành Date objects nếu cần
      const startDate = test.startDate ? new Date(test.startDate) : null
      const endDate = test.endDate ? new Date(test.endDate) : null
      
      const isActive = (!startDate || now >= startDate) && 
                      (!endDate || now <= endDate)
      const isExpired = endDate && now > endDate
      const isUpcoming = startDate && now < startDate

      switch (filterStatus) {
        case 'active':
          return isActive && !isExpired && !isUpcoming
        case 'expired':
          return isExpired
        case 'upcoming':
          return isUpcoming
        default:
          return true
      }
    })

  const handleViewTestDetail = async (test: TestConfig) => {
    try {
      console.log('Fetching test detail for test:', test.id)
      const response = await fetch(`/api/teacher/tests/${test.id}`)
      console.log('Response status:', response.status)
      
      if (response.ok) {
        const data = await response.json()
        console.log('Test detail data:', data)
        setSelectedTest(data)
        setShowTestDetail(true)
      } else {
        const errorText = await response.text()
        console.error('Failed to fetch test detail:', errorText)
        alert(`Không thể tải thông tin chi tiết bài kiểm tra: ${response.status} - ${errorText}`)
      }
    } catch (error) {
      console.error('Error fetching test detail:', error)
      alert('Có lỗi xảy ra khi tải thông tin: ' + error)
    }
  }

  const handleDeleteTest = async (testId: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa bài kiểm tra này?')) {
      return
    }

    try {
      const response = await fetch(`/api/teacher/tests/${testId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        const result = await response.json()
        
        if (result.type === 'deleted') {
          // Xóa hoàn toàn khỏi danh sách
          setTests(prev => prev.filter(test => test.id !== testId))
          alert('Bài kiểm tra đã được xóa hoàn toàn!')
        } else if (result.type === 'hidden') {
          // Ẩn khỏi giao diện
          if (showHidden) {
            // Nếu đang hiển thị tests ẩn, cập nhật trạng thái
            setTests(prev => prev.map(test => 
              test.id === testId ? { ...test, isHidden: true, hiddenAt: new Date() } : test
            ))
          } else {
            // Nếu không hiển thị tests ẩn, loại bỏ khỏi danh sách
            setTests(prev => prev.filter(test => test.id !== testId))
          }
          alert(`Bài kiểm tra đã được ẩn do có ${result.attemptCount} học sinh đã làm bài. Sử dụng nút "Hiển thị bài kiểm tra bị ẩn" để xem lại.`)
        }
      } else {
        const errorText = await response.text()
        alert(`Có lỗi xảy ra: ${errorText}`)
      }
    } catch (error) {
      console.error('Error deleting test:', error)
      alert('Có lỗi xảy ra khi xóa bài kiểm tra')
    }
  }

  const handleRestoreTest = async (testId: string) => {
    try {
      const response = await fetch(`/api/teacher/tests/${testId}/restore`, {
        method: 'POST'
      })

      if (response.ok) {
        // Cập nhật trạng thái test
        setTests(prev => prev.map(test => 
          test.id === testId ? { ...test, isHidden: false, hiddenAt: undefined } : test
        ))
        alert('Bài kiểm tra đã được khôi phục!')
      } else {
        const errorText = await response.text()
        alert(`Có lỗi xảy ra: ${errorText}`)
      }
    } catch (error) {
      console.error('Error restoring test:', error)
      alert('Có lỗi xảy ra khi khôi phục bài kiểm tra')
    }
  }

  const handleExportScores = (test: TestConfig) => {
    if (!user?.id) {
      alert('Bạn cần đăng nhập để xuất điểm')
      return
    }
    // Use _id if available, fallback to id
    const testId = test._id || test.id
    setExportTestId(testId!)
    setExportTestTitle(test.title)
    setShowExportModal(true)
  }

  const handlePreviewTest = (test: TestConfig) => {
    if (!user?.id) {
      alert('Bạn cần đăng nhập để xem thử bài kiểm tra')
      return
    }
    
    const testId = test._id || test.id
    const previewUrl = `/take-test/${testId}?teacherOverride=true&userId=${user.id}`
    
    // Mở trong tab mới
    window.open(previewUrl, '_blank')
  }

  const handleGradeTest = (test: TestConfig) => {
    const testId = test._id || test.id
    router.push(`/test-grading/${testId}`)
  }

  const checkIfTestNeedsGrading = (test: TestConfig): boolean => {
    // Kiểm tra xem test có câu tự luận không và đã kết thúc chưa
    const now = new Date()
    const endDate = test.endDate ? new Date(test.endDate) : null
    const isExpired = endDate && now > endDate
    
    // Giả định: nếu có questions trong test config, kiểm tra type
    // Nếu không có, phải fetch từ API hoặc dựa vào flag hasWritingQuestions
    return Boolean(isExpired) // Chuyển về boolean rõ ràng
  }

  const getTestStatus = (test: TestConfig) => {
    const now = new Date()
    
    // Chuyển đổi startDate và endDate thành Date objects nếu cần
    const startDate = test.startDate ? new Date(test.startDate) : null
    const endDate = test.endDate ? new Date(test.endDate) : null
    
    if (startDate && now < startDate) {
      return { status: 'upcoming', label: 'Chưa bắt đầu', color: 'blue' }
    }
    
    if (endDate && now > endDate) {
      return { status: 'expired', label: 'Đã kết thúc', color: 'gray' }
    }
    
    if ((!startDate || now >= startDate) && (!endDate || now <= endDate)) {
      return { status: 'active', label: 'Đang diễn ra', color: 'green' }
    }
    
    return { status: 'active', label: 'Hoạt động', color: 'green' }
  }

  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date
    return dateObj.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  if (showTestDetail && selectedTest) {
    return (
      <>
        <div className='h-screen flex'>
          <main className={isMobile 
            ? 'flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
            : 'flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
          }>
            <div className="mb-6 flex items-center gap-4">
              <button
                onClick={() => setShowTestDetail(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition"
              >
                ← Quay lại
              </button>
              <h1 className="text-2xl font-semibold">Chi tiết: {selectedTest.test.title}</h1>
            </div>
            
            <div className="text-gray-600">
              Sử dụng modal để xem chi tiết...
            </div>
          </main>
        </div>
        <TestDetailModal 
          testDetail={selectedTest}
          onClose={() => setShowTestDetail(false)}
          onTestUpdate={(updatedTest) => {
            // Cập nhật test trong danh sách
            setTests(prev => prev.map(test => 
              test.id === updatedTest.id ? { ...test, ...updatedTest } : test
            ))
            // Cập nhật selectedTest để phản ánh thay đổi ngay
            setSelectedTest(prev => prev ? { 
              ...prev, 
              test: { ...prev.test, ...updatedTest }
            } : null)
          }}
        />
      </>
    )
  }

  return (
    <div className='h-screen flex'>
      <main className={isMobile 
        ? 'flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
        : 'flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
      }>
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h1 className="text-2xl font-semibold">Quản lý bài kiểm tra</h1>
          
          <div className="flex flex-col sm:flex-row gap-3 items-center">
            <div className="flex bg-gray-200/60 rounded-lg p-0.5 border border-gray-300">
              <button
                onClick={() => setViewMode('card')}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                  viewMode === 'card'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Dạng thẻ
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                  viewMode === 'table'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Bảng biểu
              </button>
            </div>
            <button 
              onClick={() => setShowHidden(!showHidden)}
              className={`px-4 py-2 rounded-lg transition flex items-center gap-2 ${
                showHidden 
                  ? 'bg-orange-600 text-white hover:bg-orange-700' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {showHidden ? 'Ẩn bài kiểm tra bị ẩn' : 'Hiển thị bài kiểm tra bị ẩn'}
            </button>
            <button 
              onClick={handleCreateNewTest}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
            >
              <MdAdd size={20} />
              Tạo bài kiểm tra mới
            </button>
          </div>

        </div>

        {/* Bộ lọc và tìm kiếm */}
        <div className="bg-white rounded-lg p-4 mb-6 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <input
                type="text"
                placeholder="Tìm kiếm bài kiểm tra..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            
            <div>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as 'all' | 'active' | 'upcoming' | 'expired')}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="upcoming">Chưa bắt đầu</option>
                <option value="active">Đang hoạt động</option>
                <option value="expired">Đã kết thúc</option>
              </select>
            </div>

            <div className="flex items-center text-gray-600">
              <span className="text-sm">
                {filteredTests.length} bài kiểm tra
                {showHidden && (
                  <span className="text-orange-600 ml-2">
                    ({filteredTests.filter(t => t.isHidden).length} đang ẩn)
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Phân trang thông tin */}
        {filteredTests.length > testsPerPage && (
          <div className="bg-white rounded-lg p-4 mb-4 shadow-sm">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-sm text-gray-600">
                Hiển thị {Math.min((currentPage - 1) * testsPerPage + 1, filteredTests.length)} - {Math.min(currentPage * testsPerPage, filteredTests.length)} trong tổng số {filteredTests.length} bài kiểm tra
              </div>
              
              {/* Mobile pagination */}
              <div className="sm:hidden flex items-center justify-between w-full">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  ‹ Trước
                </button>
                
                <span className="text-sm text-gray-600">
                  {currentPage} / {Math.ceil(filteredTests.length / testsPerPage)}
                </span>
                
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filteredTests.length / testsPerPage)))}
                  disabled={currentPage === Math.ceil(filteredTests.length / testsPerPage)}
                  className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Sau ›
                </button>
              </div>
              
              {/* Desktop pagination */}
              <div className="hidden sm:flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  ‹ Trước
                </button>
                
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.ceil(filteredTests.length / testsPerPage) }, (_, i) => i + 1).map(page => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-2 text-sm rounded-lg ${
                        page === currentPage 
                          ? 'bg-blue-600 text-white' 
                          : 'border hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filteredTests.length / testsPerPage)))}
                  disabled={currentPage === Math.ceil(filteredTests.length / testsPerPage)}
                  className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Sau ›
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Danh sách bài kiểm tra */}
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            <span className="ml-4 text-gray-600">Đang tải dữ liệu...</span>
          </div>
        ) : (
          <>
             {(() => {
              // Calculate pagination
              const totalPages = Math.ceil(filteredTests.length / testsPerPage)
              const startIndex = (currentPage - 1) * testsPerPage
              const endIndex = Math.min(startIndex + testsPerPage, filteredTests.length)
              const currentTests = filteredTests.slice(startIndex, endIndex)
              
              if (viewMode === 'card') {
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {currentTests.map(test => {
                      const status = getTestStatus(test)
                      const classId = test.assignedClassId || test.classroomId || ''
                      const assignedClassName = classId ? (classroomsMap[classId] || 'Không có') : 'Không có'
                      
                      return (
                        <div key={test.id} className={`bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow ${
                          test.isHidden ? 'border-orange-300 bg-orange-50' : 'border-gray-200'
                        }`}>
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                <h3 className={`text-lg font-semibold ${test.isHidden ? 'text-orange-800' : 'text-gray-800'}`}>
                                  {test.title}
                                  {test.isHidden && <span className="text-sm text-orange-600 ml-2">(Đang ẩn)</span>}
                                </h3>
                                {test.isPublic ? (
                                  <MdPublic className="text-green-600" size={16} title="Công khai" />
                                ) : (
                                  <MdLock className="text-gray-400" size={16} title="Riêng tư" />
                                )}
                              </div>
                              
                              <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                                {test.description}
                              </p>

                              <div className="mb-3 flex items-center gap-1 text-xs font-semibold text-blue-700">
                                <span className={assignedClassName === 'Không có' ? 'text-gray-400 italic bg-gray-100 px-2 py-1 rounded' : 'bg-blue-50 px-2 py-1 rounded'}>
                                  Lớp: {assignedClassName}
                                </span>
                              </div>
                              
                              <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-${status.color}-100 text-${status.color}-800`}>
                                {status.label}
                              </div>
                            </div>
                          </div>

                          {/* Thông tin chi tiết */}
                          <div className="grid grid-cols-2 gap-4 mb-4 text-sm text-gray-600">
                            <div className="flex items-center gap-2">
                              <MdTimer size={16} />
                              <span>{test.duration} phút</span>
                            </div>
                            
                            <div className="flex items-center gap-2">
                              <MdPeople size={16} />
                              <span>{test.totalQuestions} câu hỏi</span>
                            </div>
                            
                            <div className="col-span-2">
                              <div className="text-xs text-gray-500">
                                {test.questionDistribution ? (
                                  <>Phân bổ: {test.questionDistribution.understand} TH, {test.questionDistribution.apply} VD, {test.questionDistribution.analyze} VDC</>
                                ) : (
                                  <>Lấy ngẫu nhiên: {test.totalQuestions} câu</>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Thời gian */}
                          {(test.startDate || test.endDate) && (
                            <div className="mb-4 p-3 bg-gray-50 rounded-lg text-xs text-gray-600">
                              {test.startDate && (
                                <div>Bắt đầu: {formatDate(test.startDate)}</div>
                              )}
                              {test.endDate && (
                                <div>Kết thúc: {formatDate(test.endDate)}</div>
                              )}
                            </div>
                          )}

                          {/* Hành động */}
                          <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                            <div className="flex gap-2">
                              {!test.isHidden ? (
                                <>
                                  <button
                                    onClick={() => handleViewTestDetail(test)}
                                    className="text-blue-600 hover:text-blue-800 p-1 rounded hover:bg-blue-50 transition"
                                    title="Xem chi tiết và kết quả"
                                  >
                                    <MdBarChart size={18} />
                                  </button>
                                  
                                  <button
                                    onClick={() => handlePreviewTest(test)}
                                    className="text-purple-600 hover:text-purple-800 p-1 rounded hover:bg-purple-50 transition"
                                    title="Xem thử bài kiểm tra (Giáo viên)"
                                  >
                                    <MdPlayArrow size={18} />
                                  </button>
                                  
                                  <button
                                    onClick={() => handleExportScores(test)}
                                    className="text-green-600 hover:text-green-800 p-1 rounded hover:bg-green-50 transition"
                                    title="Xuất điểm Excel/PDF"
                                  >
                                    <MdFileDownload size={18} />
                                  </button>
                                  
                                  {checkIfTestNeedsGrading(test) && (
                                    <button
                                      onClick={() => handleGradeTest(test)}
                                      className="text-orange-600 hover:text-orange-800 p-1 rounded hover:bg-orange-50 transition"
                                      title="Chấm điểm bài kiểm tra"
                                    >
                                      <MdGrade size={18} />
                                    </button>
                                  )}
                                  
                                  <button
                                    onClick={() => handleDeleteTest(test.id!)}
                                    className="text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50 transition"
                                    title="Xóa/Ẩn"
                                  >
                                    <MdDelete size={18} />
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={() => handleRestoreTest(test.id!)}
                                  className="text-orange-600 hover:text-orange-800 px-3 py-1 rounded border border-orange-300 hover:bg-orange-50 transition text-sm"
                                  title="Khôi phục bài kiểm tra"
                                >
                                  Khôi phục
                                </button>
                              )}
                            </div>
                            
                            <div className="text-xs text-gray-500">
                              {test.isHidden && test.hiddenAt ? (
                                <>Ẩn: {formatDate(test.hiddenAt)}</>
                              ) : (
                                <>Tạo: {formatDate(test.createdAt)}</>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              } else {
                return (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Tên bài kiểm tra</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Áp dụng cho lớp</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Thời gian</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Số câu hỏi</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Thời gian thi</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Trạng thái</th>
                            <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {currentTests.map(test => {
                            const status = getTestStatus(test)
                            const classId = test.assignedClassId || test.classroomId || ''
                            const assignedClassName = classId ? (classroomsMap[classId] || 'Không có') : 'Không có'
                            
                            return (
                              <tr key={test.id} className={test.isHidden ? 'bg-orange-50/50' : 'hover:bg-gray-50 transition-colors'}>
                                <td className="px-6 py-4">
                                  <div className="font-semibold text-gray-800 flex items-center gap-1.5">
                                    {test.title}
                                    {test.isHidden && <span className="text-xs text-orange-600 font-normal">(Đang ẩn)</span>}
                                    {test.isPublic ? (
                                      <MdPublic className="text-green-600 inline-block" size={14} title="Công khai" />
                                    ) : (
                                      <MdLock className="text-gray-400 inline-block" size={14} title="Riêng tư" />
                                    )}
                                  </div>
                                  <div className="text-xs text-gray-500 line-clamp-1 max-w-xs">{test.description || 'Không có mô tả'}</div>
                                </td>
                                <td className="px-6 py-4 text-sm">
                                  <span className={assignedClassName === 'Không có' ? 'text-gray-400 italic bg-gray-100 px-2.5 py-1 rounded text-xs' : 'bg-blue-50 text-blue-700 font-semibold px-2.5 py-1 rounded text-xs'}>
                                    {assignedClassName}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-600 font-medium">{test.duration} phút</td>
                                <td className="px-6 py-4 text-sm text-gray-600">{test.totalQuestions} câu</td>
                                <td className="px-6 py-4 text-xs text-gray-500">
                                  {test.startDate || test.endDate ? (
                                    <div className="space-y-0.5">
                                      {test.startDate && <div>Bắt đầu: {formatDate(test.startDate)}</div>}
                                      {test.endDate && <div>Kết thúc: {formatDate(test.endDate)}</div>}
                                    </div>
                                  ) : (
                                    <span className="text-gray-400 italic">Không giới hạn</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-sm">
                                  <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-${status.color}-100 text-${status.color}-800`}>
                                    {status.label}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right text-sm font-medium">
                                  <div className="flex gap-2 justify-end">
                                    {!test.isHidden ? (
                                      <>
                                        <button
                                          onClick={() => handleViewTestDetail(test)}
                                          className="text-blue-600 hover:text-blue-800 p-1.5 rounded hover:bg-blue-50 transition"
                                          title="Xem chi tiết và kết quả"
                                        >
                                          <MdBarChart size={18} />
                                        </button>
                                        
                                        <button
                                          onClick={() => handlePreviewTest(test)}
                                          className="text-purple-600 hover:text-purple-800 p-1.5 rounded hover:bg-purple-50 transition"
                                          title="Xem thử bài kiểm tra"
                                        >
                                          <MdPlayArrow size={18} />
                                        </button>
                                        
                                        <button
                                          onClick={() => handleExportScores(test)}
                                          className="text-green-600 hover:text-green-800 p-1.5 rounded hover:bg-green-50 transition"
                                          title="Xuất điểm Excel/PDF"
                                        >
                                          <MdFileDownload size={18} />
                                        </button>
                                        
                                        {checkIfTestNeedsGrading(test) && (
                                          <button
                                            onClick={() => handleGradeTest(test)}
                                            className="text-orange-600 hover:text-orange-800 p-1.5 rounded hover:bg-orange-50 transition"
                                            title="Chấm điểm bài kiểm tra"
                                          >
                                            <MdGrade size={18} />
                                          </button>
                                        )}
                                        
                                        <button
                                          onClick={() => handleDeleteTest(test.id!)}
                                          className="text-red-600 hover:text-red-800 p-1.5 rounded hover:bg-red-50 transition"
                                          title="Xóa/Ẩn"
                                        >
                                          <MdDelete size={18} />
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        onClick={() => handleRestoreTest(test.id!)}
                                        className="text-orange-600 hover:text-orange-800 px-3 py-1 rounded border border-orange-300 hover:bg-orange-50 transition text-sm"
                                        title="Khôi phục bài kiểm tra"
                                      >
                                        Khôi phục
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              }
            })()}
            
            {/* Bottom pagination for multiple pages */}
            {filteredTests.length > testsPerPage && (
              <div className="mt-6 flex justify-center">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    ‹ Trước
                  </button>
                  
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.ceil(filteredTests.length / testsPerPage) }, (_, i) => i + 1).map(page => (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-2 text-sm rounded-lg ${
                          page === currentPage 
                            ? 'bg-blue-600 text-white' 
                            : 'border hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                  </div>
                  
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filteredTests.length / testsPerPage)))}
                    disabled={currentPage === Math.ceil(filteredTests.length / testsPerPage)}
                    className="px-3 py-2 text-sm border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Sau ›
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {!loading && filteredTests.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <MdBarChart size={48} className="mx-auto mb-4 text-gray-300" />
            <p>Không tìm thấy bài kiểm tra nào</p>
            <p className="text-sm mt-2">Tạo bài kiểm tra mới để bắt đầu</p>
           
          </div>
        )}
      </main>

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/20 flex items-center justify-center z-50">
          <div className="bg-white/95 backdrop-blur-sm rounded-lg max-w-lg w-full mx-4 shadow-2xl border border-white/20">
            <ExportScoreComponent
              testId={exportTestId}
              teacherId={user?.id || ''}
              testTitle={exportTestTitle}
              onClose={() => setShowExportModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default Page