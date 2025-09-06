'use client'

import React, { useRef } from 'react'
import Image from 'next/image'
import { ClipLoader } from 'react-spinners'
import type { Question } from '../../types'

type Props = {
  question: Question
  onChange: (updated: Question) => void
  imageLoading: boolean
  setImageLoading: (loading: boolean) => void
}

export default function QuestionEditor({
  question,
  onChange,
  imageLoading,
  setImageLoading,
}: Props) {
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const [imageError, setImageError] = React.useState<string | null>(null)

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setImageError(null)
    const validTypes = ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp']
    const maxSize = 5 * 1024 * 1024

    if (!validTypes.includes(file.type)) {
      setImageError('Chỉ hỗ trợ JPG, PNG, SVG, WebP')
      return
    }
    if (file.size > maxSize) {
      setImageError('Dung lượng ảnh quá lớn. Vui lòng chọn ảnh dưới 5MB.')
      return
    }

    setImageLoading(true)
    const reader = new FileReader()
    reader.onload = () => {
      const base64 = reader.result?.toString() || ''
      onChange({ ...question, image: base64 })
      setImageLoading(false)
      if (imageInputRef.current) imageInputRef.current.value = ''
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-6">
      {/* Nội dung câu hỏi */}
      <textarea
        value={question.question}
        onChange={(e) => onChange({ ...question, question: e.target.value })}
        className="w-full border p-3 rounded resize-none min-h-[100px]"
        placeholder="Nhập nội dung câu hỏi..."
      />

      {/* Hình ảnh */}
      <div>
        <label className="block font-semibold text-gray-700 mb-1">Thêm hình ảnh cho câu hỏi:</label>
        {imageLoading ? (
          <div className="flex justify-center items-center h-32">
            <ClipLoader color="#1d4ed8" size={40} />
          </div>
        ) : question.image && typeof question.image === 'string' && (
          <div className="mb-2">
            <Image
              src={question.image}
              alt="Hình ảnh câu hỏi"
              width={400}
              height={300}
              unoptimized
              className="mx-auto rounded border object-contain"
            />
            <div className="flex justify-center mt-2">
              <button
                onClick={() => onChange({ ...question, image: undefined })}
                className="text-red-600 hover:text-red-800 font-semibold text-sm underline"
              >
                Xóa ảnh
              </button>
            </div>
          </div>
        )}

        <label className="inline-block cursor-pointer bg-blue-800 text-white px-4 py-2 rounded hover:bg-blue-600 transition mb-4">
          Chọn ảnh
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
        </label>

        {imageError && (
          <div className="text-red-600 text-center mb-4 font-semibold">{imageError}</div>
        )}
      </div>

      {/* Đáp án */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {question.answer && question.answer.map((ans, i) => (
          <input
            key={i}
            value={ans}
            onChange={(e) => {
              const updatedAnswers = [...(question.answer || [])]
              updatedAnswers[i] = e.target.value
              onChange({ ...question, answer: updatedAnswers })
            }}
            className="border p-2 rounded"
            placeholder={`Đáp án ${i + 1}`}
          />
        ))}
      </div>

      {/* Đáp án đúng */}
      <div className="space-y-3">
        <label className="block font-semibold text-gray-700">
          Đáp án đúng <span className="text-red-500">*</span>
        </label>
        
        {/* Radio buttons để chọn đáp án đúng từ 4 đáp án */}
        <div className="space-y-2">
          {question.answer && question.answer.map((ans, i) => (
            ans.trim() && (
              <label key={i} className="flex items-start space-x-3 p-2 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="radio"
                  name="correctAnswer"
                  value={ans}
                  checked={typeof question.correctAnswer === 'string' && question.correctAnswer === ans}
                  onChange={(e) => onChange({ ...question, correctAnswer: e.target.value })}
                  className="mt-1"
                />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-700">Đáp án {i + 1}:</span>
                  <div className="text-sm text-gray-600 break-words">{ans}</div>
                </div>
              </label>
            )
          ))}
        </div>

        {/* Hiển thị đáp án đã chọn */}
        {question.correctAnswer && (
          <div className="p-3 bg-green-50 border border-green-200 rounded">
            <div className="text-sm font-medium text-green-800">Đáp án đúng hiện tại:</div>
            <div className="text-sm text-green-700 mt-1 break-words">
              {typeof question.correctAnswer === 'string' 
                ? question.correctAnswer 
                : Array.isArray(question.correctAnswer) 
                  ? question.correctAnswer.join(', ')
                  : 'Không xác định'
              }
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
