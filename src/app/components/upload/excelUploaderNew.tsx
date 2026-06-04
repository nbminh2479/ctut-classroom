'use client'

import React, { useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { ClipLoader } from 'react-spinners'
import type { Question } from '../../types'
import QuestionDisplayAccordion from './QuestionDisplayAccordion'

type Props = {
  setQuestions: (questions: Question[]) => void
  currentQuestions?: Question[]
  onQuestionsUpdate?: (questions: Question[]) => void
}

export default function ExcelUploader({ setQuestions, currentQuestions = [], onQuestionsUpdate }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploadedQuestions, setUploadedQuestions] = useState<Question[]>([])

  // Parse correct answers với [#] separator
  const parseCorrectAnswers = (correctAnswerRaw: string, questionType: string): string | string[] => {
    if (!correctAnswerRaw) return ''

    // Split by [#] để lấy multiple answers
    const answers = correctAnswerRaw.split('[#]').map(ans => ans.trim()).filter(ans => ans !== '')

    if (questionType === '2A') {
      // 2A type - return array of correct answers
      return answers.length > 1 ? answers : [answers[0] || '']
    } else if (questionType === 'Form') {
      // Form type - return array for fill-in-the-blank
      return answers.length > 1 ? answers : [answers[0] || '']
    } else {
      // 1A type - return single answer
      return answers[0] || ''
    }
  }

  // Determine question type từ data
  const determineQuestionType = (row: Record<string, unknown>): string => {
    const typeFromColumn = String(row['Type'] || '').trim()
    if (typeFromColumn) return typeFromColumn

    const correctAnswerRaw = String(row['CorrectAnswer'] || '').trim()

    // Check if có multiple answers (có [#] separator)
    if (correctAnswerRaw.includes('[#]')) {
      const answers = correctAnswerRaw.split('[#]').filter(ans => ans.trim() !== '')
      if (answers.length > 1) return '2A'
    }

    // Check if có Answer columns
    const hasAnswerColumns = row['Answer1'] || row['Answer2'] || row['Answer3'] || row['Answer4']
    if (!hasAnswerColumns) return 'Form'

    return '1A'
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setLoading(true)
    setError(null)

    try {
      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(buffer, { type: 'buffer' })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const data = XLSX.utils.sheet_to_json(worksheet) as Record<string, unknown>[]

      if (data.length === 0) {
        setError('File Excel trống hoặc không có dữ liệu.')
        setLoading(false)
        return
      }

      const result: Question[] = []

      for (const row of data) {
        const question = String(row['Question'] || '').trim()
        if (!question) continue

        const questionType = determineQuestionType(row)
        const correctAnswerRaw = String(row['CorrectAnswer'] || '').trim()

        let answers: string[] = []
        let correctAnswer: string | string[]

        if (questionType === 'Form') {
          // Form type - no answer options needed
          answers = []
          correctAnswer = parseCorrectAnswers(correctAnswerRaw, questionType)
        } else {
          // 1A or 2A type - need answer options
          answers = [
            String(row['Answer1'] || '').trim(),
            String(row['Answer2'] || '').trim(),
            String(row['Answer3'] || '').trim(),
            String(row['Answer4'] || '').trim()
          ].filter(Boolean)

          if (answers.length === 0) {
            console.warn(`Câu hỏi "${question}" thiếu đáp án, bỏ qua.`)
            continue
          }

          correctAnswer = parseCorrectAnswers(correctAnswerRaw, questionType)
        }

        const image = String(row['Image'] || '').trim() || undefined

        result.push({
          question,
          answer: questionType === 'Form' ? [] : answers,
          correctAnswer: correctAnswer,
          questionType: questionType as '1A' | '2A' | 'Form',
          image: image
        })
      }

      if (result.length === 0) {
        setError('Không tìm thấy câu hỏi hợp lệ trong file Excel.')
        setLoading(false)
        return
      }

      setUploadedQuestions(result)
      setQuestions(result)
      setError(null)

      // Notify parent component if callback provided
      if (onQuestionsUpdate) {
        onQuestionsUpdate(result)
      }

      console.log(` Đã tải thành công ${result.length} câu hỏi:`)
      console.log(`   - 1A: ${result.filter(q => q.questionType === '1A').length} câu`)
      console.log(`   - 2A: ${result.filter(q => q.questionType === '2A').length} câu`)
      console.log(`   - Form: ${result.filter(q => q.questionType === 'Form').length} câu`)

    } catch (err: unknown) {
      if (err instanceof Error) {
        console.error('Excel parsing error:', err)
        setError(`Lỗi khi đọc file Excel: ${err.message}`)
      } else {
        console.error('Unknown error:', err)
        setError('Lỗi không xác định khi đọc file Excel.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full space-y-6">
      {/* Upload Section */}
      <div className="text-center space-y-4">
        {/* Upload Button */}
        <div className="relative">
          <label className="group cursor-pointer bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white px-8 py-4 rounded-xl font-semibold transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105 inline-flex items-center space-x-3">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>📊 Chọn file Excel</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <p className="text-gray-600 text-sm">
          Hỗ trợ định dạng .xlsx và .xls với đầy đủ tính năng
        </p>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="text-center py-8">
          <div className="inline-flex items-center space-x-3">
            <ClipLoader size={24} color="#059669" />
            <span className="text-gray-600 font-medium">Đang xử lý file Excel...</span>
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

      {/* Format Guide - Chỉ hiển thị khi chưa upload thành công */}
      {uploadedQuestions.length === 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
            <span className="text-2xl mr-2">📋</span>
            Hướng dẫn định dạng Excel
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 1A Format */}
            <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
              <div className="flex items-center mb-3">
                <span className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center text-white font-bold text-sm mr-3">1A</span>
                <h4 className="font-semibold text-orange-800">Một đáp án đúng</h4>
              </div>
              <ul className="text-sm text-orange-700 space-y-1">
                <li>• Answer1-4: Các lựa chọn</li>
                <li>• CorrectAnswer: Đáp án đúng</li>
                <li className="font-medium">VD: "Hà Nội"</li>
              </ul>
            </div>

            {/* 2A Format */}
            <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
              <div className="flex items-center mb-3">
                <span className="w-8 h-8 bg-purple-500 rounded-lg flex items-center justify-center text-white font-bold text-sm mr-3">2A</span>
                <h4 className="font-semibold text-purple-800">Nhiều đáp án đúng</h4>
              </div>
              <ul className="text-sm text-purple-700 space-y-1">
                <li>• Answer1-4: Các lựa chọn</li>
                <li>• CorrectAnswer: Phân tách bằng [#]</li>
                <li className="font-medium">VD: "2+8[#]6+4"</li>
              </ul>
            </div>

            {/* Form Format */}
            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <div className="flex items-center mb-3">
                <span className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center text-white font-bold text-xs mr-3">Form</span>
                <h4 className="font-semibold text-green-800">Điền khuyết</h4>
              </div>
              <ul className="text-sm text-green-700 space-y-1">
                <li>• Không cần Answer1-4</li>
                <li>• CorrectAnswer: Phân tách bằng [#]</li>
                <li className="font-medium">VD: "34[#]Ba mười bốn"</li>
              </ul>
            </div>
          </div>

          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>💡 Mẹo:</strong> Tự động phát hiện loại câu hỏi dựa trên dữ liệu.
              Sử dụng cột "Type" để chỉ định rõ ràng (1A/2A/Form).
            </p>
          </div>
        </div>
      )}

      {/* Display uploaded questions using unified accordion */}
      {uploadedQuestions.length > 0 && !loading && !error && (
        <QuestionDisplayAccordion
          questions={uploadedQuestions}
          onEdit={(updatedQuestions: Question[]) => {
            setUploadedQuestions(updatedQuestions)
            setQuestions(updatedQuestions)
            if (onQuestionsUpdate) {
              onQuestionsUpdate(updatedQuestions)
            }
          }}
          showEditFeatures={true}
          title="📋 Danh sách câu hỏi từ Excel"
        />
      )}
    </div>
  )
}
