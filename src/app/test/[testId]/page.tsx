// src/app/test/[testId]/page.tsx
// Example: Page làm bài với session backup

'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import TestTaking from '@/app/components/test/TestTaking'

interface TestData {
  id: string
  title: string
  duration: number
  questions: any[]
}

export default function TestPage() {
  const params = useParams()
  const testId = params.testId as string
  const [testData, setTestData] = useState<TestData | null>(null)
  const [studentId, setStudentId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    const initTest = async () => {
      try {
        // Lấy thông tin student từ session/auth
        const studentResponse = await fetch('/api/auth/student')
        const student = await studentResponse.json()
        
        if (!student.id) {
          window.location.href = '/login'
          return
        }
        
        setStudentId(student.id)

        // Lấy dữ liệu bài test
        const testResponse = await fetch(`/api/test/${testId}`)
        if (!testResponse.ok) {
          throw new Error('Test not found')
        }
        
        const test = await testResponse.json()
        setTestData(test)

        // Kiểm tra quyền làm bài
        const accessCheck = await fetch(`/api/test/${testId}/access`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ studentId: student.id })
        })

        if (!accessCheck.ok) {
          const accessError = await accessCheck.json()
          throw new Error(accessError.message || 'Không có quyền làm bài')
        }

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Có lỗi xảy ra')
      } finally {
        setLoading(false)
      }
    }

    initTest()
  }, [testId])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-lg">Đang tải bài kiểm tra...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-red-600 mb-2">Lỗi</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <button 
            onClick={() => window.location.href = '/'}
            className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Về trang chủ
          </button>
        </div>
      </div>
    )
  }

  if (!testData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Không tìm thấy bài kiểm tra</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Full screen mode cho anti-cheat */}
      <div className="fixed inset-0 bg-white z-50 overflow-auto">
        <TestTaking
          testId={testId}
          studentId={studentId}
          questions={testData.questions}
          duration={testData.duration}
        />
      </div>
    </div>
  )
}
