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
    <div className="flex flex-col items-center text-center">
      <h1 className="text-xl font-bold text-purple-800 mb-2">Tải file Word</h1>

      <label className="cursor-pointer bg-purple-700 text-white px-4 py-2 rounded hover:bg-purple-800 mb-4">
        Chọn file Word
        <input
          ref={fileInputRef}
          type="file"
          accept=".docx,.doc,.txt"
          onChange={handleFileUpload}
          className="hidden"
        />
      </label>

      {loading && (
        <div className="mt-4">
          <ClipLoader color="#7c3aed" size={40} />
        </div>
      )}

      {error && (
        <div className="mt-2 text-center">
          <p className="text-red-600 font-semibold">{error}</p>
        </div>
      )}

      {/* Format Instructions - Chỉ hiển thị khi chưa upload thành công */}
      {uploadedQuestions.length === 0 && (
        <div className="mt-4 p-4 bg-purple-50 rounded-lg border border-purple-200 text-left max-w-2xl">
          <h3 className="font-bold text-purple-800 mb-2">📝 Format file Word yêu cầu:</h3>
          
          <div className="space-y-3 text-sm">
            <div>
              <p className="font-semibold text-purple-700">1. Trắc nghiệm 1 đáp án (Type: 1A):</p>
              <pre className="bg-white p-2 rounded border text-xs">
{`Question: Thủ đô của Việt Nam là gì?
Image:
A. Hồ Chí Minh
B. Hà Nội [#]
C. Đà Nẵng
D. Cần Thơ
Type: 1A`}
              </pre>
            </div>

            <div>
              <p className="font-semibold text-purple-700">2. Trắc nghiệm 2 đáp án (Type: 2A):</p>
              <pre className="bg-white p-2 rounded border text-xs">
{`Question: Ngôn ngữ nào dùng cho web frontend?
Image:
A. HTML [#]
B. Python
C. JavaScript [#]
D. Java
Type: 2A`}
              </pre>
            </div>

            <div>
              <p className="font-semibold text-purple-700">3. Điền khuyết (Type: Form):</p>
              <pre className="bg-white p-2 rounded border text-xs">
{`Question: Việt Nam có bao nhiêu tỉnh thành?
Image:
Answer: 63
Type: Form`}
              </pre>
            </div>

            <div>
              <p className="font-semibold text-purple-700">4. Câu hỏi có đáp án là hình ảnh:</p>
              <pre className="bg-white p-2 rounded border text-xs">
{`Question: Ai trong đây là Skirk?
Image: path/to/image.png
A. [Hình ảnh A] [#]
B. [Hình ảnh B]
C. [Hình ảnh C]
D. [Hình ảnh D]
Type: 1A`}
              </pre>
            </div>

            <div className="text-purple-600 text-xs">
              <p><strong>Lưu ý:</strong></p>
              <ul className="list-disc list-inside space-y-1">
                <li>Đáp án đúng đánh dấu bằng <code>[#]</code> (có thể đặt đầu hoặc cuối đáp án)</li>
                <li>Image có thể để trống hoặc chứa đường dẫn ảnh</li>
                <li>Type có thể đặt ở bất kỳ vị trí nào trong câu hỏi</li>
                <li>Type: 1A (1 đáp án), 2A (2 đáp án), Form (điền khuyết)</li>
                <li>Đáp án là hình ảnh: ghi mô tả trong ngoặc vuông [Hình ảnh A]</li>
                <li>Khi có ảnh trong đáp án, nên đặt <code>[#]</code> ở đầu: <code>A. [#] [Hình ảnh A]</code></li>
                <li>Mỗi câu hỏi cách nhau bằng 1 dòng trống</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
