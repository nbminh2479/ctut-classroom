'use client'

import React, { useState } from 'react'

interface PublicTakeExamModalProps {
  open: boolean
  onClose: () => void
}

export default function PublicTakeExamModal({ open, onClose }: PublicTakeExamModalProps) {
  const [testId, setTestId] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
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

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      {/* Glass Morphism Background Effect - tạo hiệu ứng mờ trong suốt */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-blue-500/3 to-slate-500/5 backdrop-blur-md">
        {/* Animated floating elements với hiệu ứng glass */}
        <div className="absolute top-10 left-10 w-32 h-32 bg-white/10 rounded-full blur-xl animate-pulse"></div>
        <div className="absolute top-32 right-20 w-24 h-24 bg-blue-400/10 rounded-full blur-xl animate-pulse delay-1000"></div>
        <div className="absolute bottom-20 left-32 w-40 h-40 bg-white/8 rounded-full blur-xl animate-pulse delay-2000"></div>
        <div className="absolute bottom-32 right-10 w-28 h-28 bg-blue-400/8 rounded-full blur-xl animate-pulse delay-500"></div>
      </div>
      
      {/* Main Modal with Glass Effect */}
      <div className="relative bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl max-w-md w-full border border-white/40">
        {/* Glass shine effect - hiệu ứng ánh sáng glass */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-white/10 to-transparent rounded-2xl pointer-events-none"></div>
        <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"></div>
        <div className="absolute top-0 left-0 w-px h-full bg-gradient-to-b from-white/60 via-white/20 to-transparent"></div>
        <div className="relative p-6 z-10">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-800">Làm bài kiểm tra</h2>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-2xl w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/30 transition-all duration-200"
            >
              ×
            </button>
          </div>

          <div className="bg-green-500/20 backdrop-blur-sm border border-green-400/30 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-green-600 text-lg">✓</span>
              <span className="font-medium text-green-800">Không cần đăng nhập</span>
            </div>
            <p className="text-green-800 text-sm">
              Bạn có thể làm bài kiểm tra ngay lập tức chỉ với ID và mật khẩu từ giáo viên
            </p>
          </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ID Bài kiểm tra
              </label>
              <input
                type="text"
                value={testId}
                onChange={(e) => setTestId(e.target.value)}
                className="w-full px-4 py-3 bg-white/60 backdrop-blur-sm border border-white/40 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-gray-800 placeholder-gray-500 transition-all duration-200"
                placeholder="Nhập ID bài kiểm tra"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mật khẩu
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-white/60 backdrop-blur-sm border border-white/40 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-gray-800 placeholder-gray-500 transition-all duration-200"
                placeholder="Nhập mật khẩu"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-medium py-3 px-6 rounded-xl transition-all duration-200 disabled:opacity-50 shadow-lg backdrop-blur-sm border border-white/20"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>Đang xử lý...</span>
                </div>
              ) : (
                'Bắt đầu làm bài'
              )}
            </button>
          </form>

          <div className="mt-4 text-center">
            <p className="text-xs text-gray-500">
              Muốn tạo bài kiểm tra? 
              <a href="/dashboard" className="text-emerald-600 hover:text-emerald-800 ml-1 underline">
                Đăng nhập tại đây
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
