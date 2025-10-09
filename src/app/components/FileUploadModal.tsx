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
  onQuestionsUploaded: (questions: Question[], configType: 'simple' | 'advanced', hasWritingQuestions: boolean) => void
}

export default function FileUploadModal({
  isOpen,
  onClose,
  onQuestionsUploaded
}: FileUploadModalProps) {
  const [uploadedQuestions, setUploadedQuestions] = useState<Question[]>([])
  const [showClassificationModal, setShowClassificationModal] = useState(false)
  const [activeTab, setActiveTab] = useState<'excel' | 'word'>('excel')

  // Check if there are writing questions
  const hasWritingQuestions = (questions: Question[]) => {
    return questions.some(q => 
      q.type === 'Writing' || 
      q.type === 'writing' || 
      q.questionType === 'Writing' || 
      q.questionType === 'writing'
    )
  }

  // Get question type statistics
  const getQuestionTypeStats = (questions: Question[]) => {
    const stats = {
      '1A': 0, '2A': 0, 'Form': 0, 'Writing': 0
    }
    
    questions.forEach(q => {
      const type = q.type || q.questionType || '1A'
      if (type === '1A' || type === '1a') stats['1A']++
      else if (type === '2A' || type === '2a') stats['2A']++
      else if (type === 'Form' || type === 'form') stats['Form']++
      else if (type === 'Writing' || type === 'writing') stats['Writing']++
      else stats['1A']++ // default
    })
    
    return stats
  }

  const handleQuestionsFromUpload = (questions: Question[]) => {
    console.log('📝 Questions loaded from upload:', questions.length)
    
    // Log question type statistics
    const stats = getQuestionTypeStats(questions)
    console.log('📊 Question types:', stats)
    
    setUploadedQuestions(questions)
    setShowClassificationModal(true)
  }

  const handleClassificationSave = (
    classifiedQuestions: {
      easy: Question[]
      medium: Question[]
      hard: Question[]
    },
    configType: 'simple' | 'advanced',
    hasWritingQuestions: boolean
  ) => {
    console.log('📊 Classification completed:', {
      easy: classifiedQuestions.easy.length,
      medium: classifiedQuestions.medium.length,
      hard: classifiedQuestions.hard.length,
      configType,
      hasWritingQuestions
    })

    // Combine all classified questions with difficulty levels
    const allClassified = [
      ...classifiedQuestions.easy.map(q => ({ ...q, difficulty: 'easy' as const })),
      ...classifiedQuestions.medium.map(q => ({ ...q, difficulty: 'medium' as const })),
      ...classifiedQuestions.hard.map(q => ({ ...q, difficulty: 'hard' as const }))
    ]

    onQuestionsUploaded(allClassified, configType, hasWritingQuestions)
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
              
              {/* Writing Questions Alert */}
              {uploadedQuestions.length > 0 && hasWritingQuestions(uploadedQuestions) && (
                <div className="mt-3 p-3 bg-orange-500/20 border border-orange-300 rounded-lg backdrop-blur-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">📝</span>
                    <div>
                      <p className="text-white font-semibold">Phát hiện câu hỏi tự luận!</p>
                      <p className="text-orange-100 text-sm">
                        Bộ file này chứa {getQuestionTypeStats(uploadedQuestions).Writing} câu hỏi tự luận
                      </p>
                    </div>
                  </div>
                </div>
              )}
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
                    <div className="space-y-6 text-blue-700">
                      <div>
                        <p><strong>Các cột bắt buộc cho trắc nghiệm:</strong></p>
                        <ul className="list-disc list-inside space-y-1 ml-4 text-sm">
                          <li><code className="bg-white px-2 py-1 rounded">Question</code>: Nội dung câu hỏi</li>
                          <li><code className="bg-white px-2 py-1 rounded">Answer1, Answer2, Answer3, Answer4</code>: Các lựa chọn A, B, C, D</li>
                          <li><code className="bg-white px-2 py-1 rounded">CorrectAnswer</code>: Đáp án đúng (A, B, C, D)</li>
                          <li><code className="bg-white px-2 py-1 rounded">Type</code>: 1A (1 đáp án đúng), 2A (2 đáp án đúng), Form (điền khuyết)</li>
                        </ul>
                      </div>

                      {/* Form Questions Section */}
                      <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                        <p><strong className="text-purple-800">🔤 Câu hỏi điền khuyết (Type: Form):</strong></p>
                        <ul className="list-disc list-inside space-y-1 ml-4 text-sm text-purple-700 mt-2">
                          <li><code className="bg-white px-2 py-1 rounded">Question</code>: Nội dung câu hỏi điền khuyết</li>
                          <li><code className="bg-white px-2 py-1 rounded">Type</code>: Form</li>
                          <li><code className="bg-white px-2 py-1 rounded">CorrectAnswer</code>: Đáp án đúng, nhiều đáp án ngăn cách bằng <code>[#]</code></li>
                          <li><code className="bg-white px-2 py-1 rounded">Image</code>: <strong>ĐƯỢC PHÉP BỎ TRỐNG</strong></li>
                          <li><strong>Các cột Answer1, Answer2, Answer3, Answer4 KHÔNG CẦN điền (bỏ trống)</strong></li>
                        </ul>
                      </div>

                      {/* Writing Questions Section */}
                      <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                        <p><strong className="text-orange-800">📝 Câu hỏi tự luận (Type: Writing):</strong></p>
                        <ul className="list-disc list-inside space-y-1 ml-4 text-sm text-orange-700 mt-2">
                          <li><code className="bg-white px-2 py-1 rounded">Question</code>: Nội dung câu hỏi tự luận</li>
                          <li><code className="bg-white px-2 py-1 rounded">Type</code>: Writing</li>
                          <li><code className="bg-white px-2 py-1 rounded">Image</code>: <strong>ĐƯỢC PHÉP BỎ TRỐNG</strong></li>
                          <li><strong>Các cột Answer1, Answer2, Answer3, Answer4 KHÔNG CẦN điền (bỏ trống)</strong></li>
                        </ul>
                      </div>

                      <div>
                        <p><strong>Ví dụ:</strong></p>
                        <div className="bg-white p-3 rounded border border-blue-200 text-sm">
                          <div className="grid grid-cols-3 gap-4">
                            <div>
                              <p className="font-medium text-blue-800 mb-2">Trắc nghiệm:</p>
                              <code className="text-gray-800 text-xs">
                                Question: Thủ đô của Việt Nam?<br/>
                                Answer1: Hà Nội | Answer2: TP.HCM<br/>
                                Type: 1A | CorrectAnswer: A
                              </code>
                            </div>
                            <div>
                              <p className="font-medium text-purple-800 mb-2">Điền khuyết:</p>
                              <code className="text-gray-800 text-xs">
                                Question: Có __ tỉnh thành ở VN?<br/>
                                CorrectAnswer: 34 [#] Ba mươi bốn [#] Ba mươi tư<br/>
                                Type: Form | Image:
                              </code>
                            </div>
                            <div>
                              <p className="font-medium text-orange-800 mb-2">Tự luận:</p>
                              <code className="text-gray-800 text-xs">
                                Question: Viết đoạn văn 200 chữ...<br/>
                                Image:<br/>
                                Type: Writing<br/>
                                <span className="text-orange-600 font-medium">(Không cần Answer1-4)</span>
                              </code>
                            </div>
                          </div>
                        </div>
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

                      {/* Writing Questions Section */}
                      <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                        <p><strong className="text-orange-800">📝 4. Tự luận (Writing):</strong></p>
                        <div className="bg-white p-3 rounded border border-orange-200 text-sm mt-2">
                          <code className="text-orange-700">
                            Question: Anh/Chị hãy viết đoạn văn 200 chữ nói về thực trạng thần tượng những người có hành vi không chuẩn mực trên mạng xã hội của giới trẻ.<br/>
                            Image:<br/>
                            Type: Writing
                          </code>
                        </div>
                        <div className="text-orange-700 text-sm mt-2 space-y-1">
                          <p><strong>Lưu ý quan trọng:</strong></p>
                          <ul className="list-disc list-inside ml-2 space-y-1">
                            <li>Câu hỏi tự luận <strong>KHÔNG cần</strong> các đáp án A, B, C, D</li>
                            <li>Phần Image có thể <strong>để trống</strong> như ví dụ trên</li>
                            <li>Chỉ cần: Question + Image: (trống) + Type: Writing</li>
                          </ul>
                        </div>
                      </div>
                      
                      <div className="text-sm">
                        <p><strong>Lưu ý chung:</strong></p>
                        <ul className="list-disc list-inside space-y-1 mt-2">
                          <li>Đáp án đúng đánh dấu bằng <code className="bg-white px-1 rounded">[#]</code> (chỉ áp dụng cho trắc nghiệm)</li>
                          <li>Type có thể đặt ở bất kỳ vị trí nào trong câu hỏi</li>
                          <li>Mỗi câu hỏi cách nhau bằng 1 dòng trống</li>
                          <li className="text-orange-700 font-medium">Câu hỏi tự luận (Writing): không cần A,B,C,D - chỉ cần Question + Image: + Type: Writing</li>
                          <li className="text-orange-700 font-medium">Hệ thống sẽ tự động đánh dấu nổi bật câu hỏi tự luận khi phát hiện</li>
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
