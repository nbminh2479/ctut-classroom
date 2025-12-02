'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/authContext'
import GlassModal from '../common/GlassModal'
import { 
  Plus, 
  BookOpen, 
  Users, 
  Clock, 
  MoreVertical, 
  Eye, 
  MessageCircle,
  Upload,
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

interface StudentClassroomManagerProps {
  onClassroomSelect: (classroom: Classroom) => void
  onLessonSelect: (lesson: Lesson) => void
}

export default function StudentClassroomManager({ onClassroomSelect, onLessonSelect }: StudentClassroomManagerProps) {
  const { user } = useAuth()
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [selectedClassroom, setSelectedClassroom] = useState<Classroom | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [showJoinClassroom, setShowJoinClassroom] = useState(false)
  const [loading, setLoading] = useState(true)
  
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
      const response = await fetch(`/api/classroom/student?studentId=${user?.id}`)
      if (response.ok) {
        const data = await response.json()
        setClassrooms(data.classrooms || [])
      }
    } catch (error) {
      console.error('Error fetching student classrooms:', error)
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
          title: 'Lỗi',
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
          title: 'Lỗi',
          message: joinData.message || 'Không thể tham gia lớp học'
        })
      }
    } catch (error) {
      console.error('Error joining classroom:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Lỗi kết nối: Không thể tham gia lớp học'
      })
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
          <h2 className="text-xl font-bold text-gray-900">Lớp học của tôi</h2>
          <button
            onClick={() => setShowJoinClassroom(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Tham gia lớp học
          </button>
        </div>
      </div>

      <div className="flex h-96">
        {/* Classrooms List */}
        <div className="w-1/2 border-r border-gray-200">
          <div className="p-4">
            <h3 className="font-semibold text-gray-700 mb-3">Lớp học đã tham gia</h3>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {classrooms.length === 0 ? (
                <div className="text-center text-gray-500 mt-8">
                  <Users className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p className="text-sm">Bạn chưa tham gia lớp học nào</p>
                  <button
                    onClick={() => setShowJoinClassroom(true)}
                    className="text-blue-600 hover:text-blue-700 text-sm mt-2"
                  >
                    Tham gia lớp học ngay
                  </button>
                </div>
              ) : (
                classrooms.map((classroom) => (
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
                        <p className="text-xs text-gray-500 mb-1">Giáo viên: {classroom.teacherName}</p>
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
                            <Eye className="w-3 h-3" />
                            Xem chi tiết
                          </button>
                          <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2">
                            <MessageCircle className="w-3 h-3" />
                            Xem chat
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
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
            </div>
            {selectedClassroom ? (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {lessons.map((lesson) => (
                  <div
                    key={lesson._id}
                    className="p-3 rounded-lg hover:bg-gray-50 cursor-pointer border border-transparent hover:border-gray-200 transition-colors group"
                    onClick={() => onLessonSelect(lesson)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <BookOpen className="w-4 h-4 text-green-600" />
                          <h4 className="font-medium text-gray-900 text-sm">{lesson.title}</h4>
                        </div>
                        <p className="text-xs text-gray-600 mb-2">{lesson.description}</p>
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <Upload className="w-3 h-3" />
                            {lesson.materials?.length || 0} tài liệu
                          </span>
                          <span className="px-2 py-1 rounded-full bg-green-100 text-green-700">
                            Đã xuất bản
                          </span>
                        </div>
                      </div>
                      <div className="relative group/dropdown">
                        <button className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-gray-200 transition-all">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        <div className="absolute right-0 top-8 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-10 hidden group-hover/dropdown:block">
                          <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2">
                            <Eye className="w-3 h-3" />
                            Xem bài học
                          </button>
                          <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2">
                            <Upload className="w-3 h-3" />
                            Xem tài liệu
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

      {/* Join Classroom Modal */}
      {showJoinClassroom && (
        <JoinClassroomModal
          onClose={() => setShowJoinClassroom(false)}
          onSubmit={handleJoinClassroom}
        />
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

// Join Classroom Modal
function JoinClassroomModal({ onClose, onSubmit }: {
  onClose: () => void
  onSubmit: (data: any) => void
}) {
  const [formData, setFormData] = useState({
    classCode: ''
  })
  
  const [modal, setModal] = useState<{
    isOpen: boolean
    type: 'success' | 'error' | 'warning' | 'info' | 'confirm'
    title: string
    message: string
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: ''
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.classCode.trim()) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu thông tin',
        message: 'Vui lòng nhập mã lớp học'
      })
      return
    }
    onSubmit(formData)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-96">
        <h3 className="text-lg font-bold mb-4">Tham gia lớp học</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mã lớp học *
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                required
                value={formData.classCode}
                onChange={(e) => setFormData({ ...formData, classCode: e.target.value.toUpperCase() })}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ví dụ: ABC123"
                maxLength={6}
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Hỏi giáo viên để lấy mã lớp học
            </p>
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
              className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Tham gia
            </button>
          </div>
        </form>
        
        {/* Glass Modal */}
        <GlassModal
          isOpen={modal.isOpen}
          onClose={() => setModal({ ...modal, isOpen: false })}
          title={modal.title}
          message={modal.message}
          type={modal.type}
        />
      </div>
    </div>
  )
}
