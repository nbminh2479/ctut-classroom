'use client'

import React, { useRef, useState } from 'react'
import { ClipLoader } from 'react-spinners'
import type { Question, QuestionType } from '../../types'

type Props = {
  setQuestions: (questions: Question[]) => void
}

export default function WordUploader({ setQuestions }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploadedQuestions, setUploadedQuestions] = useState<Question[]>([])

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const ext = file.name.split('.').pop()?.toLowerCase()
    if (ext !== 'docx' && ext !== 'doc' && ext !== 'txt') {
      setError('Vui lòng chọn file Word (.docx, .doc) hoặc file text (.txt)')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Create FormData for API
      const formData = new FormData()
      formData.append('file', file)

      // Call API
      const response = await fetch('/api/upload/word', {
        method: 'POST',
        body: formData
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Failed to upload file')
      }

      if (result.questions && result.questions.length > 0) {
        // Transform database format to frontend format
        const transformedQuestions = result.questions.map((dbQuestion: any, index: number) => {
          // Convert database format to frontend format
          const question: Question = {
            id: dbQuestion._id || `q_${Date.now()}_${index}`,
            question: dbQuestion.questionText || '',
            type: (dbQuestion.questionType || '1A') as QuestionType,
            answer: dbQuestion.questionType === 'Form' 
              ? [] 
              : [
                  dbQuestion.answer1 || '',
                  dbQuestion.answer2 || '',
                  dbQuestion.answer3 || '',
                  dbQuestion.answer4 || ''
                ].filter(Boolean),
            correctAnswer: dbQuestion.questionType === '2A' && dbQuestion.correctAnswer2
              ? [dbQuestion.correctAnswer, dbQuestion.correctAnswer2].filter(Boolean)
              : dbQuestion.correctAnswer,
            formAnswer: dbQuestion.questionType === 'Form' ? dbQuestion.correctAnswer : undefined,
            image: dbQuestion.image || undefined,
            level: 'understand',
            imageMap: dbQuestion.imageMap || undefined // Pass imageMap from Word upload
          }
          
          return question
        })
        
        setQuestions(transformedQuestions)
        setUploadedQuestions(transformedQuestions) // Lưu vào state local để ẩn hướng dẫn
        console.log('Upload successful:', result.summary)
      } else {
        throw new Error('Không tìm thấy câu hỏi nào trong file')
      }
      
    } catch (err: unknown) {
      console.error('Word upload error:', err)
      if (err instanceof Error) {
        setError(err.message)
      } else {
        setError('Lỗi khi tải file Word')
      }
    } finally {
      setLoading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className="w-full space-y-6">
      {/* Upload Section */}
      <div className="text-center space-y-4">
        {/* Upload Button */}
        <div className="relative">
          <label className="group cursor-pointer bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-8 py-4 rounded-xl font-semibold transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105 inline-flex items-center space-x-3">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>📝 Chọn file Word</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.doc,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <p className="text-gray-600 text-sm">
          Hỗ trợ định dạng .docx, .doc và .txt với đầy đủ tính năng
        </p>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="text-center py-8">
          <div className="inline-flex items-center space-x-3">
            <ClipLoader size={24} color="#2563eb" />
            <span className="text-gray-600 font-medium">Đang xử lý file Word...</span>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-start space-x-3">
            <svg className="w-6 h-6 text-red-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h4 className="text-red-800 font-semibold">Lỗi khi tải file</h4>
              <p className="text-red-700 text-sm mt-1">{error}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
