'use client'

import { useState, useRef, useEffect } from 'react'
import { useAuth } from '../../contexts/authContext'
import GlassModal from '../common/GlassModal'
import { 
  Upload, 
  File, 
  FileText, 
  Image, 
  X, 
  CheckCircle, 
  AlertCircle,
  Clock,
  Download,
  Trash2,
  RefreshCw
} from 'lucide-react'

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

interface MaterialManagerProps {
  classroomId: string
  lessonId: string
  materials: Material[]
  onMaterialsUpdate: () => void
  isStudentView?: boolean // Add this prop to distinguish between teacher and student view
}

export default function MaterialManager({ 
  classroomId, 
  lessonId, 
  materials, 
  onMaterialsUpdate,
  isStudentView = false 
}: MaterialManagerProps) {
  const { user } = useAuth()
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({})
  const [uploadQueue, setUploadQueue] = useState<string[]>([])
  const [abortControllers, setAbortControllers] = useState<{ [key: string]: AbortController }>({})
  const [processingProgress, setProcessingProgress] = useState<{ [materialId: string]: number }>({})
  const [uploadStage, setUploadStage] = useState<{ [key: string]: string }>({})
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

  // Auto-refresh materials when there are processing items
  useEffect(() => {
    const hasProcessingMaterials = materials.some(
      material => material.processingStatus === 'processing' || material.processingStatus === 'pending'
    )

    if (hasProcessingMaterials) {
      const interval = setInterval(() => {
        console.log('Auto-refreshing materials due to processing items...')
        onMaterialsUpdate()
      }, 10000) // Check every 10 seconds

      return () => clearInterval(interval)
    }
  }, [materials, onMaterialsUpdate])

  const handleFileSelect = async (files: FileList) => {
    // Allow multiple files
    const filesArray = Array.from(files)
    
    // Validate each file
    for (const file of filesArray) {
      // Validate file type
      if (file.type !== 'application/pdf') {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'File không hợp lệ',
          message: `File ${file.name}: Chỉ chấp nhận file PDF.`
        })
        continue
      }

      // Validate file size - 10MB limit
      if (file.size > 10 * 1024 * 1024) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'File quá lớn',
          message: `File ${file.name} quá lớn. Kích thước tối đa là 10MB.\n\nĐề xuất: Nén file PDF hoặc chia thành nhiều file nhỏ hơn.`
        })
        continue
      }
      
      // Upload valid files
      await uploadFile(file)
      
      // Add delay between uploads to respect rate limits
      if (filesArray.indexOf(file) < filesArray.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 2000)) // 2s delay between files
      }
    }
  }

  const uploadFile = async (file: File) => {
    const fileId = Math.random().toString(36).substring(7)
    
    setUploadProgress(prev => ({ ...prev, [fileId]: 0 }))
    setUploadStage(prev => ({ ...prev, [fileId]: 'Đang tải lên...' }))
    setUploadQueue(prev => [...prev, fileId])
    setIsUploading(true)

    return new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      
      // Track upload progress
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const percentComplete = (e.loaded / e.total) * 40 // Upload = 0-40%
          setUploadProgress(prev => ({ ...prev, [fileId]: Math.round(percentComplete) }))
        }
      })

      // Upload complete, waiting for server response
      xhr.upload.addEventListener('load', () => {
        setUploadProgress(prev => ({ ...prev, [fileId]: 40 }))
        setUploadStage(prev => ({ ...prev, [fileId]: 'Đang lưu vào hệ thống...' }))
      })

      // Server response received
      xhr.addEventListener('load', () => {
        if (xhr.status === 201) {
          const data = JSON.parse(xhr.responseText)
          setUploadProgress(prev => ({ ...prev, [fileId]: 50 }))
          setUploadStage(prev => ({ ...prev, [fileId]: 'Đang chuẩn bị phân tích...' }))
          
          // Start polling for processing status
          if (data.materialId) {
            pollProcessingStatus(fileId, data.materialId)
          }
          
          setTimeout(() => {
            setUploadQueue(prev => prev.filter(id => id !== fileId))
          }, 1000)
          
          onMaterialsUpdate()
          resolve()
        } else {
          const error = JSON.parse(xhr.responseText)
          setModal({
            isOpen: true,
            type: 'error',
            title: 'Lỗi upload',
            message: `Lỗi upload ${file.name}: ${error.message}`
          })
          setUploadQueue(prev => prev.filter(id => id !== fileId))
          setUploadProgress(prev => {
            const newProgress = { ...prev }
            delete newProgress[fileId]
            return newProgress
          })
          setUploadStage(prev => {
            const newStage = { ...prev }
            delete newStage[fileId]
            return newStage
          })
          reject(new Error(error.message))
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
        setUploadProgress(prev => {
          const newProgress = { ...prev }
          delete newProgress[fileId]
          return newProgress
        })
        setUploadStage(prev => {
          const newStage = { ...prev }
          delete newStage[fileId]
          return newStage
        })
        reject(new Error('Upload failed'))
      })

      // Prepare form data
      const formData = new FormData()
      formData.append('file', file)
      formData.append('lessonId', lessonId)
      formData.append('classroomId', classroomId)
      formData.append('title', file.name.split('.')[0])
      formData.append('description', '')
      formData.append('uploadedBy', user?.id || '')

      // Send request
      xhr.open('POST', '/api/material')
      xhr.send(formData)

      // Store xhr for potential cancellation
      setAbortControllers(prev => ({ ...prev, [fileId]: { abort: () => xhr.abort() } as any }))
    })
  }

  const pollProcessingStatus = async (fileId: string, materialId: string) => {
    let pollCount = 0
    const maxPolls = 60 // Max 5 minutes (60 * 5s)
    
    const poll = async () => {
      try {
        const response = await fetch(`/api/material/${materialId}/status`)
        if (response.ok) {
          const data = await response.json()
          const { processingStatus, metadata } = data
          
          if (processingStatus === 'pending') {
            setUploadProgress(prev => ({ ...prev, [fileId]: 50 }))
            setUploadStage(prev => ({ ...prev, [fileId]: 'Đang chờ xử lý...' }))
          } else if (processingStatus === 'processing') {
            // Progress from 50% to 95% based on time elapsed
            const progress = Math.min(95, 50 + (pollCount * 2))
            setUploadProgress(prev => ({ ...prev, [fileId]: progress }))
            setUploadStage(prev => ({ ...prev, [fileId]: 'Đang phân tích nội dung...' }))
          } else if (processingStatus === 'completed') {
            setUploadProgress(prev => ({ ...prev, [fileId]: 100 }))
            setUploadStage(prev => ({ ...prev, [fileId]: 'Hoàn thành!' }))
            setTimeout(() => {
              setUploadProgress(prev => {
                const newProgress = { ...prev }
                delete newProgress[fileId]
                return newProgress
              })
              setUploadStage(prev => {
                const newStage = { ...prev }
                delete newStage[fileId]
                return newStage
              })
            }, 2000)
            onMaterialsUpdate()
            return // Stop polling
          } else if (processingStatus === 'failed') {
            setUploadStage(prev => ({ ...prev, [fileId]: 'Lỗi phân tích' }))
            setTimeout(() => {
              setUploadProgress(prev => {
                const newProgress = { ...prev }
                delete newProgress[fileId]
                return newProgress
              })
              setUploadStage(prev => {
                const newStage = { ...prev }
                delete newStage[fileId]
                return newStage
              })
            }, 3000)
            onMaterialsUpdate()
            return // Stop polling
          }
          
          // Continue polling
          pollCount++
          if (pollCount < maxPolls) {
            setTimeout(poll, 5000) // Poll every 5 seconds
          } else {
            // Timeout
            setUploadStage(prev => ({ ...prev, [fileId]: 'Hết thời gian chờ' }))
            setTimeout(() => {
              setUploadProgress(prev => {
                const newProgress = { ...prev }
                delete newProgress[fileId]
                return newProgress
              })
              setUploadStage(prev => {
                const newStage = { ...prev }
                delete newStage[fileId]
                return newStage
              })
            }, 3000)
          }
        }
      } catch (error) {
        console.error('Error polling status:', error)
      }
    }
    
    // Start polling after 2 seconds
    setTimeout(poll, 2000)
  }

  const cancelUpload = (fileId: string) => {
    const controller = abortControllers[fileId]
    if (controller) {
      controller.abort()
      setUploadProgress(prev => {
        const newProgress = { ...prev }
        delete newProgress[fileId]
        return newProgress
      })
      setUploadQueue(prev => prev.filter(id => id !== fileId))
    }
  }

  const handleDelete = async (materialId: string, materialTitle: string, processingStatus?: string) => {
    const isProcessing = processingStatus === 'processing' || processingStatus === 'pending'
    const confirmMessage = isProcessing 
      ? `Tài liệu "${materialTitle}" đang được xử lý. Bạn có chắc chắn muốn xóa?`
      : `Bạn có chắc chắn muốn xóa tài liệu "${materialTitle}"?`
    
    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa',
      message: confirmMessage,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/material/${materialId}`, {
            method: 'DELETE'
          })

          if (response.ok) {
            // Clear processing progress if exists
            setProcessingProgress(prev => {
              const newProgress = { ...prev }
              delete newProgress[materialId]
              return newProgress
            })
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

  const handleReprocess = async (materialId: string) => {
    try {
      const response = await fetch(`/api/material/${materialId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action: 'reprocess' })
      })

      if (response.ok) {
        setModal({
          isOpen: true,
          type: 'success',
          title: 'Thành công',
          message: 'Đã bắt đầu xử lý lại tài liệu'
        })
        onMaterialsUpdate()
      } else {
        const error = await response.json()
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi',
          message: `Lỗi xử lý lại: ${error.message}`
        })
      }
    } catch (error) {
      console.error('Reprocess error:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Lỗi xử lý lại tài liệu'
      })
    }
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

  const getStatusIcon = (status: string, hasError: boolean) => {
    if (hasError) {
      return <AlertCircle className="w-5 h-5 text-red-500" />
    }
    
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'processing':
        return <RefreshCw className="w-5 h-5 text-blue-500 animate-spin" />
      case 'pending':
        return <Clock className="w-5 h-5 text-yellow-500" />
      default:
        return <AlertCircle className="w-5 h-5 text-red-500" />
    }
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
          <h3 className="text-lg font-bold text-gray-900">Tài liệu bài học</h3>
          {!isStudentView && (
            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                multiple
                onChange={(e) => e.target.files && handleFileSelect(e.target.files)}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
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
              <div key={fileId} className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Upload className="w-4 h-4 text-blue-600 animate-pulse" />
                      <span className="text-sm font-semibold text-gray-800">
                        {uploadStage[fileId] || 'Đang tải lên...'}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500 ml-6 mt-1 block">
                      {progress < 40 ? 'Tải file lên server' :
                       progress < 50 ? 'Lưu vào hệ thống' :
                       progress < 100 ? 'AI đang phân tích nội dung' :
                       'Hoàn tất'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold text-blue-600">{Math.round(progress)}%</span>
                    <button
                      onClick={() => cancelUpload(fileId)}
                      className="text-gray-400 hover:text-red-600 transition-colors p-1 rounded hover:bg-red-50"
                      title="Hủy tải lên"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                  <div 
                    className={`h-3 rounded-full transition-all duration-500 ease-out ${
                      progress === 100 ? 'bg-gradient-to-r from-green-500 to-green-600' : 
                      progress >= 50 ? 'bg-gradient-to-r from-blue-500 to-indigo-600' : 
                      'bg-gradient-to-r from-blue-400 to-blue-500'
                    }`}
                    style={{ width: `${progress}%` }}
                  >
                    <div className="w-full h-full bg-white/20 animate-pulse"></div>
                  </div>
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
            <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có tài liệu nào</h4>
            <p className="text-gray-600 mb-4">
              Tải lên tài liệu PDF để AI có thể hỗ trợ trả lời câu hỏi của học sinh.<br />
              <span className="text-sm text-gray-500">Có thể tải nhiều file PDF cùng lúc (tối đa 10MB/file)</span>
            </p>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Tải lên file PDF
            </button>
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
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {getStatusIcon(material.processingStatus, !!material.processingError)}
                  </div>
                </div>

                <div className="space-y-2 text-sm text-gray-600">
                  <div className="flex justify-between">
                    <span>Kích thước:</span>
                    <span>{formatFileSize(material.fileSize)}</span>
                  </div>
                  
                  {!isStudentView && (
                    <>
                      <div className="flex justify-between">
                       
                        <div className="text-right">
                          <span className={`font-medium ${
                            material.processingStatus === 'completed' ? 'text-green-600' :
                            material.processingStatus === 'processing' ? 'text-blue-600' :
                            material.processingStatus === 'failed' ? 'text-red-600' :
                            'text-yellow-600'
                          }`}>
                            {material.processingStatus === 'completed' ? 'Đã xử lý' :
                             material.processingStatus === 'processing' ? 'Đang xử lý' :
                             material.processingStatus === 'failed' ? 'Lỗi' :
                             'Chờ xử lý'}
                          </span>
                          {(material.processingStatus === 'processing' || material.processingStatus === 'pending') 
                            && processingProgress[material._id] && (
                            <div className="text-xs text-gray-500 mt-1">
                              {processingProgress[material._id]}% hoàn thành
                            </div>
                          )}
                        </div>
                      </div>
                      
                      {/* Processing progress bar */}
                      {(material.processingStatus === 'processing' || material.processingStatus === 'pending') 
                        && processingProgress[material._id] && (
                        <div className="mt-2">
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className={`h-2 rounded-full transition-all duration-700 ${
                                material.processingStatus === 'processing' ? 'bg-blue-500' : 'bg-yellow-500'
                              }`}
                              style={{ width: `${processingProgress[material._id]}%` }}
                            />
                          </div>
                        </div>
                      )}
                      
                      {material.isProcessed && material.metadata && (
                        <>
                          <div className="flex justify-between">
                            <span>Phương pháp:</span>
                            <span className="capitalize">{material.metadata.extractionMethod}</span>
                          </div>
                          {material.metadata.totalPages && (
                            <div className="flex justify-between">
                              <span>Số trang:</span>
                              <span>{material.metadata.totalPages}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span>Thời gian xử lý:</span>
                            <span>{material.metadata.processingTime}s</span>
                          </div>
                        </>
                      )}
                      
                      <div className="flex justify-between">
                        <span>Tải lên:</span>
                        <span>{formatDate(material.uploadedAt)}</span>
                      </div>
                    </>
                  )}
                </div>

                {!isStudentView && material.processingError && (
                  <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                    <strong>Lỗi:</strong> {material.processingError}
                  </div>
                )}

                {!isStudentView && material.isProcessed && material.extractedText && (
                  <div className="mt-3 p-2 bg-gray-50 rounded text-sm">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-gray-700">Nội dung trích xuất:</span>
                      <span className="text-gray-500">{material.extractedText.length} ký tự</span>
                    </div>
                    <p className="text-gray-600 line-clamp-3">
                      {material.extractedText.substring(0, 150)}
                      {material.extractedText.length > 150 && '...'}
                    </p>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <a
                      href={`/api/material/${material._id}/download`}
                      className="flex items-center gap-2 text-blue-600 hover:text-blue-700 text-sm bg-blue-50 px-3 py-1 rounded"
                    >
                      <Download className="w-4 h-4" />
                      Tải xuống
                    </a>
                    {!isStudentView && material.processingStatus === 'failed' && (
                      <button
                        onClick={() => handleReprocess(material._id)}
                        className="text-blue-600 hover:text-blue-700 text-sm flex items-center gap-1"
                        title="Xử lý lại"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Thử lại
                      </button>
                    )}
                  </div>
                  {!isStudentView && (
                    <button
                      onClick={() => handleDelete(material._id, material.title, material.processingStatus)}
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
