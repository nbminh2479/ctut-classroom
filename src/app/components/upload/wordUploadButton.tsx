'use client'

import React, { useState } from 'react'
import WordUploader from './wordUploader'
import WordQuestionDisplay from './wordQuestionDisplay'
import ExcelUploader from './excelUploader'
import type { Question } from '../../types'

type UploadMethod = 'word' | 'excel'

type Props = {
  setQuestions: (questions: Question[]) => void
  currentQuestions?: Question[]
}

export default function WordUploadButton({ setQuestions, currentQuestions = [] }: Props) {
  const [questions, setLocalQuestions] = useState<Question[]>(currentQuestions)
  const [uploadMethod, setUploadMethod] = useState<UploadMethod>('word')
  const [showQuestions, setShowQuestions] = useState(false)

  const handleQuestionsUpdate = (newQuestions: Question[]) => {
    setLocalQuestions(newQuestions)
    setQuestions(newQuestions)
    setShowQuestions(true)
  }

  const handleQuestionEdit = (updatedQuestions: Question[]) => {
    setLocalQuestions(updatedQuestions)
    setQuestions(updatedQuestions)
  }

  const resetUpload = () => {
    setLocalQuestions([])
    setQuestions([])
    setShowQuestions(false)
  }

  return (
    <div className="space-y-6">
      {/* Upload Method Selection */}
      <div className="flex flex-col items-center space-y-4">
        <h2 className="text-2xl font-bold text-gray-800">Tải bộ câu hỏi</h2>
        
        <div className="flex space-x-4">
          <button
            onClick={() => setUploadMethod('word')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${
              uploadMethod === 'word'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            📄 File Word
          </button>
          <button
            onClick={() => setUploadMethod('excel')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${
              uploadMethod === 'excel'
                ? 'bg-green-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            📊 File Excel
          </button>
        </div>
      </div>

      {/* Upload Interface */}
      <div className="bg-white rounded-lg shadow-md p-6">
        {uploadMethod === 'word' ? (
          <WordUploader setQuestions={handleQuestionsUpdate} />
        ) : (
          <ExcelUploader setQuestions={handleQuestionsUpdate} />
        )}
      </div>

      {/* Questions Display */}
      {showQuestions && questions.length > 0 && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-bold text-gray-800">
              Xem trước và chỉnh sửa câu hỏi
            </h3>
            <button
              onClick={resetUpload}
              className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
            >
              Tải lại file khác
            </button>
          </div>
          
          <WordQuestionDisplay 
            questions={questions}
            setQuestions={handleQuestionEdit}
          />
          
          {/* Summary */}
          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <h4 className="font-bold text-blue-800 mb-2">📊 Tóm tắt:</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="font-medium">Tổng câu hỏi:</span>
                <span className="ml-2 text-blue-600">{questions.length}</span>
              </div>
              <div>
                <span className="font-medium">Trắc nghiệm 1A:</span>
                <span className="ml-2 text-blue-600">
                  {questions.filter(q => q.type === '1A').length}
                </span>
              </div>
              <div>
                <span className="font-medium">Trắc nghiệm 2A:</span>
                <span className="ml-2 text-green-600">
                  {questions.filter(q => q.type === '2A').length}
                </span>
              </div>
              <div>
                <span className="font-medium">Điền khuyết:</span>
                <span className="ml-2 text-purple-600">
                  {questions.filter(q => q.type === 'Form').length}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feature Comparison - Chỉ hiển thị khi chưa upload câu hỏi */}
      {questions.length === 0 && (
        <div className="bg-gray-50 rounded-lg p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">So sánh tính năng</h3>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h4 className="font-semibold text-purple-700">📄 Word Upload</h4>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>✅ Hỗ trợ 3 loại câu hỏi (1A, 2A, Form)</li>
              <li>✅ Tích hợp AI cho câu điền khuyết</li>
              <li>✅ Hỗ trợ hình ảnh trong câu hỏi</li>
              <li>✅ Format linh hoạt với A. B. C. D.</li>
              <li>✅ Đánh dấu đáp án bằng [#]</li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="font-semibold text-green-700">📊 Excel Upload</h4>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>✅ Tải lên nhanh, nhiều câu hỏi</li>
              <li>✅ Dễ chỉnh sửa hàng loạt</li>
              <li>✅ Format chuẩn Answer1-4</li>
              <li>✅ Ổn định và đã test kỹ</li>
              <li>⚠️ Chỉ hỗ trợ trắc nghiệm cơ bản</li>
            </ul>
          </div>
        </div>
        </div>
      )}
    </div>
  )
}
