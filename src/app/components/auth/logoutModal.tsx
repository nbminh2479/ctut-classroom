'use client'

import React from 'react'
import { MdExitToApp, MdClose } from 'react-icons/md'

interface LogoutModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  userName: string
}

export default function LogoutModal({ isOpen, onClose, onConfirm, userName }: LogoutModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-white/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 animate-fade-in border border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
              <MdExitToApp className="text-red-600" size={20} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">
              Xác nhận đăng xuất
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <MdClose size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <p className="text-gray-600 mb-4">
            Bạn có chắc chắn muốn đăng xuất khỏi tài khoản{' '}
            <span className="font-semibold text-blue-600">
              {userName}
            </span>{' '}
            không?
          </p>
          <p className="text-sm text-gray-500">
            Bạn sẽ cần đăng nhập lại để tiếp tục sử dụng hệ thống.
          </p>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 p-6 pt-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Hủy
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors flex items-center gap-2"
          >
            <MdExitToApp size={16} />
            Đăng xuất
          </button>
        </div>
      </div>
    </div>
  )
}
