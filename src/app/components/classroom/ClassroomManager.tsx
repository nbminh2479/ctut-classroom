'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/authContext'
import { 
  Plus, 
  BookOpen, 
  Users, 
  Clock, 
  MoreVertical, 
  Edit, 
  Trash2,
  FileText,
  Upload,
  MessageCircle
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

interface ClassroomManagerProps {
  onClassroomSelect: (classroom: Classroom) => void
  onLessonSelect: (lesson: Lesson) => void
}

export default function ClassroomManager({ onClassroomSelect, onLessonSelect }: ClassroomManagerProps) {
  const { user } = useAuth()
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [selectedClassroom, setSelectedClassroom] = useState<Classroom | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [showCreateClassroom, setShowCreateClassroom] = useState(false)
  const [showCreateLesson, setShowCreateLesson] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user) {
      fetchClassrooms()
    }
  }, [user])

  useEffect(() => {
    if (selectedClassroom) {
      fetchLessons(selectedClassroom._id)
    }
  }, [selectedClassroom])

  const fetchClassrooms = async () => {
    try {
      const response = await fetch(`/api/classroom?teacherId=${user?.id}`)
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
        setLessons(data.lessons || [])
      }
    } catch (error) {
      console.error('Error fetching lessons:', error)
    }
  }

  const handleCreateClassroom = async (formData: any) => {
    try {
      console.log('Creating classroom with data:', formData)
      console.log('User context:', user)

      const requestBody = {
        ...formData,
        teacherId: user?.id,
        teacherName: user?.fullName || user?.username || user?.email
      }

      console.log('Request body:', requestBody)

      const response = await fetch('/api/classroom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      })

      const data = await response.json()
      console.log('Response:', response.status, data)

      if (response.ok) {
        setShowCreateClassroom(false)
        fetchClassrooms()
        alert('Tạo lớp học thành công!')
      } else {
        alert(`Lỗi: ${data.message || 'Không thể tạo lớp học'}`)
      }
    } catch (error) {
      console.error('Error creating classroom:', error)
      alert('Lỗi kết nối: Không thể tạo lớp học')
    }
  }

  const handleCreateLesson = async (formData: any) => {
    if (!selectedClassroom) return

    try {
      const response = await fetch('/api/lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          classroomId: selectedClassroom._id,
          createdBy: user?.id
        })
      })

      if (response.ok) {
        setShowCreateLesson(false)
        fetchLessons(selectedClassroom._id)
      }
    } catch (error) {
      console.error('Error creating lesson:', error)
    }
  }

  const handleDeleteClassroom = async (classroomId: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa lớp học này? Tất cả bài học và tài liệu sẽ bị xóa.')) {
      return
    }

    try {
      const response = await fetch(`/api/classroom/${classroomId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        fetchClassrooms()
        if (selectedClassroom?._id === classroomId) {
          setSelectedClassroom(null)
          setLessons([])
        }
      }
    } catch (error) {
      console.error('Error deleting classroom:', error)
    }
  }

  const handleDeleteLesson = async (lessonId: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa bài học này? Tất cả tài liệu sẽ bị xóa.')) {
      return
    }

    try {
      const response = await fetch(`/api/lesson/${lessonId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        if (selectedClassroom) {
          fetchLessons(selectedClassroom._id)
        }
      }
    } catch (error) {
      console.error('Error deleting lesson:', error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow-lg">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">Quản lý lớp học</h2>
          <button
            onClick={() => setShowCreateClassroom(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Tạo lớp học
          </button>
        </div>
      </div>

      <div className="flex h-96">
        {/* Classrooms List */}
        <div className="w-1/2 border-r border-gray-200">
          <div className="p-4">
            <h3 className="font-semibold text-gray-700 mb-3">Lớp học của tôi</h3>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {classrooms.map((classroom) => (
                <div
                  key={classroom._id}
                  className={`p-3 rounded-lg cursor-pointer transition-colors group ${
                    selectedClassroom?._id === classroom._id
                      ? 'bg-blue-50 border border-blue-200'
                      : 'hover:bg-gray-50 border border-transparent'
                  }`}
                  onClick={() => {
                    setSelectedClassroom(classroom)
                    onClassroomSelect(classroom)
                  }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <BookOpen className="w-4 h-4 text-blue-600" />
                        <h4 className="font-medium text-gray-900 text-sm">{classroom.name}</h4>
                      </div>
                      <p className="text-xs text-gray-600 mb-1">{classroom.subject}</p>
                      {classroom.academicYear && classroom.semester && (
                        <p className="text-xs text-blue-600 mb-1">
                          {classroom.academicYear} - {classroom.semester}
                        </p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {classroom.students?.length || 0} học sinh
                        </span>
                        <span>Mã: {classroom.classCode}</span>
                      </div>
                    </div>
                    <div className="relative group/dropdown">
                      <button className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-gray-200 transition-all">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      <div className="absolute right-0 top-8 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-10 hidden group-hover/dropdown:block">
                        <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2">
                          <Edit className="w-3 h-3" />
                          Chỉnh sửa
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteClassroom(classroom._id)
                          }}
                          className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                          Xóa
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Lessons List */}
        <div className="w-1/2">
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-700">
                {selectedClassroom ? `Bài học - ${selectedClassroom.name}` : 'Chọn lớp học'}
              </h3>
              {selectedClassroom && (
                <button
                  onClick={() => setShowCreateLesson(true)}
                  className="flex items-center gap-1 bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  Thêm bài học
                </button>
              )}
            </div>

            {selectedClassroom ? (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {lessons.map((lesson) => (
                  <div
                    key={lesson._id}
                    className="p-3 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors cursor-pointer group"
                    onClick={() => onLessonSelect(lesson)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <FileText className="w-4 h-4 text-green-600" />
                          <h4 className="font-medium text-gray-900 text-sm">{lesson.title}</h4>
                        </div>
                        <p className="text-xs text-gray-600 mb-2">{lesson.description}</p>
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <Upload className="w-3 h-3" />
                            {lesson.materials.length} tài liệu
                          </span>
                          <span className={`px-2 py-1 rounded-full ${
                            lesson.isPublished 
                              ? 'bg-green-100 text-green-700' 
                              : 'bg-yellow-100 text-yellow-700'
                          }`}>
                            {lesson.isPublished ? 'Đã xuất bản' : 'Nháp'}
                          </span>
                        </div>
                      </div>
                      <div className="relative group/dropdown">
                        <button className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-gray-200 transition-all">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        <div className="absolute right-0 top-8 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-10 hidden group-hover/dropdown:block">
                          <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2">
                            <Edit className="w-3 h-3" />
                            Chỉnh sửa
                          </button>
                          <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2">
                            <MessageCircle className="w-3 h-3" />
                            Xem chat
                          </button>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteLesson(lesson._id)
                            }}
                            className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 text-red-600"
                          >
                            <Trash2 className="w-3 h-3" />
                            Xóa
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-gray-500 mt-8">
                <BookOpen className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>Chọn một lớp học để xem các bài học</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create Classroom Modal */}
      {showCreateClassroom && (
        <CreateClassroomModal
          onClose={() => setShowCreateClassroom(false)}
          onSubmit={handleCreateClassroom}
        />
      )}

      {/* Create Lesson Modal */}
      {showCreateLesson && selectedClassroom && (
        <CreateLessonModal
          classroom={selectedClassroom}
          onClose={() => setShowCreateLesson(false)}
          onSubmit={handleCreateLesson}
        />
      )}
    </div>
  )
}

// Create Classroom Modal
function CreateClassroomModal({ onClose, onSubmit }: {
  onClose: () => void
  onSubmit: (data: any) => void
}) {
  const [formData, setFormData] = useState({
    name: '',
    subject: '',
    description: '',
    academicYear: '',
    semester: ''
  })
  const [academicPeriods, setAcademicPeriods] = useState<Array<{
    _id: string
    academicYear: string
    semester: string
    isActive: boolean
  }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAcademicPeriods()
  }, [])

  useEffect(() => {
    console.log('State updated - Loading:', loading, 'Periods length:', academicPeriods.length)
    console.log('Form data:', formData)
  }, [loading, academicPeriods, formData])

  const fetchAcademicPeriods = async () => {
    try {
      setLoading(true)
      console.log('Fetching academic periods...')
      const response = await fetch('/api/admin/academic-periods')
      console.log('Response status:', response.status)
      if (response.ok) {
        const data = await response.json()
        console.log('Academic periods data:', data)
        const periods = data.periods || []
        console.log('Periods array:', periods)
        setAcademicPeriods(periods)
        
        // Set default values to first active period if available
        const activePeriod = periods.find((p: any) => p.isActive) || periods[0]
        console.log('Active period:', activePeriod)
        if (activePeriod) {
          setFormData(prev => ({
            ...prev,
            academicYear: activePeriod.academicYear,
            semester: activePeriod.semester
          }))
        }
      } else {
        console.error('Failed to fetch academic periods:', response.statusText)
      }
    } catch (error) {
      console.error('Error fetching academic periods:', error)
    } finally {
      setLoading(false)
      console.log('Loading set to false')
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.academicYear || !formData.semester) {
      alert('Vui lòng chọn năm học và học kỳ')
      return
    }
    
    onSubmit(formData)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-96">
        <h3 className="text-lg font-bold mb-4">Tạo lớp học mới</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tên lớp học *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ví dụ: Toán 12 - Lớp A"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Môn học *
            </label>
            <input
              type="text"
              required
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ví dụ: Toán học"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mô tả
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="Mô tả về lớp học..."
            />
          </div>
          
          {/* Academic Year and Semester Selection */}
          {loading ? (
            <div className="text-center py-4">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-sm text-gray-500 mt-2">Đang tải năm học và học kỳ...</p>
            </div>
          ) : academicPeriods.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Năm học *
                </label>
                <select
                  required
                  value={formData.academicYear}
                  onChange={(e) => {
                    const selectedYear = e.target.value
                    setFormData({ ...formData, academicYear: selectedYear })
                    // Reset semester when year changes
                    const periodsForYear = academicPeriods.filter(p => p.academicYear === selectedYear)
                    if (periodsForYear.length > 0) {
                      setFormData(prev => ({ ...prev, academicYear: selectedYear, semester: periodsForYear[0].semester }))
                    }
                  }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Chọn năm học</option>
                  {[...new Set(academicPeriods.map(p => p.academicYear))].map(year => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Học kỳ *
                </label>
                <select
                  required
                  value={formData.semester}
                  onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={!formData.academicYear}
                >
                  <option value="">Chọn học kỳ</option>
                  {academicPeriods
                    .filter(p => p.academicYear === formData.academicYear)
                    .map(period => (
                      <option key={`${period.academicYear}-${period.semester}`} value={period.semester}>
                        Học kỳ {period.semester}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <p className="text-sm text-yellow-800">
                <strong>Chưa có năm học và học kỳ nào!</strong><br/>
                Vui lòng liên hệ admin để tạo năm học và học kỳ trước khi tạo lớp học.
              </p>
            </div>
          )}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Tạo lớp học
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// Create Lesson Modal
function CreateLessonModal({ classroom, onClose, onSubmit }: {
  classroom: Classroom
  onClose: () => void
  onSubmit: (data: any) => void
}) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    content: ''
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-96">
        <h3 className="text-lg font-bold mb-4">Thêm bài học mới</h3>
        <p className="text-sm text-gray-600 mb-4">Lớp: {classroom.name}</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tiêu đề bài học *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ví dụ: Bài 1: Giới thiệu"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mô tả ngắn
            </label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Mô tả ngắn về bài học"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nội dung bài học
            </label>
            <textarea
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={4}
              placeholder="Hướng dẫn, yêu cầu, mục tiêu của bài học..."
            />
          </div>
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition-colors"
            >
              Tạo bài học
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
