'use client'

import React, { useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { ClipLoader } from 'react-spinners'
import type { Question } from '../types'

type Props = {
  setQuestions: (questions: Question[]) => void
}

export default function ExcelUploader({ setQuestions }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Parse correct answers with improved logic
  const parseCorrectAnswers = (correctAnswerRaw: string, answers: string[], questionType: string): string | string[] => {
    if (!correctAnswerRaw) return questionType === '2A' ? [] : ''
    
    const corrected = correctAnswerRaw.trim().toUpperCase()
    
    // If it's a letter (A, B, C, D), convert to content
    if (['A', 'B', 'C', 'D'].includes(corrected)) {
      const index = corrected.charCodeAt(0) - 65 // A=0, B=1, C=2, D=3
      const content = answers[index] || corrected
      return questionType === '2A' ? [content] : content
    }
    
    // If it contains [#] separator for 2A questions
    if (correctAnswerRaw.includes('[#]')) {
      const multipleAnswers = correctAnswerRaw.split('[#]').map(ans => ans.trim()).filter(ans => ans !== '')
      return questionType === '2A' ? multipleAnswers : multipleAnswers[0] || ''
    }
    
    // Otherwise, use as-is
    return questionType === '2A' ? [correctAnswerRaw] : correctAnswerRaw
  }

  // Determine question type from data
  const determineQuestionType = (row: Record<string, unknown>): '1A' | '2A' | 'Form' | 'Writing' => {
    const typeFromColumn = String(row['Type'] || '').trim().toUpperCase()
    if (typeFromColumn === '1A' || typeFromColumn === '2A' || typeFromColumn === 'FORM' || typeFromColumn === 'WRITING') {
      return typeFromColumn as '1A' | '2A' | 'Form' | 'Writing'
    }

    // Check for Writing type indicators
    const typeText = typeFromColumn.toLowerCase()
    if (typeText.includes('writing') || typeText.includes('tự luận') || typeText.includes('văn bản')) {
      return 'Writing'
    }

    const correctAnswerRaw = String(row['CorrectAnswer'] || '').trim()
    
    // Check if has multiple answers (contains [#] separator)
    if (correctAnswerRaw.includes('[#]')) {
      const answers = correctAnswerRaw.split('[#]').filter(ans => ans.trim() !== '')
      if (answers.length > 1) return '2A'
    }

    // Check if has answer columns
    const hasAnswerColumns = row['Answer1'] || row['Answer2'] || row['Answer3'] || row['Answer4']
    if (!hasAnswerColumns) return 'Form'

    return '1A'
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const ext = file.name.split('.').pop()?.toLowerCase()
    if (ext !== 'xlsx' && ext !== 'xls') {
      setError('Vui lòng chọn file Excel đúng định dạng (.xlsx hoặc .xls)')
      return
    }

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
        return
      }

      const result: Question[] = []

      for (let index = 0; index < data.length; index++) {
        const row = data[index]
        const question = String(row['Question'] || '').trim()
        
        if (!question) {
          console.warn(`Dòng ${index + 2}: Thiếu nội dung câu hỏi, bỏ qua.`)
          continue
        }

        const questionType = determineQuestionType(row)
        
        let answers: string[] = []
        let correctAnswer: string | string[]
        let formAnswer: string | undefined
        let finalQuestionType = questionType

        if (finalQuestionType === 'Writing') {
          // Writing type - no answers needed
          answers = []
          correctAnswer = ''
          formAnswer = undefined
        } else if (finalQuestionType === 'Form') {
          // Form type - no multiple choice answers
          answers = []
          const answerValue = String(row['Answer'] || row['CorrectAnswer'] || '').trim()
          formAnswer = answerValue
          correctAnswer = answerValue
        } else {
          // 1A or 2A type - multiple choice
          answers = [
            String(row['Answer1'] || '').trim(),
            String(row['Answer2'] || '').trim(),
            String(row['Answer3'] || '').trim(),
            String(row['Answer4'] || '').trim()
          ].filter(ans => ans !== '')

          if (answers.length === 0) {
            console.warn(`Dòng ${index + 2}: Câu hỏi ${finalQuestionType} thiếu đáp án, bỏ qua.`)
            continue
          }

          const correctAnswerRaw = String(row['CorrectAnswer'] || '').trim()
          correctAnswer = parseCorrectAnswers(correctAnswerRaw, answers, finalQuestionType)
          
          if (finalQuestionType === '2A' && Array.isArray(correctAnswer) && correctAnswer.length < 2) {
            console.warn(`Dòng ${index + 2}: Câu hỏi 2A cần ít nhất 2 đáp án đúng, chuyển thành 1A.`)
            // Convert to 1A if not enough correct answers
            finalQuestionType = '1A'
            correctAnswer = Array.isArray(correctAnswer) ? correctAnswer[0] : correctAnswer
          }
        }

        const transformedQuestion: Question = {
          id: `q_${Date.now()}_${index}`,
          question: question,
          type: finalQuestionType,
          answer: answers,
          correctAnswer: correctAnswer,
          formAnswer: formAnswer,
          level: 'understand', // Default level
          image: String(row['Image'] || '').trim() || undefined
        }

        result.push(transformedQuestion)
      }

      if (result.length === 0) {
        setError('Không tìm thấy câu hỏi hợp lệ nào trong file Excel.')
        return
      }

      console.log(`📊 Parsed ${result.length} questions from Excel:`, {
        type1A: result.filter(q => q.type === '1A').length,
        type2A: result.filter(q => q.type === '2A').length,
        typeForm: result.filter(q => q.type === 'Form').length,
        typeWriting: result.filter(q => q.type === 'Writing').length,
        withImages: result.filter(q => q.image).length
      })

      setQuestions(result)
      setError(null)
    } catch (err: unknown) {
      console.error('Excel upload error:', err)
      if (err instanceof Error) {
        setError(err.message || 'Lỗi khi đọc file Excel.')
      } else {
        setError('Lỗi không xác định khi đọc file Excel.')
      }
    } finally {
      setLoading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-col items-center text-center">
      <h1 className="text-xl font-bold text-blue-800 mb-2">📊 Tải file Excel</h1>

      <label className="cursor-pointer bg-blue-700 text-white px-4 py-2 rounded hover:bg-blue-800 mb-4">
        Chọn file Excel
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          onChange={handleFileUpload}
          className="hidden"
        />
      </label>

      {loading && (
        <div className="mt-4">
          <ClipLoader color="#1d4ed8" size={40} />
          <p className="mt-2 text-blue-600">Đang xử lý file Excel...</p>
        </div>
      )}

      {error && (
        <div className="mt-2 text-center">
          <p className="text-red-600 font-semibold">{error}</p>
        </div>
      )}

      {/* Format Instructions */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200 text-left max-w-2xl">
        <h3 className="font-bold text-blue-800 mb-3">📋 Format Excel được hỗ trợ:</h3>
        
        <div className="space-y-3 text-sm text-blue-700">
          <div>
            <p className="font-semibold">1. Trắc nghiệm 1 đáp án (1A):</p>
            <div className="bg-white p-2 rounded border text-xs">
              <code>
                Question: Thủ đô của Việt Nam?<br/>
                Answer1: Hà Nội | Answer2: TP.HCM | Answer3: Đà Nẵng | Answer4: Huế<br/>
                CorrectAnswer: A (hoặc: Hà Nội)<br/>
                Type: 1A
              </code>
            </div>
          </div>

          <div>
            <p className="font-semibold">2. Trắc nghiệm 2 đáp án (2A):</p>
            <div className="bg-white p-2 rounded border text-xs">
              <code>
                Question: Ngôn ngữ nào dùng cho web frontend?<br/>
                Answer1: HTML | Answer2: Python | Answer3: JavaScript | Answer4: Java<br/>
                CorrectAnswer: HTML[#]JavaScript<br/>
                Type: 2A
              </code>
            </div>
          </div>

          <div>
            <p className="font-semibold">3. Điền khuyết (Form):</p>
            <div className="bg-white p-2 rounded border text-xs">
              <code>
                Question: Việt Nam có bao nhiêu tỉnh thành?<br/>
                Answer: 63<br/>
                Type: Form
              </code>
            </div>
          </div>

          <div className="bg-orange-50 border border-orange-200 rounded p-3">
            <p className="font-semibold text-orange-800">📝 4. Tự luận (Writing):</p>
            <div className="bg-white p-2 rounded border text-xs mt-2">
              <code>
                Question: Anh/Chị hãy viết đoạn văn 200 chữ...<br/>
                Type: Writing<br/>
                <span className="text-orange-600 font-medium">(Không cần Answer1, Answer2, Answer3, Answer4)</span>
              </code>
            </div>
          </div>

          <div className="text-blue-600 text-xs">
            <p><strong>Lưu ý:</strong></p>
            <ul className="list-disc list-inside space-y-1">
              <li>Cột <code>Question</code> là bắt buộc</li>
              <li>Với 2A: Dùng <code>[#]</code> để ngăn cách nhiều đáp án đúng</li>
              <li>Với Form: Dùng cột <code>Answer</code> thay vì Answer1-4</li>
              <li className="text-orange-700 font-medium">Với Writing: KHÔNG cần Answer1-4, chỉ cần Question + Type: Writing</li>
              <li>Cột <code>Type</code> có thể bỏ trống (hệ thống sẽ tự nhận diện)</li>
              <li>Cột <code>Image</code> để đường dẫn ảnh (tùy chọn)</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
