'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { MdSchool, MdSearch, MdPeople, MdBook, MdAssignment, MdDelete, MdVisibility, MdClose, MdDownload } from 'react-icons/md'
import { useMediaQuery } from '@mui/material'
import GlassModal from '@/app/components/common/GlassModal'

interface Classroom {
  _id: string
  name: string
  academicYear: string
  semester: string
  description: string
  teacherId: string
  teacherName: string
  studentCount: number
  lessonCount: number
  testCount: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

interface Student {
  _id: string
  fullName: string
  email: string
  status: string
}

export default function AdminClassroomsPage() {
  const { user } = useAuth()
  const isMobile = useMediaQuery('(max-width: 768px)')
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [yearFilter, setYearFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [classroomsPerPage] = useState(9)
  
  // Modal states
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [selectedClassroom, setSelectedClassroom] = useState<Classroom | null>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [loadingStudents, setLoadingStudents] = useState(false)
  
  // Modal states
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

  // Fetch all classrooms
  const fetchClassrooms = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await fetch('/api/classroom')
      
      if (!response.ok) {
        throw new Error('Failed to fetch classrooms')
      }
      
      const data = await response.json()
      // API returns { classrooms: [...] }
      const classroomsList = data.classrooms || data
      
      // Get additional stats for each classroom
      const classroomsWithStats = await Promise.all(
        (Array.isArray(classroomsList) ? classroomsList : []).map(async (classroom: any) => {
          // Count students
          const studentCount = classroom.students?.length || 0
          
          // Count lessons
          let lessonCount = 0
          try {
            const lessonsRes = await fetch(`/api/lesson?classroomId=${classroom._id}`)
            if (lessonsRes.ok) {
              const lessonsData = await lessonsRes.json()
              lessonCount = Array.isArray(lessonsData) ? lessonsData.length : 0
            }
          } catch (err) {
            console.error('Error fetching lessons:', err)
          }
          
          // Count tests
          let testCount = 0
          try {
            const testsRes = await fetch(`/api/test?classroomId=${classroom._id}`)
            if (testsRes.ok) {
              const testsData = await testsRes.json()
              testCount = Array.isArray(testsData) ? testsData.length : 0
            }
          } catch (err) {
            console.error('Error fetching tests:', err)
          }
          
          return {
            ...classroom,
            studentCount,
            lessonCount,
            testCount
          }
        })
      )
      
      setClassrooms(classroomsWithStats)
    } catch (error) {
      console.error('Error fetching classrooms:', error)
      setError('Không thể tải danh sách lớp học')
      setClassrooms([])
    } finally {
      setLoading(false)
    }
  }

  // Fetch students in classroom
  const fetchStudents = async (classroomId: string) => {
    try {
      setLoadingStudents(true)
      const response = await fetch(`/api/classroom/${classroomId}/students`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch students')
      }
      
      const data = await response.json()
      setStudents(data.students || [])
    } catch (error) {
      console.error('Error fetching students:', error)
      setStudents([])
    } finally {
      setLoadingStudents(false)
    }
  }

  // Handle view classroom details
  const handleViewDetails = async (classroom: Classroom) => {
    setSelectedClassroom(classroom)
    setShowDetailModal(true)
    await fetchStudents(classroom._id)
  }

  // Export students to Excel
  const handleExportStudents = () => {
    if (students.length === 0) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Không có dữ liệu',
        message: 'Không có học sinh để xuất'
      })
      return
    }

    // Create CSV content
    const headers = ['STT', 'Họ và tên', 'Email', 'Trạng thái']
    const rows = students.map((student, index) => [
      index + 1,
      student.fullName,
      student.email,
      student.status === 'active' ? 'Hoạt động' : 'Không hoạt động'
    ])

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n')

    // Add BOM for UTF-8
    const BOM = '\uFEFF'
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    
    link.setAttribute('href', url)
    link.setAttribute('download', `danh-sach-hoc-sinh-${selectedClassroom?.name || 'lop-hoc'}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    
    setModal({
      isOpen: true,
      type: 'success',
      title: 'Thành công',
      message: 'Đã xuất danh sách học sinh thành công!'
    })
  }

  // Delete classroom
  const handleDeleteClassroom = async (classroomId: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: 'Bạn có chắc chắn muốn xóa lớp học này? Tất cả dữ liệu liên quan sẽ bị xóa!',
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/classroom/${classroomId}`, {
            method: 'DELETE'
          })

          if (!response.ok) {
            throw new Error('Failed to delete classroom')
          }

          setModal({
            isOpen: true,
            type: 'success',
            title: 'Thành công',
            message: 'Đã xóa lớp học thành công!'
          })
          fetchClassrooms()
        } catch (error) {
          console.error('Error deleting classroom:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi',
            message: 'Không thể xóa lớp học'
          })
        }
      }
    })
  }

  useEffect(() => {
    fetchClassrooms()
  }, [])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, yearFilter, statusFilter])

  // Check admin permission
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

  const academicYears = [...new Set(classrooms.map(c => c.academicYear))]

  const filteredClassrooms = classrooms.filter(classroom => {
    const matchesSearch = classroom.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         classroom.teacherName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         classroom.description?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesYear = yearFilter === 'all' || classroom.academicYear === yearFilter
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'active' && classroom.isActive) ||
                         (statusFilter === 'inactive' && !classroom.isActive)
    
    return matchesSearch && matchesYear && matchesStatus
  })

  // Pagination
  const totalPages = Math.ceil(filteredClassrooms.length / classroomsPerPage)
  const startIndex = (currentPage - 1) * classroomsPerPage
  const endIndex = startIndex + classroomsPerPage
  const currentClassrooms = filteredClassrooms.slice(startIndex, endIndex)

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
                onClick={fetchClassrooms}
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

  return (
    <div className="h-screen flex">
      <main className={isMobile 
        ? 'flex-grow bg-gray-100 p-6 mt-3 mb-3 overflow-auto rounded-4xl shadow-lg'
        : 'flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'
      }>
        {/* Header */}
        <div className="mb-6 flex items-center gap-3">
          <MdSchool className="text-blue-600" size={32} />
          <h1 className="text-2xl font-semibold">Quản lý lớp học</h1>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg p-4 mb-6 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <div className="relative">
                <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Tìm kiếm lớp học..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            
            <div>
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">Tất cả năm học</option>
                {academicYears.map(year => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="active">Đang hoạt động</option>
                <option value="inactive">Không hoạt động</option>
              </select>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
            <div className="text-2xl font-bold text-blue-600">
              {classrooms.length}
            </div>
            <div className="text-blue-700 text-sm">Tổng lớp học</div>
          </div>
          <div className="bg-green-50 rounded-lg p-4 border border-green-200">
            <div className="text-2xl font-bold text-green-600">
              {classrooms.filter(c => c.isActive).length}
            </div>
            <div className="text-green-700 text-sm">Đang hoạt động</div>
          </div>
          <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
            <div className="text-2xl font-bold text-purple-600">
              {classrooms.reduce((sum, c) => sum + (c.studentCount || 0), 0)}
            </div>
            <div className="text-purple-700 text-sm">Tổng học sinh</div>
          </div>
          <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
            <div className="text-2xl font-bold text-orange-600">
              {academicYears.length}
            </div>
            <div className="text-orange-700 text-sm">Năm học</div>
          </div>
        </div>

        {/* Classrooms Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {currentClassrooms.map((classroom) => (
            <div key={classroom._id} className="bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="p-6">
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-1">
                      {classroom.name}
                    </h3>
                    <div className="space-y-1 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-600">Năm học:</span>
                        <span className="font-medium">{classroom.academicYear}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-600">Học kỳ:</span>
                        <span className="font-medium">{classroom.semester}</span>
                      </div>
                    </div>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                    classroom.isActive 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {classroom.isActive ? 'Hoạt động' : 'Không hoạt động'}
                  </div>
                </div>

                {/* Description */}
                {classroom.description && (
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                    {classroom.description}
                  </p>
                )}

                {/* Teacher */}
                <div className="mb-4 pb-4 border-b border-gray-100">
                  <div className="flex items-center gap-2 text-sm">
                    <MdSchool className="text-blue-600" size={16} />
                    <span className="text-gray-600">Giáo viên:</span>
                    <span className="font-medium">{classroom.teacherName}</span>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2 mb-4">
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <MdPeople className="text-purple-600" size={16} />
                      <div className="font-bold text-purple-600">{classroom.studentCount || 0}</div>
                    </div>
                    <div className="text-xs text-gray-600">Học sinh</div>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <MdBook className="text-green-600" size={16} />
                      <div className="font-bold text-green-600">{classroom.lessonCount || 0}</div>
                    </div>
                    <div className="text-xs text-gray-600">Bài học</div>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <MdAssignment className="text-blue-600" size={16} />
                      <div className="font-bold text-blue-600">{classroom.testCount || 0}</div>
                    </div>
                    <div className="text-xs text-gray-600">Bài test</div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <button
                    onClick={() => handleViewDetails(classroom)}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 text-sm"
                  >
                    <MdVisibility size={16} />
                    Chi tiết
                  </button>
                  <button
                    onClick={() => handleDeleteClassroom(classroom._id)}
                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg transition-colors"
                    title="Xóa lớp học"
                  >
                    <MdDelete size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {currentClassrooms.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <MdSchool size={48} className="mx-auto mb-4 text-gray-300" />
            <p>Không tìm thấy lớp học nào</p>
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
                  <span className="font-medium">{Math.min(endIndex, filteredClassrooms.length)}</span>
                  {' '}trong{' '}
                  <span className="font-medium">{filteredClassrooms.length}</span>
                  {' '}lớp học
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

      {/* Detail Modal */}
      {showDetailModal && selectedClassroom && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold">{selectedClassroom.name}</h2>
                  <p className="text-blue-100 mt-1">
                    {selectedClassroom.academicYear} • {selectedClassroom.semester} • {selectedClassroom.teacherName}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowDetailModal(false)
                    setSelectedClassroom(null)
                    setStudents([])
                  }}
                  className="text-white hover:text-gray-200 p-2 rounded-full hover:bg-black hover:bg-opacity-20 transition"
                >
                  <MdClose size={24} />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              {/* Classroom Info */}
              <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-3">Thông tin lớp học</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Trạng thái:</span>
                    <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                      selectedClassroom.isActive 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {selectedClassroom.isActive ? 'Hoạt động' : 'Không hoạt động'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-600">Ngày tạo:</span>
                    <span className="ml-2 font-medium">
                      {new Date(selectedClassroom.createdAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                </div>
                {selectedClassroom.description && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <span className="text-gray-600 font-medium">Mô tả:</span>
                    <p className="text-gray-700 mt-1">{selectedClassroom.description}</p>
                  </div>
                )}
              </div>

              {/* Students List */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <MdPeople size={20} />
                    Danh sách học sinh ({students.length})
                  </h3>
                  {students.length > 0 && (
                    <button
                      onClick={handleExportStudents}
                      className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors"
                      title="Xuất file Excel"
                    >
                      <MdDownload size={16} />
                      Xuất Excel
                    </button>
                  )}
                </div>
                
                {loadingStudents ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  </div>
                ) : students.length > 0 ? (
                  <div className="space-y-2">
                    {students.map((student) => (
                      <div key={student._id} className="bg-gray-50 rounded-lg p-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-medium">
                            {student.fullName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{student.fullName}</p>
                            <p className="text-sm text-gray-600">{student.email}</p>
                          </div>
                        </div>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          student.status === 'active' 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-gray-100 text-gray-700'
                        }`}>
                          {student.status === 'active' ? 'Hoạt động' : 'Không hoạt động'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <MdPeople size={48} className="mx-auto mb-4 text-gray-300" />
                    <p>Chưa có học sinh nào</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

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
