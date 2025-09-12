'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/authContext'
import { useRouter } from 'next/navigation'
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
  UserPlus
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
        alert(verifyData.message || 'Mã lớp học không đúng')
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
        alert('Tham gia lớp học thành công!')
      } else {
        alert(joinData.message || 'Không thể tham gia lớp học')
      }
    } catch (error) {
      console.error('Error joining classroom:', error)
      alert('Lỗi kết nối: Không thể tham gia lớp học')
    }
  }

  const handleLeaveClassroom = async (classroomId: string) => {
    if (!confirm('Bạn có chắc muốn rời khỏi lớp học này?')) {
      return
    }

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
        alert('Đã rời khỏi lớp học')
      }
    } catch (error) {
      console.error('Error leaving classroom:', error)
      alert('Lỗi khi rời khỏi lớp học')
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

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Danh sách lớp học</p>
              <p className="text-2xl font-bold text-gray-900">{classrooms.length} lớp học</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-lg">
              <BookOpen className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Bài học khả dụng</p>
              <p className="text-2xl font-bold text-gray-900">
                {classrooms.reduce((total, classroom) => {
                  // You can get lesson count from API or calculate here
                  return total + (classroom._id === selectedClassroom?._id ? lessons.length : 0)
                }, 0)} bài học
              </p>
            </div>
            <div className="bg-green-100 p-3 rounded-lg">
              <FileText className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Classroom Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {classrooms.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <BookOpen className="w-16 h-16 mx-auto text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Chưa có lớp học nào</h3>
            <p className="text-gray-600 mb-4">Tham gia lớp học để bắt đầu học tập</p>
            <button
              onClick={() => setShowJoinClassroom(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              Tham gia lớp học ngay
            </button>
          </div>
        ) : (
          classrooms.map((classroom) => (
            <div key={classroom._id} className="bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="p-6">
                {/* Classroom Status */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                    <span className="text-sm text-green-600 font-medium">Hoạt động</span>
                  </div>
                  <div className="relative group">
                    <button className="p-1 rounded hover:bg-gray-100">
                      <MoreVertical className="w-4 h-4 text-gray-400" />
                    </button>
                    <div className="absolute right-0 top-8 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-10 hidden group-hover:block min-w-[120px]">
                      <button 
                        onClick={() => router.push(`/classroom/${classroom._id}`)}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2"
                      >
                        <Eye className="w-3 h-3" />
                        Xem chi tiết
                      </button>
                      <button 
                        onClick={() => handleLeaveClassroom(classroom._id)}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 text-red-600"
                      >
                        <LogOut className="w-3 h-3" />
                        Rời lớp
                      </button>
                    </div>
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
                <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                  <span className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    {classroom.students?.length || 0} học sinh
                  </span>
                  <span>Mã: {classroom.classCode}</span>
                </div>

                {/* Description */}
                <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                  {classroom.description || 'Chưa có mô tả'}
                </p>

                {/* Action Button */}
                <button
                  onClick={() => router.push(`/classroom/${classroom._id}`)}
                  className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Vào lớp
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Join Classroom Modal */}
      {showJoinClassroom && (
        <JoinClassroomModal
          onSubmit={handleJoinClassroom}
          onClose={() => setShowJoinClassroom(false)}
        />
      )}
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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h3 className="text-lg font-semibold mb-4">Tham gia lớp học</h3>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mã lớp học
            </label>
            <input
              type="text"
              value={classCode}
              onChange={(e) => setClassCode(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Nhập mã lớp học..."
              required
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Tham gia
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
