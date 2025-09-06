'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { GraduationCap, Key, Users, AlertCircle } from 'lucide-react'

// Mock user data - in real app this would come from auth context
const MOCK_USER = {
  id: 'student123',
  name: 'Nguyễn Văn B',
  role: 'student' as const,
  email: 'student@example.com'
}

export default function JoinClassroomPage() {
  const router = useRouter()
  const [classCode, setClassCode] = useState('')
  const [classPassword, setClassPassword] = useState('')
  const [isJoining, setIsJoining] = useState(false)
  const [error, setError] = useState('')

  const handleJoinClassroom = async () => {
    if (!classCode || !classPassword) {
      setError('Vui lòng nhập mã lớp học và mật khẩu')
      return
    }

    try {
      setIsJoining(true)
      setError('')

      // First, verify classroom exists and password is correct
      const verifyRes = await fetch(`/api/classroom/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classCode,
          classPassword
        })
      })

      const verifyData = await verifyRes.json()

      if (!verifyRes.ok) {
        setError(verifyData.error || 'Mã lớp học hoặc mật khẩu không đúng')
        return
      }

      // Join the classroom
      const joinRes = await fetch(`/api/classroom/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classroomId: verifyData.classroom.id,
          studentId: MOCK_USER.id,
          studentName: MOCK_USER.name,
          email: MOCK_USER.email
        })
      })

      const joinData = await joinRes.json()

      if (joinRes.ok) {
        // Redirect to classroom
        router.push(`/classroom/${verifyData.classroom.id}`)
      } else {
        setError(joinData.error || 'Không thể tham gia lớp học')
      }
    } catch (error) {
      console.error('Join classroom error:', error)
      setError('Có lỗi xảy ra, vui lòng thử lại')
    } finally {
      setIsJoining(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-white/20 p-8 w-full max-w-md shadow-xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <GraduationCap className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Tham gia lớp học</h1>
          <p className="text-gray-600">Nhập mã lớp học và mật khẩu để tham gia</p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-6 flex items-center space-x-2">
            <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Form */}
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mã lớp học
            </label>
            <div className="relative">
              <Users className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <input
                type="text"
                value={classCode}
                onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/70 backdrop-blur-sm"
                placeholder="Ví dụ: ABC123"
                maxLength={6}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mật khẩu lớp học
            </label>
            <div className="relative">
              <Key className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <input
                type="password"
                value={classPassword}
                onChange={(e) => setClassPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/70 backdrop-blur-sm"
                placeholder="Nhập mật khẩu"
              />
            </div>
          </div>

          <button
            onClick={handleJoinClassroom}
            disabled={!classCode || !classPassword || isJoining}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isJoining ? (
              <div className="flex items-center justify-center space-x-2">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                <span>Đang tham gia...</span>
              </div>
            ) : (
              'Tham gia lớp học'
            )}
          </button>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-sm text-gray-500">
            Bạn là giáo viên?{' '}
            <button
              onClick={() => router.push('/online-classroom')}
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              Quản lý lớp học
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
