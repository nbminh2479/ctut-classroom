'use client'

import React, { useState, useEffect } from 'react'
import { MdQuiz, MdSettings, MdDownload, MdCalendarToday } from 'react-icons/md'
import type { TestConfig, Question } from '../../types'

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
  // datetime-local format: "2025-08-02T13:00"
  const [datePart, timePart] = dateTimeLocalString.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hours, minutes] = timePart.split(':').map(Number)

  // Tạo Date object với thời gian địa phương chính xác
  return new Date(year, month - 1, day, hours, minutes)
}

interface Props {
  understandQuestions: Question[]  // Câu hỏi thông hiểu đã phân loại
  applyQuestions: Question[]       // Câu hỏi vận dụng đã phân loại
  analyzeQuestions: Question[]     // Câu hỏi vận dụng cao đã phân loại
  unclassifiedQuestions?: Question[] // Câu hỏi chưa phân loại
  onConfigSave: (config: TestConfig, classifiedQuestions: Question[]) => void
  onConfigLoad?: (config: TestConfig) => void
  hasWritingQuestions?: boolean
  classroomContext?: {
    classroomId: string | null
    classroomName: string | null
  }
  classrooms?: any[]
}

export default function AdvancedTestConfig({
  understandQuestions,
  applyQuestions,
  analyzeQuestions,
  unclassifiedQuestions = [],
  onConfigSave,
  onConfigLoad,
  hasWritingQuestions,
  classroomContext,
  classrooms = []
}: Props) {
  const [assignedClassId, setAssignedClassId] = useState<string>('')

  useEffect(() => {
    if (classroomContext?.classroomId) {
      setAssignedClassId(classroomContext.classroomId)
    }
  }, [classroomContext])

  // Tính tổng số câu hỏi đã phân loại
  const totalClassifiedQuestions = understandQuestions.length + applyQuestions.length + analyzeQuestions.length

  const totalQuestionsPool = totalClassifiedQuestions + unclassifiedQuestions.length

  const initDist = {
    understand: 0,
    apply: 0,
    analyze: 0
  }

  const [config, setConfig] = useState<Partial<TestConfig>>({
    title: '',
    description: '',
    password: '',
    duration: 60,
    maxAttempts: 1,
    allowReview: true,
    totalQuestions: '' as any,
    questionDistribution: initDist,
    randomizeQuestions: true,
    randomizeAnswers: true,
    showResults: true,
    isPublic: false
  })

  const [showAdvanced, setShowAdvanced] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  // Số câu hỏi có sẵn theo từng mức độ (đây là số thực tế đã phân loại)
  const availableQuestions = {
    understand: understandQuestions.length,
    apply: applyQuestions.length,
    analyze: analyzeQuestions.length,
    unclassified: unclassifiedQuestions.length
  }

  const totalAvailableQuestions = totalClassifiedQuestions + unclassifiedQuestions.length

  const totalDistribution = (Number(config.questionDistribution?.understand) || 0) +
    (Number(config.questionDistribution?.apply) || 0) +
    (Number(config.questionDistribution?.analyze) || 0)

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

    if (config.totalQuestions && config.totalQuestions > totalAvailableQuestions) {
      newErrors.push(`Không đủ câu hỏi! Chỉ có ${totalAvailableQuestions} câu có sẵn`)
    }

    if (totalDistribution !== config.totalQuestions) {
      newErrors.push('Tổng số câu hỏi phân bổ phải bằng tổng số câu hỏi')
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

  const handleDistributionChange = (level: 'understand' | 'apply' | 'analyze', value: string | number) => {
    if (!config.questionDistribution) return

    const newDistribution = { ...config.questionDistribution }
    if (value === '') {
      (newDistribution as any)[level] = '';
    } else {
      const numValue = typeof value === 'string' ? parseInt(value) || 0 : value;
      newDistribution[level] = Math.max(0, Math.min(numValue, availableQuestions[level]))
    }

    setConfig(prev => ({
      ...prev,
      questionDistribution: newDistribution
    }))
  }

  const handleSave = () => {
    if (errors.length > 0) return

    const fullConfig: TestConfig = {
      ...config,
      id: Date.now().toString(),
      classroomId: assignedClassId || null,
      assignedClassId: assignedClassId || null,
      createdAt: new Date(),
      updatedAt: new Date()
    } as TestConfig

    console.log('🔍 DEBUG - AdvancedTestConfig saving:')
    console.log('- classroomContext:', classroomContext)
    console.log('- classroomContext?.classroomId:', classroomContext?.classroomId)
    console.log('- fullConfig.classroomId:', fullConfig.classroomId)
    console.log('- fullConfig object:', fullConfig)

    // Tạo test từ việc chọn ngẫu nhiên câu hỏi từ từng mức độ theo phân bổ
    const selectedQuestions: Question[] = []
    const distribution = {
      understand: Number(config.questionDistribution?.understand) || 0,
      apply: Number(config.questionDistribution?.apply) || 0,
      analyze: Number(config.questionDistribution?.analyze) || 0
    }

    // Hàm shuffle array
    const shuffleArray = (array: Question[]): Question[] => {
      const shuffled = [...array]
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }
      return shuffled
    }

    // Chọn câu hỏi Thông hiểu
    if (distribution.understand > 0) {
      const shuffledUnderstand = shuffleArray(understandQuestions)
      const selectedUnderstand = shuffledUnderstand.slice(0, distribution.understand).map(q => ({
        ...q,
        level: 'understand' as const
      }))
      selectedQuestions.push(...selectedUnderstand)
    }

    // Chọn câu hỏi Vận dụng
    if (distribution.apply > 0) {
      const shuffledApply = shuffleArray(applyQuestions)
      const selectedApply = shuffledApply.slice(0, distribution.apply).map(q => ({
        ...q,
        level: 'apply' as const
      }))
      selectedQuestions.push(...selectedApply)
    }

    // Chọn câu hỏi Vận dụng cao
    if (distribution.analyze > 0) {
      const shuffledAnalyze = shuffleArray(analyzeQuestions)
      const selectedAnalyze = shuffledAnalyze.slice(0, distribution.analyze).map(q => ({
        ...q,
        level: 'analyze' as const
      }))
      selectedQuestions.push(...selectedAnalyze)
    }

    console.log('🔍 DEBUG - Advanced Config Selection:')
    console.log('- Available understand questions:', understandQuestions.length)
    console.log('- Available apply questions:', applyQuestions.length)
    console.log('- Available analyze questions:', analyzeQuestions.length)
    console.log('- Distribution config:', distribution)
    console.log('- config.showResults:', config.showResults)
    console.log('- config.allowReview:', config.allowReview)

    console.log('Selected questions by level:', {
      understand: distribution.understand,
      apply: distribution.apply,
      analyze: distribution.analyze,
      totalSelected: selectedQuestions.length
    })

    console.log('Selected questions with levels:', selectedQuestions.map(q => ({
      id: q.id || 'no-id',
      question: q.question?.substring(0, 50) + '...',
      level: q.level
    })))

    onConfigSave(fullConfig, selectedQuestions)
  }

  return (
    <div className="w-full mt-4 border-t border-gray-100 pt-6">
      {/* Thông tin cơ bản */}
      <div className="space-y-6 mb-6">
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
          <div className="md:col-span-2">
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

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Mật khẩu *
            </label>
            <input
              type="text"
              value={config.password || ''}
              onChange={(e) => setConfig(prev => ({ ...prev, password: e.target.value }))}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
              placeholder="Nhập mật khẩu..."
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Sinh viên cần nhập mật khẩu để làm bài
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
      </div>

      {/* Cấu hình số lượng câu hỏi */}
      <div className="bg-gray-50 rounded-lg p-4 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <MdQuiz className="text-green-600" size={20} />
          <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wide">Phân bổ câu hỏi</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Tổng số câu hỏi *
            </label>
            <input
              type="number"
              min="1"
              max={totalAvailableQuestions}
              value={config.totalQuestions === undefined ? '' : config.totalQuestions}
              onChange={(e) => {
                const val = e.target.value;
                setConfig(prev => ({ ...prev, totalQuestions: val === '' ? ('' as any) : (parseInt(val) || 0) }))
              }}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Có sẵn: {totalAvailableQuestions.toLocaleString()} câu
            </p>
          </div>

          {[
            { key: 'understand', label: 'Thông hiểu', color: 'blue' },
            { key: 'apply', label: 'Vận dụng', color: 'green' },
            { key: 'analyze', label: 'Vận dụng cao', color: 'red' }
          ].map(({ key, label, color }) => (
            <div key={key}>
              <label className={`block text-xs font-semibold text-${color}-700 uppercase tracking-wider mb-2`}>
                {label}
              </label>
              <input
                type="number"
                min="0"
                max={totalAvailableQuestions}
                value={config.questionDistribution?.[key as 'understand' | 'apply' | 'analyze'] !== undefined ? config.questionDistribution[key as 'understand' | 'apply' | 'analyze'] : 0}
                onChange={(e) => handleDistributionChange(
                  key as 'understand' | 'apply' | 'analyze',
                  e.target.value
                )}
                className="w-full h-10 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Có sẵn: {availableQuestions[key as keyof typeof availableQuestions]}
              </p>
            </div>
          ))}
        </div>

        {availableQuestions.unclassified > 0 && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-yellow-800 text-xs">
              <strong>Lưu ý:</strong> Bạn có {availableQuestions.unclassified} câu hỏi chưa được phân loại.
              Hệ thống sẽ tự động lấy ngẫu nhiên từ các câu hỏi này nếu cần thiết.
            </p>
          </div>
        )}

        <div className="mt-3 text-xs font-semibold text-gray-600">
          TỔNG PHÂN BỔ:{" "}
          <span className={totalDistribution === config.totalQuestions ? 'text-green-600 bg-green-50 px-2 py-0.5 rounded' : 'text-red-600 bg-red-50 px-2 py-0.5 rounded'}>
            {totalDistribution} / {config.totalQuestions || 0}
          </span>
        </div>
      </div>

      {/* Tùy chọn nâng cao */}
      <div className="mb-6">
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


            </div>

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
                  min={formatDateTimeLocal(new Date())} // Không cho phép chọn thời gian trong quá khứ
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
                  Thời gian kết thúc <span className="text-red-500">*</span>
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

            {/* Thông tin thời gian hiện tại */}
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-blue-800 text-sm">
                <strong>📅 Thời gian hiện tại:</strong> {new Date().toLocaleString('vi-VN', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                  timeZoneName: 'short'
                })}
              </p>
              <p className="text-blue-700 text-xs mt-1">
                💡 <strong>Lưu ý:</strong> Hệ thống sử dụng múi giờ Việt Nam (UTC+7). Sinh viên chỉ có thể làm bài từ thời gian bắt đầu đến thời gian kết thúc.
              </p>
            </div>

            <div className="flex items-center gap-4">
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
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.allowReview}
                  onChange={(e) => setConfig(prev => ({ ...prev, allowReview: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">Cho phép xem lại</span>
              </label>

            </div>
          </div>
        )}
      </div>

      {/* Hiển thị lỗi */}
      {errors.length > 0 && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <h4 className="text-red-800 font-medium mb-2">Vui lòng kiểm tra lại:</h4>
          <ul className="text-red-700 text-sm space-y-1">
            {errors.map((error, index) => (
              <li key={index}>• {error}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Nút hành động */}
      <div className="flex justify-between items-center">
        <div className="text-sm text-gray-600">
          <span className="font-medium">Tổng câu hỏi có sẵn:</span> {totalAvailableQuestions.toLocaleString()}
          {availableQuestions.unclassified > 0 && (
            <span className="ml-2 text-orange-600">
              ({availableQuestions.unclassified} chưa phân loại)
            </span>
          )}
        </div>

        <div className="flex gap-3">
          {onConfigLoad && (
            <button
              type="button"
              className="bg-gray-100 text-gray-700 px-6 py-2 rounded-lg hover:bg-gray-200 transition flex items-center gap-2"
            >
              <MdDownload size={16} />
              Tải cấu hình
            </button>
          )}

          <button
            onClick={handleSave}
            disabled={errors.length > 0}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition flex items-center gap-2"
          >
            <MdQuiz size={16} />
            Tạo bài kiểm tra
          </button>
        </div>
      </div>
    </div>
  )
}
