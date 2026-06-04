'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/authContext'
import GlassModal from '../common/GlassModal'
import { 
  Upload, 
  Video, 
  Play, 
  Trash2, 
  Eye, 
  Clock,
  FileVideo,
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
  cloudinaryUrl: string
  cloudinaryPublicId: string
  uploadedBy: string
  uploadedAt: string
  isProcessed: boolean
  metadata: {
    duration: number | null
    resolution: string | null
    format: string
    width?: number
    height?: number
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
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [uploadForm, setUploadForm] = useState({
    title: '',
    description: '',
    file: null as File | null
  })
  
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
    fetchVideos()
  }, [lessonId])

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
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'Định dạng không hợp lệ',
          message: 'Định dạng file không được hỗ trợ. Chỉ chấp nhận: MP4, AVI, MOV, WMV, WebM'
        })
        return
      }

      // Check file size (max 500MB)
      const maxSize = 500 * 1024 * 1024
      if (file.size > maxSize) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'File quá lớn',
          message: 'File video quá lớn. Vui lòng chọn file nhỏ hơn 500MB'
        })
        return
      }

      setUploadForm({ ...uploadForm, file })
    }
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    const file = uploadForm.file
    if (!file || !uploadForm.title.trim()) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu thông tin',
        message: 'Vui lòng chọn file và nhập tiêu đề'
      })
      return
    }

    setUploading(true)
    setUploadProgress(0)

    try {
      // Step 1: Get secure upload signature from the server
      const sigResponse = await fetch(`/api/lesson/${lessonId}/videos/signature`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ fileName: file.name })
      })

      if (!sigResponse.ok) {
        const sigError = await sigResponse.json()
        throw new Error(sigError.error || 'Không thể lấy chữ ký tải lên từ server')
      }

      const { signature, timestamp, folder, publicId, cloudName, apiKey } = await sigResponse.json()

      // Step 2: Upload to Cloudinary using Chunked Upload to support files up to 500MB
      const uniqueUploadId = `up_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
      const chunkSize = 10 * 1024 * 1024 // 10MB chunks
      const totalChunks = Math.ceil(file.size / chunkSize)
      let cloudinaryResult: any = null
      let start = 0

      for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
        let end = start + chunkSize - 1
        if (end >= file.size) {
          end = file.size - 1
        }
        
        const chunk = file.slice(start, end + 1)
        const uploadData = new FormData()
        uploadData.append('file', chunk)
        uploadData.append('api_key', apiKey)
        uploadData.append('timestamp', timestamp.toString())
        uploadData.append('signature', signature)
        uploadData.append('folder', folder)
        uploadData.append('public_id', publicId)

        const chunkResponse = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/video/upload`, {
          method: 'POST',
          headers: {
            'X-Unique-Upload-Id': uniqueUploadId,
            'Content-Range': `bytes ${start}-${end}/${file.size}`
          },
          body: uploadData
        })

        if (!chunkResponse.ok) {
          const errRes = await chunkResponse.json().catch(() => ({}))
          throw new Error(errRes.error?.message || `Lỗi khi upload phần ${chunkIndex + 1}/${totalChunks}`)
        }

        const chunkResult = await chunkResponse.json()
        
        // Update progress
        const percentComplete = ((end + 1) / file.size) * 100
        setUploadProgress(percentComplete)

        // The final chunk returns the complete video metadata
        if (chunkIndex === totalChunks - 1) {
          cloudinaryResult = chunkResult
        }

        start += chunkSize
      }

      if (!cloudinaryResult || !cloudinaryResult.secure_url) {
        throw new Error('Upload hoàn tất nhưng không nhận được URL từ Cloudinary')
      }

      // Step 3: Save video metadata to MongoDB
      const saveResponse = await fetch(`/api/lesson/${lessonId}/videos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: uploadForm.title.trim(),
          description: uploadForm.description.trim(),
          uploadedBy: user?.id || user?.email || '',
          cloudinaryUrl: cloudinaryResult.secure_url,
          cloudinaryPublicId: cloudinaryResult.public_id,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          duration: cloudinaryResult.duration,
          width: cloudinaryResult.width,
          height: cloudinaryResult.height
        })
      })

      if (!saveResponse.ok) {
        const saveError = await saveResponse.json()
        throw new Error(saveError.error || 'Lỗi khi lưu thông tin video vào database')
      }

      const saveData = await saveResponse.json()

      setVideos(prev => [saveData.video, ...prev])
      setShowUploadModal(false)
      setUploadForm({ title: '', description: '', file: null })
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      setModal({
        isOpen: true,
        type: 'success',
        title: 'Thành công',
        message: 'Upload video thành công!'
      })
    } catch (error: any) {
      console.error('Error uploading video:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: error.message || 'Có lỗi xảy ra khi upload video'
      })
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const handleDeleteVideo = async (videoId: string, videoTitle: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: `Bạn có chắc chắn muốn xóa video "${videoTitle}"?`,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/lesson/${lessonId}/videos/${videoId}`, {
            method: 'DELETE'
          })

          if (response.ok) {
            setVideos(prev => prev.filter(v => v._id !== videoId))
            setModal({
              isOpen: true,
              type: 'success',
              title: 'Thành công',
              message: 'Xóa video thành công!'
            })
          } else {
            const errorData = await response.json()
            setModal({
              isOpen: true,
              type: 'error',
              title: 'Lỗi',
              message: `Lỗi: ${errorData.error}`
            })
          }
        } catch (error) {
          console.error('Error deleting video:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi',
            message: 'Có lỗi xảy ra khi xóa video'
          })
        }
      }
    })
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
        {user?.role === 'teacher' && (
          <button
            onClick={() => setShowUploadModal(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Đăng video
          </button>
        )}
      </div>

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
                {video.cloudinaryUrl ? (
                  <video
                    src={video.cloudinaryUrl}
                    controls
                    className="w-full h-full object-contain"
                    title={video.title}
                  />
                ) : (
                  <div className="text-center text-white">
                    <FileVideo className="w-16 h-16 mx-auto mb-2 opacity-70" />
                    <p className="text-sm opacity-70">Video không khả dụng</p>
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
                  {video.cloudinaryUrl && (
                    <a
                      href={video.cloudinaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 bg-blue-600 text-white py-2 px-3 rounded text-sm hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                    >
                      <Eye className="w-4 h-4" />
                      Xem toàn màn hình
                    </a>
                  )}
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