'use client'

import React, { useState, useRef } from 'react'
import { Question } from '../types'
import QuestionClassificationModal from './QuestionClassificationModal'
import SimpleExcelUploader from './SimpleExcelUploader'
import WordUploader from './upload/wordUploader'
import { MdClose, MdCloudUpload, MdDescription, MdTableChart } from 'react-icons/md'

interface FileUploadModalProps {
  isOpen: boolean
  onClose: () => void
  onQuestionsUploaded: (questions: Question[]) => void
}

export default function FileUploadModal({
  isOpen,
  onClose,
  onQuestionsUploaded
}: FileUploadModalProps) {
  const [uploadedQuestions, setUploadedQuestions] = useState<Question[]>([])
  const [showClassificationModal, setShowClassificationModal] = useState(false)
  const [activeTab, setActiveTab] = useState<'excel' | 'word'>('excel')

  const handleQuestionsFromUpload = (questions: Question[]) => {
    console.log('📝 Questions loaded from upload:', questions.length)
    setUploadedQuestions(questions)
    setShowClassificationModal(true)
  }

  const handleClassificationSave = (classifiedQuestions: {
    easy: Question[]
    medium: Question[]
    hard: Question[]
  }) => {
    console.log('📊 Classification completed:', {
      easy: classifiedQuestions.easy.length,
      medium: classifiedQuestions.medium.length,
      hard: classifiedQuestions.hard.length
    })

    // Combine all classified questions with difficulty levels
    const allClassified = [
      ...classifiedQuestions.easy.map(q => ({ ...q, difficulty: 'easy' as const })),
      ...classifiedQuestions.medium.map(q => ({ ...q, difficulty: 'medium' as const })),
      ...classifiedQuestions.hard.map(q => ({ ...q, difficulty: 'hard' as const }))
    ]

    onQuestionsUploaded(allClassified)
    setShowClassificationModal(false)
    setUploadedQuestions([])
    onClose()
  }

  const handleClassificationClose = () => {
    setShowClassificationModal(false)
    setUploadedQuestions([])
  }

  const handleModalClose = () => {
    setUploadedQuestions([])
    setShowClassificationModal(false)
    onClose()
  }

  if (!isOpen) return null

  return (
    <>
      {/* File Upload Modal - Full Screen */}
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        {/* Full Screen Dark Backdrop */}
        <div 
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          onClick={handleModalClose}
        />
        
        {/* Full Screen Modal Container */}
        <div className="relative bg-white/95 backdrop-blur-sm w-full h-full flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-blue-200 bg-gradient-to-r from-blue-600 to-purple-600">
            <div>
              <h2 className="text-2xl font-semibold text-white">Tải lên file câu hỏi</h2>
              <p className="text-blue-100 mt-1">
                Hỗ trợ file Excel (.xlsx, .xls) và Word (.docx, .doc)
              </p>
            </div>
            <button
              onClick={handleModalClose}
              className="p-2 hover:bg-white/20 rounded-lg transition"
            >
              <MdClose size={24} className="text-white" />
            </button>
          </div>

          {/* Tab Navigation */}
          <div className="flex border-b border-blue-200 bg-gradient-to-r from-slate-100 to-blue-100">
            <button
              onClick={() => setActiveTab('excel')}
              className={`flex-1 py-3 px-4 text-center font-medium transition ${
                activeTab === 'excel'
                  ? 'text-blue-700 border-b-2 border-blue-500 bg-blue-50'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              Excel Upload
            </button>
            <button
              onClick={() => setActiveTab('word')}
              className={`flex-1 py-3 px-4 text-center font-medium transition ${
                activeTab === 'word'
                  ? 'text-purple-700 border-b-2 border-purple-500 bg-purple-50'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              Word Upload
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto bg-gradient-to-br from-slate-50 to-blue-50">
            <div className="max-w-6xl mx-auto p-6 h-full">
              {activeTab === 'excel' ? (
                <div className="space-y-8">
                  <SimpleExcelUploader setQuestions={handleQuestionsFromUpload} />
                  
                  {/* Excel Format Guide */}
                  <div className="bg-blue-50 rounded-lg border border-blue-200 p-6 mt-6">
                    <h3 className="text-lg font-semibold text-blue-800 mb-4">
                      Hướng dẫn format Excel
                    </h3>
                    <div className="space-y-4 text-blue-700">
                      <p><strong>Các cột bắt buộc:</strong></p>
                      <ul className="list-disc list-inside space-y-1 ml-4 text-sm">
                        <li><code className="bg-white px-2 py-1 rounded">Question</code>: Nội dung câu hỏi</li>
                        <li><code className="bg-white px-2 py-1 rounded">Answer1, Answer2, Answer3, Answer4</code>: Các lựa chọn A, B, C, D</li>
                        <li><code className="bg-white px-2 py-1 rounded">CorrectAnswer</code>: Đáp án đúng (A, B, C, D)</li>
                      </ul>
                      <p><strong>Ví dụ:</strong></p>
                      <div className="bg-white p-3 rounded border border-blue-200 text-sm">
                        <code className="text-gray-800">
                          Question: Thủ đô của Việt Nam?<br/>
                          Answer1: Hà Nội | Answer2: TP.HCM<br/>
                          CorrectAnswer: A
                        </code>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-8">
                  <WordUploader setQuestions={handleQuestionsFromUpload} />
                  
                  {/* Word Format Guide */}
                  <div className="bg-purple-50 rounded-lg border border-purple-200 p-6 mt-6">
                    <h3 className="text-lg font-semibold text-purple-800 mb-4">
                      Hướng dẫn format Word
                    </h3>
                    <div className="space-y-4 text-purple-700">
                      <div>
                        <p><strong>1. Trắc nghiệm 1 đáp án (1A):</strong></p>
                        <div className="bg-white p-3 rounded border border-purple-200 text-sm mt-2">
                          <code>
                            Question: Thủ đô của Việt Nam?<br/>
                            A. Hồ Chí Minh<br/>
                            B. Hà Nội [#]<br/>
                            C. Đà Nẵng<br/>
                            D. Cần Thơ<br/>
                            Type: 1A
                          </code>
                        </div>
                      </div>
                      
                      <div>
                        <p><strong>2. Trắc nghiệm 2 đáp án (2A):</strong></p>
                        <div className="bg-white p-3 rounded border border-purple-200 text-sm mt-2">
                          <code>
                            Question: Ngôn ngữ cho web frontend?<br/>
                            A. HTML [#]<br/>
                            B. Python<br/>
                            C. JavaScript [#]<br/>
                            D. Java<br/>
                            Type: 2A
                          </code>
                        </div>
                      </div>
                      
                      <div>
                        <p><strong>3. Điền khuyết (Form):</strong></p>
                        <div className="bg-white p-3 rounded border border-purple-200 text-sm mt-2">
                          <code>
                            Question: Việt Nam có bao nhiêu tỉnh thành?<br/>
                            Answer: 63<br/>
                            Type: Form
                          </code>
                        </div>
                      </div>
                      
                      <div className="text-sm">
                        <p><strong>Lưu ý:</strong></p>
                        <ul className="list-disc list-inside space-y-1 mt-2">
                          <li>Đáp án đúng đánh dấu bằng <code className="bg-white px-1 rounded">[#]</code></li>
                          <li>Type có thể đặt ở bất kỳ vị trí nào trong câu hỏi</li>
                          <li>Mỗi câu hỏi cách nhau bằng 1 dòng trống</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-blue-200 bg-gradient-to-r from-slate-100 to-blue-100">
            <div className="flex justify-end max-w-6xl mx-auto">
              <button
                onClick={handleModalClose}
                className="px-6 py-2 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-lg hover:from-blue-600 hover:to-indigo-600 transition shadow-lg"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Question Classification Modal */}
      <QuestionClassificationModal
        isOpen={showClassificationModal}
        onClose={handleClassificationClose}
        questions={uploadedQuestions}
        onSave={handleClassificationSave}
      />
    </>
  )
}
