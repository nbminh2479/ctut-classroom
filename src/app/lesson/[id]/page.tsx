'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from '../../contexts/authContext'
import MaterialManager from '../../components/classroom/MaterialManager'
import VideoManager from '../../components/classroom/VideoManager'
import AIChat from '../../components/classroom/AIChat'
import { BookOpen, ArrowLeft, Upload, MessageCircle, Clock, FileText, Video } from 'lucide-react'

interface Lesson {
  _id: string
  classroomId: string
  title: string
  description: string
  order: number
  isPublished: boolean
  createdAt: string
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

export default function LessonDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const lessonId = params.id as string

  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'videos' | 'materials' | 'chat'>('overview')

  useEffect(() => {
    if (lessonId) {
      fetchLessonData()
    }
  }, [lessonId])

  const fetchLessonData = async () => {
    try {
      setLoading(true)
      
      // Fetch lesson details
      const lessonResponse = await fetch(`/api/lesson/${lessonId}`)
      if (!lessonResponse.ok) {
        throw new Error('Không thể tải thông tin bài học')
      }
      const responseData = await lessonResponse.json()
      
      // API trả về { lesson: {...} }
      if (responseData.lesson) {
        setLesson(responseData.lesson)
        setMaterials(responseData.lesson.materials || [])
      } else {
        setLesson(responseData)
        // Fetch materials separately if not included
        const materialsResponse = await fetch(`/api/lesson/${lessonId}/materials`)
        if (materialsResponse.ok) {
          const materialsData = await materialsResponse.json()
          setMaterials(materialsData)
        }
      }

    } catch (error) {
      console.error('Error fetching lesson data:', error)
      setError(error instanceof Error ? error.message : 'Có lỗi xảy ra')
    } finally {
      setLoading(false)
    }
  }

  const handleMaterialsUpdate = () => {
    fetchLessonData()
  }

  const handleBack = () => {
    if (lesson?.classroomId) {
      router.push(`/online-classroom?classroomId=${lesson.classroomId}`)
    } else {
      router.push('/online-classroom')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải bài học...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Không tìm thấy bài học</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={handleBack}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Quay lại danh sách lớp học
          </button>
        </div>
      </div>
    )
  }

  if (!lesson) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Không tìm thấy bài học</h2>
          <p className="text-gray-600 mb-6">Bài học này có thể đã bị xóa hoặc bạn không có quyền truy cập.</p>
          <button
            onClick={handleBack}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Quay lại danh sách lớp học
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={handleBack}
                className="flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
                <span className="hidden sm:inline">Quay lại</span>
              </button>
              <div className="flex items-center gap-3">
                <BookOpen className="w-8 h-8 text-blue-600" />
                <div>
                  <h1 className="text-lg sm:text-xl font-bold text-gray-900">{lesson.title}</h1>
                  <p className="text-sm text-gray-600">Bài học #{lesson.order}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-2 text-sm text-gray-600">
                <Clock className="w-4 h-4" />
                {new Date(lesson.createdAt).toLocaleDateString('vi-VN')}
              </div>
              <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                lesson.isPublished 
                  ? 'bg-green-100 text-green-800'
                  : 'bg-yellow-100 text-yellow-800'
              }`}>
                {lesson.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Lesson Description */}
        {lesson.description && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-semibold text-gray-900">Mô tả bài học</h2>
            </div>
            <p className="text-gray-700 leading-relaxed">{lesson.description}</p>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="border-b border-gray-200">
            <div className="flex overflow-x-auto">
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-6 py-4 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === 'overview'
                    ? 'border-blue-500 text-blue-600 bg-blue-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <BookOpen className="w-4 h-4 inline mr-2" />
                Tổng quan
              </button>
              <button
                onClick={() => setActiveTab('videos')}
                className={`px-6 py-4 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === 'videos'
                    ? 'border-blue-500 text-blue-600 bg-blue-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Video className="w-4 h-4 inline mr-2" />
                Video bài giảng
              </button>
              <button
                onClick={() => setActiveTab('materials')}
                className={`px-6 py-4 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === 'materials'
                    ? 'border-blue-500 text-blue-600 bg-blue-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Upload className="w-4 h-4 inline mr-2" />
                Tài liệu ({materials.length})
              </button>
              <button
                onClick={() => setActiveTab('chat')}
                className={`px-6 py-4 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === 'chat'
                    ? 'border-blue-500 text-blue-600 bg-blue-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <MessageCircle className="w-4 h-4 inline mr-2" />
                AI Chat
              </button>
            </div>
          </div>

          <div className="p-6">
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Thông tin bài học</h3>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <span className="text-sm font-medium text-gray-500">Ngày tạo:</span>
                        <p className="text-gray-900">{new Date(lesson.createdAt).toLocaleDateString('vi-VN')}</p>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-gray-500">Trạng thái:</span>
                        <p className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                          lesson.isPublished 
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {lesson.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
                        </p>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-gray-500">Thứ tự bài học:</span>
                        <p className="text-gray-900">Bài {lesson.order}</p>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-gray-500">Số tài liệu:</span>
                        <p className="text-gray-900">{materials.length} tài liệu</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Hướng dẫn sử dụng</h3>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <ul className="space-y-2 text-sm text-blue-800">
                      <li>1. Tải lên tài liệu PDF, Word hoặc hình ảnh</li>
                      <li>2. Cho AI xử lý và trích xuất nội dung (OCR)</li>
                      <li>3. Học sinh có thể hỏi về nội dung tài liệu đã tải</li>
                      <li>4. AI sẽ trả lời dựa trên tài liệu đã tải</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'videos' && (
              <VideoManager lessonId={lessonId} />
            )}

            {activeTab === 'materials' && (
              <MaterialManager
                lessonId={lessonId}
                classroomId={lesson.classroomId}
                materials={materials}
                onMaterialsUpdate={handleMaterialsUpdate}
                isStudentView={user?.role !== 'teacher'}
              />
            )}

            {activeTab === 'chat' && lesson.classroomId && (
              <AIChat
                lessonId={lessonId}
                classroomId={lesson.classroomId}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
