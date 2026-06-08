'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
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
  RefreshCw,
  Plus,
  ChevronDown,
  ChevronRight,
  Pencil,
  Check,
  FolderPlus,
  Folder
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
  sectionId?: string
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

interface MaterialSection {
  _id: string
  lessonId: string
  title: string
  order: number
  createdAt: string
}

interface MaterialManagerProps {
  classroomId: string
  lessonId: string
  materials: Material[]
  onMaterialsUpdate: () => void
  isStudentView?: boolean
}

export default function MaterialManager({
  classroomId,
  lessonId,
  materials,
  onMaterialsUpdate,
  isStudentView = false
}: MaterialManagerProps) {
  const { user } = useAuth()
  const [sections, setSections] = useState<MaterialSection[]>([])
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set())
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({})
  const [uploadQueue, setUploadQueue] = useState<string[]>([])
  const [abortControllers, setAbortControllers] = useState<{ [key: string]: AbortController }>({})
  const [processingProgress, setProcessingProgress] = useState<{ [materialId: string]: number }>({})
  const [uploadStage, setUploadStage] = useState<{ [key: string]: string }>({})
  const [uploadTargetSection, setUploadTargetSection] = useState<string | null>(null)

  // States for immediate document card rendering and tracking progress
  const [uploadingFiles, setUploadingFiles] = useState<{
    [fileId: string]: {
      fileName: string
      fileSize: number
      fileType: string
      sectionId: string | null
    }
  }>({})
  const [materialToFileId, setMaterialToFileId] = useState<{ [materialId: string]: string }>({})

  // Section management state
  const [isAddingSection, setIsAddingSection] = useState(false)
  const [newSectionTitle, setNewSectionTitle] = useState('')
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null)
  const [editingSectionTitle, setEditingSectionTitle] = useState('')

  // Material rename state
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null)
  const [editingMaterialTitle, setEditingMaterialTitle] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const newSectionInputRef = useRef<HTMLInputElement>(null)
  const sectionInputRef = useRef<HTMLInputElement>(null)
  const materialInputRef = useRef<HTMLInputElement>(null)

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

  // Fetch sections
  const fetchSections = useCallback(async () => {
    try {
      const response = await fetch(`/api/lesson/${lessonId}/material-sections`)
      if (response.ok) {
        const data = await response.json()
        setSections(data.sections || [])
      }
    } catch (error) {
      console.error('Error fetching sections:', error)
    }
  }, [lessonId])

  useEffect(() => {
    fetchSections()
  }, [fetchSections])

  // Auto-focus on new section input
  useEffect(() => {
    if (isAddingSection && newSectionInputRef.current) {
      newSectionInputRef.current.focus()
    }
  }, [isAddingSection])

  // Auto-focus on edit section input
  useEffect(() => {
    if (editingSectionId && sectionInputRef.current) {
      sectionInputRef.current.focus()
    }
  }, [editingSectionId])

  // Auto-focus on edit material input
  useEffect(() => {
    if (editingMaterialId && materialInputRef.current) {
      materialInputRef.current.focus()
    }
  }, [editingMaterialId])

  // Auto-refresh materials when there are processing items
  useEffect(() => {
    const hasProcessingMaterials = materials.some(
      material => material.processingStatus === 'processing' || material.processingStatus === 'pending'
    )

    if (hasProcessingMaterials) {
      const interval = setInterval(() => {
        onMaterialsUpdate()
      }, 10000)

      return () => clearInterval(interval)
    }
  }, [materials, onMaterialsUpdate])

  // Resume polling for already processing materials from initial load
  useEffect(() => {
    materials.forEach(material => {
      const isProcessing = material.processingStatus === 'processing' || material.processingStatus === 'pending'
      const hasMapping = material._id in materialToFileId

      if (isProcessing && !hasMapping) {
        const fileId = `existing_${material._id}`
        setMaterialToFileId(prev => ({ ...prev, [material._id]: fileId }))
        setUploadProgress(prev => ({ ...prev, [fileId]: material.processingStatus === 'processing' ? 70 : 50 }))
        setUploadStage(prev => ({ ...prev, [fileId]: material.processingStatus === 'processing' ? 'Đang phân tích nội dung...' : 'Đang chờ xử lý...' }))
        pollProcessingStatus(fileId, material._id)
      }
    })
  }, [materials, materialToFileId])

  // =========== SECTION CRUD ===========

  const handleAddSection = async () => {
    if (!newSectionTitle.trim()) return
    try {
      const response = await fetch(`/api/lesson/${lessonId}/material-sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newSectionTitle.trim(), createdBy: user?.id })
      })
      if (response.ok) {
        setNewSectionTitle('')
        setIsAddingSection(false)
        fetchSections()
      } else {
        const err = await response.json()
        setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: err.message || 'Không thể tạo đề mục' })
      }
    } catch {
      setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Không thể tạo đề mục' })
    }
  }

  const handleRenameSection = async (sectionId: string) => {
    if (!editingSectionTitle.trim()) return
    try {
      const response = await fetch(`/api/lesson/${lessonId}/material-sections`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionId, title: editingSectionTitle.trim() })
      })
      if (response.ok) {
        setEditingSectionId(null)
        setEditingSectionTitle('')
        fetchSections()
      } else {
        const err = await response.json()
        setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: err.message || 'Không thể đổi tên đề mục' })
      }
    } catch {
      setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Không thể đổi tên đề mục' })
    }
  }

  const handleDeleteSection = (section: MaterialSection) => {
    const materialsInSection = materials.filter(m => m.sectionId === section._id)
    const warningText = materialsInSection.length > 0
      ? `Đề mục "${section.title}" chứa ${materialsInSection.length} tài liệu. Việc xóa đề mục này sẽ XÓA TOÀN BỘ tài liệu bên trong và không thể khôi phục. Bạn có chắc chắn muốn xóa?`
      : `Bạn có chắc chắn muốn xóa đề mục "${section.title}"?`

    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa đề mục',
      message: warningText,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/lesson/${lessonId}/material-sections?sectionId=${section._id}`, {
            method: 'DELETE'
          })
          if (response.ok) {
            setModal({ isOpen: true, type: 'success', title: 'Thành công', message: 'Đã xóa đề mục thành công!' })
            fetchSections()
            onMaterialsUpdate()
          } else {
            const err = await response.json()
            setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: err.message || 'Không thể xóa đề mục' })
          }
        } catch {
          setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Không thể xóa đề mục' })
        }
      }
    })
  }

  const toggleSection = (sectionId: string) => {
    setCollapsedSections(prev => {
      const next = new Set(prev)
      if (next.has(sectionId)) next.delete(sectionId)
      else next.add(sectionId)
      return next
    })
  }

  // =========== MATERIAL CRUD ===========

  const handleFileSelect = async (files: FileList, sectionId: string | null = null) => {
    const filesArray = Array.from(files)

    for (const file of filesArray) {
      if (file.type !== 'application/pdf') {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'File không hợp lệ',
          message: `File ${file.name}: Chỉ chấp nhận file PDF.`
        })
        continue
      }

      if (file.size > 10 * 1024 * 1024) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'File quá lớn',
          message: `File ${file.name} quá lớn. Kích thước tối đa là 10MB.\n\nĐề xuất: Nén file PDF hoặc chia thành nhiều file nhỏ hơn.`
        })
        continue
      }

      await uploadFile(file, sectionId)

      if (filesArray.indexOf(file) < filesArray.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 2000))
      }
    }
  }

  const uploadFile = async (file: File, sectionId: string | null = null) => {
    const fileId = Math.random().toString(36).substring(7)

    setUploadingFiles(prev => ({
      ...prev,
      [fileId]: {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        sectionId
      }
    }))
    setUploadProgress(prev => ({ ...prev, [fileId]: 0 }))
    setUploadStage(prev => ({ ...prev, [fileId]: 'Đang tải lên...' }))
    setUploadQueue(prev => [...prev, fileId])
    setIsUploading(true)

    return new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const percentComplete = (e.loaded / e.total) * 40
          setUploadProgress(prev => ({ ...prev, [fileId]: Math.round(percentComplete) }))
        }
      })

      xhr.upload.addEventListener('load', () => {
        setUploadProgress(prev => ({ ...prev, [fileId]: 40 }))
        setUploadStage(prev => ({ ...prev, [fileId]: 'Đang lưu vào hệ thống...' }))
      })

      xhr.addEventListener('load', () => {
        if (xhr.status === 201) {
          const data = JSON.parse(xhr.responseText)
          setUploadProgress(prev => ({ ...prev, [fileId]: 50 }))
          setUploadStage(prev => ({ ...prev, [fileId]: 'Đang chuẩn bị phân tích...' }))

          if (data.materialId) {
            setMaterialToFileId(prev => ({ ...prev, [data.materialId]: fileId }))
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
          setUploadingFiles(prev => {
            const next = { ...prev }
            delete next[fileId]
            return next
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
        setUploadingFiles(prev => {
          const next = { ...prev }
          delete next[fileId]
          return next
        })
        reject(new Error('Upload failed'))
      })

      const formData = new FormData()
      formData.append('file', file)
      formData.append('lessonId', lessonId)
      formData.append('classroomId', classroomId)
      formData.append('title', file.name.replace(/\.[^/.]+$/, ''))
      formData.append('description', '')
      formData.append('uploadedBy', user?.id || '')
      if (sectionId) formData.append('sectionId', sectionId)

      xhr.open('POST', '/api/material')
      xhr.send(formData)

      setAbortControllers(prev => ({ ...prev, [fileId]: { abort: () => xhr.abort() } as any }))
    })
  }

  const pollProcessingStatus = async (fileId: string, materialId: string) => {
    let pollCount = 0
    const maxPolls = 60

    const poll = async () => {
      try {
        const response = await fetch(`/api/material/${materialId}/status`)
        if (response.ok) {
          const data = await response.json()
          const { processingStatus } = data

          if (processingStatus === 'pending') {
            setUploadProgress(prev => ({ ...prev, [fileId]: 50 }))
            setUploadStage(prev => ({ ...prev, [fileId]: 'Đang chờ xử lý...' }))
          } else if (processingStatus === 'processing') {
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
              setUploadingFiles(prev => {
                const next = { ...prev }
                delete next[fileId]
                return next
              })
              setMaterialToFileId(prev => {
                const next = { ...prev }
                const key = Object.keys(next).find(k => next[k] === fileId)
                if (key) delete next[key]
                return next
              })
            }, 2000)
            onMaterialsUpdate()
            return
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
              setUploadingFiles(prev => {
                const next = { ...prev }
                delete next[fileId]
                return next
              })
              setMaterialToFileId(prev => {
                const next = { ...prev }
                const key = Object.keys(next).find(k => next[k] === fileId)
                if (key) delete next[key]
                return next
              })
            }, 3000)
            onMaterialsUpdate()
            return
          }

          pollCount++
          if (pollCount < maxPolls) {
            setTimeout(poll, 5000)
          } else {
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
              setUploadingFiles(prev => {
                const next = { ...prev }
                delete next[fileId]
                return next
              })
              setMaterialToFileId(prev => {
                const next = { ...prev }
                const key = Object.keys(next).find(k => next[k] === fileId)
                if (key) delete next[key]
                return next
              })
            }, 3000)
          }
        }
      } catch (error) {
        console.error('Error polling status:', error)
      }
    }

    setTimeout(poll, 2000)
  }

  const cancelUpload = (fileId: string) => {
    const controller = abortControllers[fileId]
    if (controller) {
      controller.abort()
    }
    setUploadingFiles(prev => {
      const next = { ...prev }
      delete next[fileId]
      return next
    })
    setMaterialToFileId(prev => {
      const next = { ...prev }
      const key = Object.keys(next).find(k => next[k] === fileId)
      if (key) delete next[key]
      return next
    })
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
    setUploadQueue(prev => prev.filter(id => id !== fileId))
  }

  const handleRenameMaterial = async (materialId: string) => {
    if (!editingMaterialTitle.trim()) return
    try {
      const response = await fetch(`/api/material/${materialId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editingMaterialTitle.trim() })
      })
      if (response.ok) {
        setEditingMaterialId(null)
        setEditingMaterialTitle('')
        onMaterialsUpdate()
      } else {
        const err = await response.json()
        setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: err.message || 'Không thể đổi tên tài liệu' })
      }
    } catch {
      setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Không thể đổi tên tài liệu' })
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
      title: 'Xác nhận xóa tài liệu',
      message: confirmMessage,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/material/${materialId}`, {
            method: 'DELETE'
          })

          if (response.ok) {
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reprocess' })
      })

      if (response.ok) {
        setModal({ isOpen: true, type: 'success', title: 'Thành công', message: 'Đã bắt đầu xử lý lại tài liệu' })
        onMaterialsUpdate()
      } else {
        const error = await response.json()
        setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: `Lỗi xử lý lại: ${error.message}` })
      }
    } catch (error) {
      console.error('Reprocess error:', error)
      setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Lỗi xử lý lại tài liệu' })
    }
  }

  // =========== HELPERS ===========

  const getFileIcon = (fileType: string) => {
    if (fileType.includes('pdf')) {
      return <FileText className="w-7 h-7 text-red-500 flex-shrink-0" />
    } else if (fileType.includes('word') || fileType.includes('document')) {
      return <File className="w-7 h-7 text-blue-500 flex-shrink-0" />
    } else if (fileType.includes('image')) {
      return <Image className="w-7 h-7 text-green-500 flex-shrink-0" />
    }
    return <File className="w-7 h-7 text-gray-500 flex-shrink-0" />
  }

  const getStatusIcon = (status: string, hasError: boolean) => {
    if (hasError) return <AlertCircle className="w-4 h-4 text-red-500" />
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'processing': return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />
      case 'pending': return <Clock className="w-4 h-4 text-yellow-500" />
      default: return <AlertCircle className="w-4 h-4 text-red-500" />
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
      day: 'numeric'
    })
  }

  // Create mock materials for uploading files to display immediately in the list
  const getMockMaterials = useCallback(() => {
    return Object.entries(uploadingFiles)
      .filter(([fileId]) => {
        // If this file has been mapped to a materialId, check if that materialId is already in the materials list.
        // If it is in the materials list, we don't need the mock material anymore because the real material will render it!
        const mappedMaterialId = Object.keys(materialToFileId).find(key => materialToFileId[key] === fileId)
        if (mappedMaterialId && materials.some(m => m._id === mappedMaterialId)) {
          return false
        }
        return true
      })
      .map(([fileId, fileInfo]) => {
        const progress = uploadProgress[fileId] || 0
        const stage = uploadStage[fileId] || 'Đang tải lên...'
        return {
          _id: fileId,
          lessonId: lessonId,
          classroomId: classroomId,
          title: fileInfo.fileName.replace(/\.[^/.]+$/, ''),
          description: '',
          fileName: fileInfo.fileName,
          originalFileName: fileInfo.fileName,
          fileSize: fileInfo.fileSize,
          fileType: fileInfo.fileType,
          gridfsFileId: '',
          extractedText: '',
          uploadedBy: user?.id || '',
          uploadedAt: new Date().toISOString(),
          isProcessed: false,
          processingStatus: 'processing',
          sectionId: fileInfo.sectionId || undefined,
          isUploading: true,
          progress,
          uploadStage: stage
        } as any
      })
  }, [uploadingFiles, materialToFileId, materials, lessonId, classroomId, user?.id, uploadProgress, uploadStage])

  const combinedMaterials = [...materials, ...getMockMaterials()]

  // Group materials by section
  const unsectionedMaterials = combinedMaterials.filter(m => !m.sectionId)
  const getMaterialsBySection = (sectionId: string) =>
    combinedMaterials.filter(m => m.sectionId === sectionId)

  // =========== RENDER MATERIAL CARD ===========

  const renderMaterialCard = (material: Material) => {
    const isTemp = (material as any).isUploading
    const fileId = isTemp ? material._id : materialToFileId[material._id]
    const progressVal = fileId ? uploadProgress[fileId] : undefined

    return (
      <div key={material._id} className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all group">
        {/* File icon */}
        <div className="flex-shrink-0">
          {getFileIcon(material.fileType)}
        </div>

        {/* File info */}
        <div className="flex-1 min-w-0">
          {editingMaterialId === material._id && !isStudentView ? (
            <div className="flex items-center gap-2">
              <input
                ref={materialInputRef}
                type="text"
                value={editingMaterialTitle}
                onChange={e => setEditingMaterialTitle(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleRenameMaterial(material._id)
                  if (e.key === 'Escape') { setEditingMaterialId(null); setEditingMaterialTitle('') }
                }}
                className="flex-1 text-sm border border-blue-400 rounded px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button onClick={() => handleRenameMaterial(material._id)} className="text-blue-600 hover:text-blue-700 p-1 rounded" title="Lưu">
                <Check className="w-4 h-4" />
              </button>
              <button onClick={() => { setEditingMaterialId(null); setEditingMaterialTitle('') }} className="text-gray-400 hover:text-gray-600 p-1 rounded" title="Hủy">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-medium text-gray-900 truncate">{material.title}</p>
              {!isStudentView && !isTemp && (
                <button
                  onClick={() => { setEditingMaterialId(material._id); setEditingMaterialTitle(material.title) }}
                  className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-blue-600 p-0.5 rounded transition-all flex-shrink-0"
                  title="Đổi tên tài liệu"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-gray-500">{formatFileSize(material.fileSize)}</span>
            <span className="text-xs text-gray-400">·</span>
            <span className="text-xs text-gray-500">{formatDate(material.uploadedAt)}</span>
            {!isStudentView && (
              <>
                <span className="text-xs text-gray-400">·</span>
                <span className="flex items-center gap-1">
                  {getStatusIcon(
                    isTemp ? 'processing' : material.processingStatus,
                    !isTemp && !!material.processingError
                  )}
                  <span className={`text-xs font-medium ${isTemp || material.processingStatus === 'processing'
                      ? 'text-blue-600'
                      : material.processingStatus === 'completed'
                        ? 'text-green-600'
                        : material.processingStatus === 'failed'
                          ? 'text-red-600'
                          : 'text-yellow-600'
                    }`}>
                    {isTemp
                      ? `Đang tải lên${progressVal !== undefined ? ` (${progressVal}%)` : ''}`
                      : material.processingStatus === 'completed'
                        ? 'Đã xử lý'
                        : material.processingStatus === 'processing'
                          ? `Đang xử lý${progressVal !== undefined ? ` (${progressVal}%)` : ''}`
                          : material.processingStatus === 'failed'
                            ? 'Lỗi'
                            : `Chờ xử lý${progressVal !== undefined ? ` (${progressVal}%)` : ''}`}
                  </span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {isTemp ? (
            <button
              onClick={() => cancelUpload(material._id)}
              className="text-gray-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
              title="Hủy tải lên"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <>
              <a
                href={`/api/material/${material._id}/download`}
                className="flex items-center gap-1 text-blue-600 hover:text-blue-700 text-xs bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg transition-colors"
                title="Tải xuống"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tải xuống</span>
              </a>
              {!isStudentView && material.processingStatus === 'failed' && (
                <button
                  onClick={() => handleReprocess(material._id)}
                  className="text-blue-600 hover:text-blue-700 p-1.5 rounded-lg hover:bg-blue-50 transition-colors"
                  title="Xử lý lại"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              )}
              {!isStudentView && (
                <button
                  onClick={() => handleDelete(material._id, material.title, material.processingStatus)}
                  className="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                  title="Xóa tài liệu"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    )
  }

  // =========== RENDER SECTION ===========

  const renderSection = (section: MaterialSection) => {
    const sectionMaterials = getMaterialsBySection(section._id)
    const isCollapsed = collapsedSections.has(section._id)

    return (
      <div key={section._id} className="border border-gray-200 rounded-xl overflow-hidden">
        {/* Section Header */}
        <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-200">
          <div
            role="button"
            tabIndex={0}
            onClick={() => toggleSection(section._id)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                toggleSection(section._id)
                e.preventDefault()
              }
            }}
            className="flex items-center gap-2 flex-1 text-left min-w-0 cursor-pointer select-none outline-none"
          >
            {isCollapsed
              ? <ChevronRight className="w-4 h-4 text-gray-500 flex-shrink-0" />
              : <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
            }
            <Folder className="w-4 h-4 text-blue-500 flex-shrink-0" />

            {editingSectionId === section._id && !isStudentView ? (
              <div className="flex items-center gap-2 flex-1" onClick={e => e.stopPropagation()}>
                <input
                  ref={sectionInputRef}
                  type="text"
                  value={editingSectionTitle}
                  onChange={e => setEditingSectionTitle(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleRenameSection(section._id)
                    if (e.key === 'Escape') { setEditingSectionId(null); setEditingSectionTitle('') }
                  }}
                  className="flex-1 text-sm font-semibold border border-blue-400 rounded px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
                <button onClick={() => handleRenameSection(section._id)} className="text-blue-600 hover:text-blue-700 p-1 rounded" title="Lưu">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={() => { setEditingSectionId(null); setEditingSectionTitle('') }} className="text-gray-400 hover:text-gray-600 p-1 rounded" title="Hủy">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <span className="text-sm font-semibold text-gray-800 truncate">
                {section.title}
                <span className="ml-2 text-xs font-normal text-gray-500">({sectionMaterials.length} tài liệu)</span>
              </span>
            )}
          </div>

          {!isStudentView && editingSectionId !== section._id && (
            <div className="flex items-center gap-1 flex-shrink-0">
              {/* Upload to section */}
              <button
                onClick={() => {
                  setUploadTargetSection(section._id)
                  fileInputRef.current?.click()
                }}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg transition-colors"
                title={`Tải tài liệu vào "${section.title}"`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tải lên</span>
              </button>
              {/* Rename section */}
              <button
                onClick={() => { setEditingSectionId(section._id); setEditingSectionTitle(section.title) }}
                className="text-gray-400 hover:text-blue-600 p-1.5 rounded-lg hover:bg-blue-50 transition-colors"
                title="Đổi tên đề mục"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              {/* Delete section */}
              <button
                onClick={() => handleDeleteSection(section)}
                className="text-gray-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                title="Xóa đề mục"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Section Materials */}
        {!isCollapsed && (
          <div className="p-3 space-y-2 bg-white">
            {sectionMaterials.length === 0 ? (
              <div className="py-5 text-center">
                <p className="text-sm text-gray-400">Chưa có tài liệu</p>
              </div>
            ) : (
              sectionMaterials.map(renderMaterialCard)
            )}
          </div>
        )}
      </div>
    )
  }

  // =========== MAIN RENDER ===========

  return (
    <div className="bg-white rounded-lg shadow-lg">
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900">Tài liệu bài học</h3>
          {!isStudentView && (
            <div className="flex items-center gap-2">
              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                multiple
                onChange={(e) => {
                  if (e.target.files) {
                    handleFileSelect(e.target.files, uploadTargetSection)
                    setUploadTargetSection(null)
                    // Reset input so same file can be selected again
                    e.target.value = ''
                  }
                }}
                className="hidden"
              />
              {/* Add Section button */}
              <button
                onClick={() => setIsAddingSection(true)}
                className="flex items-center gap-2 border border-blue-600 text-blue-600 px-3 py-2 rounded-lg hover:bg-blue-50 transition-colors text-sm font-medium"
              >
                <FolderPlus className="w-4 h-4" />
                Thêm đề mục
              </button>
            </div>
          )}
        </div>

        {/* Add Section input */}
        {isAddingSection && !isStudentView && (
          <div className="mt-4 flex items-center gap-2">
            <input
              ref={newSectionInputRef}
              type="text"
              value={newSectionTitle}
              onChange={e => setNewSectionTitle(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleAddSection()
                if (e.key === 'Escape') { setIsAddingSection(false); setNewSectionTitle('') }
              }}
              placeholder="Nhập tên đề mục (ví dụ: Slide, Thực hành, Tài liệu tham khảo...)"
              className="flex-1 border border-blue-400 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleAddSection}
              disabled={!newSectionTitle.trim()}
              className="flex items-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm font-medium transition-colors"
            >
              <Check className="w-4 h-4" />
              Thêm
            </button>
            <button
              onClick={() => { setIsAddingSection(false); setNewSectionTitle('') }}
              className="flex items-center gap-1.5 border border-gray-300 text-gray-600 px-3 py-2 rounded-lg hover:bg-gray-50 text-sm transition-colors"
            >
              <X className="w-4 h-4" />
              Hủy
            </button>
          </div>
        )}


      </div>

      {/* Content */}
      <div className="p-6">
        {materials.length === 0 && sections.length === 0 ? (
          <div className="text-center py-12">
            <FolderPlus className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có tài liệu nào</h4>
            <p className="text-gray-600 mb-4">
              Hãy tạo đề mục để phân loại và tải tài liệu lên.<br />
              <span className="text-sm text-gray-500">Tài liệu PDF sẽ được AI phân tích để hỗ trợ học sinh</span>
            </p>
            {!isStudentView && (
              <button
                onClick={() => setIsAddingSection(true)}
                className="inline-flex items-center gap-2 border border-blue-600 text-blue-600 px-5 py-2 rounded-lg hover:bg-blue-50 transition-colors"
              >
                <FolderPlus className="w-4 h-4" />
                Thêm đề mục
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Sections */}
            {sections.map(renderSection)}

            {/* Unsectioned materials */}
            {unsectionedMaterials.length > 0 && (
              <div>
                {sections.length > 0 && (
                  <div className="flex items-center gap-2 mb-3 mt-2">
                    <div className="h-px flex-1 bg-gray-200" />
                    <span className="text-xs font-medium text-gray-500 px-2">Tài liệu chưa phân loại</span>
                    <div className="h-px flex-1 bg-gray-200" />
                  </div>
                )}
                <div className="space-y-2">
                  {unsectionedMaterials.map(renderMaterialCard)}
                </div>
              </div>
            )}

            {/* Add section button at bottom when there's content */}
            {!isStudentView && sections.length === 0 && materials.length > 0 && (
              <div className="border-t border-dashed border-gray-200 pt-4 mt-2">
                <button
                  onClick={() => setIsAddingSection(true)}
                  className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-gray-200 text-gray-400 hover:border-blue-400 hover:text-blue-500 px-4 py-3 rounded-xl transition-colors text-sm"
                >
                  <FolderPlus className="w-4 h-4" />
                  Thêm đề mục để phân loại tài liệu
                </button>
              </div>
            )}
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
