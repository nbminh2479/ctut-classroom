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
      {/* File Upload Modal */}
      <div className="fixed inset-0 z-40 flex items-center justify-center backdrop-blur-md">
        {/* Modern Glassmorphism Backdrop */}
        <div 
          className="absolute inset-0 backdrop-blur-md bg-black/20"
          onClick={handleModalClose}
        />
        
        {/* Modern Glassmorphism Modal */}
        <div className="relative bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl border border-white/20 w-full max-w-4xl mx-4 max-h-[90vh] flex flex-col overflow-hidden">
          {/* Modern Header */}
          <div className="flex items-center justify-between p-6 border-b border-white/20 bg-white/80 backdrop-blur-sm">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">📁 Tải lên file câu hỏi</h2>
              <p className="text-gray-600 mt-1">
                Hỗ trợ file Excel (.xlsx, .xls) và Word (.docx, .doc)
              </p>
            </div>
            <button
              onClick={handleModalClose}
              className="p-2 hover:bg-white/60 rounded-lg transition-all duration-200 border border-white/20"
            >
              <MdClose size={24} className="text-gray-700" />
            </button>
          </div>

          {/* Modern Tab Navigation */}
          <div className="flex border-b border-white/20 bg-white/50 backdrop-blur-sm">
            <button
              onClick={() => setActiveTab('excel')}
              className={`flex-1 py-3 px-4 text-center font-medium transition-all duration-300 ${
                activeTab === 'excel'
                  ? 'text-blue-700 border-b-2 border-blue-500 bg-blue-50/60'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-white/30'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <MdTableChart size={20} />
                <span>Excel Upload</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('word')}
              className={`flex-1 py-3 px-4 text-center font-medium transition-all duration-300 ${
                activeTab === 'word'
                  ? 'text-purple-700 border-b-2 border-purple-500 bg-purple-50/60'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-white/30'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <MdDescription size={20} />
                <span>Word Upload</span>
              </div>
            </button>
          </div>

          {/* Modern Content */}
          <div className="flex-1 overflow-y-auto p-6 bg-white/40 backdrop-blur-sm">
            {activeTab === 'excel' ? (
              <div>
                <SimpleExcelUploader setQuestions={handleQuestionsFromUpload} />
                
                {/* Excel Format Guide with Glassmorphism */}
                <div className="mt-6 p-4 bg-gradient-to-br from-blue-100/70 via-blue-50/50 to-white/40 backdrop-blur-md rounded-2xl border border-blue-200/50 shadow-lg">
                  <h3 className="font-bold text-blue-800 mb-3 drop-shadow-sm">📋 Hướng dẫn format Excel:</h3>
                  <div className="space-y-2 text-sm text-blue-700">
                    <p><strong>Các cột bắt buộc:</strong></p>
                    <ul className="list-disc list-inside space-y-1 ml-4">
                      <li><code className="bg-white/60 px-1 rounded">Question</code>: Nội dung câu hỏi</li>
                      <li><code className="bg-white/60 px-1 rounded">Answer1</code>, <code className="bg-white/60 px-1 rounded">Answer2</code>, <code className="bg-white/60 px-1 rounded">Answer3</code>, <code className="bg-white/60 px-1 rounded">Answer4</code>: Các lựa chọn A, B, C, D</li>
                      <li><code className="bg-white/60 px-1 rounded">CorrectAnswer</code>: Đáp án đúng (A, B, C, D hoặc nội dung đáp án)</li>
                    </ul>
                    <p><strong>Ví dụ:</strong></p>
                    <div className="bg-white/80 backdrop-blur-sm p-2 rounded-lg border border-white/40 text-xs shadow-inner">
                      <code>
                        Question: Thủ đô của Việt Nam?<br/>
                        Answer1: Hà Nội | Answer2: TP.HCM | Answer3: Đà Nẵng | Answer4: Huế<br/>
                        CorrectAnswer: A
                      </code>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <WordUploader setQuestions={handleQuestionsFromUpload} />
                
                {/* Word Format Guide with Glassmorphism */}
                <div className="mt-6 p-4 bg-gradient-to-br from-purple-100/70 via-purple-50/50 to-white/40 backdrop-blur-md rounded-2xl border border-purple-200/50 shadow-lg">
                  <h3 className="font-bold text-purple-800 mb-3 drop-shadow-sm">📝 Hướng dẫn format Word:</h3>
                  <div className="space-y-3 text-sm text-purple-700">
                    <div>
                      <p><strong>1. Trắc nghiệm 1 đáp án (1A):</strong></p>
                      <div className="bg-white/80 backdrop-blur-sm p-2 rounded-lg border border-white/40 text-xs shadow-inner">
                        <code>
                          Question: Thủ đô của Việt Nam là gì?<br/>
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
                      <div className="bg-white/80 backdrop-blur-sm p-2 rounded-lg border border-white/40 text-xs shadow-inner">
                        <code>
                          Question: Ngôn ngữ nào dùng cho web frontend?<br/>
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
                      <div className="bg-white/80 backdrop-blur-sm p-2 rounded-lg border border-white/40 text-xs shadow-inner">
                        <code>
                          Question: Việt Nam có bao nhiêu tỉnh thành?<br/>
                          Answer: 63<br/>
                          Type: Form
                        </code>
                      </div>
                    </div>
                    
                    <div className="text-purple-600 text-xs">
                      <p><strong>Lưu ý:</strong></p>
                      <ul className="list-disc list-inside space-y-1">
                        <li>Đáp án đúng đánh dấu bằng <code className="bg-white/60 px-1 rounded">[#]</code></li>
                        <li>Type có thể đặt ở bất kỳ vị trí nào trong câu hỏi</li>
                        <li>Mỗi câu hỏi cách nhau bằng 1 dòng trống</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Modern Footer */}
          <div className="p-6 border-t border-white/20 bg-white/80 backdrop-blur-sm">
            <div className="flex justify-end">
              <button
                onClick={handleModalClose}
                className="px-6 py-2 bg-gray-200/80 text-gray-700 rounded-xl hover:bg-gray-300/80 transition-all duration-200 border border-white/20 shadow-md"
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
