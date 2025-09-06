'use client'

import React from 'react'
import { MdSend, MdClose, MdWarning, MdTimer, MdCheck, MdHelp } from 'react-icons/md'

interface SubmitConfirmModalProps {
  isOpen: boolean
  onConfirm: () => void
  onCancel: () => void
  testTitle: string
  answeredCount: number
  totalQuestions: number
  timeLeft: number
}

export default function SubmitConfirmModal({ 
  isOpen, 
  onConfirm, 
  onCancel, 
  testTitle,
  answeredCount,
  totalQuestions,
  timeLeft
}: SubmitConfirmModalProps) {
  if (!isOpen) return null

  const unansweredCount = totalQuestions - answeredCount
  const completionPercentage = Math.round((answeredCount / totalQuestions) * 100)
  
  // Format time
  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`
    } else {
      return `${secs}s`
    }
  }

  return (
    <div className="fixed inset-0 bg-white/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4 animate-fade-in border border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
              <MdSend className="text-orange-600" size={20} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">
              Xác nhận nộp bài
            </h3>
          </div>
          <button
            onClick={onCancel}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <MdClose size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Test Info */}
          <div className="mb-6">
            <h4 className="font-semibold text-gray-900 mb-2">
              {testTitle}
            </h4>
            <p className="text-gray-600 text-sm">
              Bạn có chắc chắn muốn nộp bài kiểm tra này không?
            </p>
          </div>

          {/* Statistics */}
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <div className="grid grid-cols-2 gap-4">
              {/* Answered Questions */}
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                  <MdCheck className="text-green-600" size={16} />
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-900">
                    {answeredCount}/{totalQuestions}
                  </div>
                  <div className="text-xs text-gray-500">
                    Đã trả lời
                  </div>
                </div>
              </div>

              {/* Time Left */}
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  timeLeft < 300 
                    ? 'bg-red-100' 
                    : 'bg-blue-100'
                }`}>
                  <MdTimer className={`${
                    timeLeft < 300 
                      ? 'text-red-600' 
                      : 'text-blue-600'
                  }`} size={16} />
                </div>
                <div>
                  <div className={`text-sm font-medium ${
                    timeLeft < 300 
                      ? 'text-red-600' 
                      : 'text-gray-900'
                  }`}>
                    {formatTime(timeLeft)}
                  </div>
                  <div className="text-xs text-gray-500">
                    Còn lại
                  </div>
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-600">
                  Tiến độ hoàn thành
                </span>
                <span className="text-xs font-medium text-gray-900">
                  {completionPercentage}%
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className={`h-2 rounded-full transition-all duration-300 ${
                    completionPercentage === 100 
                      ? 'bg-green-600' 
                      : completionPercentage >= 80 
                        ? 'bg-blue-600' 
                        : 'bg-orange-600'
                  }`}
                  style={{ width: `${completionPercentage}%` }}
                />
              </div>
            </div>
          </div>

          {/* Warnings */}
          {unansweredCount > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <MdWarning className="text-amber-600 mt-0.5" size={20} />
                <div>
                  <h5 className="font-medium text-amber-800 mb-1">
                    Còn {unansweredCount} câu chưa trả lời
                  </h5>
                  <p className="text-sm text-amber-700">
                    Bạn vẫn có thể nộp bài nhưng những câu chưa trả lời sẽ không được tính điểm.
                  </p>
                </div>
              </div>
            </div>
          )}

          {timeLeft < 300 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <MdTimer className="text-red-600 mt-0.5" size={20} />
                <div>
                  <h5 className="font-medium text-red-800 mb-1">
                    Thời gian sắp hết!
                  </h5>
                  <p className="text-sm text-red-700">
                    Chỉ còn {formatTime(timeLeft)} để hoàn thành bài kiểm tra.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Help Info */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <MdHelp className="text-blue-600 mt-0.5" size={16} />
              <div>
                <p className="text-sm text-blue-700">
                  <strong>Lưu ý:</strong> Sau khi nộp bài, bạn sẽ không thể chỉnh sửa câu trả lời. 
                  Hãy kiểm tra kỹ trước khi xác nhận.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 p-6 pt-0">
          <button
            onClick={onCancel}
            className="px-6 py-3 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors font-medium"
          >
            Kiểm tra lại
          </button>
          <button
            onClick={onConfirm}
            className="px-6 py-3 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white rounded-lg transition-all duration-200 font-medium flex items-center gap-2 shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            <MdSend size={18} />
            Nộp bài ngay
          </button>
        </div>
      </div>
    </div>
  )
}
