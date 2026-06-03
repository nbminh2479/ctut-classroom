'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/authContext'
import { useRouter, notFound } from 'next/navigation'
import { MdVpnKey, MdPlayArrow } from 'react-icons/md'

interface Test {
  _id: string
  title: string
  description: string
  duration: number
  totalQuestions: number
  isActive: boolean
  requiresPassword: boolean
  maxAttempts?: number
}

export default function TakeTestPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [testCode, setTestCode] = useState('')
  const [error, setError] = useState('')
  
  // State for manual test entry
  const [showManualEntry, setShowManualEntry] = useState(true)
  const [testId, setTestId] = useState('')
  const [testPassword, setTestPassword] = useState('')
  const [manualLoading, setManualLoading] = useState(false)
  
  // Error modal state
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    // Access check handled by the block below
  }, [user, router])

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">Đang tải...</div>
      </div>
    )
  }

  if (!user || user.role !== 'student') {
    if (typeof window !== 'undefined') {
      window.location.replace('/not-found');
    }
    return null;
  }

  const handleManualTestEntry = async () => {
    if (!testId.trim()) {
      setErrorMessage('Vui lòng nhập ID bài kiểm tra')
      setShowErrorModal(true)
      return
    }

    setManualLoading(true)
    try {
      // Kiểm tra bài kiểm tra có tồn tại không trước khi navigate
      const checkUrl = `/api/test/check/${testId.trim()}`
      const checkResponse = await fetch(checkUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          password: testPassword || null
        })
      })

      const checkData = await checkResponse.json()

      if (!checkResponse.ok) {
        // Hiển thị modal thay vì alert
        setErrorMessage(checkData.message || 'Không tìm thấy bài kiểm tra')
        setShowErrorModal(true)
        return
      }

      // Nếu kiểm tra thành công, navigate đến bài kiểm tra
      const url = `/take-test/${testId.trim()}${testPassword ? `?password=${encodeURIComponent(testPassword)}` : ''}`
      router.push(url)
    } catch (error) {
      console.error('Error checking test:', error)
      setErrorMessage('Có lỗi xảy ra khi kiểm tra bài kiểm tra. Vui lòng thử lại.')
      setShowErrorModal(true)
    } finally {
      setManualLoading(false)
    }
  }

  return (
    <div className='min-h-screen flex flex-col md:flex-row'>
      <main className='flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-4 md:p-6 mt-3 mb-3 md:mr-3 overflow-auto rounded-4xl shadow-lg'>
        <div className="mb-6 md:mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Làm bài kiểm tra</h1>
          <p className="text-gray-600">Chọn bài kiểm tra bạn muốn làm hoặc nhập mã bài kiểm tra</p>
        </div>

        {/* Manual Test Entry Section */}
        <div className="bg-white rounded-4xl border border-gray-200 shadow-sm p-4 md:p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <MdVpnKey className="text-gray-600 mr-2" size={24} />
              <h2 className="text-base md:text-lg font-semibold text-gray-800">Nhập mã bài kiểm tra</h2>
            </div>
            <button
              onClick={() => setShowManualEntry(!showManualEntry)}
              className="text-gray-600 hover:text-gray-800 text-sm font-medium transition-colors"
            >
              {showManualEntry ? 'Ẩn' : 'Hiển thị'}
            </button>
          </div>
        
        {showManualEntry && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ID Bài kiểm tra *
              </label>
              <input
                type="text"
                value={testId}
                onChange={(e) => setTestId(e.target.value)}
                placeholder="Nhập ID bài kiểm tra..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mật khẩu
              </label>
              <input
                type="password"
                value={testPassword}
                onChange={(e) => setTestPassword(e.target.value)}
                placeholder="Nhập mật khẩu bài kiểm tra..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
              />
            </div>
            
            <button
              onClick={handleManualTestEntry}
              disabled={manualLoading || !testId.trim()}
              className={`flex items-center justify-center w-full py-3 px-4 rounded-lg font-medium transition-colors duration-200 ${
                manualLoading || !testId.trim()
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-gray-800 hover:bg-gray-900 text-white'
              }`}
            >
              {manualLoading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
              ) : (
                <MdPlayArrow className="mr-2" size={20} />
              )}
              {manualLoading ? 'Đang khởi tạo...' : 'Bắt đầu làm bài'}
            </button>
          </div>
        )}
      </div>
      </main>

      {/* Error Modal */}
      {showErrorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Glass morphism backdrop */}
          <div 
            className="absolute inset-0 backdrop-blur-md bg-black/30"
            onClick={() => setShowErrorModal(false)}
          ></div>
          
          {/* Modal content */}
          <div className="relative bg-white/90 backdrop-blur-xl rounded-2xl max-w-md w-full p-6 shadow-2xl border border-white/20">
            <div className="flex items-center mb-4">
              <div className="flex-shrink-0 w-12 h-12 bg-red-100/80 backdrop-blur-sm rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.863-.833-2.632 0L4.268 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <div className="ml-4">
                <h3 className="text-lg font-semibold text-gray-900">Thông báo lỗi</h3>
              </div>
            </div>
            
            <div className="mb-6">
              <p className="text-gray-700 leading-relaxed">{errorMessage}</p>
            </div>
            
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowErrorModal(false)}
                className="px-4 py-2 bg-gray-500/80 backdrop-blur-sm text-white rounded-lg hover:bg-gray-600/80 transition-all duration-200 border border-gray-400/20"
              >
                Đóng
              </button>
              <button
                onClick={() => {
                  setShowErrorModal(false)
                  setTestId('')
                  setTestPassword('')
                }}
                className="px-4 py-2 bg-blue-500/80 backdrop-blur-sm text-white rounded-lg hover:bg-blue-600/80 transition-all duration-200 border border-blue-400/20"
              >
                Thử lại
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
