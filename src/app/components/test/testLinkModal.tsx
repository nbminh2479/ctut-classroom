'use client'

import React, { useState } from 'react'
import { useAuth } from '@/app/contexts/authContext'
import { useRouter } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'

interface TestLinkModalProps {
  isOpen: boolean
  onClose: () => void
  testId: string
  password: string
  title: string
}

export default function TestLinkModal({ isOpen, onClose, testId, password, title }: TestLinkModalProps) {
  const [copied, setCopied] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const router = useRouter()
  const { user } = useAuth()
  
  if (!isOpen) return null

  const testUrl = `${window.location.origin}/take-test/${testId}`
  // URL xem thử cho giáo viên với teacherOverride và userId
  const teacherPreviewUrl = user ? 
    `${window.location.origin}/take-test/${testId}?teacherOverride=true&userId=${user.id}&password=${encodeURIComponent(password)}` : 
    testUrl

  const copyToClipboard = async (text: string, isLink = false) => {
    try {
      //Clipboard API trước
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
        if (isLink) {
          setCopiedLink(true)
          setTimeout(() => setCopiedLink(false), 3000)
        } else {
          setCopied(true)
          setTimeout(() => setCopied(false), 3000)
        }
        return
      }
      
      // Fallback: dùng phương pháp cũ
      const textArea = document.createElement('textarea')
      textArea.value = text
      textArea.style.position = 'fixed'
      textArea.style.left = '-999999px'
      textArea.style.top = '-999999px'
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      
      if (document.execCommand('copy')) {
        if (isLink) {
          setCopiedLink(true)
          setTimeout(() => setCopiedLink(false), 3000)
        } else {
          setCopied(true)
          setTimeout(() => setCopied(false), 3000)
        }
      } else {
        throw new Error('Copy command failed')
      }
      
      document.body.removeChild(textArea)
    } catch (err) {
      console.error('Failed to copy: ', err)
      // Hiển thị thông báo cho user
      alert('Không thể copy tự động. Vui lòng copy thủ công.')
    }
  }

  const shareInfo = `📝 Bài kiểm tra: ${title}

🔗 Link: ${testUrl}
🔑 Mật khẩu bài kiểm tra: ${password}

⚠️ Lưu ý:
- Thời gian có hạn
- Làm bài ở chế độ toàn màn hình
- Không được chuyển tab hoặc sử dụng phím tắt
- Vi phạm 3 lần sẽ bị nộp bài tự động`

  return (
    <div className="fixed inset-0 bg-white/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-200">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-green-100 p-2 rounded-full">
                <span className="text-2xl">🎉</span>
              </div>
              <h2 className="text-2xl font-bold text-green-600">Tạo bài kiểm tra thành công!</h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-2xl transition-colors duration-200 hover:bg-gray-100 rounded-full w-8 h-8 flex items-center justify-center"
            >
              ×
            </button>
          </div>

          <div className="space-y-6">
            {/* Test Info */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-bold text-blue-800 mb-3 flex items-center gap-2">
                <span className="bg-blue-100 p-1 rounded">📊</span>
                Thông tin bài kiểm tra
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Tên:</span>
                  <span className="font-semibold text-blue-900">{title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">ID:</span>
                  <span className="font-mono bg-gray-100 px-2 py-1 rounded text-xs">{testId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Mật khẩu:</span>
                  <span className="font-mono bg-yellow-100 px-2 py-1 rounded text-yellow-800 font-semibold">{password}</span>
                </div>
              </div>
            </div>

            {/* Link */}
            <div className="space-y-3">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                🔗 Link làm bài kiểm tra
              </h3>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  value={testUrl}
                  readOnly
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-sm font-mono"
                />
                <button
                  onClick={() => copyToClipboard(testUrl, true)}
                  className={`px-4 py-2 rounded-lg transition-all duration-200 text-sm font-medium ${
                    copiedLink 
                      ? 'bg-green-600 text-white' 
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {copiedLink ? '✓ Đã copy!' : 'Copy'}
                </button>
              </div>
              {copiedLink && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 animate-fade-in">
                  <p className="text-green-700 text-sm flex items-center gap-2">
                    <span className="text-green-600">✓</span>
                    Đã sao chép liên kết vào clipboard!
                  </p>
                </div>
              )}
            </div>

            {/* QR Code */}
            <div className="space-y-3">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                📱 QR Code cho link bài kiểm tra
              </h3>
              <div className="flex justify-center bg-white border-2 border-gray-200 rounded-lg p-6">
                <div className="bg-white p-4 rounded-lg shadow-sm">
                  <QRCodeSVG 
                    value={testUrl}
                    size={200}
                    level="H"
                    includeMargin={true}
                  />
                </div>
              </div>
              <p className="text-xs text-gray-500 text-center">
                Học sinh có thể quét mã QR để truy cập bài kiểm tra
              </p>
            </div>

            {/* Share Info */}
            <div className="space-y-3">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                📋 Thông tin để chia sẻ
              </h3>
              <textarea
                value={shareInfo}
                readOnly
                rows={10}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-sm font-['Courier_New',_monospace] leading-relaxed"
                style={{ fontFamily: 'Consolas, "Courier New", monospace' }}
              />
              <button
                onClick={() => copyToClipboard(shareInfo)}
                className={`w-full py-2 rounded-lg transition-all duration-200 font-medium ${
                  copied 
                    ? 'bg-green-600 text-white' 
                    : 'bg-green-600 text-white hover:bg-green-700'
                }`}
              >
                {copied ? '✓ Đã copy thông tin!' : 'Copy thông tin đầy đủ'}
              </button>
              {copied && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 animate-fade-in">
                  <p className="text-green-700 text-sm flex items-center gap-2">
                    <span className="text-green-600">✓</span>
                    Đã sao chép thông tin đầy đủ vào clipboard!
                  </p>
                </div>
              )}
            </div>

            {/* Instructions */}
            <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-4">
              <h3 className="font-bold text-yellow-800 mb-3 flex items-center gap-2">
                <span className="bg-yellow-100 p-1 rounded">📋</span>
                Hướng dẫn cho học sinh
              </h3>
              <ul className="text-sm text-yellow-700 space-y-2">
                <li className="flex items-start gap-2">
                  <span className="bg-yellow-200 text-yellow-800 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold mt-0.5 flex-shrink-0">1</span>
                  <span>Truy cập link hoặc vào trang chủ và nhập ID bài kiểm tra</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="bg-yellow-200 text-yellow-800 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold mt-0.5 flex-shrink-0">2</span>
                  <span>Nhập mật khẩu: <strong className="bg-yellow-200 px-1 rounded">{password}</strong></span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="bg-yellow-200 text-yellow-800 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold mt-0.5 flex-shrink-0">3</span>
                  <span>Đọc kỹ quy định trước khi bắt đầu</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="bg-yellow-200 text-yellow-800 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold mt-0.5 flex-shrink-0">4</span>
                  <span>Bài kiểm tra sẽ chạy ở chế độ toàn màn hình</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="bg-yellow-200 text-yellow-800 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold mt-0.5 flex-shrink-0">5</span>
                  <span>Không được chuyển tab, vi phạm 3 lần sẽ bị nộp bài tự động</span>
                </li>
              </ul>
            </div>

            {/* Actions */}
            <div className="flex space-x-3">
              <button
                onClick={() => window.open(teacherPreviewUrl, '_blank')}
                className="flex-1 bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-all duration-200 font-medium flex items-center justify-center gap-2"
              >
                <span>👁️</span>
                Xem thử bài kiểm tra
              </button>
              <button
                onClick={() => {
                  // Navigate to test management using Next.js router
                  router.push('/test-management')
                }}
                className="flex-1 bg-gray-600 text-white py-3 rounded-lg hover:bg-gray-700 transition-all duration-200 font-medium flex items-center justify-center gap-2"
              >
                <span>⚙️</span>
                Quản lý bài kiểm tra
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
