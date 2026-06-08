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
        setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: err.message || 'Không thể tạo tiêu đề mục' })
      }
    } catch {
      setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Không thể tạo tiêu đề mục' })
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
        setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: err.message || 'Không thể đổi tên tiêu đề mục' })
      }
    } catch {
      setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Không thể đổi tên tiêu đề mục' })
    }
  }

  const handleDeleteSection = (section: ClassroomMaterialSection) => {
    const materialsInSection = materials.filter(m => m.sectionId === section._id)
    const warningText = materialsInSection.length > 0
      ? `Tiêu đề mục "${section.title}" chứa ${materialsInSection.length} tài liệu. Các tài liệu sẽ được chuyển về danh sách chưa phân loại.`
      : `Bạn có chắc chắn muốn xóa tiêu đề mục "${section.title}"?`

    setModal({
      isOpen: true,
      type: 'confirm',
      title: 'Xác nhận xóa tiêu đề mục',
      message: warningText,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/classroom/${classroomId}/material-sections?sectionId=${section._id}`, {
            method: 'DELETE'
          })
          if (response.ok) {
            setModal({ isOpen: true, type: 'success', title: 'Thành công', message: 'Đã xóa tiêu đề mục thành công!' })
            fetchSections()
            onMaterialsUpdate()
          } else {
            const err = await response.json()
            setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: err.message || 'Không thể xóa tiêu đề mục' })
          }
        } catch {
          setModal({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Không thể xóa tiêu đề mục' })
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
    
    setUploadProgress(prev => ({ ...prev, [fileId]: 0 }))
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

  const unsectionedMaterials = materials.filter(m => !m.sectionId)
  const getMaterialsBySection = (sectionId: string) =>
    materials.filter(m => m.sectionId === sectionId)

  // =========== RENDER MATERIAL CARD ===========

  const renderMaterialCard = (material: ClassroomMaterial) => (
    <div key={material._id} className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all group">
      {/* File icon */}
      <div className="flex-shrink-0">
        {getFileIcon(material.fileType)}
      </div>

      {/* File info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium text-gray-900 truncate">{material.title}</p>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-gray-500">{formatFileSize(material.fileSize)}</span>
          <span className="text-xs text-gray-400">·</span>
          <span className="text-xs text-gray-500">{formatDate(material.uploadedAt)}</span>
          {material.downloadCount !== undefined && (
            <>
              <span className="text-xs text-gray-400">·</span>
              <span className="text-xs text-gray-500">{material.downloadCount} lượt tải</span>
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0">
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
      </div>
    </div>
  )

  // =========== RENDER SECTION ===========

  const renderSection = (section: ClassroomMaterialSection) => {
    const sectionMaterials = getMaterialsBySection(section._id)
    const isCollapsed = collapsedSections.has(section._id)

    return (
      <div key={section._id} className="border border-gray-200 rounded-xl overflow-hidden mb-4">
        {/* Section Header */}
        <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-200">
          <button
            onClick={() => toggleSection(section._id)}
            className="flex items-center gap-2 flex-1 text-left min-w-0"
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
          </button>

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
                title="Đổi tên tiêu đề mục"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              {/* Delete section */}
              <button
                onClick={() => handleDeleteSection(section)}
                className="text-gray-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                title="Xóa tiêu đề mục"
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
              placeholder="Nhập tên tiêu đề mục (ví dụ: Slide bài giảng, Tài liệu thực hành...)"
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

      {/* Content */}
      <div className="p-6">
        {materials.length === 0 && sections.length === 0 ? (
          <div className="text-center py-12">
            <FolderPlus className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 text-sm">chưa có tài liệu nào được tải lên</p>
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
                  Thêm tiêu đề mục để phân loại tài liệu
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
