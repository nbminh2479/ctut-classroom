'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function TestDemo() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [testId, setTestId] = useState('68cca415e8caa205a729ed53')
  const [studentName, setStudentName] = useState('Nguyễn Văn A')
  const [password, setPassword] = useState('100')

  const startTest = async () => {
    setLoading(true)
    console.log('🚀 Starting test with:', { testId, studentName, password })
    try {
      // Khởi tạo session với API start
      const response = await fetch(`/api/test/${testId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: studentName,
          studentId: `student_${Date.now()}`,
          testPassword: password,
          deviceFingerprint: 'demo_device'
        })
      })

      const result = await response.json()
      
      if (result.success) {
        // Lưu thông tin session vào localStorage
        localStorage.setItem('testSessionId', result.sessionData.sessionId)
        localStorage.setItem('studentId', result.sessionData.studentId)
        
        // Chuyển đến trang làm bài Step 3
        router.push(`/student-test/${testId}`)
      } else {
        alert('Lỗi khởi tạo: ' + (result.message || result.error))
      }
    } catch (error) {
      console.error('Error starting test:', error)
      alert('Lỗi kết nối: ' + (error instanceof Error ? error.message : 'Unknown'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-md mx-auto bg-white rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold text-center mb-6">
          🧪 Demo Step 3 - Real-time Test Taking
        </h1>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Test ID
            </label>
            <input
              type="text"
              value={testId}
              onChange={(e) => setTestId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Nhập Test ID"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tên học sinh
            </label>
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Nhập tên học sinh"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mật khẩu (nếu có)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Nhập mật khẩu bài thi"
            />
          </div>

          <button
            onClick={startTest}
            disabled={loading || !testId.trim() || !studentName.trim()}
            className={`w-full py-3 px-4 rounded-md font-medium ${
              loading || !testId.trim() || !studentName.trim()
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {loading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Đang khởi tạo...</span>
              </div>
            ) : (
              '🚀 Bắt đầu làm bài (Step 3)'
            )}
          </button>
        </div>

        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h3 className="font-medium text-blue-800 mb-2">✨ Tính năng Step 3:</h3>
          <ul className="text-sm text-blue-700 space-y-1">
            <li>• ⏰ Real-time countdown với auto-submit</li>
            <li>• 💾 Auto-save mỗi khi chọn đáp án</li>
            <li>• 🔄 Session recovery khi reload page</li>
            <li>• 📤 Manual submit với confirmation</li>
            <li>• 🗑️ Auto cleanup sau khi nộp bài</li>
          </ul>
        </div>

        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-sm text-yellow-700">
            <strong>Lưu ý:</strong> Đảm bảo bài test với ID trên tồn tại trong database 
            và server đang chạy.
          </p>
        </div>
      </div>
    </div>
  )
}