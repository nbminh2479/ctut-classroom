'use client'

import React, { useState } from 'react'
import WordUploader from './wordUploader'
import ExcelUploader from './excelUploader'
import QuestionDisplayAccordion from './QuestionDisplayAccordion'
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
  const [showSuccessMessage, setShowSuccessMessage] = useState(false)
  const [uploadStats, setUploadStats] = useState<{
    total: number
    types: Record<string, number>
  } | null>(null)

  const handleQuestionsUpdate = (newQuestions: Question[]) => {
    setLocalQuestions(newQuestions)
    setQuestions(newQuestions)
    setShowQuestions(true)
    
    // Hiển thị thông báo đơn giản
    setShowSuccessMessage(true)
    
    // Auto hide message after 3 seconds
    setTimeout(() => setShowSuccessMessage(false), 3000)
  }

  const handleQuestionEdit = (updatedQuestions: Question[]) => {
    setLocalQuestions(updatedQuestions)
    setQuestions(updatedQuestions)
  }

  const resetUpload = () => {
    setLocalQuestions([])
    setQuestions([])
    setShowQuestions(false)
    setShowSuccessMessage(false)
    setUploadStats(null)
  }

  // Clear previous data when switching upload methods
  const handleUploadMethodChange = (method: UploadMethod) => {
    if (method !== uploadMethod) {
      resetUpload() // Clear previous data
      setUploadMethod(method)
    }
  }

  // Transform questions to database format when saving
  const transformForDatabase = (questions: Question[]) => {
    return questions.map((q, index) => {
      const questionType = q.questionType || q.type // Support both field names
      
      if (questionType === 'Form') {
        return {
          _id: q.id || `q_${Date.now()}_${index}`,
          questionText: q.question || '',
          questionType: questionType,
          answer1: '',
          answer2: '',
          answer3: '',
          answer4: '',
          correctAnswer: q.formAnswer || q.correctAnswer || '',
          correctAnswer2: '',
          level: q.level || 'understand',
          subject: q.subject || 'Chung',
          difficulty: q.difficulty || 'medium',
          image: typeof q.image === 'string' ? q.image : ''
        }
      } else {
        // 1A or 2A
        const correctAnswers = Array.isArray(q.correctAnswer) 
          ? q.correctAnswer 
          : [q.correctAnswer].filter(Boolean)

        return {
          _id: q.id || `q_${Date.now()}_${index}`,
          questionText: q.question || '',
          questionType: questionType || '1A',
          answer1: q.answer?.[0] || '',
          answer2: q.answer?.[1] || '',
          answer3: q.answer?.[2] || '',
          answer4: q.answer?.[3] || '',
          correctAnswer: correctAnswers[0] || '',
          correctAnswer2: correctAnswers[1] || '', // Second correct answer for 2A
          level: q.level || 'understand',
          subject: q.subject || 'Chung',
          difficulty: q.difficulty || 'medium',
          image: typeof q.image === 'string' ? q.image : ''
        }
      }
    })
  }

  // Expose transform function for external use
  const getTransformedQuestions = () => {
    return transformForDatabase(questions)
  }

  // Add to global for access by parent components
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).getWordQuestions = getTransformedQuestions
    }
  }, [questions, getTransformedQuestions])

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6 space-y-8">
      {/* Header Section */}
      <div className="text-center space-y-4">
        <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          Tải lên bộ câu hỏi
        </h1>
        <p className="text-gray-600 text-sm md:text-base max-w-2xl mx-auto">
          Hỗ trợ định dạng Word và Excel với đầy đủ tính năng chỉnh sửa và xem trước
        </p>
      </div>

      {/* Upload Method Selection - Card Style */}
      {!showQuestions && (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 md:p-8">
          <h2 className="text-xl md:text-2xl font-semibold text-gray-800 text-center mb-6">
            Chọn phương thức tải lên
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <button
              onClick={() => handleUploadMethodChange('word')}
              className={`group relative overflow-hidden rounded-xl p-6 md:p-8 border-2 transition-all duration-300 ${
                uploadMethod === 'word'
                  ? 'border-purple-500 bg-gradient-to-br from-purple-50 to-purple-100 shadow-lg scale-105'
                  : 'border-gray-200 bg-white hover:border-purple-300 hover:shadow-md hover:scale-102'
              }`}
            >
              <div className="text-center space-y-4">
                <div className={`text-4xl md:text-5xl transition-transform duration-300 ${
                  uploadMethod === 'word' ? 'scale-110' : 'group-hover:scale-110'
                }`}>
                  📄
                </div>
                <div>
                  <h3 className="text-lg md:text-xl font-bold text-gray-800 mb-2">
                    File Word (.txt)
                  </h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Hỗ trợ đầy đủ 3 loại câu hỏi, AI điền khuyết, hình ảnh
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <span className="px-3 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                    Trắc nghiệm
                  </span>
                  <span className="px-3 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                    Điền khuyết
                  </span>
                  <span className="px-3 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                    Hình ảnh
                  </span>
                </div>
              </div>
            </button>
            
            <button
              onClick={() => handleUploadMethodChange('excel')}
              className={`group relative overflow-hidden rounded-xl p-6 md:p-8 border-2 transition-all duration-300 ${
                uploadMethod === 'excel'
                  ? 'border-green-500 bg-gradient-to-br from-green-50 to-green-100 shadow-lg scale-105'
                  : 'border-gray-200 bg-white hover:border-green-300 hover:shadow-md hover:scale-102'
              }`}
            >
              <div className="text-center space-y-4">
                <div className={`text-4xl md:text-5xl transition-transform duration-300 ${
                  uploadMethod === 'excel' ? 'scale-110' : 'group-hover:scale-110'
                }`}>
                  📊
                </div>
                <div>
                  <h3 className="text-lg md:text-xl font-bold text-gray-800 mb-2">
                    File Excel
                  </h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Tải nhanh, chỉnh sửa hàng loạt, đáp án đa lựa chọn
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <span className="px-3 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                    Nhanh chóng
                  </span>
                  <span className="px-3 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                    Hàng loạt
                  </span>
                  <span className="px-3 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                    Đa đáp án
                  </span>
                </div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Upload Interface */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className={`px-6 md:px-8 py-4 border-b border-gray-100 ${
          uploadMethod === 'word' 
            ? 'bg-gradient-to-r from-purple-500 to-purple-600' 
            : 'bg-gradient-to-r from-green-500 to-green-600'
        }`}>
          <h3 className="text-white font-semibold text-lg md:text-xl flex items-center">
            {uploadMethod === 'word' ? '📄' : '📊'}
            <span className="ml-2">
              {uploadMethod === 'word' ? 'Tải lên file Word' : 'Tải lên file Excel'}
            </span>
          </h3>
        </div>
        
        <div className="p-6 md:p-8">
          {uploadMethod === 'word' ? (
            <WordUploader setQuestions={handleQuestionsUpdate} />
          ) : (
            <ExcelUploader 
              setQuestions={handleQuestionsUpdate}
              currentQuestions={questions}
              onQuestionsUpdate={handleQuestionsUpdate}
            />
          )}
        </div>
      </div>

      {/* Simple Success Message */}
      {showSuccessMessage && (
        <div className="bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg text-center font-medium animate-pulse">
          ✅ Tải lên thành công!
        </div>
      )}

      {/* Questions Display using unified accordion */}
      {showQuestions && questions.length > 0 && (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
          {/* Header with stats */}
          <div className="bg-gradient-to-r from-blue-500 to-indigo-600 px-6 md:px-8 py-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between space-y-4 md:space-y-0">
              <div>
                <h3 className="text-white text-xl md:text-2xl font-bold mb-2">
                  📋 Quản lý câu hỏi
                </h3>
                <p className="text-blue-100 text-sm md:text-base">
                  Xem trước, chỉnh sửa và tổ chức câu hỏi của bạn
                </p>
              </div>
              <button
                onClick={resetUpload}
                className="bg-white bg-opacity-20 hover:bg-opacity-30 text-white px-4 md:px-6 py-2 md:py-3 rounded-xl font-medium transition-all duration-300 backdrop-blur-sm border border-white border-opacity-20"
              >
                🔄 Tải file khác
              </button>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 text-center border border-white/20">
                <div className="text-2xl md:text-3xl font-bold text-white">
                  {questions.length}
                </div>
                <div className="text-blue-100 text-xs md:text-sm">Tổng câu hỏi</div>
              </div>
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 text-center border border-white/20">
                <div className="text-2xl md:text-3xl font-bold text-white">
                  {questions.filter(q => (q.questionType || q.type) === '1A').length}
                </div>
                <div className="text-blue-100 text-xs md:text-sm">Một đáp án</div>
              </div>
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 text-center border border-white/20">
                <div className="text-2xl md:text-3xl font-bold text-white">
                  {questions.filter(q => (q.questionType || q.type) === '2A').length}
                </div>
                <div className="text-blue-100 text-xs md:text-sm">Nhiều đáp án</div>
              </div>
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 text-center border border-white/20">
                <div className="text-2xl md:text-3xl font-bold text-white">
                  {questions.filter(q => (q.questionType || q.type) === 'Form').length}
                </div>
                <div className="text-blue-100 text-xs md:text-sm">Điền khuyết</div>
              </div>
            </div>
          </div>
          
          <div className="p-6 md:p-8">
            <QuestionDisplayAccordion
              questions={questions}
              onEdit={handleQuestionEdit}
              showEditFeatures={true}
              title={`📋 Danh sách câu hỏi từ ${uploadMethod === 'word' ? 'Word' : 'Excel'}`}
            />
          </div>
        </div>
      )}

      {/* Feature Comparison - Chỉ hiển thị khi chưa upload câu hỏi */}
      {!showQuestions && questions.length === 0 && (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 md:p-8">
          <div className="text-center mb-8">
            <h3 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">
              So sánh tính năng
            </h3>
            <p className="text-gray-600">
              Chọn phương thức phù hợp với nhu cầu của bạn
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-2xl p-6 border border-purple-200">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-12 h-12 bg-purple-500 rounded-xl flex items-center justify-center text-2xl">
                  📄
                </div>
                <h4 className="text-xl font-bold text-purple-800">Word Upload</h4>
              </div>
              <ul className="space-y-3 text-purple-700">
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">Hỗ trợ đầy đủ 3 loại câu hỏi (1A, 2A, Form)</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">Tích hợp AI cho câu điền khuyết</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">Hỗ trợ hình ảnh trong câu hỏi</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">Format linh hoạt với A. B. C. D.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">Đánh dấu đáp án bằng [#]</span>
                </li>
              </ul>
            </div>
            
            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-2xl p-6 border border-green-200">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-12 h-12 bg-green-500 rounded-xl flex items-center justify-center text-2xl">
                  📊
                </div>
                <h4 className="text-xl font-bold text-green-800">Excel Upload</h4>
              </div>
              <ul className="space-y-3 text-green-700">
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">Hỗ trợ 3 loại câu hỏi (1A, 2A, Form)</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">Đáp án nhiều lựa chọn với [#]</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">Hiển thị đáp án đúng từ cột CorrectAnswer</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">Tải lên nhanh, nhiều câu hỏi</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-green-500 font-bold">✓</span>
                  <span className="text-sm">UI accordion tối ưu mobile</span>
                </li>
              </ul>
            </div>
          </div>
          
          <div className="mt-8 bg-blue-50 rounded-2xl p-6 border border-blue-200">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h5 className="text-lg font-semibold text-blue-800">Mẹo sử dụng hiệu quả</h5>
            </div>
            <ul className="text-blue-700 text-sm space-y-1">
              <li>• Sử dụng Word cho câu hỏi phức tạp có hình ảnh và điền khuyết</li>
              <li>• Sử dụng Excel cho việc tạo nhanh nhiều câu hỏi trắc nghiệm</li>
              <li>• Có thể chuyển đổi giữa hai phương thức mà không mất dữ liệu</li>
            </ul>
          </div>
        </div>
      )}

      {/* Development Database Format Preview - Đã ẩn theo yêu cầu người dùng */}
      {false && process.env.NODE_ENV === 'development' && questions.length > 0 && (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 md:p-8">
          <h4 className="font-bold text-yellow-800 mb-4 flex items-center">
            <span className="text-2xl mr-2">🔧</span>
            Database Format Preview (Development)
          </h4>
          <details className="text-xs">
            <summary className="cursor-pointer text-yellow-700 font-medium p-2 bg-yellow-50 rounded-lg">
              Click để xem định dạng database
            </summary>
            <pre className="mt-4 bg-gray-900 text-green-400 p-4 rounded-lg overflow-auto max-h-60 text-xs font-mono">
              {JSON.stringify(transformForDatabase(questions.slice(0, 2)), null, 2)}
            </pre>
          </details>
        </div>
      )}
    </div>
  )
}
