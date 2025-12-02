'use client'

import { useState, useRef } from 'react'
import { useAuth } from '../../contexts/authContext'
import GlassModal from '../common/GlassModal'
import { 
  Upload, 
  File, 
  FileText, 
  Image, 
  X, 
  Download,
  Trash2,
  Eye
} from 'lucide-react'

interface ClassroomMaterial {
  _id: string
  classroomId: string
  title: string
  description: string
  fileName: string
  originalFileName: string
  fileSize: number
  fileType: string
  gridfsFileId: string
  uploadedBy: string
  uploadedAt: string
  isActive: boolean
  downloadCount: number
}

interface ClassroomMaterialManagerProps {
  classroomId: string
  materials: ClassroomMaterial[]
  onMaterialsUpdate: () => void
  isTeacherView?: boolean
}

export default function ClassroomMaterialManager({ 
  classroomId, 
  materials, 
  onMaterialsUpdate,
  isTeacherView = false
}: ClassroomMaterialManagerProps) {
  const { user } = useAuth()
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({})
  const [uploadQueue, setUploadQueue] = useState<string[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  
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

  const handleFileSelect = async (files: FileList) => {
    const filesArray = Array.from(files)
    
    for (const file of filesArray) {
      // Validate file type
      const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'image/jpeg',
        'image/png',
        'image/gif'
      ]
      
      if (!allowedTypes.includes(file.type)) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'File không hợp lệ',
          message: `File ${file.name}: Chỉ chấp nhận PDF, DOC, DOCX, JPG, PNG, GIF`
        })
        continue
      }

      // Validate file size - 50MB limit
      if (file.size > 50 * 1024 * 1024) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'File quá lớn',
          message: `File ${file.name} quá lớn. Kích thước tối đa là 50MB.`
        })
        continue
      }
      
      await uploadFile(file)
      
      // Small delay between uploads
      if (filesArray.indexOf(file) < filesArray.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    }
  }

  const uploadFile = async (file: File) => {
    const fileId = Math.random().toString(36).substring(7)
    
    setUploadProgress(prev => ({ ...prev, [fileId]: 0 }))
    setUploadQueue(prev => [...prev, fileId])
    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('title', file.name.split('.')[0])
      formData.append('description', '')
      formData.append('uploadedBy', user?.id || '')

      const xhr = new XMLHttpRequest()
      
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const percentComplete = (e.loaded / e.total) * 100
          setUploadProgress(prev => ({ ...prev, [fileId]: Math.round(percentComplete) }))
        }
      })

      xhr.addEventListener('load', () => {
        if (xhr.status === 201) {
          setUploadProgress(prev => ({ ...prev, [fileId]: 100 }))
          setTimeout(() => {
            setUploadProgress(prev => {
              const newProgress = { ...prev }
              delete newProgress[fileId]
              return newProgress
            })
            setUploadQueue(prev => prev.filter(id => id !== fileId))
          }, 1000)
          onMaterialsUpdate()
        } else {
          const error = JSON.parse(xhr.responseText)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi upload',
            message: `Lỗi upload ${file.name}: ${error.message}`
          })
          setUploadQueue(prev => prev.filter(id => id !== fileId))
        }
      })

      xhr.addEventListener('error', () => {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi upload',
          message: `Lỗi upload ${file.name}`
        })
        setUploadQueue(prev => prev.filter(id => id !== fileId))
      })

      xhr.open('POST', `/api/classroom/${classroomId}/materials`)
      xhr.send(formData)
    } catch (error: any) {
      console.error('Upload error:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi upload',
        message: `Lỗi upload ${file.name}`
      })
      setUploadQueue(prev => prev.filter(id => id !== fileId))
    } finally {
      setIsUploading(uploadQueue.length > 1)
    }
  }

  const handleDelete = async (materialId: string, materialTitle: string) => {
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: `Bạn có chắc chắn muốn xóa tài liệu "${materialTitle}"?`,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/classroom/${classroomId}/materials?materialId=${materialId}`, {
            method: 'DELETE'
          })

          if (response.ok) {
            setModal({
              isOpen: true,
              type: 'success',
              title: 'Thành công',
              message: 'Đã xóa tài liệu thành công!'
            })
            onMaterialsUpdate()
          } else {
            const error = await response.json()
            setModal({
              isOpen: true,
              type: 'error',
              title: 'Lỗi',
              message: `Lỗi xóa tài liệu: ${error.message}`
            })
          }
        } catch (error) {
          console.error('Delete error:', error)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi',
            message: 'Lỗi xóa tài liệu'
          })
        }
      }
    })
  }

  const getFileIcon = (fileType: string) => {
    if (fileType.includes('pdf')) {
      return <FileText className="w-8 h-8 text-red-500" />
    } else if (fileType.includes('word') || fileType.includes('document')) {
      return <File className="w-8 h-8 text-blue-500" />
    } else if (fileType.includes('image')) {
      return <Image className="w-8 h-8 text-green-500" />
    }
    return <File className="w-8 h-8 text-gray-500" />
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('vi-VN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <div className="bg-white rounded-lg shadow-lg">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Tài liệu chung lớp học</h3>
            <p className="text-sm text-gray-600 mt-1">Tài liệu tham khảo dành cho cả lớp</p>
          </div>
          {isTeacherView && (
            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,image/*"
                multiple
                onChange={(e) => e.target.files && handleFileSelect(e.target.files)}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                {isUploading ? 'Đang tải lên...' : 'Tải lên tài liệu (nhiều file)'}
              </button>
            </div>
          )}
        </div>

        
        

        {/* Upload Progress */}
        {Object.keys(uploadProgress).length > 0 && (
          <div className="mt-4 space-y-2">
            {Object.entries(uploadProgress).map(([fileId, progress]) => (
              <div key={fileId} className="bg-gray-100 rounded-lg p-3">
                <div className="flex items-center justify-between text-sm mb-1">
                  <span>Đang tải lên...</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-green-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-6">
        {materials.length === 0 ? (
          <div className="text-center py-12">
            <Upload className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có tài liệu chung</h4>
            <p className="text-gray-600 mb-4">
              Tải lên tài liệu tham khảo, slide, hình ảnh cho cả lớp.<br />
              <span className="text-sm text-gray-500">Hỗ trợ PDF, DOC, DOCX, hình ảnh (tối đa 50MB/file)</span>
            </p>
            {isTeacherView && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition-colors"
              >
                Tải lên tài liệu
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {materials.map((material) => (
              <div key={material._id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    {getFileIcon(material.fileType)}
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-gray-900 truncate text-sm md:text-base">{material.title}</h4>
                      <p className="text-xs md:text-sm text-gray-600 truncate">{material.originalFileName}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-sm text-gray-600">
                  <div className="flex justify-between">
                    <span>Kích thước:</span>
                    <span>{formatFileSize(material.fileSize)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lượt tải:</span>
                    <span>{material.downloadCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tải lên:</span>
                    <span>{formatDate(material.uploadedAt)}</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <a
                    href={`/api/classroom/${classroomId}/materials/${material._id}/download`}
                    className="flex items-center gap-2 text-green-600 hover:text-green-700 text-sm bg-green-50 px-3 py-1 rounded"
                  >
                    <Download className="w-4 h-4" />
                    Tải xuống
                  </a>
                  {isTeacherView && (
                    <button
                      onClick={() => handleDelete(material._id, material.title)}
                      className="text-red-600 hover:text-red-700 p-1 rounded"
                      title="Xóa tài liệu"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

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
