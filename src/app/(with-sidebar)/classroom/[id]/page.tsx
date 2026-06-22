'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useAuth } from '../../../contexts/authContext'
import MaterialManager from '../../../components/classroom/MaterialManager'
import ClassroomMaterialManager from '../../../components/classroom/ClassroomMaterialManager'
import AIChat from '../../../components/classroom/AIChat'
import JitsiMeeting from '../../../components/classroom/JitsiMeeting'
import StudentTestsTab from '../../../components/classroom/StudentTestsTab'
import {
  BookOpen,
  Users,
  Bell,
  Video,
  Settings,
  ArrowLeft,
  Clock,
  Calendar,
  FileText,
  LogOut,
  ExternalLink
} from 'lucide-react'
import { MdAssignment } from 'react-icons/md'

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

interface Material {
  _id: string
  lessonId: string
  classroomId: string
  title: string
  description: string
  fileName: string
  originalName: string
  fileSize: number
  mimeType: string
  filePath: string
  downloadUrl: string
  isActive: boolean
  uploadedBy: string
  uploadedAt: string
}

interface Student {
  _id: string
  userId: string
  username: string
  fullName: string
  email: string
  joinedAt: string
  status: 'active' | 'inactive'
}

interface Announcement {
  _id: string
  classroomId: string
  title: string
  content: string
  priority: 'low' | 'medium' | 'high'
  createdBy: string
  createdAt: string
}

interface MeetingRoom {
  _id: string
  classroomId: string
  title: string
  description: string
  meetingType?: 'google-meet' | 'jitsi'
  meetLink: string
  scheduledAt: string
  duration: number
  isActive: boolean
  createdBy: string
  createdAt: string
}

interface TestAttempt {
  _id: string
  attemptNumber: number
  score: number | null
  totalQuestions: number
  correctAnswers: number | null
  status: 'completed' | 'terminated-cheating' | 'terminated-time'
  timeTaken: number
  createdAt: string
  hasEssayQuestions?: boolean
  scoresPublished?: boolean
  canViewDetails: boolean
}

interface Test {
  _id: string
  title: string
  description: string
  duration: number
  totalQuestions: number
  passScore: number
  allowReview: boolean
  allowRetake: boolean
  maxAttempts: number
  isActive: boolean
  startDate: string | null
  endDate: string | null
  createdAt: string
  attempts: TestAttempt[]
}

export default function StudentClassroomDetailPage() {
  const { user } = useAuth()
  const router = useRouter()
  const params = useParams()
  const classroomId = params.id as string

  const [classroom, setClassroom] = useState<Classroom | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [meetings, setMeetings] = useState<MeetingRoom[]>([])
  const [classroomMaterials, setClassroomMaterials] = useState<any[]>([])
  const [tests, setTests] = useState<Test[]>([])
  const [tabStats, setTabStats] = useState<Record<string, number>>({})
  const [activeTab, setActiveTab] = useState<'lessons' | 'students' | 'announcements' | 'meetings' | 'materials' | 'tests'>('announcements')
  const [loading, setLoading] = useState(true)
  const [testsLoading, setTestsLoading] = useState(false)
  const [showLeaveModal, setShowLeaveModal] = useState(false)
  const [showJitsiModal, setShowJitsiModal] = useState(false)
  const [activeJitsiRoom, setActiveJitsiRoom] = useState<string | null>(null)
  const [activeJitsiMeeting, setActiveJitsiMeeting] = useState<MeetingRoom | null>(null)
  const [loadedTabs, setLoadedTabs] = useState<Set<string>>(new Set())

  const fetchClassroom = useCallback(async () => {
    if (!classroomId) return

    try {
      const response = await fetch(`/api/classroom/${classroomId}`)
      if (response.ok) {
        const data = await response.json()
        setClassroom(data.classroom)
      }
    } catch (error) {
      console.error('Error fetching classroom:', error)
    }
  }, [classroomId])

  const fetchLessons = useCallback(async () => {
    if (!classroomId) return

    try {
      console.log('Fetching lessons for classroom:', classroomId)
      const response = await fetch(`/api/lesson?classroomId=${classroomId}`)
      if (response.ok) {
        const data = await response.json()
        console.log('Lessons data:', data)
        // For students, show all lessons (they can see published and unpublished)
        setLessons(data.lessons || [])
      } else {
        console.error('Failed to fetch lessons:', response.status)
      }
    } catch (error) {
      console.error('Error fetching lessons:', error)
    }
  }, [classroomId])

  const fetchStudents = useCallback(async () => {
    if (!classroomId) return

    try {
      const response = await fetch(`/api/classroom/${classroomId}/students`)
      if (response.ok) {
        const data = await response.json()
        setStudents(data.students || [])
      }
    } catch (error) {
      console.error('Error fetching students:', error)
    }
  }, [classroomId])

  const fetchAnnouncements = useCallback(async () => {
    if (!classroomId) return

    try {
      const response = await fetch(`/api/classroom/${classroomId}/announcements`)
      if (response.ok) {
        const data = await response.json()
        setAnnouncements(data.announcements || [])
      } else {
        // Không cần log lỗi ra console, chỉ set empty array
        setAnnouncements([])
      }
    } catch (error) {
      // Bỏ qua lỗi, set empty array
      setAnnouncements([])
    }
  }, [classroomId])

  const fetchMeetings = useCallback(async () => {
    if (!classroomId) return

    try {
      const response = await fetch(`/api/classroom/${classroomId}/meetings`)
      if (response.ok) {
        const data = await response.json()
        setMeetings(data.meetings || [])
      }
    } catch (error) {
      console.error('Error fetching meetings:', error)
    }
  }, [classroomId])

  const fetchClassroomMaterials = useCallback(async () => {
    if (!classroomId) return

    try {
      const response = await fetch(`/api/classroom/${classroomId}/materials`)
      if (response.ok) {
        const data = await response.json()
        setClassroomMaterials(data.materials || [])
      }
    } catch (error) {
      console.error('Error fetching classroom materials:', error)
    }
  }, [classroomId])

  const fetchTests = useCallback(async () => {
    if (!classroomId || !user?.id) return

    try {
      setTestsLoading(true)
      const userId = user?.id || (user as any)?._id
      console.log('Fetching tests for classroom:', classroomId, 'user:', userId)
      const response = await fetch(`/api/classroom/${classroomId}/student-tests?userId=${userId}`)
      if (response.ok) {
        const data = await response.json()
        console.log('Fetched tests:', data)
        setTests(data.tests || [])
      } else {
        console.error('Failed to fetch tests:', response.status)
        const errorData = await response.json()
        console.error('Error details:', errorData)
      }
    } catch (error) {
      console.error('Error fetching tests:', error)
    } finally {
      setTestsLoading(false)
    }
  }, [classroomId, user])

  const fetchTabStats = useCallback(async () => {
    if (!classroomId) return
    try {
      const userId = user?.id || (user as any)?._id
      const response = await fetch(`/api/classroom/${classroomId}/stats${userId ? `?userId=${userId}` : ''}`)
      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          setTabStats(data.stats)
        }
      }
    } catch (error) {
      console.error('Error fetching tab stats:', error)
    }
  }, [classroomId, user])

  // Tải thông tin lớp học và tab mặc định (Thông báo) ban đầu
  useEffect(() => {
    const loadInitialData = async () => {
      setLoading(true)
      await Promise.all([
        fetchClassroom(),
        fetchAnnouncements(),
        fetchTabStats()
      ])
      setLoadedTabs(new Set(['announcements']))
      setLoading(false)
    }

    if (classroomId && user) {
      loadInitialData()
    }
  }, [classroomId, user, fetchClassroom, fetchAnnouncements, fetchTabStats])

  // Tải dữ liệu các tab khác theo cơ chế Lazy Loading
  useEffect(() => {
    if (!classroomId || !user || loading) return

    const loadTabDetails = async () => {
      if (loadedTabs.has(activeTab)) return

      // Gọi API tải dữ liệu riêng cho tab đang được chọn
      switch (activeTab) {
        case 'lessons':
          await fetchLessons()
          break
        case 'students':
          await fetchStudents()
          break
        case 'meetings':
          await fetchMeetings()
          break
        case 'materials':
          await fetchClassroomMaterials()
          break
        case 'tests':
          await fetchTests()
          break
        case 'announcements':
          await fetchAnnouncements()
          break
      }

      setLoadedTabs(prev => {
        const newSet = new Set(prev)
        newSet.add(activeTab)
        return newSet
      })
    }

    loadTabDetails()
  }, [classroomId, user, activeTab, loadedTabs, loading, fetchLessons, fetchStudents, fetchMeetings, fetchClassroomMaterials, fetchTests, fetchAnnouncements])

  const handleLessonSelect = (lesson: Lesson) => {
    router.push(`/lesson/${lesson._id}`)
  }

  const handleLeaveClassroom = async () => {
    try {
      const response = await fetch(`/api/classroom/${classroomId}/students/${user?.id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        setShowLeaveModal(false)
        router.push('/online-classroom')
        alert('Đã rời khỏi lớp học')
      }
    } catch (error) {
      console.error('Error leaving classroom:', error)
      alert('Lỗi khi rời khỏi lớp học')
    }
  }

  // Tính số bài kiểm tra chưa làm (bao gồm cả chưa bắt đầu và đang khả dụng)
  const getAvailableTestsCount = () => {
    const now = new Date()
    return tests.filter(test => {
      // Kiểm tra đã làm chưa
      if (test.attempts.length > 0) return false

      // Kiểm tra trạng thái active
      if (!test.isActive) return false

      // Kiểm tra thời gian kết thúc (chỉ loại bỏ bài đã hết hạn)
      if (test.endDate) {
        const endDate = new Date(test.endDate)
        if (now > endDate) return false
      }

      // Không kiểm tra startDate - cho phép hiển thị cả bài chưa bắt đầu
      return true
    }).length
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200'
      case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200'
      case 'low': return 'text-green-600 bg-green-50 border-green-200'
      default: return 'text-gray-600 bg-gray-50 border-gray-200'
    }
  }

  const getPriorityText = (priority: string) => {
    switch (priority) {
      case 'high': return 'Quan trọng'
      case 'medium': return 'Bình thường'
      case 'low': return 'Thấp'
      default: return 'Bình thường'
    }
  }

  const getTabCount = (tabId: string) => {
    if (!loadedTabs.has(tabId)) {
      return tabStats[tabId] !== undefined ? tabStats[tabId] : '...'
    }
    switch (tabId) {
      case 'announcements':
        return announcements.length
      case 'lessons':
        return lessons.length
      case 'materials':
        return classroomMaterials.length
      case 'tests':
        return getAvailableTestsCount()
      case 'meetings':
        return meetings.length
      case 'students':
        return students.length
      default:
        return 0
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!classroom) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-gray-600">Không tìm thấy lớp học</p>
          <button
            onClick={() => router.push('/online-classroom')}
            className="mt-4 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            Quay lại danh sách lớp học
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex">
      <main className="flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-4 mb-4">
            <button
              onClick={() => router.push('/online-classroom')}
              className="flex items-center gap-2 text-blue-600 hover:text-blue-700"
            >
              <ArrowLeft className="w-5 h-5" />
              Quay lại danh sách lớp học
            </button>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div className="bg-blue-100 p-3 rounded-lg">
                  <BookOpen className="w-8 h-8 text-blue-600" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 mb-1">{classroom.name}</h1>
                  <p className="text-gray-600 mb-2">{classroom.subject}</p>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span>Giảng viên: {classroom.teacherName}</span>
                    <span className="flex items-center gap-1">
                      <Users className="w-4 h-4" />
                      {(classroom.students || []).length} sinh viên
                    </span>
                    <span>Mã: {classroom.classCode}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowLeaveModal(true)}
                className="flex items-center gap-2 text-red-600 hover:text-red-700 border border-red-200 px-4 py-2 rounded-lg hover:bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                Rời lớp
              </button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow-sm mb-6">
          <div className="border-b border-gray-200">
            <nav className="flex space-x-8 px-6">
              {[
                { id: 'announcements', label: 'Thông báo', icon: Bell, count: getTabCount('announcements') },
                { id: 'lessons', label: 'Bài học', icon: BookOpen, count: getTabCount('lessons') },
                { id: 'materials', label: 'Tài liệu chung', icon: FileText, count: getTabCount('materials') },
                { id: 'tests', label: 'Kiểm tra', icon: MdAssignment, count: getTabCount('tests') },
                { id: 'meetings', label: 'Phòng họp', icon: Video, count: getTabCount('meetings') },
                { id: 'students', label: 'Sinh viên', icon: Users, count: getTabCount('students') },
              ].map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm ${activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                      }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label} ({tab.count})
                  </button>
                )
              })}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {!loadedTabs.has(activeTab) ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : (
              <>
                {activeTab === 'lessons' && (
                  <div className="space-y-4">
                    {lessons.length === 0 ? (
                      <div className="text-center py-8">
                        <BookOpen className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                        <p className="text-gray-500">Chưa có bài học nào được công bố</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {lessons.map((lesson) => (
                          <div
                            key={lesson._id}
                            className="border rounded-lg p-4 cursor-pointer transition-colors border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                            onClick={() => handleLessonSelect(lesson)}
                          >
                            <div className="flex items-start gap-3">
                              <div className="bg-green-100 p-2 rounded">
                                <FileText className="w-5 h-5 text-green-600" />
                              </div>
                              <div className="flex-1">
                                <h4 className="font-medium text-gray-900 mb-1">{lesson.title}</h4>
                                <p className="text-sm text-gray-600 mb-2">{lesson.description || 'Không có mô tả'}</p>
                                <span className="text-xs text-gray-500">
                                  Bài {lesson.order}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'students' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {students.map((student) => (
                        <div key={student._id} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-center gap-3">
                            <div className="bg-purple-100 p-2 rounded-full">
                              <Users className="w-5 h-5 text-purple-600" />
                            </div>
                            <div>
                              <h4 className="font-medium text-gray-900">{student.fullName}</h4>
                              <p className="text-sm text-gray-600">{student.email}</p>
                              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${student.status === 'active'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-gray-100 text-gray-800'
                                }`}>
                                {student.status === 'active' ? 'Hoạt động' : 'Không hoạt động'}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'announcements' && (
                  <div className="space-y-4">
                    {announcements.length === 0 ? (
                      <div className="text-center py-8">
                        <Bell className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                        <p className="text-gray-500">Chưa có thông báo nào</p>
                      </div>
                    ) : (
                      announcements.map((announcement) => (
                        <div key={announcement._id} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-start justify-between mb-3">
                            <h4 className="font-medium text-gray-900">{announcement.title}</h4>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getPriorityColor(announcement.priority)}`}>
                              {getPriorityText(announcement.priority)}
                            </span>
                          </div>
                          <p className="text-gray-700 mb-3">{announcement.content}</p>
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {new Date(announcement.createdAt).toLocaleDateString('vi-VN')}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'meetings' && (
                  <div className="space-y-4">
                    {meetings.length === 0 ? (
                      <div className="text-center py-8">
                        <Video className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                        <p className="text-gray-500">Chưa có phòng họp nào</p>
                      </div>
                    ) : (
                      meetings.map((meeting) => (
                        <div key={meeting._id} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <h4 className="font-medium text-gray-900 mb-1">{meeting.title}</h4>
                              <p className="text-gray-600 text-sm mb-2">{meeting.description}</p>
                              <div className="flex items-center gap-4 text-sm text-gray-500 mb-2">
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-4 h-4" />
                                  {new Date(meeting.scheduledAt).toLocaleString('vi-VN')}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Clock className="w-4 h-4" />
                                  {meeting.duration} phút
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${meeting.isActive
                                ? 'bg-green-100 text-green-800'
                                : 'bg-gray-100 text-gray-800'
                                }`}>
                                {meeting.isActive ? 'Đang hoạt động' : 'Chưa bắt đầu'}
                              </span>
                              {meeting.meetingType === 'jitsi' ? (
                                <button
                                  onClick={() => {
                                    setActiveJitsiRoom(meeting.meetLink)
                                    setActiveJitsiMeeting(meeting)
                                    setShowJitsiModal(true)
                                  }}
                                  className="flex items-center gap-1 bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700"
                                >
                                  <Video className="w-3 h-3" />
                                  Tham gia
                                </button>
                              ) : (
                                <a
                                  href={meeting.meetLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  Tham gia
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'materials' && (
                  <ClassroomMaterialManager
                    classroomId={classroomId}
                    materials={classroomMaterials}
                    onMaterialsUpdate={fetchClassroomMaterials}
                    isTeacherView={false}
                  />
                )}

                {activeTab === 'tests' && (
                  <StudentTestsTab
                    tests={tests}
                    loading={testsLoading}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {/* Leave Classroom Modal */}
      {showLeaveModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl border border-white/20 relative overflow-hidden">
            {/* Glass morphism gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/20 to-white/10 pointer-events-none"></div>

            {/* Content */}
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-orange-100/80 backdrop-blur-sm rounded-full flex items-center justify-center border border-orange-200/50">
                  <LogOut className="w-6 h-6 text-orange-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">Xác nhận rời lớp học</h3>
                  <p className="text-sm text-gray-600">Bạn có thể tham gia lại sau</p>
                </div>
              </div>

              <div className="mb-6">
                <p className="text-gray-700 mb-4">
                  Bạn có chắc chắn muốn rời khỏi lớp học <strong>"{classroom?.name}"</strong>?
                </p>
                <div className="bg-orange-50/80 backdrop-blur-sm border border-orange-200/50 rounded-xl p-4">
                  <p className="text-sm text-orange-700 font-medium mb-3">Lưu ý:</p>
                  <ul className="text-sm text-orange-600 space-y-1">
                    <li>• Bạn sẽ không nhận được thông báo từ lớp</li>
                    <li>• Không thể truy cập tài liệu và bài học</li>
                    <li>• Cần mã lớp để tham gia lại</li>
                  </ul>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowLeaveModal(false)}
                  className="flex-1 px-4 py-3 bg-white/60 backdrop-blur-sm border border-white/40 rounded-xl hover:bg-white/80 transition-all duration-200 text-gray-700 font-medium"
                >
                  Hủy bỏ
                </button>
                <button
                  onClick={handleLeaveClassroom}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl hover:from-orange-600 hover:to-orange-700 transition-all duration-200 font-medium shadow-lg"
                >
                  Rời lớp
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Jitsi Meeting Modal */}
      {showJitsiModal && activeJitsiRoom && activeJitsiMeeting && (
        <div className="fixed inset-0 bg-black z-50">
          <div className="w-full h-full flex flex-col">
            <div className="flex items-center justify-between px-6 py-3 bg-gray-900 border-b border-gray-700">
              <h3 className="text-lg font-semibold text-white">Phòng họp: {activeJitsiMeeting.title}</h3>
              <button
                onClick={() => {
                  setShowJitsiModal(false)
                  setActiveJitsiRoom(null)
                  setActiveJitsiMeeting(null)
                }}
                className="text-gray-300 hover:text-white p-2 rounded-lg hover:bg-gray-800 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1">
              <JitsiMeeting
                roomName={activeJitsiRoom}
                displayName={user?.fullName || 'Guest'}
                userEmail={user?.email}
                isModerator={false}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
