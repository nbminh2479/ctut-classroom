'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/authContext'
import GoogleDriveAuth from '@/components/auth/GoogleDriveAuth'
import { 
  Upload, 
  Video, 
  Play, 
  Trash2, 
  Eye, 
  Clock,
  FileVideo,
  AlertCircle,
  CheckCircle,
  X
} from 'lucide-react'

interface Video {
  _id: string
  lessonId: string
  classroomId: string
  title: string
  description: string
  fileName: string
  fileSize: number
  fileType: string
  driveFileId: string
  webViewLink: string
  webContentLink: string
  uploadedBy: string
  uploadedAt: string
  isProcessed: boolean
  metadata: {
    duration: number | null
    resolution: string | null
    format: string
  }
}

interface VideoManagerProps {
  lessonId: string
  className?: string
}

export default function VideoManager({ lessonId, className = '' }: VideoManagerProps) {
  const { user } = useAuth()
  const [videos, setVideos] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState(false)
  const [googleAuthChecked, setGoogleAuthChecked] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [uploadForm, setUploadForm] = useState({
    title: '',
    description: '',
    file: null as File | null
  })

  useEffect(() => {
    fetchVideos()
    checkGoogleAuthStatus()
  }, [lessonId])

  const checkGoogleAuthStatus = async () => {
    try {
      const response = await fetch('/api/auth/google/status')
      const data = await response.json()
      setNeedsGoogleAuth(!data.hasTokens)
      setGoogleAuthChecked(true)
    } catch (error) {
      console.error('Error checking Google auth status:', error)
      setNeedsGoogleAuth(true)
      setGoogleAuthChecked(true)
    }
  }

  const handleGoogleAuthSuccess = () => {
    setNeedsGoogleAuth(false)
    setGoogleAuthChecked(true)
    
    // Reload videos in case auth status affects what's shown
    fetchVideos()
    
    // Show success message briefly
    alert('🎉 Kết nối Google Drive thành công! Bạn có thể upload video ngay bây giờ.')
    
    // Auto-show upload modal after successful auth
    setTimeout(() => {
      setShowUploadModal(true)
    }, 500)
  }

  const fetchVideos = async () => {
    try {
      const response = await fetch(`/api/lesson/${lessonId}/videos`)
      if (response.ok) {
        const data = await response.json()
        setVideos(data.videos || [])
      }
    } catch (error) {
      console.error('Error fetching videos:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validate file type
      const allowedTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/webm']
      if (!allowedTypes.includes(file.type)) {
        alert('Định dạng file không được hỗ trợ. Chỉ chấp nhận: MP4, AVI, MOV, WMV, WebM')
        return
      }

      // Check file size (max 500MB)
      const maxSize = 500 * 1024 * 1024
      if (file.size > maxSize) {
        alert('File video quá lớn. Vui lòng chọn file nhỏ hơn 500MB')
        return
      }

      setUploadForm({ ...uploadForm, file })
    }
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!uploadForm.file || !uploadForm.title.trim()) {
      alert('Vui lòng chọn file và nhập tiêu đề')
      return
    }

    setUploading(true)
    setUploadProgress(0)

    try {
      const formData = new FormData()
      formData.append('video', uploadForm.file)
      formData.append('title', uploadForm.title.trim())
      formData.append('description', uploadForm.description.trim())
      formData.append('uploadedBy', user?.id || user?.email || '')

      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          const next = prev + Math.random() * 10
          return next > 90 ? 90 : next
        })
      }, 500)

      const response = await fetch(`/api/lesson/${lessonId}/videos`, {
        method: 'POST',
        body: formData
      })

      clearInterval(progressInterval)
      setUploadProgress(100)

      if (response.ok) {
        const data = await response.json()
        setVideos(prev => [data.video, ...prev])
        setShowUploadModal(false)
        setUploadForm({ title: '', description: '', file: null })
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        alert('Upload video thành công!')
      } else {
        const errorData = await response.json()
        
        // Check if it's a Google auth error
        if (errorData.requiresGoogleAuth) {
          setNeedsGoogleAuth(true)
          setShowUploadModal(false)
          alert('Bạn cần kết nối với Google Drive để upload video')
          return
        }
        
        alert(`Lỗi: ${errorData.error}`)
      }
    } catch (error) {
      console.error('Error uploading video:', error)
      alert('Có lỗi xảy ra khi upload video')
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const handleDeleteVideo = async (videoId: string, videoTitle: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa video "${videoTitle}"?`)) {
      return
    }

    try {
      const response = await fetch(`/api/lesson/${lessonId}/videos/${videoId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        setVideos(prev => prev.filter(v => v._id !== videoId))
        alert('Xóa video thành công!')
      } else {
        const errorData = await response.json()
        alert(`Lỗi: ${errorData.error}`)
      }
    } catch (error) {
      console.error('Error deleting video:', error)
      alert('Có lỗi xảy ra khi xóa video')
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return 'Chưa xác định'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className={`text-center py-8 ${className}`}>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        <p className="text-gray-600 mt-2">Đang tải video...</p>
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Video className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-semibold text-gray-900">Video bài giảng</h3>
        </div>
        {user?.role === 'teacher' && !needsGoogleAuth && (
          <button
            onClick={() => setShowUploadModal(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Đăng video
          </button>
        )}
      </div>

      {/* Google Drive Auth Component */}
      {googleAuthChecked && needsGoogleAuth && user?.role === 'teacher' && (
        <div className="mb-6">
          <GoogleDriveAuth onAuthSuccess={handleGoogleAuthSuccess} />
        </div>
      )}

      {videos.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <Video className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có video nào</h4>
          <p className="text-gray-600">
            {user?.role === 'teacher' 
              ? 'Đăng video bài giảng đầu tiên để học sinh có thể xem'
              : 'Giáo viên chưa đăng video bài giảng nào'
            }
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {videos.map((video) => (
            <div key={video._id} className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow">
              <div className="bg-gray-900 aspect-video flex items-center justify-center relative group overflow-hidden">
                {video.driveFileId && !video.driveFileId.startsWith('mock_') ? (
                  <iframe
                    src={`https://drive.google.com/file/d/${video.driveFileId}/preview`}
                    width="100%"
                    height="100%"
                    allow="autoplay"
                    className="w-full h-full"
                    title={video.title}
                  />
                ) : (
                  <div className="text-center text-white">
                    <FileVideo className="w-16 h-16 mx-auto mb-2 opacity-70" />
                    <p className="text-sm opacity-70">Click để xem video</p>
                  </div>
                )}
                
                {/* Play overlay for external links */}
                {video.webViewLink && (
                  <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                       onClick={() => window.open(video.webViewLink, '_blank')}>
                    <Play className="w-16 h-16 text-white" />
                  </div>
                )}

                {/* Action buttons for teachers */}
                {user?.role === 'teacher' && (
                  <div className="absolute top-2 right-2 flex gap-1">
                    <button
                      onClick={() => handleDeleteVideo(video._id, video.title)}
                      className="bg-red-600 text-white p-1.5 rounded-md hover:bg-red-700 transition-colors opacity-0 group-hover:opacity-100"
                      title="Xóa video"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <div className="p-4">
                <h4 className="font-medium text-gray-900 mb-2 line-clamp-2">{video.title}</h4>
                {video.description && (
                  <p className="text-sm text-gray-600 mb-3 line-clamp-2">{video.description}</p>
                )}
                
                <div className="flex items-center justify-between text-xs text-gray-500 mb-3">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDuration(video.metadata.duration)}
                    </span>
                    <span>{formatFileSize(video.fileSize)}</span>
                  </div>
                  <span className="bg-gray-100 px-2 py-1 rounded text-xs">
                    {video.metadata.format.toUpperCase()}
                  </span>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => window.open(video.webViewLink, '_blank')}
                    className="flex-1 bg-blue-600 text-white py-2 px-3 rounded text-sm hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                  >
                    <Eye className="w-4 h-4" />
                    Xem video
                  </button>
                </div>

                <div className="mt-3 pt-3 border-t border-gray-100 text-xs text-gray-500">
                  Đăng bởi: {video.uploadedBy} • {new Date(video.uploadedAt).toLocaleDateString('vi-VN')}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-900">Đăng video bài giảng</h3>
              <button
                onClick={() => !uploading && setShowUploadModal(false)}
                disabled={uploading}
                className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleUpload}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Chọn file video *
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/*"
                    onChange={handleFileSelect}
                    disabled={uploading}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Hỗ trợ: MP4, AVI, MOV, WMV, WebM. Tối đa 500MB
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tiêu đề video *
                  </label>
                  <input
                    type="text"
                    value={uploadForm.title}
                    onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                    disabled={uploading}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
                    placeholder="Nhập tiêu đề video"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Mô tả (tùy chọn)
                  </label>
                  <textarea
                    value={uploadForm.description}
                    onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
                    disabled={uploading}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50 resize-none"
                    rows={3}
                    placeholder="Nhập mô tả video"
                  />
                </div>

                {uploading && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>Đang upload...</span>
                      <span>{Math.round(uploadProgress)}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  disabled={uploading}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={uploading || !uploadForm.file || !uploadForm.title.trim()}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {uploading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Đang upload...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Đăng video
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}