'use client'

import React, { useState } from 'react'
import { useAuth } from '@/app/contexts/authContext'

export default function TakeExamModal() {
  const [isOpen, setIsOpen] = useState(false)
  const [testId, setTestId] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const { user } = useAuth()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!user) {
      alert('Vui lòng đăng nhập để làm bài kiểm tra')
      return
    }

    if (!testId.trim()) {
      alert('Vui lòng nhập ID bài kiểm tra')
      return
    }

    setLoading(true)

    try {
      // Verify test exists and password is correct
      const response = await fetch(`/api/test/${testId}?password=${password}`)
      const data = await response.json()

      if (response.ok) {
        // Redirect to test page
        window.location.href = `/take-test/${testId}`
      } else {
        alert(data.message || 'Không thể truy cập bài kiểm tra')
      }
    } catch (error) {
      console.error('Error accessing test:', error)
      alert('Có lỗi xảy ra khi truy cập bài kiểm tra')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition flex items-center gap-2 font-medium w-full"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        Làm bài kiểm tra
      </button>
    )
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-800">Làm bài kiểm tra</h2>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-500 hover:text-gray-700 text-2xl"
            >
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ID bài kiểm tra *
              </label>
              <input
                type="text"
                value={testId}
                onChange={(e) => setTestId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="Nhập ID bài kiểm tra..."
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mật khẩu bài kiểm tra
              </label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="Nhập mật khẩu"
              />
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-medium text-blue-800 mb-2">📋 Lưu ý quan trọng</h3>
              <ul className="text-sm text-blue-700 space-y-1">
                <li>• Đảm bảo kết nối internet ổn định</li>
                <li>• Đóng tất cả ứng dụng khác</li>
                <li>• Sẽ chuyển sang chế độ toàn màn hình</li>
                <li>• Không được chuyển tab trong khi làm bài</li>
                <li>• Vi phạm 3 lần sẽ bị nộp bài tự động</li>
              </ul>
            </div>

            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex-1 bg-gray-500 text-white py-2 rounded-lg hover:bg-gray-600 transition"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition disabled:opacity-50"
              >
                {loading ? 'Đang kiểm tra...' : 'Bắt đầu làm bài'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
