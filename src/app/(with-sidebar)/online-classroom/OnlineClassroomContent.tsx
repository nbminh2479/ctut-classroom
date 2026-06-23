'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '../../contexts/authContext'
import GlassModal from '../../components/common/GlassModal'
import ClassroomManager from '../../components/classroom/ClassroomManager'
import StudentClassroomManager from '../../components/classroom/StudentClassroomManager'
import StudentClassroomGrid from '../../components/classroom/StudentClassroomGrid'
import MaterialManager from '../../components/classroom/MaterialManager'
import ClassroomMaterialManager from '../../components/classroom/ClassroomMaterialManager'
import AIChat from '../../components/classroom/AIChat'
import JitsiMeeting from '../../components/classroom/JitsiMeeting'
import TestDetailModal from '../../components/test/testDetailModal'
import ExportScoreComponent from '../../components/ui/exportScoreComponent'
import {
  BookOpen,
  Upload,
  MessageCircle,
  Users,
  Settings,
  BarChart3,
  Bell,
  Video,
  Edit3,
  Trash2,
  UserPlus,
  Copy,
  Check,
  Calendar,
  AlertTriangle,
  Search,
  FileText
} from 'lucide-react'
import { MdTimer, MdPeople, MdPublic, MdLock, MdBarChart, MdFileDownload, MdPlayArrow, MdGrade, MdDelete } from 'react-icons/md'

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

interface Material {
  _id: string
  lessonId: string
  classroomId: string
  title: string
  description: string
  fileName: string
  originalFileName: string
  fileSize: number
  fileType: string
  gridfsFileId: string
  extractedText: string
  uploadedBy: string
  uploadedAt: string
  isProcessed: boolean
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed'
  processingError?: string
  metadata: {
    totalPages?: number
    hasImages: boolean
    imageCount: number
    ocrPages: number[]
    extractionMethod: 'text' | 'ocr' | 'mixed'
    language: string
    processingTime: number
  }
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
  createdBy: string
  createdAt: string
  priority: 'low' | 'medium' | 'high'
  isPublished: boolean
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

export default function OnlineClassroomContent() {
  const { user } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [selectedClassroom, setSelectedClassroom] = useState<Classroom | null>(null)
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [classroomMaterials, setClassroomMaterials] = useState<any[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [meetings, setMeetings] = useState<MeetingRoom[]>([])
  const [tests, setTests] = useState<any[]>([])
  const [loadingTests, setLoadingTests] = useState(false)
  const [selectedTest, setSelectedTest] = useState<any>(null)
  const [showTestDetail, setShowTestDetail] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [exportTestId, setExportTestId] = useState<string>('')
  const [exportTestTitle, setExportTestTitle] = useState<string>('')
  const [activeTab, setActiveTab] = useState<'lessons' | 'materials' | 'tests' | 'students' | 'announcements' | 'meetings' | 'settings'>('lessons')
  const [loadingMaterials, setLoadingMaterials] = useState(false)
  const [loadingClassrooms, setLoadingClassrooms] = useState(true)
  const [loadingLessons, setLoadingLessons] = useState(false)

  // Cache tracking to avoid unnecessary API calls
  const [loadedTabs, setLoadedTabs] = useState<Set<string>>(new Set())
  const [tabStats, setTabStats] = useState({
    lessons: 0,
    tests: 0,
    students: 0,
    announcements: 0,
    materials: 0,
    meetings: 0
  })

  const [showEditModal, setShowEditModal] = useState(false)
  const [editClassroomForm, setEditClassroomForm] = useState({
    name: '',
    subject: '',
    description: '',
    academicYear: '',
    semester: ''
  })
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showCreateClassroomModal, setShowCreateClassroomModal] = useState(false)
  const [showCreateLessonModal, setShowCreateLessonModal] = useState(false)
  const [showCreateAnnouncementModal, setShowCreateAnnouncementModal] = useState(false)
  const [showCreateMeetingModal, setShowCreateMeetingModal] = useState(false)
  const [showJitsiModal, setShowJitsiModal] = useState(false)
  const [activeJitsiRoom, setActiveJitsiRoom] = useState<string | null>(null)
  const [activeJitsiMeeting, setActiveJitsiMeeting] = useState<MeetingRoom | null>(null)
  const [showAddStudentModal, setShowAddStudentModal] = useState(false)
  const [importMode, setImportMode] = useState<'single' | 'excel'>('single')
  const [excelFile, setExcelFile] = useState<File | null>(null)
  const [isUploadingExcel, setIsUploadingExcel] = useState(false)
  const [copiedClassCode, setCopiedClassCode] = useState(false)
  const [showEditLessonModal, setShowEditLessonModal] = useState(false)
  const [showDeleteLessonModal, setShowDeleteLessonModal] = useState(false)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [deletedItemsInfo, setDeletedItemsInfo] = useState<any>(null)
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null)
  const [deletingLesson, setDeletingLesson] = useState<Lesson | null>(null)
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null)
  const [editingMeeting, setEditingMeeting] = useState<MeetingRoom | null>(null)
  const [lessonActiveTab, setLessonActiveTab] = useState<'overview' | 'materials' | 'chat'>('overview')
  const [academicPeriods, setAcademicPeriods] = useState<Array<{
    _id: string
    academicYear: string
    semester: string
    isActive: boolean
  }>>([])
  const [loadingAcademicPeriods, setLoadingAcademicPeriods] = useState(false)

  // Loading states for actions
  const [isSubmittingMeeting, setIsSubmittingMeeting] = useState(false)
  const [deletingMeetingId, setDeletingMeetingId] = useState<string | null>(null)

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

  // Search states
  const [searchTerm, setSearchTerm] = useState('')
  const [searchAcademicYear, setSearchAcademicYear] = useState('')
  const [searchSemester, setSearchSemester] = useState('')

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage] = useState(9) // 3x3 grid

  // Form states
  const [classroomForm, setClassroomForm] = useState({
    name: '',
    subject: '',
    description: '',
    academicYear: '',
    semester: ''
  })
  const [lessonForm, setLessonForm] = useState({
    title: '',
    description: '',
    order: 1
  })
  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    content: '',
    priority: 'medium' as 'low' | 'medium' | 'high'
  })

  const [meetingForm, setMeetingForm] = useState({
    title: '',
    description: '',
    meetingType: 'google-meet' as 'google-meet' | 'jitsi',
    meetLink: ''
  })

  const [studentEmail, setStudentEmail] = useState('')

  // Filter classrooms based on search criteria
  const filteredClassrooms = useMemo(() => {
    return classrooms.filter(classroom => {
      const matchesSearchTerm = !searchTerm ||
        classroom.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        classroom.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
        classroom.description?.toLowerCase().includes(searchTerm.toLowerCase())

      const matchesAcademicYear = !searchAcademicYear || classroom.academicYear === searchAcademicYear
      const matchesSemester = !searchSemester || classroom.semester === searchSemester

      return matchesSearchTerm && matchesAcademicYear && matchesSemester
    })
  }, [classrooms, searchTerm, searchAcademicYear, searchSemester])

  // Pagination logic
  const totalPages = Math.ceil(filteredClassrooms.length / itemsPerPage)
  const paginatedClassrooms = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredClassrooms.slice(startIndex, endIndex)
  }, [filteredClassrooms, currentPage, itemsPerPage])

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, searchAcademicYear, searchSemester])

  const getTabCount = useCallback((tabName: keyof typeof tabStats, actualLength: number) => {
    if (!selectedClassroom) return 0;
    const isLoaded = loadedTabs.has(`${selectedClassroom._id}-${tabName === 'materials' ? 'materials' : tabName}`);
    return isLoaded ? actualLength : tabStats[tabName] || 0;
  }, [selectedClassroom, loadedTabs, tabStats]);

  const fetchTabStats = useCallback(async () => {
    if (!selectedClassroom?._id) return
    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}/stats`)
      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          setTabStats(data.stats)
        }
      }
    } catch (error) {
      console.error('Error fetching tab stats:', error)
    }
  }, [selectedClassroom?._id])

  const fetchClassrooms = useCallback(async () => {
    if (!user?.id) return

    setLoadingClassrooms(true)
    try {
      let url = '/api/classroom'
      if (user.role === 'teacher') {
        url = `/api/classroom?teacherId=${user.id}`
      }
      // For students, fetch all classrooms

      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setClassrooms(data.classrooms || [])
      }
    } catch (error) {
      console.error('Error fetching classrooms:', error)
    } finally {
      setLoadingClassrooms(false)
    }
  }, [user?.id, user?.role])

  const fetchLessons = useCallback(async () => {
    if (!selectedClassroom?._id) return

    setLoadingLessons(true)
    try {
      const response = await fetch(`/api/lesson?classroomId=${selectedClassroom._id}`)
      if (response.ok) {
        const data = await response.json()
        setLessons(data.lessons || [])
      }
    } catch (error) {
      console.error('Error fetching lessons:', error)
    } finally {
      setLoadingLessons(false)
    }
  }, [selectedClassroom?._id])

  const fetchStudents = useCallback(async () => {
    if (!selectedClassroom?._id) return

    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}/students`)
      if (response.ok) {
        const data = await response.json()
        setStudents(data.students || [])
      }
    } catch (error) {
      console.error('Error fetching students:', error)
    }
  }, [selectedClassroom?._id])

  const fetchAnnouncements = useCallback(async () => {
    if (!selectedClassroom?._id) return

    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}/announcements`)
      if (response.ok) {
        const data = await response.json()
        setAnnouncements(data.announcements || [])
      }
    } catch (error) {
      console.error('Error fetching announcements:', error)
    }
  }, [selectedClassroom?._id])

  const fetchMeetings = useCallback(async () => {
    if (!selectedClassroom?._id) return

    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}/meetings`)
      if (response.ok) {
        const data = await response.json()
        setMeetings(data.meetings || [])
      }
    } catch (error) {
      console.error('Error fetching meetings:', error)
    }
  }, [selectedClassroom?._id])

  const fetchClassroomMaterials = useCallback(async () => {
    if (!selectedClassroom?._id) return

    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}/materials`)
      if (response.ok) {
        const data = await response.json()
        setClassroomMaterials(data.materials || [])
      }
    } catch (error) {
      console.error('Error fetching classroom materials:', error)
    }
  }, [selectedClassroom?._id])

  const fetchTests = useCallback(async () => {
    if (!selectedClassroom || !user) return

    try {
      setLoadingTests(true)
      // Chỉ lấy các bài kiểm tra đã tạo trong lớp học này
      const url = `/api/classroom/${selectedClassroom._id}/tests?teacherId=${user.id}`

      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setTests(data)
        console.log(' Fetched tests for classroom:', {
          classroomId: selectedClassroom._id,
          testsCount: data.length
        })
      } else {
        console.error('Failed to fetch tests:', response.status)
      }
    } catch (error) {
      console.error('Error fetching tests:', error)
    } finally {
      setLoadingTests(false)
    }
  }, [selectedClassroom, user])

  useEffect(() => {
    fetchClassrooms()
  }, [fetchClassrooms])

  // Auto-select classroom from URL params
  useEffect(() => {
    const classroomId = searchParams.get('classroomId')
    const tab = searchParams.get('tab')

    if (classroomId && classrooms.length > 0 && !selectedClassroom) {
      const classroom = classrooms.find(c => c._id === classroomId)
      if (classroom) {
        setSelectedClassroom(classroom)
        setSelectedLesson(null)
        setLessons([])
        setMaterials([])
      }
    }

    // Set active tab if specified in URL
    if (tab && ['lessons', 'tests', 'students', 'announcements', 'meetings', 'settings'].includes(tab)) {
      setActiveTab(tab as 'lessons' | 'tests' | 'students' | 'announcements' | 'meetings' | 'settings')
    }
  }, [searchParams, classrooms, selectedClassroom])

  useEffect(() => {
    if (selectedClassroom && activeTab) {
      const cacheKey = `${selectedClassroom._id}-${activeTab}`

      // Only load if not already cached
      if (!loadedTabs.has(cacheKey)) {
        switch (activeTab) {
          case 'lessons':
            fetchLessons()
            break
          case 'tests':
            fetchTests()
            break
          case 'students':
            fetchStudents()
            break
          case 'announcements':
            fetchAnnouncements()
            break
          case 'materials':
            fetchClassroomMaterials()
            break
          case 'meetings':
            fetchMeetings()
            break
          // 'settings' doesn't need API call
        }
        // Mark this tab as loaded
        setLoadedTabs(prev => new Set(prev).add(cacheKey))
      }
    }
  }, [selectedClassroom, activeTab, fetchLessons, fetchStudents, fetchAnnouncements, fetchClassroomMaterials, fetchMeetings, fetchTests, loadedTabs])

  // Load tests by default when classroom is selected (most important)
  useEffect(() => {
    if (selectedClassroom && !activeTab) {
      const cacheKey = `${selectedClassroom._id}-tests`
      if (!loadedTabs.has(cacheKey)) {
        fetchTests() // Default tab
        setLoadedTabs(prev => new Set(prev).add(cacheKey))
      }
    }
  }, [selectedClassroom, activeTab, fetchTests, loadedTabs])

  // Clear cache and fetch stats when classroom changes
  useEffect(() => {
    if (selectedClassroom) {
      setLoadedTabs(new Set()) // Reset cache for new classroom
      fetchTabStats()
    }
  }, [selectedClassroom, fetchTabStats])

  useEffect(() => {
    if (selectedLesson) {
      fetchMaterials()
    }
  }, [selectedLesson])

  const fetchMaterials = async () => {
    if (!selectedLesson) return

    setLoadingMaterials(true)
    try {
      const response = await fetch(`/api/material?lessonId=${selectedLesson._id}`)
      if (response.ok) {
        const data = await response.json()
        setMaterials(data.materials || [])
      }
    } catch (error) {
      console.error('Error fetching materials:', error)
    } finally {
      setLoadingMaterials(false)
    }
  }

  const handleClassroomSelect = (classroom: Classroom) => {
    setSelectedClassroom(classroom)
    setSelectedLesson(null)
    setLessons([])
    setMaterials([])
    // Update URL to include classroom ID
    router.push(`/online-classroom?classroomId=${classroom._id}`)
  }

  const handleLessonSelect = (lesson: Lesson) => {
    router.push(`/lesson/${lesson._id}`)
  }

  const handleMaterialsUpdate = () => {
    fetchMaterials()
  }

  const handleBackToClassrooms = () => {
    setSelectedClassroom(null)
    setSelectedLesson(null)
    setLessons([])
    setMaterials([])
    // Clear URL params when going back to classrooms list
    router.push('/online-classroom')
  }

  const fetchAcademicPeriods = async () => {
    try {
      setLoadingAcademicPeriods(true)
      const response = await fetch('/api/admin/academic-periods')
      if (response.ok) {
        const data = await response.json()
        const periods = data.periods || []
        setAcademicPeriods(periods)

        // Set default values to first active period if available
        const activePeriod = periods.find((p: any) => p.isActive) || periods[0]
        if (activePeriod) {
          setClassroomForm(prev => ({
            ...prev,
            academicYear: activePeriod.academicYear,
            semester: activePeriod.semester
          }))
        }
      }
    } catch (error) {
      console.error('Error fetching academic periods:', error)
    } finally {
      setLoadingAcademicPeriods(false)
    }
  }

  const handleCreateClassroom = () => {
    setClassroomForm({
      name: '',
      subject: '',
      description: '',
      academicYear: '',
      semester: ''
    })
    fetchAcademicPeriods()
    setShowCreateClassroomModal(true)
  }

  const handleOpenEditModal = () => {
    if (selectedClassroom) {
      setEditClassroomForm({
        name: selectedClassroom.name || '',
        subject: selectedClassroom.subject || '',
        description: selectedClassroom.description || '',
        academicYear: selectedClassroom.academicYear || '',
        semester: selectedClassroom.semester || ''
      })
      fetchAcademicPeriods()
      setShowEditModal(true)
    }
  }

  const handleEditClassroomSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedClassroom) return

    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editClassroomForm)
      })

      if (response.ok) {
        setSuccessMessage('Chỉnh sửa thông tin lớp học thành công!')
        setShowSuccessModal(true)
        setShowEditModal(false)
        fetchClassrooms()
        setSelectedClassroom(prev => prev ? { ...prev, ...editClassroomForm } : prev)
      } else {
        const error = await response.json()
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: error.message || 'Không thể cập nhật lớp học'
        })
      }
    } catch (error) {
      console.error('Error updating classroom:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi cập nhật lớp học'
      })
    }
  }

  const handleSubmitClassroom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    if (!classroomForm.academicYear || !classroomForm.semester) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu thông tin',
        message: 'Vui lòng chọn năm học và học kỳ'
      })
      return
    }

    try {
      const response = await fetch('/api/classroom', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: classroomForm.name,
          subject: classroomForm.subject,
          description: classroomForm.description,
          academicYear: classroomForm.academicYear,
          semester: classroomForm.semester,
          teacherId: user.id,
          teacherName: user.fullName || user.username
        })
      })

      if (response.ok) {
        setShowCreateClassroomModal(false)
        fetchClassrooms() // Refresh classrooms list
        setClassroomForm({ name: '', subject: '', description: '', academicYear: '', semester: '' })
      } else {
        console.error('Failed to create classroom')
      }
    } catch (error) {
      console.error('Error creating classroom:', error)
    }
  }

  const handleCreateLesson = () => {
    setLessonForm({
      title: '',
      description: '',
      order: lessons.length + 1
    })
    setShowCreateLessonModal(true)
  }

  const handleSubmitLesson = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedClassroom || !user) return

    try {
      const response = await fetch('/api/lesson', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          classroomId: selectedClassroom._id,
          title: lessonForm.title,
          description: lessonForm.description,
          createdBy: user.id || user.email
        })
      })

      if (response.ok) {
        setShowCreateLessonModal(false)
        fetchLessons() // Refresh lessons list
        setLessonForm({ title: '', description: '', order: 1 })
      } else {
        console.error('Failed to create lesson')
      }
    } catch (error) {
      console.error('Error creating lesson:', error)
    }
  }

  const handleCreateAnnouncement = () => {
    setShowCreateAnnouncementModal(true)
  }

  const handleCreateMeeting = () => {
    setShowCreateMeetingModal(true)
  }

  const handleAddStudent = () => {
    setShowAddStudentModal(true)
  }

  const handleDeleteClassroom = async () => {
    if (!selectedClassroom) return

    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        setShowDeleteModal(false)
        // Redirect to classroom list and reload page to clear all state
        window.location.href = '/online-classroom'
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: 'Có lỗi xảy ra khi xóa lớp học'
        })
      }
    } catch (error) {
      console.error('Error deleting classroom:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi xóa lớp học'
      })
    }
  }

  const handleEditLesson = (lesson: Lesson, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent lesson select
    setEditingLesson(lesson)
    setLessonForm({
      title: lesson.title,
      description: lesson.description,
      order: lesson.order
    })
    setShowEditLessonModal(true)
  }

  const handleDeleteLesson = (lesson: Lesson, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent lesson select
    setDeletingLesson(lesson)
    setShowDeleteLessonModal(true)
  }

  const handleSubmitEditLesson = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingLesson || !selectedClassroom) return

    try {
      const response = await fetch(`/api/lesson/${editingLesson._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: lessonForm.title,
          description: lessonForm.description,
          order: lessonForm.order
        })
      })

      if (response.ok) {
        setShowEditLessonModal(false)
        setEditingLesson(null)
        fetchLessons() // Refresh lessons list
        setLessonForm({ title: '', description: '', order: 1 })
        setModal({
          isOpen: true,
          type: 'success',
          title: 'Thành công',
          message: 'Cập nhật bài học thành công!'
        })
      } else {
        const errorData = await response.json()
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: `Lỗi: ${errorData.error || 'Không thể cập nhật bài học'}`
        })
      }
    } catch (error) {
      console.error('Error updating lesson:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi cập nhật bài học'
      })
    }
  }

  const handleConfirmDeleteLesson = async () => {
    if (!deletingLesson) return

    try {
      const response = await fetch(`/api/lesson/${deletingLesson._id}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        const result = await response.json()
        setShowDeleteLessonModal(false)
        setDeletingLesson(null)
        fetchLessons() // Refresh lessons list

        // Show success modal with details
        const { deletedItems } = result
        setSuccessMessage('Xóa bài học thành công!')
        setDeletedItemsInfo(deletedItems)
        setShowSuccessModal(true)
      } else {
        const errorData = await response.json()
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: `Lỗi: ${errorData.error || 'Không thể xóa bài học'}`
        })
      }
    } catch (error) {
      console.error('Error deleting lesson:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi xóa bài học'
      })
    }
  }

  // Announcement handlers
  const handleCreateAnnouncementSubmit = async () => {
    if (!selectedClassroom || !announcementForm.title || !announcementForm.content) return

    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}/announcements`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...announcementForm,
          createdBy: user?.id
        }),
      })

      if (response.ok) {
        setShowCreateAnnouncementModal(false)
        setAnnouncementForm({ title: '', content: '', priority: 'medium' })
        fetchAnnouncements()
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: 'Có lỗi xảy ra khi tạo thông báo'
        })
      }
    } catch (error) {
      console.error('Error creating announcement:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi tạo thông báo'
      })
    }
  }

  const handleEditAnnouncement = (announcement: Announcement) => {
    setEditingAnnouncement(announcement)
    setAnnouncementForm({
      title: announcement.title,
      content: announcement.content,
      priority: announcement.priority
    })
    setShowCreateAnnouncementModal(true)
  }

  const handleUpdateAnnouncement = async () => {
    if (!editingAnnouncement || !announcementForm.title || !announcementForm.content) return

    try {
      const response = await fetch(`/api/classroom/${selectedClassroom?._id}/announcements/${editingAnnouncement._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(announcementForm),
      })

      if (response.ok) {
        setShowCreateAnnouncementModal(false)
        setEditingAnnouncement(null)
        setAnnouncementForm({ title: '', content: '', priority: 'medium' })
        fetchAnnouncements()
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: 'Có lỗi xảy ra khi cập nhật thông báo'
        })
      }
    } catch (error) {
      console.error('Error updating announcement:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi cập nhật thông báo'
      })
    }
  }

  const handleDeleteAnnouncement = async (announcementId: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: 'Bạn có chắc chắn muốn xóa thông báo này?',
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/classroom/${selectedClassroom?._id}/announcements/${announcementId}`, {
            method: 'DELETE',
          })

          if (response.ok) {
            fetchAnnouncements()
          } else {
            setModal({
              isOpen: true,
              type: 'error',
              title: 'Lỗi',
              message: 'Có lỗi xảy ra khi xóa thông báo'
            })
          }
        } catch (error) {
          console.error('Error deleting announcement:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi',
            message: 'Có lỗi xảy ra khi xóa thông báo'
          })
        }
      }
    })
  }

  const handleCreateTest = () => {
    // Navigate to create test with classroom context
    router.push(`/new-test?classroomId=${selectedClassroom?._id}&classroomName=${encodeURIComponent(selectedClassroom?.name || '')}`)
  }

  const handleViewTestDetail = async (test: any) => {
    try {
      const testId = test._id || test.id
      const response = await fetch(`/api/teacher/tests/${testId}`)

      if (response.ok) {
        const data = await response.json()
        setSelectedTest(data)
        setShowTestDetail(true)
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: 'Không thể tải thông tin chi tiết bài kiểm tra'
        })
      }
    } catch (error) {
      console.error('Error fetching test detail:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi tải thông tin'
      })
    }
  }

  const handleExportScores = (test: any) => {
    if (!user?.id) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Cảnh báo',
        message: 'Bạn cần đăng nhập để xuất điểm'
      })
      return
    }
    const testId = test._id || test.id
    setExportTestId(testId!)
    setExportTestTitle(test.title)
    setShowExportModal(true)
  }

  const handlePreviewTest = (test: any) => {
    if (!user?.id) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Cảnh báo',
        message: 'Bạn cần đăng nhập để xem thử bài kiểm tra'
      })
      return
    }

    const testId = test._id || test.id
    const previewUrl = `/take-test/${testId}?teacherOverride=true&userId=${user.id}`
    window.open(previewUrl, '_blank')
  }

  const handleGradeTest = (test: any) => {
    const testId = test._id || test.id
    router.push(`/test-grading/${testId}`)
  }

  const getTestStatus = (test: any) => {
    const now = new Date()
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

  const handleTakeTest = (testId: string) => {
    router.push(`/take-test/${testId}`)
  }

  const handleViewTestResults = (testId: string) => {
    router.push(`/test-result?testId=${testId}`)
  }

  const handleEditTest = (testId: string) => {
    router.push(`/test-management?testId=${testId}&action=edit`)
  }

  const handleDeleteTest = async (testId: string, testTitle: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: `Bạn có chắc chắn muốn xóa bài kiểm tra "${testTitle}"?`,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/test/${testId}`, {
            method: 'DELETE',
          })

          if (response.ok) {
            const data = await response.json()

            // Hiển thị thông báo tùy theo loại kết quả
            if (data.type === 'deleted') {
              setSuccessMessage('Xóa bài kiểm tra thành công!')
            } else if (data.type === 'hidden') {
              setSuccessMessage(`Bài kiểm tra đã được ẩn vì có ${data.attemptCount} sinh viên đã làm bài`)
            } else {
              setSuccessMessage(data.message || 'Xóa bài kiểm tra thành công!')
            }

            setShowSuccessModal(true)
            fetchTests() // Refresh tests list
          } else {
            const errorData = await response.json()
            setModal({
              isOpen: true,
              type: 'error',
              title: 'Lỗi',
              message: `Lỗi: ${errorData.message || 'Không thể xóa bài kiểm tra'}`
            })
          }
        } catch (error) {
          console.error('Error deleting test:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi',
            message: 'Có lỗi xảy ra khi xóa bài kiểm tra'
          })
        }
      }
    })
  }

  const handleToggleTestStatus = async (testId: string, currentStatus: boolean) => {
    try {
      const response = await fetch(`/api/test/${testId}/toggle-status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isActive: !currentStatus }),
      })

      if (response.ok) {
        setSuccessMessage(`${currentStatus ? 'Đóng' : 'Mở'} bài kiểm tra thành công!`)
        setShowSuccessModal(true)
        fetchTests() // Refresh tests list
      } else {
        const errorData = await response.json()
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: `Lỗi: ${errorData.error || 'Không thể cập nhật trạng thái bài kiểm tra'}`
        })
      }
    } catch (error) {
      console.error('Error toggling test status:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi cập nhật trạng thái bài kiểm tra'
      })
    }
  }

  // Meeting handlers
  const handleCreateMeetingSubmit = async () => {
    if (!selectedClassroom || !meetingForm.title || !meetingForm.meetLink) return

    setIsSubmittingMeeting(true)
    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}/meetings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...meetingForm,
          createdBy: user?.id
        }),
      })

      if (response.ok) {
        setShowCreateMeetingModal(false)
        setMeetingForm({ title: '', description: '', meetingType: 'google-meet', meetLink: '' })
        fetchMeetings()
      } else {
        const errorData = await response.json()
        console.error('Error response:', errorData)
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: `Có lỗi xảy ra khi tạo phòng họp: ${errorData.message || 'Unknown error'}`
        })
      }
    } catch (error) {
      console.error('Error creating meeting:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi tạo phòng họp'
      })
    } finally {
      setIsSubmittingMeeting(false)
    }
  }

  const handleEditMeeting = (meeting: MeetingRoom) => {
    setEditingMeeting(meeting)
    setMeetingForm({
      title: meeting.title,
      description: meeting.description,
      meetingType: meeting.meetingType || 'google-meet',
      meetLink: meeting.meetLink
    })
    setShowCreateMeetingModal(true)
  }

  const handleUpdateMeeting = async () => {
    if (!editingMeeting || !meetingForm.title || !meetingForm.meetLink) return

    setIsSubmittingMeeting(true)
    try {
      const response = await fetch(`/api/classroom/${selectedClassroom?._id}/meetings/${editingMeeting._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(meetingForm),
      })

      if (response.ok) {
        setShowCreateMeetingModal(false)
        setEditingMeeting(null)
        setMeetingForm({ title: '', description: '', meetingType: 'google-meet', meetLink: '' })
        fetchMeetings()
      } else {
        const errorData = await response.json()
        console.error('Error response:', errorData)
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: `Có lỗi xảy ra khi cập nhật phòng họp: ${errorData.message || 'Unknown error'}`
        })
      }
    } catch (error) {
      console.error('Error updating meeting:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi cập nhật phòng họp'
      })
    } finally {
      setIsSubmittingMeeting(false)
    }
  }

  const handleDeleteMeeting = async (meetingId: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: 'Bạn có chắc chắn muốn xóa phòng họp này?',
      onConfirm: async () => {
        setDeletingMeetingId(meetingId)
        try {
          const response = await fetch(`/api/classroom/${selectedClassroom?._id}/meetings/${meetingId}`, {
            method: 'DELETE',
          })

          if (response.ok) {
            fetchMeetings()
          } else {
            setModal({
              isOpen: true,
              type: 'error',
              title: 'Lỗi',
              message: 'Có lỗi xảy ra khi xóa phòng họp'
            })
          }
        } catch (error) {
          console.error('Error deleting meeting:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi',
            message: 'Có lỗi xảy ra khi xóa phòng họp'
          })
        } finally {
          setDeletingMeetingId(null)
        }
      }
    })
  }

  // Student handlers
  const handleAddStudentSubmit = async () => {
    if (!selectedClassroom || !studentEmail) return

    try {
      const response = await fetch(`/api/classroom/${selectedClassroom._id}/students`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: studentEmail }),
      })

      if (response.ok) {
        setShowAddStudentModal(false)
        setStudentEmail('')
        setImportMode('single')
        fetchStudents()
      } else {
        const data = await response.json()
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: data.message || 'Có lỗi xảy ra khi thêm sinh viên'
        })
      }
    } catch (error) {
      console.error('Error adding student:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi thêm sinh viên'
      })
    }
  }

  const handleImportExcel = async () => {
    if (!selectedClassroom || !excelFile) return

    setIsUploadingExcel(true)
    try {
      const formData = new FormData()
      formData.append('file', excelFile)

      const response = await fetch(`/api/classroom/${selectedClassroom._id}/students/import`, {
        method: 'POST',
        body: formData,
      })

      const data = await response.json()

      if (response.ok) {
        setShowAddStudentModal(false)
        setExcelFile(null)
        setImportMode('single')
        fetchStudents()

        // Show success message with details
        const { added, skipped, errors } = data
        let message = `Đã thêm ${added} sinh viên thành công.`
        if (skipped > 0) message += `\n${skipped} sinh viên đã có trong lớp.`
        if (errors > 0) message += `\n${errors} sinh viên lỗi (email không tồn tại).`
        setModal({
          isOpen: true,
          type: 'success',
          title: 'Import thành công',
          message
        })
      } else {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: data.message || 'Có lỗi xảy ra khi import sinh viên'
        })
      }
    } catch (error) {
      console.error('Error importing students:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi import sinh viên'
      })
    } finally {
      setIsUploadingExcel(false)
    }
  }

  const handleRemoveStudent = async (studentId: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: 'Bạn có chắc chắn muốn xóa sinh viên này khỏi lớp?',
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/classroom/${selectedClassroom?._id}/students/${studentId}`, {
            method: 'DELETE',
          })

          if (response.ok) {
            fetchStudents()
          } else {
            setModal({
              isOpen: true,
              type: 'error',
              title: 'Lỗi',
              message: 'Có lỗi xảy ra khi xóa sinh viên'
            })
          }
        } catch (error) {
          console.error('Error removing student:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi',
            message: 'Có lỗi xảy ra khi xóa sinh viên'
          })
        }
      }
    })
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Vui lòng đăng nhập</h2>
          <p className="text-gray-600">Bạn cần đăng nhập để truy cập lớp học trực tuyến</p>
        </div>
      </div>
    )
  }

  return (
    <div className='h-screen flex'>
      <main className='flex-grow bg-gray-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg'>
        {user.role === 'student' ? (
          // Student View - Use StudentClassroomGrid for better layout
          <>
            <StudentClassroomGrid
              onClassroomSelect={(classroom) => setSelectedClassroom(classroom)}
              onLessonSelect={(lesson) => setSelectedLesson(lesson)}
            />

            {selectedClassroom && selectedLesson && (
              <div className="mt-6 bg-white rounded-lg shadow-lg p-6">
                <h3 className="text-lg font-bold mb-4">{selectedLesson.title}</h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div>
                    <MaterialManager
                      classroomId={selectedClassroom._id}
                      lessonId={selectedLesson._id}
                      materials={materials}
                      onMaterialsUpdate={() => {
                        // Fetch materials for student view - they can only view, not upload
                        fetchMaterials()
                      }}
                      isStudentView={true}
                    />
                  </div>
                  <div>
                    <AIChat
                      classroomId={selectedClassroom._id}
                      lessonId={selectedLesson._id}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          // Teacher View - Keep existing functionality
          !selectedClassroom ? (
            // Classroom List View - Similar to Question Set Page
            <>
              <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <BookOpen className="w-8 h-8 text-blue-600" />
                    <h1 className="text-2xl font-bold text-gray-900">Lớp học trực tuyến</h1>
                  </div>
                  <p className="text-gray-600">Tạo bài học, tải tài liệu và để AI hỗ trợ sinh viên học tập</p>
                </div>
                <button
                  onClick={handleCreateClassroom}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
                >
                  <Users className="w-5 h-5" />
                  Tạo lớp học
                </button>
              </div>

              <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-200">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-gray-900">Danh sách lớp học</h2>
                    <span className="text-sm text-gray-500">{filteredClassrooms.length} lớp học</span>
                  </div>

                  {/* Search Filters */}
                  <div className="space-y-3">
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
                  </div>
                </div>

                {loadingClassrooms ? (
                  <div className="p-8 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-gray-500 mt-2">Đang tải...</p>
                  </div>
                ) : paginatedClassrooms.length === 0 ? (
                  <div className="p-8 text-center">
                    <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <p className="text-gray-500">
                      {classrooms.length === 0 ? 'Chưa có lớp học nào' : 'Không tìm thấy lớp học phù hợp'}
                    </p>
                    {classrooms.length === 0 && user.role === 'teacher' && (
                      <button
                        onClick={handleCreateClassroom}
                        className="mt-3 text-blue-600 hover:text-blue-700 font-medium"
                      >
                        Tạo lớp học đầu tiên
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4 sm:p-6">
                    {paginatedClassrooms.map((classroom) => (
                      <div key={classroom._id} className="bg-white border border-gray-200 rounded-lg p-3 sm:p-4 hover:shadow-md transition">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-gray-900 mb-1 text-sm sm:text-base truncate">{classroom.name}</h3>
                            <p className="text-xs sm:text-sm text-gray-600 mb-1 truncate">{classroom.subject}</p>
                            {classroom.academicYear && classroom.semester && (
                              <p className="text-xs text-blue-600 mb-2">
                                {classroom.academicYear} - {classroom.semester}
                              </p>
                            )}
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-xs text-gray-500">
                              <span className="flex items-center gap-1">
                                <Users className="w-3 h-3 flex-shrink-0" />
                                {classroom.students.length} sinh viên
                              </span>
                              {user.role === 'teacher' && (
                                <span className="truncate">Mã: {classroom.classCode}</span>
                              )}
                            </div>
                          </div>
                          <div className={`w-3 h-3 rounded-full flex-shrink-0 ${classroom.isActive ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                        </div>

                        <p className="text-xs sm:text-sm text-gray-600 mb-4 line-clamp-2">
                          {classroom.description || 'Chưa có mô tả'}
                        </p>

                        <div className="flex gap-2">
                          <button
                            onClick={() => handleClassroomSelect(classroom)}
                            className="flex-1 bg-blue-600 text-white py-2 px-3 rounded text-xs sm:text-sm hover:bg-blue-700 transition"
                          >
                            Vào lớp
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Pagination */}
                {filteredClassrooms.length > itemsPerPage && (
                  <div className="px-4 py-6 border-t border-gray-200">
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
                                className={`px-3 py-2 text-sm rounded-md ${page === currentPage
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
                                  className={`px-3 py-2 text-sm rounded-md ${page === currentPage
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
                                    className={`px-3 py-2 text-sm rounded-md ${page === currentPage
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
                                  className={`px-3 py-2 text-sm rounded-md ${page === currentPage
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
              </div>
            </>
          ) : (
            // Selected Classroom View with Enhanced Tabs
            <>
              <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  onClick={handleBackToClassrooms}
                  className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium text-sm sm:text-base"
                >
                  ← Quay lại danh sách lớp học
                </button>
                <div className="text-left sm:text-right">
                  <p className="font-medium text-gray-900 text-sm sm:text-base">{user.username || user.email}</p>
                  <p className="text-xs sm:text-sm text-gray-600">Giảng viên</p>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm">
                {/* Classroom Header */}
                <div className="p-4 sm:p-6 border-b border-gray-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <BookOpen className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600 flex-shrink-0" />
                      <div className="min-w-0">
                        <h1 className="text-lg sm:text-xl font-bold text-gray-900 truncate">{selectedClassroom.name}</h1>
                        <p className="text-sm sm:text-base text-gray-600 truncate">{selectedClassroom.subject}</p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                      <div className="flex items-center justify-between sm:justify-start gap-4">
                        <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600">
                          <Users className="w-4 h-4 flex-shrink-0" />
                          {students.length} sinh viên
                        </div>
                        <div className="text-xs sm:text-sm text-gray-600">
                          Mã: {selectedClassroom.classCode}
                        </div>
                      </div>
                      <button
                        onClick={() => handleOpenEditModal()}
                        className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors self-end sm:self-auto"
                        title="Chỉnh sửa lớp học"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Navigation Tabs */}
                <div className="overflow-x-auto border-b border-gray-200">
                  <div className="flex min-w-max">
                    <button
                      onClick={() => setActiveTab('lessons')}
                      className={`px-4 sm:px-6 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'lessons'
                        ? 'border-blue-500 text-blue-600 bg-blue-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                        }`}
                    >
                      <BookOpen className="w-4 h-4 inline mr-1 sm:mr-2" />
                      <span className="hidden sm:inline">Bài học </span>
                      <span className="sm:hidden">Bài học</span>
                      <span className="hidden sm:inline">({getTabCount('lessons', lessons.length)})</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('materials')}
                      className={`px-4 sm:px-6 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'materials'
                        ? 'border-green-500 text-green-600 bg-green-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                        }`}
                    >
                      <Upload className="w-4 h-4 inline mr-1 sm:mr-2" />
                      <span className="hidden sm:inline">Tài liệu chung </span>
                      <span className="sm:hidden">TL.chung</span>
                      <span className="hidden sm:inline">({getTabCount('materials', classroomMaterials.length)})</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('tests')}
                      className={`px-4 sm:px-6 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'tests'
                        ? 'border-blue-500 text-blue-600 bg-blue-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                        }`}
                    >
                      <FileText className="w-4 h-4 inline mr-1 sm:mr-2" />
                      <span className="hidden sm:inline">Kiểm tra </span>
                      <span className="sm:hidden">K.tra</span>
                      <span className="hidden sm:inline">({getTabCount('tests', tests.length)})</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('students')}
                      className={`px-4 sm:px-6 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'students'
                        ? 'border-blue-500 text-blue-600 bg-blue-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                        }`}
                    >
                      <Users className="w-4 h-4 inline mr-1 sm:mr-2" />
                      <span className="hidden sm:inline">Sinh viên </span>
                      <span className="sm:hidden">H.sinh</span>
                      <span className="hidden sm:inline">({getTabCount('students', students.length)})</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('announcements')}
                      className={`px-4 sm:px-6 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'announcements'
                        ? 'border-blue-500 text-blue-600 bg-blue-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                        }`}
                    >
                      <Bell className="w-4 h-4 inline mr-1 sm:mr-2" />
                      <span className="hidden sm:inline">Thông báo </span>
                      <span className="sm:hidden">T.báo</span>
                      <span className="hidden sm:inline">({getTabCount('announcements', announcements.length)})</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('meetings')}
                      className={`px-4 sm:px-6 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'meetings'
                        ? 'border-blue-500 text-blue-600 bg-blue-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                        }`}
                    >
                      <Video className="w-4 h-4 inline mr-1 sm:mr-2" />
                      <span className="hidden sm:inline">Phòng họp </span>
                      <span className="sm:hidden">P.họp</span>
                      <span className="hidden sm:inline">({getTabCount('meetings', meetings.length)})</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('settings')}
                      className={`px-4 sm:px-6 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'settings'
                        ? 'border-blue-500 text-blue-600 bg-blue-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                        }`}
                    >
                      <Settings className="w-4 h-4 inline mr-1 sm:mr-2" />
                      <span className="hidden sm:inline">Cài đặt</span>
                      <span className="sm:hidden">C.đặt</span>
                    </button>
                  </div>
                </div>

                {/* Tab Content */}
                <div className="p-4 sm:p-6">
                  {activeTab === 'lessons' && (
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <h3 className="text-lg font-semibold text-gray-900">Danh sách bài học</h3>
                        <button
                          onClick={handleCreateLesson}
                          className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
                        >
                          <BookOpen className="w-4 h-4" />
                          Thêm bài học
                        </button>
                      </div>

                      {loadingLessons ? (
                        <div className="text-center py-8">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                          <p className="text-gray-600 mt-2">Đang tải bài học...</p>
                        </div>
                      ) : lessons.length === 0 ? (
                        <div className="text-center py-12">
                          <BookOpen className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                          <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có bài học nào</h4>
                          <p className="text-gray-600 mb-6">Tạo bài học đầu tiên để bắt đầu giảng dạy</p>
                          <button
                            onClick={handleCreateLesson}
                            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
                          >
                            Tạo bài học đầu tiên
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {lessons.map((lesson) => (
                            <div
                              key={lesson._id}
                              className="bg-gray-50 rounded-lg p-4 border border-gray-200 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer relative group"
                              onClick={() => handleLessonSelect(lesson)}
                            >
                              {/* Action buttons - only show on hover and for teachers */}
                              {user?.role === 'teacher' && (
                                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-1">
                                  <button
                                    onClick={(e) => handleEditLesson(lesson, e)}
                                    className="bg-blue-600 text-white p-1.5 rounded-md hover:bg-blue-700 transition-colors"
                                    title="Chỉnh sửa bài học"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={(e) => handleDeleteLesson(lesson, e)}
                                    className="bg-red-600 text-white p-1.5 rounded-md hover:bg-red-700 transition-colors"
                                    title="Xóa bài học"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}

                              <div className="flex items-start justify-between mb-3 pr-8">
                                <div className="flex items-center gap-2">
                                  <BookOpen className="w-5 h-5 text-green-600" />
                                  <span className="text-sm font-medium text-gray-900">{lesson.title}</span>
                                </div>
                              </div>

                              <p className="text-sm text-gray-600 mb-3 line-clamp-2">{lesson.description}</p>

                              <div className="flex items-center justify-between text-xs text-gray-500">
                                <div className="flex items-center gap-1">
                                  <Upload className="w-3 h-3" />
                                  {lesson.materials?.length || 0} tài liệu
                                </div>
                                <div>
                                  Bài {lesson.order || 1}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'tests' && (
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                        <h3 className="text-lg font-semibold text-gray-900">Danh sách bài kiểm tra</h3>
                        {user?.role === 'teacher' && (
                          <button
                            onClick={handleCreateTest}
                            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
                          >
                            <FileText className="w-4 h-4" />
                            Tạo bài kiểm tra mới
                          </button>
                        )}
                      </div>

                      {/* Search and Filter for Teachers */}
                      {user?.role === 'teacher' && tests.length > 0 && (
                        <div className="bg-white/70 backdrop-blur-sm rounded-lg p-4 mb-4 shadow-sm border border-white/20">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <input
                              type="text"
                              placeholder="Tìm kiếm bài kiểm tra..."
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                            />
                            <div className="flex items-center text-gray-600">
                              <span className="text-sm">{tests.length} bài kiểm tra</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {loadingTests ? (
                        <div className="text-center py-12">
                          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                          <p className="text-gray-600 mt-4">Đang tải bài kiểm tra...</p>
                        </div>
                      ) : tests.length === 0 ? (
                        <div className="text-center py-12">
                          <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                          <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có bài kiểm tra nào</h4>
                          <p className="text-gray-600 mb-6">
                            {user?.role === 'teacher'
                              ? 'Tạo bài kiểm tra đầu tiên để sinh viên có thể làm bài'
                              : 'Giảng viên chưa tạo bài kiểm tra nào cho lớp này'
                            }
                          </p>
                          {user?.role === 'teacher' && (
                            <button
                              onClick={handleCreateTest}
                              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
                            >
                              Tạo bài kiểm tra đầu tiên
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                          {tests.map((test) => {
                            const status = getTestStatus(test)

                            return (
                              <div key={test._id} className="bg-white/70 backdrop-blur-sm rounded-lg shadow-sm border border-white/20 p-4 hover:shadow-md transition-shadow">
                                <div className="flex items-start justify-between mb-3">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <h3 className="text-base font-semibold text-gray-800 truncate">
                                        {test.title}
                                      </h3>
                                      {test.isPublic ? (
                                        <MdPublic className="text-green-600 flex-shrink-0" size={14} title="Công khai" />
                                      ) : (
                                        <MdLock className="text-gray-400 flex-shrink-0" size={14} title="Riêng tư" />
                                      )}
                                    </div>

                                    <p className="text-gray-600 text-xs mb-2 line-clamp-1">
                                      {test.description || 'Không có mô tả'}
                                    </p>

                                    <div className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-${status.color}-100 text-${status.color}-800`}>
                                      {status.label}
                                    </div>
                                  </div>
                                </div>

                                {/* Thông tin chi tiết */}
                                <div className="grid grid-cols-2 gap-2 mb-3 text-xs text-gray-600">
                                  <div className="flex items-center gap-1.5">
                                    <MdTimer size={14} />
                                    <span>{test.duration}p</span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <MdPeople size={14} />
                                    <span>{test.totalQuestions} câu</span>
                                  </div>
                                </div>

                                {/* Thời gian */}
                                {(test.startDate || test.endDate) && (
                                  <div className="mb-3 p-2 bg-gray-50/70 backdrop-blur-sm rounded text-xs text-gray-600 space-y-0.5">
                                    {test.startDate && (
                                      <div className="truncate">Bắt đầu: {formatDate(test.startDate)}</div>
                                    )}
                                    {test.endDate && (
                                      <div className="truncate">Kết thúc: {formatDate(test.endDate)}</div>
                                    )}
                                  </div>
                                )}

                                {/* Hành động */}
                                {user?.role === 'teacher' ? (
                                  <div className="flex items-center justify-start pt-3 border-t border-gray-100">
                                    <div className="flex gap-1.5 flex-wrap">
                                      <button
                                        onClick={() => handleViewTestDetail(test)}
                                        className="text-blue-600 hover:text-blue-800 p-1.5 rounded hover:bg-blue-50 transition"
                                        title="Xem chi tiết và kết quả"
                                      >
                                        <MdBarChart size={16} />
                                      </button>

                                      <button
                                        onClick={() => handlePreviewTest(test)}
                                        className="text-purple-600 hover:text-purple-800 p-1.5 rounded hover:bg-purple-50 transition"
                                        title="Xem thử bài kiểm tra"
                                      >
                                        <MdPlayArrow size={16} />
                                      </button>

                                      <button
                                        onClick={() => handleExportScores(test)}
                                        className="text-green-600 hover:text-green-800 p-1.5 rounded hover:bg-green-50 transition"
                                        title="Xuất điểm Excel/PDF"
                                      >
                                        <MdFileDownload size={16} />
                                      </button>

                                      {/* Hiển thị nút chấm điểm khi bài kiểm tra đã đóng hoặc không có hạn kết thúc */}
                                      {(status.status === 'expired' || !test.endDate) && (
                                        <button
                                          onClick={() => handleGradeTest(test)}
                                          className="text-orange-600 hover:text-orange-800 p-1.5 rounded hover:bg-orange-50 transition"
                                          title="Chấm điểm bài kiểm tra"
                                        >
                                          <MdGrade size={16} />
                                        </button>
                                      )}

                                      <button
                                        onClick={() => handleDeleteTest(test._id, test.title)}
                                        className="text-red-600 hover:text-red-800 p-1.5 rounded hover:bg-red-50 transition"
                                        title="Xóa bài kiểm tra"
                                      >
                                        <MdDelete size={16} />
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="pt-3 border-t border-gray-100">
                                    {(() => {
                                      const now = new Date()
                                      const hasEndDate = test.endDate
                                      const isExpired = hasEndDate && now > new Date(test.endDate)
                                      const canTakeTest = test.isActive && !isExpired

                                      return (
                                        <button
                                          onClick={() => handleTakeTest(test._id)}
                                          className={`w-full px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${canTakeTest
                                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                                            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                            }`}
                                          disabled={!canTakeTest}
                                        >
                                          {isExpired ? 'Đã đóng' : (test.isActive ? 'Làm bài' : 'Chưa mở')}
                                        </button>
                                      )
                                    })()}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'students' && (
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <h3 className="text-lg font-semibold text-gray-900">Danh sách sinh viên</h3>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <button
                            onClick={handleAddStudent}
                            className="bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
                          >
                            <UserPlus className="w-4 h-4" />
                            <span className="hidden sm:inline">Thêm sinh viên</span>
                            <span className="sm:hidden">Thêm</span>
                          </button>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedClassroom.classCode)
                              setCopiedClassCode(true)
                              setTimeout(() => setCopiedClassCode(false), 2000)
                            }}
                            className={`${copiedClassCode ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'} px-3 sm:px-4 py-2 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm sm:text-base`}
                          >
                            {copiedClassCode ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                            <span className="hidden sm:inline">{copiedClassCode ? 'Đã sao chép' : 'Sao chép mã lớp'}</span>
                            <span className="sm:hidden">{copiedClassCode ? 'Đã chép' : 'Sao chép'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                        <h4 className="font-medium text-blue-900 mb-2">Mã lớp học</h4>
                        <div className="flex items-center gap-3">
                          <code className="bg-white px-3 py-2 rounded border text-lg font-mono text-blue-900 flex-1">
                            {selectedClassroom.classCode}
                          </code>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedClassroom.classCode)
                              setCopiedClassCode(true)
                              setTimeout(() => setCopiedClassCode(false), 2000)
                            }}
                            className={`${copiedClassCode ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'} text-white px-4 py-2 rounded transition-colors text-sm flex items-center gap-2`}
                          >
                            {copiedClassCode && <Check className="w-4 h-4" />}
                            {copiedClassCode ? 'Đã sao chép' : 'Sao chép'}
                          </button>
                        </div>
                        <p className="text-sm text-blue-700 mt-2">
                          Chia sẻ mã này với sinh viên để họ có thể tham gia lớp học
                        </p>
                      </div>

                      {students.length === 0 ? (
                        <div className="text-center py-8">
                          <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                          <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có sinh viên nào</h4>
                          <p className="text-gray-600">Chia sẻ mã lớp học để sinh viên tham gia</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {students.map((student) => (
                            <div key={student._id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                                  <span className="text-blue-600 font-medium">
                                    {student.fullName.charAt(0).toUpperCase()}
                                  </span>
                                </div>
                                <div>
                                  <p className="font-medium text-gray-900">{student.fullName}</p>
                                  <p className="text-sm text-gray-600">{student.email}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`px-2 py-1 rounded-full text-xs ${student.status === 'active'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-700'
                                  }`}>
                                  {student.status === 'active' ? 'Hoạt động' : 'Không hoạt động'}
                                </span>
                                <button
                                  onClick={() => handleRemoveStudent(student._id)}
                                  className="text-red-600 hover:text-red-700 p-1"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'materials' && user?.role === 'teacher' && (
                    <div>
                      <ClassroomMaterialManager
                        classroomId={searchParams.get('classroomId') || ''}
                        materials={classroomMaterials}
                        onMaterialsUpdate={fetchClassroomMaterials}
                        isTeacherView={true}
                      />
                    </div>
                  )}

                  {activeTab === 'announcements' && (
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <h3 className="text-lg font-semibold text-gray-900">Thông báo lớp học</h3>
                        <button
                          onClick={handleCreateAnnouncement}
                          className="bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
                        >
                          <Bell className="w-4 h-4" />
                          <span className="hidden sm:inline">Tạo thông báo</span>
                          <span className="sm:hidden">Tạo</span>
                        </button>
                      </div>

                      {announcements.length === 0 ? (
                        <div className="text-center py-8">
                          <Bell className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                          <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có thông báo nào</h4>
                          <p className="text-gray-600">Tạo thông báo đầu tiên để thông tin với sinh viên</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {announcements.map((announcement) => (
                            <div key={announcement._id} className="border border-gray-200 rounded-lg p-4">
                              <div className="flex items-start justify-between mb-2">
                                <h4 className="font-medium text-gray-900">{announcement.title}</h4>
                                <div className="flex items-center gap-2">
                                  <span className={`px-2 py-1 rounded-full text-xs ${announcement.priority === 'high' ? 'bg-red-100 text-red-700' :
                                    announcement.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                                      'bg-gray-100 text-gray-700'
                                    }`}>
                                    {announcement.priority === 'high' ? 'Cao' :
                                      announcement.priority === 'medium' ? 'Trung bình' : 'Thấp'}
                                  </span>
                                  <button
                                    onClick={() => handleEditAnnouncement(announcement)}
                                    className="text-gray-400 hover:text-blue-600"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteAnnouncement(announcement._id)}
                                    className="text-gray-400 hover:text-red-600"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-gray-600 mb-2">{announcement.content}</p>
                              <p className="text-sm text-gray-500">
                                {new Date(announcement.createdAt).toLocaleDateString('vi-VN')}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'meetings' && (
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <h3 className="text-lg font-semibold text-gray-900">Phòng họp trực tuyến</h3>
                        <button
                          onClick={handleCreateMeeting}
                          className="bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
                        >
                          <Video className="w-4 h-4" />
                          <span className="hidden sm:inline">Tạo phòng họp</span>
                          <span className="sm:hidden">Tạo</span>
                        </button>
                      </div>

                      {meetings.length === 0 ? (
                        <div className="text-center py-8">
                          <Video className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                          <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có phòng họp nào</h4>
                          <p className="text-gray-600">Tạo phòng họp Google Meet để giao tiếp trực tiếp với sinh viên</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {meetings.map((meeting) => (
                            <div key={meeting._id} className="border border-gray-200 rounded-lg p-4">
                              <div className="flex items-start justify-between mb-3">
                                <div>
                                  <h4 className="font-medium text-gray-900 mb-1">{meeting.title}</h4>
                                  <p className="text-sm text-gray-600 mb-2">{meeting.description}</p>

                                </div>
                                <div className="flex items-center gap-2">
                                  <span className={`px-2 py-1 rounded-full text-xs ${meeting.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                                    }`}>
                                    {meeting.isActive ? 'Đang hoạt động' : 'Đã kết thúc'}
                                  </span>
                                  <button
                                    onClick={() => handleEditMeeting(meeting)}
                                    className="text-gray-400 hover:text-blue-600"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteMeeting(meeting._id)}
                                    disabled={deletingMeetingId === meeting._id}
                                    className="text-gray-400 hover:text-red-600 disabled:opacity-50"
                                  >
                                    {deletingMeetingId === meeting._id ? (
                                      <div className="w-4 h-4 border-2 border-red-600/20 border-t-red-600 rounded-full animate-spin" />
                                    ) : (
                                      <Trash2 className="w-4 h-4" />
                                    )}
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {meeting.meetingType === 'jitsi' ? (
                                  <button
                                    onClick={() => {
                                      setActiveJitsiRoom(meeting.meetLink)
                                      setActiveJitsiMeeting(meeting)
                                      setShowJitsiModal(true)
                                    }}
                                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm"
                                  >
                                    <Video className="w-4 h-4" />
                                    Tham gia họp
                                  </button>
                                ) : (
                                  <a
                                    href={meeting.meetLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm"
                                  >
                                    <Video className="w-4 h-4" />
                                    Tham gia họp
                                  </a>
                                )}
                                <button
                                  onClick={() => navigator.clipboard.writeText(meeting.meetLink)}
                                  className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-2 text-sm"
                                >
                                  <Copy className="w-4 h-4" />
                                  {meeting.meetingType === 'jitsi' ? 'Sao chép tên phòng' : 'Sao chép link'}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'settings' && (
                    <div>
                      <div className="max-w-2xl">
                        <h3 className="text-lg font-semibold text-gray-900 mb-6">Cài đặt lớp học</h3>

                        <div className="space-y-6">
                          {/* Classroom Info Section */}
                          <div className="border border-gray-200 rounded-lg p-4">
                            <h4 className="font-medium text-gray-900 mb-4">Thông tin lớp học</h4>
                            <div className="space-y-4">
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Tên lớp học</label>
                                <p className="text-gray-900">{selectedClassroom.name}</p>
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Môn học</label>
                                <p className="text-gray-900">{selectedClassroom.subject}</p>
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Mô tả</label>
                                <p className="text-gray-900">{selectedClassroom.description || 'Chưa có mô tả'}</p>
                              </div>
                              <button
                                onClick={() => handleOpenEditModal()}
                                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                              >
                                <Edit3 className="w-4 h-4" />
                                Chỉnh sửa thông tin
                              </button>
                            </div>
                          </div>

                          {/* Danger Zone */}
                          <div className="border border-red-200 rounded-lg p-4 bg-red-50">

                            <p className="text-red-700 mb-4 text-sm">
                              Hành động này sẽ xóa vĩnh viễn lớp học và tất cả dữ liệu liên quan bao gồm:
                              bài học, tài liệu, tin nhắn AI, thông báo, phòng học trực tuyến.
                            </p>
                            <button
                              onClick={() => setShowDeleteModal(true)}
                              className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
                            >
                              <Trash2 className="w-4 h-4" />
                              Giải tán lớp học
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) // End of teacher view
        )}

        {selectedLesson && (
          // Lesson Detail View
          <div className="mt-6">
            <div className="mb-6 flex items-center justify-between">
              <button
                onClick={() => router.back()}
                className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium"
              >
                ← Quay lại
              </button>
            </div>

            <div className="mb-6">
              <h2 className="text-xl font-bold text-gray-900 mb-2">{selectedLesson?.title}</h2>
              <p className="text-gray-600">{selectedLesson?.description}</p>
            </div>

            {/* Lesson Tabs */}
            <div className="bg-white rounded-xl shadow-sm">
              <div className="flex border-b border-gray-200">
                <button
                  onClick={() => setLessonActiveTab('overview')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 ${lessonActiveTab === 'overview'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                >
                  <BarChart3 className="w-4 h-4 inline mr-2" />
                  Tổng quan
                </button>
                <button
                  onClick={() => setLessonActiveTab('materials')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 ${lessonActiveTab === 'materials'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                >
                  <Upload className="w-4 h-4 inline mr-2" />
                  Tài liệu ({materials?.length || 0})
                </button>
                <button
                  onClick={() => setLessonActiveTab('chat')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 ${lessonActiveTab === 'chat'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                >
                  <MessageCircle className="w-4 h-4 inline mr-2" />
                  AI Chat
                </button>
              </div>

              <div className="p-6">
                {lessonActiveTab === 'overview' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-gray-50 rounded-lg p-6">
                      <h4 className="font-bold text-gray-900 mb-4">📊 Thống kê tài liệu</h4>
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Tổng số tài liệu:</span>
                          <span className="font-medium">{materials.length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Đã xử lý:</span>
                          <span className="font-medium text-green-600">
                            {materials.filter(m => m.isProcessed).length}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-gray-50 rounded-lg p-6">
                      <h4 className="font-bold text-gray-900 mb-4">💡 Hướng dẫn sử dụng</h4>
                      <div className="space-y-3 text-sm text-gray-600">
                        <div>1. Tải lên tài liệu PDF, Word hoặc hình ảnh</div>
                        <div>2. Chờ AI xử lý và trích xuất nội dung (OCR)</div>
                        <div>3. Sinh viên có thể hỏi AI về nội dung</div>
                        <div>4. AI sẽ trả lời dựa trên tài liệu đã tải</div>
                      </div>
                    </div>
                  </div>
                )}

                {lessonActiveTab === 'materials' && selectedLesson && (
                  <MaterialManager
                    classroomId={selectedClassroom?._id || ''}
                    lessonId={selectedLesson._id}
                    materials={materials}
                    onMaterialsUpdate={fetchMaterials}
                    isStudentView={false}
                  />
                )}

                {lessonActiveTab === 'chat' && selectedLesson && (
                  <AIChat
                    classroomId={selectedClassroom?._id || ''}
                    lessonId={selectedLesson._id}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Edit Classroom Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 transition-all duration-300">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Chỉnh sửa thông tin lớp học</h3>
            <form onSubmit={handleEditClassroomSubmit}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tên lớp học</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={editClassroomForm.name}
                    onChange={(e) => setEditClassroomForm({ ...editClassroomForm, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Môn học</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={editClassroomForm.subject}
                    onChange={(e) => setEditClassroomForm({ ...editClassroomForm, subject: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mô tả</label>
                  <textarea
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    rows={3}
                    value={editClassroomForm.description}
                    onChange={(e) => setEditClassroomForm({ ...editClassroomForm, description: e.target.value })}
                  />
                </div>

                {/* Academic Year and Semester Selection */}
                {loadingAcademicPeriods ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-sm text-gray-500 mt-2">Đang tải năm học và học kỳ...</p>
                  </div>
                ) : academicPeriods.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Năm học</label>
                      <select
                        required
                        value={editClassroomForm.academicYear}
                        onChange={(e) => {
                          const selectedYear = e.target.value
                          const periodsForYear = academicPeriods.filter(p => p.academicYear === selectedYear)
                          setEditClassroomForm(prev => ({
                            ...prev,
                            academicYear: selectedYear,
                            semester: periodsForYear.length > 0 ? periodsForYear[0].semester : ''
                          }))
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      >
                        <option value="">Chọn năm học</option>
                        {[...new Set(academicPeriods.map(p => p.academicYear))].map(year => (
                          <option key={year} value={year}>{year}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Học kỳ</label>
                      <select
                        required
                        value={editClassroomForm.semester}
                        onChange={(e) => setEditClassroomForm({ ...editClassroomForm, semester: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        disabled={!editClassroomForm.academicYear}
                      >
                        <option value="">Chọn học kỳ</option>
                        {academicPeriods
                          .filter(p => p.academicYear === editClassroomForm.academicYear)
                          .map(period => (
                            <option key={`${period.academicYear}-${period.semester}`} value={period.semester}>
                              {period.semester}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3">
                    <p className="text-sm text-yellow-800">
                      <strong>Chưa có năm học và học kỳ nào!</strong><br />
                      Vui lòng liên hệ Admin để thêm.
                    </p>
                  </div>
                )}
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl border border-white/20 relative overflow-hidden">
            {/* Glass morphism gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/20 to-white/10 pointer-events-none"></div>

            {/* Content */}
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-red-100/80 backdrop-blur-sm rounded-full flex items-center justify-center border border-red-200/50">
                  <AlertTriangle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">Xác nhận giải tán lớp học</h3>
                  <p className="text-sm text-gray-600">Hành động này không thể hoàn tác</p>
                </div>
              </div>

              <div className="mb-6">
                <p className="text-gray-700 mb-4">
                  Bạn có chắc chắn muốn giải tán lớp học <strong>"{selectedClassroom?.name}"</strong>?
                </p>
                <div className="bg-red-50/80 backdrop-blur-sm border border-red-200/50 rounded-xl p-4">
                  <p className="text-sm text-red-700 font-medium mb-3">Dữ liệu sẽ bị xóa vĩnh viễn:</p>
                  <ul className="text-sm text-red-600 space-y-1">
                    <li>• Tất cả bài học và tài liệu</li>
                    <li>• Danh sách sinh viên trong lớp</li>
                    <li>• Lịch sử chat với AI</li>
                    <li>• Vector database (RAG)</li>
                    <li>• Thông báo và phòng họp</li>
                  </ul>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 px-4 py-3 bg-white/60 backdrop-blur-sm border border-white/40 rounded-xl hover:bg-white/80 transition-all duration-200 text-gray-700 font-medium"
                >
                  Hủy bỏ
                </button>
                <button
                  onClick={handleDeleteClassroom}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all duration-200 font-medium shadow-lg"
                >
                  Xóa vĩnh viễn
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Classroom Modal */}
      {showCreateClassroomModal && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4 transform transition-all duration-300 ease-out">
            <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">Tạo lớp học mới</h3>
            <form onSubmit={handleSubmitClassroom}>
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Tên lớp học</label>
                  <input
                    type="text"
                    value={classroomForm.name}
                    onChange={(e) => setClassroomForm({ ...classroomForm, name: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                    placeholder="Nhập tên lớp học"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Môn học</label>
                  <input
                    type="text"
                    value={classroomForm.subject}
                    onChange={(e) => setClassroomForm({ ...classroomForm, subject: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                    placeholder="Nhập môn học"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Mô tả</label>
                  <textarea
                    value={classroomForm.description}
                    onChange={(e) => setClassroomForm({ ...classroomForm, description: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 resize-none text-sm md:text-base"
                    rows={3}
                    placeholder="Nhập mô tả lớp học"
                  />
                </div>

                {/* Academic Year and Semester Selection */}
                {loadingAcademicPeriods ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-sm text-gray-500 mt-2">Đang tải năm học và học kỳ...</p>
                  </div>
                ) : academicPeriods.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-gray-800 mb-2">Năm học *</label>
                      <select
                        required
                        value={classroomForm.academicYear}
                        onChange={(e) => {
                          const selectedYear = e.target.value
                          setClassroomForm({ ...classroomForm, academicYear: selectedYear })
                          // Reset semester when year changes
                          const periodsForYear = academicPeriods.filter(p => p.academicYear === selectedYear)
                          if (periodsForYear.length > 0) {
                            setClassroomForm(prev => ({ ...prev, academicYear: selectedYear, semester: periodsForYear[0].semester }))
                          }
                        }}
                        className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                      >
                        <option value="">Chọn năm học</option>
                        {[...new Set(academicPeriods.map(p => p.academicYear))].map(year => (
                          <option key={year} value={year}>{year}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-800 mb-2">Học kỳ *</label>
                      <select
                        required
                        value={classroomForm.semester}
                        onChange={(e) => setClassroomForm({ ...classroomForm, semester: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                        disabled={!classroomForm.academicYear}
                      >
                        <option value="">Chọn học kỳ</option>
                        {academicPeriods
                          .filter(p => p.academicYear === classroomForm.academicYear)
                          .map(period => (
                            <option key={`${period.academicYear}-${period.semester}`} value={period.semester}>
                              {period.semester}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3">
                    <p className="text-sm text-yellow-800">
                      <strong>Chưa có năm học và học kỳ nào!</strong><br />
                      Vui lòng liên hệ admin để tạo năm học và học kỳ trước khi tạo lớp học.
                    </p>
                  </div>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => setShowCreateClassroomModal(false)}
                  className="flex-1 px-6 py-3 text-gray-700 bg-gray-100/70 backdrop-blur-sm rounded-xl hover:bg-gray-200/70 transition-all duration-200 font-medium text-sm md:text-base"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium shadow-lg shadow-blue-500/25 text-sm md:text-base"
                >
                  Tạo lớp học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Lesson Modal */}
      {showCreateLessonModal && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4 transform transition-all duration-300 ease-out">
            <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">Thêm bài học mới</h3>
            <form onSubmit={handleSubmitLesson}>
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Tên bài học</label>
                  <input
                    type="text"
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                    placeholder="Nhập tên bài học"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Mô tả</label>
                  <textarea
                    value={lessonForm.description}
                    onChange={(e) => setLessonForm({ ...lessonForm, description: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 resize-none text-sm md:text-base"
                    rows={3}
                    placeholder="Nhập mô tả bài học"
                  />
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => setShowCreateLessonModal(false)}
                  className="flex-1 px-6 py-3 text-gray-700 bg-gray-100/70 backdrop-blur-sm rounded-xl hover:bg-gray-200/70 transition-all duration-200 font-medium text-sm md:text-base"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium shadow-lg shadow-blue-500/25 text-sm md:text-base"
                >
                  Tạo bài học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Lesson Modal */}
      {showEditLessonModal && editingLesson && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4 transform transition-all duration-300 ease-out">
            <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">Chỉnh sửa bài học</h3>
            <form onSubmit={handleSubmitEditLesson}>
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Tên bài học</label>
                  <input
                    type="text"
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                    placeholder="Nhập tên bài học"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Mô tả</label>
                  <textarea
                    value={lessonForm.description}
                    onChange={(e) => setLessonForm({ ...lessonForm, description: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 resize-none text-sm md:text-base"
                    rows={3}
                    placeholder="Nhập mô tả bài học"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Thứ tự bài học</label>
                  <input
                    type="number"
                    value={lessonForm.order}
                    onChange={(e) => setLessonForm({ ...lessonForm, order: parseInt(e.target.value) || 1 })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                    min="1"
                    required
                  />
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditLessonModal(false)
                    setEditingLesson(null)
                  }}
                  className="flex-1 px-6 py-3 text-gray-700 bg-gray-100/70 backdrop-blur-sm rounded-xl hover:bg-gray-200/70 transition-all duration-200 font-medium text-sm md:text-base"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium shadow-lg shadow-blue-500/25 text-sm md:text-base"
                >
                  Cập nhật
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Lesson Confirmation Modal */}
      {showDeleteLessonModal && deletingLesson && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4 transform transition-all duration-300 ease-out">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Xác nhận xóa bài học</h3>
              <p className="text-sm text-gray-600 mb-6">
                Bạn có chắc chắn muốn xóa bài học <strong>"{deletingLesson.title}"</strong>?
                <br />
                <span className="text-red-600 font-medium">
                  Thao tác này sẽ xóa vĩnh viễn tất cả tài liệu, tin nhắn chat và dữ liệu liên quan.
                </span>
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => {
                    setShowDeleteLessonModal(false)
                    setDeletingLesson(null)
                  }}
                  className="flex-1 px-6 py-3 text-gray-700 bg-gray-100/70 backdrop-blur-sm rounded-xl hover:bg-gray-200/70 transition-all duration-200 font-medium text-sm md:text-base"
                >
                  Hủy
                </button>
                <button
                  onClick={handleConfirmDeleteLesson}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl hover:from-red-700 hover:to-red-800 transition-all duration-200 font-medium shadow-lg shadow-red-500/25 text-sm md:text-base"
                >
                  Xóa bài học
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Announcement Modal */}
      {showCreateAnnouncementModal && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4 transform transition-all duration-300 ease-out">
            <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">
              {editingAnnouncement ? 'Chỉnh sửa thông báo' : 'Tạo thông báo mới'}
            </h3>
            <form onSubmit={(e) => {
              e.preventDefault()
              if (editingAnnouncement) {
                handleUpdateAnnouncement()
              } else {
                handleCreateAnnouncementSubmit()
              }
            }}>
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Tiêu đề</label>
                  <input
                    type="text"
                    value={announcementForm.title}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                    placeholder="Nhập tiêu đề thông báo"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Nội dung</label>
                  <textarea
                    value={announcementForm.content}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 resize-none text-sm md:text-base"
                    rows={4}
                    placeholder="Nhập nội dung thông báo"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Mức độ ưu tiên</label>
                  <select
                    value={announcementForm.priority}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, priority: e.target.value as 'low' | 'medium' | 'high' })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                  >
                    <option value="low">Thấp</option>
                    <option value="medium">Trung bình</option>
                    <option value="high">Cao</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateAnnouncementModal(false)
                    setEditingAnnouncement(null)
                    setAnnouncementForm({ title: '', content: '', priority: 'medium' })
                  }}
                  className="flex-1 px-6 py-3 text-gray-700 bg-gray-100/70 backdrop-blur-sm rounded-xl hover:bg-gray-200/70 transition-all duration-200 font-medium text-sm md:text-base"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium shadow-lg shadow-blue-500/25 text-sm md:text-base"
                >
                  {editingAnnouncement ? 'Cập nhật' : 'Tạo thông báo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create/Edit Meeting Modal */}
      {showCreateMeetingModal && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-6 max-w-lg w-full mx-4 transform transition-all duration-300 ease-out max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">
              {editingMeeting ? 'Chỉnh sửa phòng họp' : 'Tạo phòng họp mới'}
            </h3>
            <form onSubmit={(e) => {
              e.preventDefault()
              if (editingMeeting) {
                handleUpdateMeeting()
              } else {
                handleCreateMeetingSubmit()
              }
            }}>
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Tiêu đề phòng họp</label>
                  <input
                    type="text"
                    value={meetingForm.title}
                    onChange={(e) => setMeetingForm({ ...meetingForm, title: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                    placeholder="Nhập tiêu đề phòng họp"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Mô tả</label>
                  <textarea
                    value={meetingForm.description}
                    onChange={(e) => setMeetingForm({ ...meetingForm, description: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 resize-none text-sm md:text-base"
                    rows={3}
                    placeholder="Nhập mô tả phòng họp"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Loại cuộc họp</label>
                  <div className="flex gap-4">
                    <label className="flex items-center cursor-pointer">
                      <input
                        type="radio"
                        name="meetingType"
                        value="google-meet"
                        checked={meetingForm.meetingType === 'google-meet'}
                        onChange={(e) => setMeetingForm({ ...meetingForm, meetingType: e.target.value as 'google-meet' | 'jitsi' })}
                        className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="ml-2 text-sm text-gray-700">Google Meet</span>
                    </label>
                    <label className="flex items-center cursor-pointer">
                      <input
                        type="radio"
                        name="meetingType"
                        value="jitsi"
                        checked={meetingForm.meetingType === 'jitsi'}
                        onChange={(e) => setMeetingForm({ ...meetingForm, meetingType: e.target.value as 'google-meet' | 'jitsi' })}
                        className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="ml-2 text-sm text-gray-700">Jitsi Meet</span>
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">
                    {meetingForm.meetingType === 'google-meet' ? 'Link Google Meet' : 'Tên phòng Jitsi'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type={meetingForm.meetingType === 'google-meet' ? 'url' : 'text'}
                      value={meetingForm.meetLink}
                      onChange={(e) => setMeetingForm({ ...meetingForm, meetLink: e.target.value })}
                      className="flex-1 px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                      placeholder={meetingForm.meetingType === 'google-meet' ? 'https://meet.google.com/xxx-xxx-xxx' : 'HTTT2211-BlockChain'}
                      required
                    />
                    {meetingForm.meetingType === 'jitsi' && (
                      <button
                        type="button"
                        onClick={() => {
                          // Generate unique room name
                          const randomStr = Math.random().toString(36).substring(2, 10)
                          const classroomPrefix = selectedClassroom?.name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 10) || 'Room'
                          const roomName = `${classroomPrefix}-${randomStr}`
                          setMeetingForm({ ...meetingForm, meetLink: roomName })
                        }}
                        className="px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors text-sm whitespace-nowrap"
                      >
                        Tạo tên phòng
                      </button>
                    )}
                  </div>
                  {meetingForm.meetingType === 'jitsi' && (
                    <p className="mt-2 text-xs text-gray-600">
                      💡 Sử dụng nút "Tạo tên phòng" để tạo tên phòng duy nhất, tránh trùng lặp và bảo mật hơn. Hoặc tự nhập tên phòng (chỉ dùng chữ cái, số, gạch ngang và gạch dưới).
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateMeetingModal(false)
                    setEditingMeeting(null)
                    setMeetingForm({ title: '', description: '', meetingType: 'google-meet', meetLink: '' })
                  }}
                  className="flex-1 px-6 py-3 text-gray-700 bg-gray-100/70 backdrop-blur-sm rounded-xl hover:bg-gray-200/70 transition-all duration-200 font-medium text-sm md:text-base"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingMeeting}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium shadow-lg shadow-blue-500/25 text-sm md:text-base disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSubmittingMeeting ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                      <span>{editingMeeting ? 'Đang cập nhật...' : 'Đang tạo...'}</span>
                    </>
                  ) : (
                    editingMeeting ? 'Cập nhật' : 'Tạo phòng họp'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Student Modal */}
      {showAddStudentModal && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-6 max-w-2xl w-full mx-4 transform transition-all duration-300 ease-out max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">Thêm sinh viên vào lớp</h3>

            {/* Tab Selection */}
            <div className="flex gap-2 mb-6 border-b border-gray-200">
              <button
                onClick={() => setImportMode('single')}
                className={`px-4 py-2 font-medium transition-colors border-b-2 ${importMode === 'single'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
              >
                Thêm thủ công
              </button>
              <button
                onClick={() => setImportMode('excel')}
                className={`px-4 py-2 font-medium transition-colors border-b-2 ${importMode === 'excel'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
              >
                Import từ Excel
              </button>
            </div>

            {importMode === 'single' ? (
              <form onSubmit={(e) => {
                e.preventDefault()
                handleAddStudentSubmit()
              }}>
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">Email sinh viên</label>
                    <input
                      type="email"
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                      placeholder="student@example.com"
                      required
                    />
                  </div>
                  <div className="bg-blue-50/70 backdrop-blur-sm border border-blue-200/50 rounded-xl p-4">
                    <p className="text-sm text-blue-700 font-medium">
                      💡 Sinh viên phải đã có tài khoản trong hệ thống để có thể được thêm vào lớp.
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 mt-8">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddStudentModal(false)
                      setStudentEmail('')
                      setImportMode('single')
                    }}
                    className="flex-1 px-6 py-3 text-gray-700 bg-gray-100/70 backdrop-blur-sm rounded-xl hover:bg-gray-200/70 transition-all duration-200 font-medium text-sm md:text-base"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium shadow-lg shadow-blue-500/25 text-sm md:text-base"
                  >
                    Thêm sinh viên
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="bg-blue-50/70 backdrop-blur-sm border border-blue-200/50 rounded-xl p-4">
                  <p className="text-sm text-blue-700 font-medium mb-3">
                    📊 Cấu trúc file Excel:
                  </p>
                  <div className="bg-white rounded-lg p-3 text-xs font-mono">
                    <div className="grid grid-cols-4 gap-2 font-bold text-gray-700 border-b pb-2 mb-2">
                      <div>STT</div>
                      <div>Tên</div>
                      <div>MSSV</div>
                      <div>Email *</div>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-gray-600">
                      <div>1</div>
                      <div>Nguyễn Văn A</div>
                      <div>2211001</div>
                      <div>nva@student.edu.vn</div>
                    </div>
                  </div>
                  <p className="text-xs text-blue-600 mt-3">
                    * Trường Email là bắt buộc. Sinh viên phải đã đăng ký tài khoản với email này.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Chọn file Excel</label>
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={(e) => setExcelFile(e.target.files?.[0] || null)}
                    className="w-full px-4 py-3 border border-gray-200/50 rounded-xl bg-white/70 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 text-sm md:text-base"
                  />
                  {excelFile && (
                    <p className="mt-2 text-sm text-green-600">
                      ✓ Đã chọn: {excelFile.name}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-3 mt-8">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddStudentModal(false)
                      setExcelFile(null)
                      setImportMode('single')
                    }}
                    className="flex-1 px-6 py-3 text-gray-700 bg-gray-100/70 backdrop-blur-sm rounded-xl hover:bg-gray-200/70 transition-all duration-200 font-medium text-sm md:text-base"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleImportExcel}
                    disabled={!excelFile || isUploadingExcel}
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium shadow-lg shadow-blue-500/25 text-sm md:text-base disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isUploadingExcel ? 'Đang xử lý...' : 'Import sinh viên'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4 transform transition-all duration-300 ease-out">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
                <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">{successMessage}</h3>
              {deletedItemsInfo && (
                <div className="text-sm text-gray-600 mb-6 space-y-1">
                  <div>- Tài liệu: {deletedItemsInfo.materials || 0}</div>
                  <div>- Tin nhắn chat: {deletedItemsInfo.chatMessages || 0}</div>
                  <div>- Dữ liệu trò chuyện: {(deletedItemsInfo.conversationSessions || 0) + (deletedItemsInfo.conversationMemories || 0)}</div>
                </div>
              )}
              <button
                onClick={() => {
                  setShowSuccessModal(false)
                  setSuccessMessage('')
                  setDeletedItemsInfo(null)
                }}
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium shadow-lg shadow-blue-500/25 text-sm md:text-base"
              >
                OK
              </button>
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
                isModerator={user?.id === activeJitsiMeeting.createdBy || user?.role === 'teacher'}
              />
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

      {/* Test Detail Modal */}
      {showTestDetail && selectedTest && (
        <TestDetailModal
          testDetail={selectedTest}
          onClose={() => setShowTestDetail(false)}
          onTestUpdate={(updatedTest) => {
            setTests(prev => prev.map(test =>
              (test._id || test.id) === updatedTest.id ? { ...test, ...updatedTest } : test
            ))
            setSelectedTest((prev: any) => prev ? {
              ...prev,
              test: { ...prev.test, ...updatedTest }
            } : null)
          }}
        />
      )}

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
