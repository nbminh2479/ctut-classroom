'use client'

import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '../../contexts/authContext'
import { useRouter } from 'next/navigation'
import GlassModal from '../common/GlassModal'
import { 
  Plus, 
  BookOpen, 
  Users, 
  Clock, 
  MoreVertical, 
  Eye,
  LogOut,
  FileText,
  MessageCircle,
  UserPlus,
  Search
} from 'lucide-react'

interface Classroom {
  _id: string
  name: string
  subject: string
  description: string
  teacherId: string
  teacherName: string
  students: string[]
  isActive: boolean
  createdAt: string
  classCode: string
  academicYear?: string
  semester?: string
}

interface Lesson {
  _id: string
  classroomId: string
  title: string
  description: string
  order: number
  isPublished: boolean
  createdAt: string
  materials: any[]
}

interface StudentClassroomGridProps {
  onClassroomSelect: (classroom: Classroom) => void
  onLessonSelect: (lesson: Lesson) => void
}

export default function StudentClassroomGrid({ onClassroomSelect, onLessonSelect }: StudentClassroomGridProps) {
  const { user } = useAuth()
  const router = useRouter()
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [selectedClassroom, setSelectedClassroom] = useState<Classroom | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [showJoinClassroom, setShowJoinClassroom] = useState(false)
  const [loading, setLoading] = useState(true)

  // Tab state - default to "joined" tab
  const [activeTab, setActiveTab] = useState<'joined' | 'search'>('joined')

  // Search states
  const [searchTerm, setSearchTerm] = useState('')
  const [searchAcademicYear, setSearchAcademicYear] = useState('')
  const [searchSemester, setSearchSemester] = useState('')

  // Pagination states  
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage] = useState(9) // 3x3 grid
  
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

  // Filter classrooms based on active tab and search criteria
  const filteredClassrooms = useMemo(() => {
    let filtered = classrooms

    // Filter by tab
    if (activeTab === 'joined') {
      // Show only joined classrooms
      filtered = filtered.filter(classroom => 
        classroom.students.includes(user?.id || '')
      )
    } else {
      // Search tab: exclude already joined classrooms
      filtered = filtered.filter(classroom => 
        !classroom.students.includes(user?.id || '')
      )
    }
    
    // Apply search filters
    filtered = filtered.filter(classroom => {
      const matchesSearchTerm = !searchTerm || 
        classroom.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        classroom.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
        classroom.description?.toLowerCase().includes(searchTerm.toLowerCase())
      
      const matchesAcademicYear = !searchAcademicYear || classroom.academicYear === searchAcademicYear
      const matchesSemester = !searchSemester || classroom.semester === searchSemester
      
      return matchesSearchTerm && matchesAcademicYear && matchesSemester
    })

    return filtered
  }, [classrooms, activeTab, searchTerm, searchAcademicYear, searchSemester, user?.id])

  // Pagination logic
  const totalPages = Math.ceil(filteredClassrooms.length / itemsPerPage)
  const paginatedClassrooms = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredClassrooms.slice(startIndex, endIndex)
  }, [filteredClassrooms, currentPage, itemsPerPage])

  // Reset to first page when filters or tab change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, searchAcademicYear, searchSemester, activeTab])

  useEffect(() => {
    if (user) {
      fetchStudentClassrooms()
    }
  }, [user])

  useEffect(() => {
    if (selectedClassroom) {
      fetchLessons(selectedClassroom._id)
    }
  }, [selectedClassroom])

  const fetchStudentClassrooms = async () => {
    try {
      // Fetch all classrooms for students to browse
      const response = await fetch(`/api/classroom`)
      if (response.ok) {
        const data = await response.json()
        setClassrooms(data.classrooms || [])
      }
    } catch (error) {
      console.error('Error fetching classrooms:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchLessons = async (classroomId: string) => {
    try {
      const response = await fetch(`/api/lesson?classroomId=${classroomId}`)
      if (response.ok) {
        const data = await response.json()
        // Filter only published lessons for students
        setLessons(data.lessons?.filter((lesson: Lesson) => lesson.isPublished) || [])
      }
    } catch (error) {
      console.error('Error fetching lessons:', error)
    }
  }

  const handleJoinClassroom = async (formData: any) => {
    try {
      const { classCode } = formData

      // First, find classroom by class code
      const verifyRes = await fetch(`/api/classroom/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classCode })
      })

      const verifyData = await verifyRes.json()

      if (!verifyRes.ok) {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Mã lớp không đúng',
          message: verifyData.message || 'Mã lớp học không đúng'
        })
        return
      }

      // Join the classroom
      const joinRes = await fetch(`/api/classroom/${verifyData.classroom._id}/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: user?.id,
          email: user?.email
        })
      })

      const joinData = await joinRes.json()

      if (joinRes.ok) {
        setShowJoinClassroom(false)
        fetchStudentClassrooms()
        setModal({
          isOpen: true,
          type: 'success',
          title: 'Thành công',
          message: 'Tham gia lớp học thành công!'
        })
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi tham gia',
          message: joinData.message || 'Không thể tham gia lớp học'
        })
      }
    } catch (error) {
      console.error('Error joining classroom:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi kết nối',
        message: 'Lỗi kết nối: Không thể tham gia lớp học'
      })
    }
  }

  const handleLeaveClassroom = async (classroomId: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận rời lớp',
      message: 'Bạn có chắc muốn rời khỏi lớp học này?',
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/classroom/${classroomId}/students/${user?.id}`, {
            method: 'DELETE'
          })

          if (response.ok) {
            fetchStudentClassrooms()
            if (selectedClassroom?._id === classroomId) {
              setSelectedClassroom(null)
              setLessons([])
            }
            setModal({
              isOpen: true,
              type: 'success',
              title: 'Thành công',
              message: 'Đã rời khỏi lớp học'
            })
          }
        } catch (error) {
          console.error('Error leaving classroom:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi',
            message: 'Lỗi khi rời khỏi lớp học'
          })
        }
      }
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lớp học của tôi</h1>
          <p className="text-gray-600">Tham gia lớp học, xem bài học và tương tác với AI assistant</p>
        </div>
        <button
          onClick={() => setShowJoinClassroom(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          Tham gia lớp học
        </button>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px">
            <button
              onClick={() => setActiveTab('joined')}
              className={`flex-1 py-4 px-6 text-center font-medium text-sm transition-colors ${
                activeTab === 'joined'
                  ? 'border-b-2 border-blue-600 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>Lớp đã tham gia</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('search')}
              className={`flex-1 py-4 px-6 text-center font-medium text-sm transition-colors ${
                activeTab === 'search'
                  ? 'border-b-2 border-blue-600 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Search className="w-4 h-4" />
                <span>Tìm kiếm lớp học</span>
              </div>
            </button>
          </nav>
        </div>

        {/* Search Filters - Show for both tabs */}
        <div className="p-6">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Tìm kiếm theo tên lớp, môn học..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                />
              </div>
              <div className="flex gap-3">
                <select
                  value={searchAcademicYear}
                  onChange={(e) => setSearchAcademicYear(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                >
                  <option value="">Tất cả năm học</option>
                  {[...new Set(classrooms.map(c => c.academicYear).filter(Boolean))].map(year => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
                <select
                  value={searchSemester}
                  onChange={(e) => setSearchSemester(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                >
                  <option value="">Tất cả học kỳ</option>
                  {[...new Set(classrooms.map(c => c.semester).filter(Boolean))].map(semester => (
                    <option key={semester} value={semester}>{semester}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Stats Info */}
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <span>
                {activeTab === 'joined' 
                  ? `Đã tham gia: ${classrooms.filter(c => c.students.includes(user?.id || '')).length} lớp`
                  : `Tổng cộng: ${classrooms.length} lớp`
                }
              </span>
              {filteredClassrooms.length !== (activeTab === 'joined' ? classrooms.filter(c => c.students.includes(user?.id || '')).length : classrooms.length) && (
                <span>Hiển thị: {filteredClassrooms.length} lớp</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Classroom Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {paginatedClassrooms.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <BookOpen className="w-16 h-16 mx-auto text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {activeTab === 'joined'
                ? (classrooms.filter(c => c.students.includes(user?.id || '')).length === 0
                    ? 'Bạn chưa tham gia lớp học nào'
                    : 'Không tìm thấy lớp học phù hợp')
                : (classrooms.length === 0 
                    ? 'Chưa có lớp học nào trong hệ thống'
                    : 'Không tìm thấy lớp học phù hợp')
              }
            </h3>
            <p className="text-gray-600 mb-4">
              {activeTab === 'joined'
                ? (classrooms.filter(c => c.students.includes(user?.id || '')).length === 0
                    ? 'Tham gia lớp học để bắt đầu học tập'
                    : 'Thử thay đổi bộ lọc để tìm lớp học khác')
                : (classrooms.length === 0
                    ? 'Chưa có lớp học nào. Hãy liên hệ giáo viên hoặc quay lại sau'
                    : 'Thử thay đổi bộ lọc để tìm lớp học khác')
              }
            </p>
            {activeTab === 'joined' && classrooms.filter(c => c.students.includes(user?.id || '')).length === 0 && (
              <button
                onClick={() => setActiveTab('search')}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
              >
                Tìm kiếm lớp học ngay
              </button>
            )}
          </div>
        ) : (
          paginatedClassrooms.map((classroom) => {
            const hasJoined = classroom.students.includes(user?.id || '')
            
            return (
            <div key={classroom._id} className={`bg-white rounded-lg shadow-sm border transition-shadow ${hasJoined ? 'border-blue-200 bg-blue-50/30' : 'border-gray-200'} hover:shadow-md`}>
              <div className="p-6">
                {/* Classroom Status */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full ${hasJoined ? 'bg-blue-500' : 'bg-green-500'}`}></div>
                    <span className={`text-sm font-medium ${hasJoined ? 'text-blue-600' : 'text-green-600'}`}>
                      {hasJoined ? 'Đã tham gia' : 'Hoạt động'}
                    </span>
                  </div>
                </div>

                {/* Classroom Info */}
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">{classroom.name}</h3>
                  <p className="text-sm text-gray-600 mb-2">{classroom.subject}</p>
                  {classroom.academicYear && classroom.semester && (
                    <p className="text-sm text-blue-600 mb-1">
                      {classroom.academicYear} - {classroom.semester}
                    </p>
                  )}
                  <p className="text-sm text-gray-500">Giáo viên: {classroom.teacherName}</p>
                </div>

                {/* Stats */}
                <div className="flex items-center text-sm text-gray-500 mb-4">
                  <span className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    {classroom.students?.length || 0} học sinh
                  </span>
                </div>

                {/* Description */}
                <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                  {classroom.description || 'Chưa có mô tả'}
                </p>

                {/* Action Button */}
                {hasJoined ? (
                  <button
                    onClick={() => router.push(`/classroom/${classroom._id}`)}
                    className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Vào lớp
                  </button>
                ) : (
                  <button
                    onClick={() => setShowJoinClassroom(true)}
                    className="w-full bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
                  >
                    Tham gia lớp học
                  </button>
                )}
              </div>
            </div>
            )
          })
        )}
      </div>

      {/* Pagination */}
      {filteredClassrooms.length > itemsPerPage && (
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <span>
                Hiển thị {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, filteredClassrooms.length)} 
                trong tổng số {filteredClassrooms.length} lớp học
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Trước
              </button>
              
              <div className="flex items-center gap-1">
                {totalPages <= 7 ? (
                  // Show all pages if 7 or fewer
                  Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-2 text-sm rounded-md ${
                        page === currentPage
                          ? 'bg-blue-600 text-white'
                          : 'border border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  ))
                ) : (
                  // Show abbreviated pagination for many pages
                  <>
                    {[1, 2].map(page => (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-2 text-sm rounded-md ${
                          page === currentPage
                            ? 'bg-blue-600 text-white'
                            : 'border border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                    
                    {currentPage > 4 && <span className="px-2 text-gray-500">...</span>}
                    
                    {Array.from({ length: 3 }, (_, i) => currentPage - 1 + i)
                      .filter(page => page > 2 && page < totalPages - 1)
                      .map(page => (
                        <button
                          key={page}
                          onClick={() => setCurrentPage(page)}
                          className={`px-3 py-2 text-sm rounded-md ${
                            page === currentPage
                              ? 'bg-blue-600 text-white'
                              : 'border border-gray-300 hover:bg-gray-50'
                          }`}
                        >
                          {page}
                        </button>
                      ))}
                    
                    {currentPage < totalPages - 3 && <span className="px-2 text-gray-500">...</span>}
                    
                    {[totalPages - 1, totalPages].map(page => (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-2 text-sm rounded-md ${
                          page === currentPage
                            ? 'bg-blue-600 text-white'
                            : 'border border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                  </>
                )}
              </div>
              
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-3 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Tiếp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Join Classroom Modal */}
      {showJoinClassroom && (
        <JoinClassroomModal
          onSubmit={handleJoinClassroom}
          onClose={() => setShowJoinClassroom(false)}
        />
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

// Join Classroom Modal Component
function JoinClassroomModal({ onSubmit, onClose }: { onSubmit: (data: any) => void, onClose: () => void }) {
  const [classCode, setClassCode] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (classCode.trim()) {
      onSubmit({ classCode: classCode.trim() })
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white/90 backdrop-blur-xl rounded-2xl p-8 w-full max-w-md shadow-2xl border border-white/20 relative overflow-hidden">
        {/* Glass morphism gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/20 to-white/10 pointer-events-none"></div>
        
        {/* Content */}
        <div className="relative z-10">
          <h3 className="text-xl font-semibold mb-6 text-gray-800">Tham gia lớp học</h3>
          <form onSubmit={handleSubmit}>
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Mã lớp học
              </label>
              <input
                type="text"
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                className="w-full px-4 py-3 bg-white/70 backdrop-blur-sm border border-white/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-400 transition-all duration-200 placeholder-gray-500"
                placeholder="Nhập mã lớp học..."
                required
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-3 bg-white/60 backdrop-blur-sm border border-white/40 rounded-xl hover:bg-white/80 transition-all duration-200 text-gray-700 font-medium"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl hover:from-blue-600 hover:to-blue-700 transition-all duration-200 font-medium shadow-lg"
              >
                Tham gia
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
