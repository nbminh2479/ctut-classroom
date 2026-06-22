'use client'

import React, { useState, useEffect } from 'react'
import { MdQuiz, MdSettings, MdLock, MdCalendarToday } from 'react-icons/md'
import type { SimpleTestConfig, Question } from '../../types'

// Utility functions để xử lý datetime-local chính xác  
const formatDateTimeLocal = (date: Date | string): string => {
  const dateObj = date instanceof Date ? date : new Date(date)

  // Lấy thời gian địa phương (không chuyển sang UTC)
  const year = dateObj.getFullYear()
  const month = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  const hours = String(dateObj.getHours()).padStart(2, '0')
  const minutes = String(dateObj.getMinutes()).padStart(2, '0')

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

const parseDateTimeLocal = (dateTimeLocalString: string): Date => {
  // Parse datetime-local value thành Date object mà không bị ảnh hưởng bởi timezone
  const [datePart, timePart] = dateTimeLocalString.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hours, minutes] = timePart.split(':').map(Number)

  // Tạo Date object với thời gian địa phương chính xác
  return new Date(year, month - 1, day, hours, minutes)
}

interface Props {
  questions: Question[]
  onConfigSave: (config: SimpleTestConfig, selectedQuestions: Question[]) => void
  currentUser?: { id: string; fullName: string }
  hasWritingQuestions?: boolean
  classroomContext?: {
    classroomId: string | null
    classroomName: string | null
  }
  classrooms?: any[]
}

export default function SimpleTestConfig({ questions, onConfigSave, currentUser, hasWritingQuestions, classroomContext, classrooms = [] }: Props) {
  const [assignedClassId, setAssignedClassId] = useState<string>('')

  useEffect(() => {
    if (classroomContext?.classroomId) {
      setAssignedClassId(classroomContext.classroomId)
    }
  }, [classroomContext])

  const [config, setConfig] = useState<Partial<SimpleTestConfig>>({
    title: '',
    description: '',
    password: '',
    duration: 60,
    maxAttempts: 1,
    allowReview: true,
    totalQuestions: Math.min(questions.length, 20),
    randomizeQuestions: true,
    showResults: true,
    isPublic: false
  })

  const [showAdvanced, setShowAdvanced] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  // Auto-disable showResults if there are writing questions
  useEffect(() => {
    if (hasWritingQuestions && config.showResults) {
      setConfig(prev => ({ ...prev, showResults: false }))
    }
  }, [hasWritingQuestions])

  useEffect(() => {
    validateConfig()
  }, [config])

  const validateConfig = () => {
    const newErrors: string[] = []

    if (!config.title?.trim()) {
      newErrors.push('Vui lòng nhập tên bài kiểm tra')
    }

    if (!config.password?.trim()) {
      newErrors.push('Vui lòng nhập mật khẩu bài kiểm tra')
    }

    if (!config.duration || config.duration <= 0) {
      newErrors.push('Thời gian làm bài phải lớn hơn 0')
    }

    if (!config.totalQuestions || config.totalQuestions <= 0) {
      newErrors.push('Số lượng câu hỏi phải lớn hơn 0')
    }

    if (config.totalQuestions && config.totalQuestions > questions.length) {
      newErrors.push(`Không đủ câu hỏi! Chỉ có ${questions.length} câu có sẵn`)
    }

    // Validation cho thời gian - TÙY CHỌN (không bắt buộc)
    const now = new Date()

    // Chỉ validate nếu có thiết lập thời gian
    if (config.startDate && config.endDate) {
      const startDate = new Date(config.startDate)
      const endDate = new Date(config.endDate)

      if (startDate >= endDate) {
        newErrors.push('Thời gian bắt đầu phải trước thời gian kết thúc')
      }

      if (startDate < now) {
        newErrors.push('Thời gian bắt đầu không thể là trong quá khứ')
      }
    }

    // Validate nếu chỉ nhập một trong hai
    if ((config.startDate && !config.endDate) || (!config.startDate && config.endDate)) {
      newErrors.push('Nếu thiết lập thời gian, cần nhập cả thời gian bắt đầu và kết thúc')
    }

    setErrors(newErrors)
  }

  const handleSave = () => {
    if (errors.length > 0) return

    if (!currentUser?.id) {
      alert('Lỗi: Thông tin người dùng không hợp lệ. Vui lòng đăng nhập lại.')
      return
    }

    const fullConfig: SimpleTestConfig = {
      ...config,
      id: Date.now().toString(),
      createdBy: currentUser.id,
      classroomId: assignedClassId || null,
      assignedClassId: assignedClassId || null,
      createdAt: new Date(),
      updatedAt: new Date()
    } as SimpleTestConfig

    // Debug logs để kiểm tra showResults và classroomId
    console.log('🔍 DEBUG - SimpleTestConfig saving:')
    console.log('- classroomContext:', classroomContext)
    console.log('- classroomContext?.classroomId:', classroomContext?.classroomId)
    console.log('- fullConfig.classroomId:', fullConfig.classroomId)
    console.log('- config.showResults:', config.showResults)
    console.log('- config.allowReview:', config.allowReview)
    console.log('- fullConfig.showResults:', fullConfig.showResults)
    console.log('- fullConfig.allowReview:', fullConfig.allowReview)
    console.log('- fullConfig object:', fullConfig)

    // Chọn ngẫu nhiên câu hỏi theo số lượng đã cấu hình
    const shuffleArray = (array: Question[]): Question[] => {
      const shuffled = [...array]
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }
      return shuffled
    }

    const selectedQuestions = config.randomizeQuestions
      ? shuffleArray(questions).slice(0, config.totalQuestions || questions.length)
      : questions.slice(0, config.totalQuestions || questions.length)

    console.log('Saving test config:', fullConfig) // Debug log
    console.log('Selected questions:', selectedQuestions.length) // Debug log
    onConfigSave(fullConfig, selectedQuestions)
  }

  return (
    <div className="w-full mt-4 border-t border-gray-100 pt-6">
      {/* Thông tin cơ bản */}
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Tên bài kiểm tra *
            </label>
            <input
              type="text"
              value={config.title || ''}
              onChange={(e) => setConfig(prev => ({ ...prev, title: e.target.value }))}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
              placeholder="Nhập tên bài kiểm tra..."
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Lớp học
            </label>
            <select
              value={assignedClassId}
              onChange={(e) => setAssignedClassId(e.target.value)}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
            >
              <option value="">Không có</option>
              {classrooms.map((cls: any) => (
                <option key={cls._id || cls.id} value={cls._id || cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="md:col-span-1">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Thời gian (phút) *
            </label>
            <input
              type="number"
              min="1"
              value={config.duration || ''}
              onChange={(e) => {
                const value = e.target.value
                if (value === '') {
                  // Cho phép xóa hoàn toàn để nhập lại
                  setConfig(prev => ({ ...prev, duration: 0 }))
                } else if (/^\d+$/.test(value)) {
                  // Chỉ chấp nhận số nguyên dương
                  const numValue = parseInt(value, 10)
                  setConfig(prev => ({ ...prev, duration: numValue }))
                }
              }}
              onKeyDown={(e) => {
                // Chặn tất cả ký tự không phải số
                if (!/[\d]/.test(e.key) &&
                  !['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
                  e.preventDefault()
                }
              }}
              onPaste={(e) => {
                // Chặn paste nội dung không phải số
                const paste = e.clipboardData.getData('text')
                if (!/^\d+$/.test(paste)) {
                  e.preventDefault()
                }
              }}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
              placeholder="Nhập thời gian làm bài"
            />
          </div>

          <div className="md:col-span-1">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Số câu hỏi *
            </label>
            <input
              type="number"
              min="1"
              max={questions.length}
              value={config.totalQuestions === undefined ? '' : config.totalQuestions}
              onChange={(e) => {
                const val = e.target.value;
                setConfig(prev => ({ ...prev, totalQuestions: val === '' ? ('' as any) : (parseInt(val) || 0) }))
              }}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Tối đa: {questions.length.toLocaleString()} câu
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Mật khẩu *
            </label>
            <div className="relative">
              <MdLock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                value={config.password || ''}
                onChange={(e) => setConfig(prev => ({ ...prev, password: e.target.value }))}
                className="w-full h-10 pl-9 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                placeholder="Nhập mật khẩu..."
              />
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              Sinh viên cần nhập để làm bài
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Mô tả</label>
            <textarea
              value={config.description || ''}
              onChange={(e) => setConfig(prev => ({ ...prev, description: e.target.value }))}
              rows={2}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
              placeholder="Mô tả về bài kiểm tra..."
            />
          </div>
        </div>

        {/* Tùy chọn nâng cao */}
        <div>
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium"
          >
            <MdSettings size={16} />
            Tùy chọn nâng cao
            <span className={`transform transition-transform ${showAdvanced ? 'rotate-180' : ''}`}>
              ▼
            </span>
          </button>

          {showAdvanced && (
            <div className="mt-4 space-y-4 p-4 bg-gray-50 rounded-lg">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    <MdCalendarToday className="inline mr-1" size={14} />
                    Thời gian bắt đầu <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={config.startDate ? formatDateTimeLocal(config.startDate) : ''}
                    onChange={(e) => setConfig(prev => ({
                      ...prev,
                      startDate: e.target.value ? parseDateTimeLocal(e.target.value) : undefined
                    }))}
                    className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                    min={formatDateTimeLocal(new Date())}
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    {config.startDate ? (
                      <>Bắt đầu: {new Date(config.startDate).toLocaleString('vi-VN', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false
                      })}</>
                    ) : (
                      'VD: 02/08/2025 13:30 (Bắt buộc nhập)'
                    )}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    <MdCalendarToday className="inline mr-1" size={14} />
                    Hạn làm bài <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={config.endDate ? formatDateTimeLocal(config.endDate) : ''}
                    onChange={(e) => setConfig(prev => ({
                      ...prev,
                      endDate: e.target.value ? parseDateTimeLocal(e.target.value) : undefined
                    }))}
                    className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                    min={config.startDate ? formatDateTimeLocal(config.startDate) : formatDateTimeLocal(new Date())}
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    {config.endDate ? (
                      <>Kết thúc: {new Date(config.endDate).toLocaleString('vi-VN', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false
                      })}</>
                    ) : (
                      'VD: 03/08/2025 12:30 (Bắt buộc nhập)'
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    Số lần làm bài tối đa
                  </label>
                  <div className="space-y-2">
                    <input
                      type="number"
                      min="1"
                      value={config.maxAttempts === -1 ? '' : config.maxAttempts || ''}
                      onChange={(e) => {
                        const value = e.target.value
                        if (value === '') {
                          // Cho phép xóa hoàn toàn để nhập số mới
                          setConfig(prev => ({ ...prev, maxAttempts: '' as any }))
                        } else {
                          const num = parseInt(value)
                          if (num > 0) {
                            setConfig(prev => ({ ...prev, maxAttempts: num }))
                          }
                        }
                      }}
                      onBlur={(e) => {
                        // Nếu blur mà input rỗng thì set về 1
                        if (e.target.value === '' && config.maxAttempts !== -1) {
                          setConfig(prev => ({ ...prev, maxAttempts: 1 }))
                        }
                      }}
                      placeholder="Nhập số lần làm bài (tối thiểu 1)"
                      className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                      disabled={config.maxAttempts === -1}
                    />
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={config.maxAttempts === -1}
                        onChange={(e) => setConfig(prev => ({
                          ...prev,
                          maxAttempts: e.target.checked ? -1 : 1
                        }))}
                        className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">Không giới hạn (ôn tập)</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    Điểm qua môn (thang 10)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.1"
                    value={config.passingScore ? (config.passingScore / 10).toFixed(1) : ''}
                    onChange={(e) => setConfig(prev => ({
                      ...prev,
                      passingScore: parseFloat(e.target.value) ? Math.round(parseFloat(e.target.value) * 10) : undefined
                    }))}
                    className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Ví dụ: 5.0"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Nhập điểm từ 0.0 đến 10.0</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={config.allowReview}
                    onChange={(e) => setConfig(prev => ({ ...prev, allowReview: e.target.checked }))}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Cho phép xem lại</span>
                </label>



                <label className={`flex items-center gap-2 ${hasWritingQuestions ? 'opacity-50' : ''}`}>
                  <input
                    type="checkbox"
                    checked={config.showResults}
                    onChange={(e) => setConfig(prev => ({ ...prev, showResults: e.target.checked }))}
                    disabled={hasWritingQuestions}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 disabled:opacity-50"
                  />
                  <span className="text-sm text-gray-700">
                    Hiển thị kết quả ngay (Tự chấm điểm)
                    {hasWritingQuestions && (
                      <span className="block text-xs text-amber-600 mt-1">
                        Đã tắt do có câu hỏi tự luận
                      </span>
                    )}
                  </span>
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hiển thị lỗi */}
      {errors.length > 0 && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <h4 className="text-red-800 font-medium mb-2">Vui lòng kiểm tra lại:</h4>
          <ul className="text-red-700 text-sm space-y-1">
            {errors.map((error, index) => (
              <li key={index}>• {error}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Thông tin và nút tạo */}
      <div className="mt-6 pt-6 border-t border-gray-200">
        <div className="flex justify-between items-center">
          <div className="text-sm text-gray-600">
            <p>
              <span className="font-medium">Câu hỏi có sẵn:</span> {questions.length.toLocaleString()}
            </p>
            <p>
              <span className="font-medium">Sẽ lấy ngẫu nhiên:</span> {config.totalQuestions || 0} câu
            </p>
          </div>

          <button
            onClick={handleSave}
            disabled={errors.length > 0}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition flex items-center gap-2 font-medium"
          >
            <MdQuiz size={20} />
            Tạo bài kiểm tra
          </button>
        </div>
      </div>
    </div>
  )
}
