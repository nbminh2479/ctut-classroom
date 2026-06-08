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
  Download,
  Trash2,
  Eye,
  FolderPlus,
  Folder,
  ChevronDown,
  ChevronRight,
  Pencil,
  Check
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
  sectionId?: string
}

interface ClassroomMaterialSection {
  _id: string
  classroomId: string
  title: string
  order: number
  createdAt: string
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

  // File upload state for immediate UI rendering
  const [uploadingFiles, setUploadingFiles] = useState<{
    [fileId: string]: {
      fileName: string
      fileSize: number
      fileType: string
      sectionId: string | null
    }
  }>({})
  const [materialToFileId, setMaterialToFileId] = useState<{ [materialId: string]: string }>({})
  const [uploadStage, setUploadStage] = useState<{ [key: string]: string }>({})

  // Material rename state
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null)
  const [editingMaterialTitle, setEditingMaterialTitle] = useState('')

  const materialInputRef = useRef<HTMLInputElement>(null)

  // Section management states
  const [sections, setSections] = useState<ClassroomMaterialSection[]>([])
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set())
  const [uploadTargetSection, setUploadTargetSection] = useState<string | null>(null)
  const [isAddingSection, setIsAddingSection] = useState(false)
  const [newSectionTitle, setNewSectionTitle] = useState('')
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null)
  const [editingSectionTitle, setEditingSectionTitle] = useState('')

  const newSectionInputRef = useRef<HTMLInputElement>(null)
  const sectionInputRef = useRef<HTMLInputElement>(null)

  // Fetch classroom material sections
  const fetchSections = useCallback(async () => {
    try {
      const response = await fetch(`/api/classroom/${classroomId}/material-sections`)
      if (response.ok) {
        const data = await response.json()
        setSections(data.sections || [])
      }
    } catch (error) {
      console.error('Error fetching sections:', error)
    }
  }, [classroomId])

  useEffect(() => {
    fetchSections()
  }, [fetchSections])

  // Focus effects
  useEffect(() => {
    if (isAddingSection && newSectionInputRef.current) {
      newSectionInputRef.current.focus()
    }
  }, [isAddingSection])

  useEffect(() => {
    if (editingSectionId && sectionInputRef.current) {
      sectionInputRef.current.focus()
    }
  }, [editingSectionId])

  useEffect(() => {
    if (editingMaterialId && materialInputRef.current) {
      materialInputRef.current.focus()
    }
  }, [editingMaterialId])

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

  // =========== SECTION CRUD ===========

  const handleAddSection = async () => {
    if (!newSectionTitle.trim()) return
    try {
      const response = await fetch(`/api/classroom/${classroomId}/material-sections`, {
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
      const response = await fetch(`/api/classroom/${classroomId}/material-sections`, {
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

  const handleDeleteSection = (section: ClassroomMaterialSection) => {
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
          const response = await fetch(`/api/classroom/${classroomId}/material-sections?sectionId=${section._id}`, {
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

  const handleFileSelect = async (files: FileList, sectionId: string | null = null) => {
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

      await uploadFile(file, sectionId)

      // Small delay between uploads
      if (filesArray.indexOf(file) < filesArray.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500))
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

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('title', file.name.split('.')[0])
      formData.append('description', '')
      formData.append('uploadedBy', user?.id || '')
      if (sectionId) formData.append('sectionId', sectionId)

      const xhr = new XMLHttpRequest()

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const percentComplete = (e.loaded / e.total) * 80
          setUploadProgress(prev => ({ ...prev, [fileId]: Math.round(percentComplete) }))
        }
      })

      xhr.upload.addEventListener('load', () => {
        setUploadProgress(prev => ({ ...prev, [fileId]: 80 }))
        setUploadStage(prev => ({ ...prev, [fileId]: 'Đang lưu...' }))
      })

      xhr.addEventListener('load', () => {
        if (xhr.status === 201) {
          const data = JSON.parse(xhr.responseText)
          setUploadProgress(prev => ({ ...prev, [fileId]: 100 }))
          setUploadStage(prev => ({ ...prev, [fileId]: 'Hoàn thành!' }))

          if (data.material?._id) {
            setMaterialToFileId(prev => ({ ...prev, [data.material._id]: fileId }))
          }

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
          }, 1500)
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
          setUploadProgress(prev => { const next = { ...prev }; delete next[fileId]; return next })
          setUploadStage(prev => { const next = { ...prev }; delete next[fileId]; return next })
          setUploadingFiles(prev => { const next = { ...prev }; delete next[fileId]; return next })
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
        setUploadProgress(prev => { const next = { ...prev }; delete next[fileId]; return next })
        setUploadStage(prev => { const next = { ...prev }; delete next[fileId]; return next })
        setUploadingFiles(prev => { const next = { ...prev }; delete next[fileId]; return next })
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
      setUploadProgress(prev => { const next = { ...prev }; delete next[fileId]; return next })
      setUploadStage(prev => { const next = { ...prev }; delete next[fileId]; return next })
      setUploadingFiles(prev => { const next = { ...prev }; delete next[fileId]; return next })
    } finally {
      setIsUploading(uploadQueue.length > 1)
    }
  }

  const handleRenameMaterial = async (materialId: string) => {
    if (!editingMaterialTitle.trim()) return
    try {
      const response = await fetch(`/api/classroom/${classroomId}/materials?materialId=${materialId}`, {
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

  // Create mock materials for uploading files to display immediately in the list
  const getMockMaterials = useCallback(() => {
    return Object.entries(uploadingFiles)
      .filter(([fileId]) => {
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
          classroomId: classroomId,
          title: fileInfo.fileName.split('.')[0],
          description: '',
          fileName: fileInfo.fileName,
          originalFileName: fileInfo.fileName,
          fileSize: fileInfo.fileSize,
          fileType: fileInfo.fileType,
          gridfsFileId: '',
          uploadedBy: user?.id || '',
          uploadedAt: new Date().toISOString(),
          isActive: false,
          downloadCount: 0,
          sectionId: fileInfo.sectionId || undefined,
          isUploading: true,
          progress,
          uploadStage: stage
        } as any
      })
  }, [uploadingFiles, materialToFileId, materials, classroomId, user?.id, uploadProgress, uploadStage])

  const unsectionedMaterials = [...materials, ...getMockMaterials()].filter(m => !m.sectionId)
  const getMaterialsBySection = (sectionId: string) =>
    [...materials, ...getMockMaterials()].filter(m => m.sectionId === sectionId)

  // =========== RENDER MATERIAL CARD ===========

  const renderMaterialCard = (material: ClassroomMaterial) => {
    const isTemp = (material as any).isUploading
    const fileId = isTemp ? material._id : materialToFileId[material._id]
    const progressVal = fileId ? uploadProgress[fileId] : undefined
    const stage = fileId ? uploadStage[fileId] : undefined

    return (
      <div key={material._id} className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all group">
        {/* File icon */}
        <div className="flex-shrink-0">
          {getFileIcon(material.fileType)}
        </div>

        {/* File info */}
        <div className="flex-1 min-w-0">
          {editingMaterialId === material._id && isTeacherView && !isTemp ? (
            <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
              <input
                ref={materialInputRef}
                type="text"
                value={editingMaterialTitle}
                onChange={e => setEditingMaterialTitle(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleRenameMaterial(material._id)
                  if (e.key === 'Escape') { setEditingMaterialId(null); setEditingMaterialTitle('') }
                }}
                className="flex-1 text-sm border border-blue-400 rounded px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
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
              {isTeacherView && !isTemp && (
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
            {isTemp ? (
              <>
                <span className="text-xs text-gray-400">·</span>
                <span className="text-xs font-medium text-blue-600 animate-pulse">
                  {stage || 'Đang tải lên...'}{progressVal !== undefined ? ` (${progressVal}%)` : ''}
                </span>
              </>
            ) : (
              material.downloadCount !== undefined && (
                <>
                  <span className="text-xs text-gray-400">·</span>
                  <span className="text-xs text-gray-500"></span>
                </>
              )
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {isTemp ? (
            <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mr-2" />
          ) : (
            <>
              <a
                href={`/api/classroom/${classroomId}/materials/${material._id}/download`}
                className="flex items-center gap-1 text-green-600 hover:text-green-700 text-xs bg-green-50 hover:bg-green-100 px-2.5 py-1.5 rounded-lg transition-colors"
                title="Tải xuống"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tải xuống</span>
              </a>
              {isTeacherView && (
                <button
                  onClick={() => handleDelete(material._id, material.title)}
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

  const renderSection = (section: ClassroomMaterialSection) => {
    const sectionMaterials = getMaterialsBySection(section._id)
    const isCollapsed = collapsedSections.has(section._id)

    return (
      <div key={section._id} className="border border-gray-200 rounded-xl overflow-hidden mb-4">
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
            <Folder className="w-4 h-4 text-green-500 flex-shrink-0" />

            {editingSectionId === section._id && isTeacherView ? (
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
                  className="flex-1 text-sm font-semibold border border-green-400 rounded px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
                />
                <button onClick={() => handleRenameSection(section._id)} className="text-green-600 hover:text-green-700 p-1 rounded" title="Lưu">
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

          {isTeacherView && editingSectionId !== section._id && (
            <div className="flex items-center gap-1 flex-shrink-0">
              {/* Upload to section */}
              <button
                onClick={() => {
                  setUploadTargetSection(section._id)
                  fileInputRef.current?.click()
                }}
                className="flex items-center gap-1 text-xs text-green-600 hover:text-green-700 bg-green-50 hover:bg-green-100 px-2.5 py-1.5 rounded-lg transition-colors"
                title={`Tải tài liệu vào "${section.title}"`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tải lên</span>
              </button>
              {/* Rename section */}
              <button
                onClick={() => { setEditingSectionId(section._id); setEditingSectionTitle(section.title) }}
                className="text-gray-400 hover:text-green-600 p-1.5 rounded-lg hover:bg-green-50 transition-colors"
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

  return (
    <div className="bg-white rounded-lg shadow-lg">
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Tài liệu chung lớp học</h3>
            <p className="text-sm text-gray-600 mt-1">Tài liệu tham khảo dành cho cả lớp</p>
          </div>
          {isTeacherView && (
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,image/*"
                multiple
                onChange={(e) => {
                  if (e.target.files) {
                    handleFileSelect(e.target.files, uploadTargetSection)
                    setUploadTargetSection(null)
                    e.target.value = ''
                  }
                }}
                className="hidden"
              />
              <button
                onClick={() => setIsAddingSection(true)}
                className="flex items-center gap-2 border border-green-600 text-green-600 px-3 py-2 rounded-lg hover:bg-green-50 transition-colors text-sm font-medium"
              >
                <FolderPlus className="w-4 h-4" />
                Thêm đề mục
              </button>
            </div>
          )}
        </div>

        {/* Add Section input */}
        {isAddingSection && isTeacherView && (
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
              placeholder="Nhập tên đề mục (ví dụ: Slide bài giảng, Tài liệu thực hành...)"
              className="flex-1 border border-green-400 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <button
              onClick={handleAddSection}
              disabled={!newSectionTitle.trim()}
              className="flex items-center gap-1.5 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm font-medium transition-colors"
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
            <p className="text-gray-500 text-sm">Chưa có tài liệu nào được tải lên</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Sections */}
            {sections.map(renderSection)}

            {/* Unclassified materials */}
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
            {isTeacherView && sections.length === 0 && materials.length > 0 && (
              <div className="border-t border-dashed border-gray-200 pt-4 mt-2">
                <button
                  onClick={() => setIsAddingSection(true)}
                  className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-gray-200 text-gray-400 hover:border-green-400 hover:text-green-500 px-4 py-3 rounded-xl transition-colors text-sm"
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
