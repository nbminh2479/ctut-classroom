'use client'

import React, { useState, useEffect } from 'react'
import { Question } from '../types'
import { MdClose, MdCheckCircle, MdInfo, MdCalculate } from 'react-icons/md'

interface PointDistributionModalProps {
  isOpen: boolean
  onClose: () => void
  questions: Question[]
  onSave: (questionsWithPoints: Question[]) => void
}

interface QuestionPoint {
  index: number
  question: string
  type: string
  difficulty: string
  points: number
}

export default function PointDistributionModal({
  isOpen,
  onClose,
  questions,
  onSave
}: PointDistributionModalProps) {
  const [questionPoints, setQuestionPoints] = useState<QuestionPoint[]>([])
  const [totalPoints, setTotalPoints] = useState(10)
  const [currentTotal, setCurrentTotal] = useState(0)
  
  // Statistics
  const multipleChoiceCount = questions.filter(q => 
    q.type?.toUpperCase() === '1A' || q.type?.toUpperCase() === '2A'
  ).length
  
  const writingFormCount = questions.filter(q => 
    q.type?.toUpperCase() === 'WRITING' || q.type?.toUpperCase() === 'FORM'
  ).length

  // Initialize question points
  useEffect(() => {
    if (isOpen && questions.length > 0) {
      const initialPoints: QuestionPoint[] = questions.map((q, index) => ({
        index,
        question: q.question || q.questionText || '',
        type: q.type || '1A',
        difficulty: q.difficulty || 'medium',
        points: 0
      }))
      setQuestionPoints(initialPoints)
      
      // Auto-distribute points initially
      autoDistributePoints(initialPoints)
    }
  }, [isOpen, questions])

  // Calculate current total whenever points change
  useEffect(() => {
    const total = questionPoints.reduce((sum, p) => sum + p.points, 0)
    setCurrentTotal(total)
  }, [questionPoints])

  // Auto-distribute points
  const autoDistributePoints = (points: QuestionPoint[]) => {
    const mcQuestions = points.filter(p => 
      p.type.toUpperCase() === '1A' || p.type.toUpperCase() === '2A'
    )
    const writingQuestions = points.filter(p => 
      p.type.toUpperCase() === 'WRITING' || p.type.toUpperCase() === 'FORM'
    )

    // If only MC questions, distribute evenly
    if (writingQuestions.length === 0) {
      const pointPerQuestion = totalPoints / mcQuestions.length
      const updated = points.map(p => ({
        ...p,
        points: parseFloat(pointPerQuestion.toFixed(2))
      }))
      setQuestionPoints(updated)
      return
    }

    // If has writing questions, give MC smaller points and writing larger
    // Strategy: MC gets 60% of total (max 0.25 per question), Writing gets remaining
    const mcPointsTotal = Math.min(totalPoints * 0.6, mcQuestions.length * 0.25)
    const writingPointsTotal = totalPoints - mcPointsTotal
    
    const pointPerMC = mcQuestions.length > 0 ? mcPointsTotal / mcQuestions.length : 0
    const pointPerWriting = writingQuestions.length > 0 ? writingPointsTotal / writingQuestions.length : 0

    const updated = points.map(p => {
      if (p.type.toUpperCase() === '1A' || p.type.toUpperCase() === '2A') {
        return { ...p, points: parseFloat(pointPerMC.toFixed(2)) }
      } else {
        return { ...p, points: parseFloat(pointPerWriting.toFixed(2)) }
      }
    })
    
    setQuestionPoints(updated)
  }

  // Handle point change for individual question
  const handlePointChange = (index: number, value: string) => {
    const numValue = parseFloat(value) || 0
    const updated = [...questionPoints]
    updated[index].points = parseFloat(numValue.toFixed(2))
    setQuestionPoints(updated)
  }

  // Apply same points to all questions of same type
  const applyToSameType = (type: string, points: number) => {
    const updated = questionPoints.map(p => {
      if (p.type.toUpperCase() === type.toUpperCase()) {
        return { ...p, points: parseFloat(points.toFixed(2)) }
      }
      return p
    })
    setQuestionPoints(updated)
  }

  // Check if total is valid (within 0.01 tolerance for floating point)
  const isValid = Math.abs(currentTotal - totalPoints) < 0.01

  // Handle save
  const handleSave = () => {
    if (!isValid) {
      alert(`Tổng điểm hiện tại (${currentTotal.toFixed(2)}) không bằng ${totalPoints} điểm. Vui lòng điều chỉnh.`)
      return
    }

    // Map points back to questions
    const updatedQuestions = questions.map((q, index) => ({
      ...q,
      points: questionPoints[index]?.points || 0
    }))

    onSave(updatedQuestions)
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              📊 Phân bố điểm cho câu hỏi
            </h2>
            <p className="text-blue-100 text-sm mt-1">
              Điều chỉnh điểm số cho từng câu hỏi (Tổng điểm tối đa: {totalPoints} điểm)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition"
          >
            <MdClose size={24} />
          </button>
        </div>

        {/* Stats Bar */}
        <div className="bg-gradient-to-r from-slate-100 to-blue-100 border-b border-gray-200 p-4">
          <div className="flex items-center justify-between max-w-5xl mx-auto flex-wrap gap-4">
            <div className="flex items-center gap-6 flex-wrap">
              <div className="bg-blue-50 border-2 border-blue-300 rounded-xl px-4 py-2 shadow-sm">
                <div className="text-xs text-blue-600 font-semibold">Câu trắc nghiệm</div>
                <div className="text-2xl font-bold text-blue-700">{multipleChoiceCount}</div>
              </div>
              <div className="bg-purple-50 border-2 border-purple-300 rounded-xl px-4 py-2 shadow-sm">
                <div className="text-xs text-purple-600 font-semibold">Câu tự luận/điền khuyết</div>
                <div className="text-2xl font-bold text-purple-700">{writingFormCount}</div>
              </div>
              <div className={`border-2 rounded-xl px-4 py-2 shadow-sm ${
                isValid 
                  ? 'bg-green-50 border-green-300' 
                  : 'bg-red-50 border-red-300'
              }`}>
                <div className={`text-xs font-semibold ${
                  isValid ? 'text-green-600' : 'text-red-600'
                }`}>
                  Tổng điểm hiện tại
                </div>
                <div className={`text-2xl font-bold ${
                  isValid ? 'text-green-700' : 'text-red-700'
                }`}>
                  {currentTotal.toFixed(2)} / {totalPoints}
                </div>
              </div>
            </div>

            <button
              onClick={() => autoDistributePoints(questionPoints)}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition shadow-lg hover:shadow-xl flex items-center gap-2"
            >
              <MdCalculate size={18} />
              🔄 Tự động phân bố
            </button>
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 m-4 rounded-r-lg">
          <div className="flex items-start gap-3">
            <MdInfo className="text-blue-600 mt-1 flex-shrink-0" size={20} />
            <div className="text-sm text-blue-800">
              <p className="font-semibold mb-2">💡 Hướng dẫn sử dụng:</p>
              <ul className="list-disc list-inside space-y-1 text-blue-700">
                <li>Nhập điểm cho từng câu hỏi vào cột "Điểm số"</li>
                <li>Sử dụng nút <strong>"Áp dụng cho tất cả cùng loại"</strong> để gán điểm nhanh cho các câu cùng loại</li>
                <li>Tổng điểm phải đúng bằng <strong>{totalPoints} điểm</strong> mới có thể lưu</li>
                <li>Nhấn <strong>"Tự động phân bố"</strong> để hệ thống tính toán điểm tự động dựa trên loại câu hỏi</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Question Points Table */}
        <div className="overflow-auto" style={{ maxHeight: 'calc(90vh - 380px)' }}>
          <table className="w-full">
            <thead className="bg-gradient-to-r from-gray-100 to-gray-200 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 w-16">STT</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700">Nội dung câu hỏi</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 w-40">Loại câu hỏi</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 w-32">Độ khó</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 w-32">Điểm số</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 w-48">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {questionPoints.map((qp, index) => {
                const typeLabel = qp.type.toUpperCase() === '1A' ? '1 đáp án đúng' :
                                  qp.type.toUpperCase() === '2A' ? '2 đáp án đúng' :
                                  qp.type.toUpperCase() === 'FORM' ? 'Điền khuyết' :
                                  qp.type.toUpperCase() === 'WRITING' ? 'Tự luận' : qp.type
                
                const difficultyLabel = qp.difficulty === 'easy' ? 'Dễ' :
                                       qp.difficulty === 'medium' ? 'Trung bình' :
                                       qp.difficulty === 'hard' ? 'Khó' : qp.difficulty

                const difficultyColor = qp.difficulty === 'easy' ? 'bg-green-100 text-green-700 border-green-300' :
                                       qp.difficulty === 'medium' ? 'bg-yellow-100 text-yellow-700 border-yellow-300' :
                                       'bg-red-100 text-red-700 border-red-300'

                const typeColor = qp.type.toUpperCase() === 'WRITING' || qp.type.toUpperCase() === 'FORM'
                                  ? 'bg-purple-100 text-purple-700 border-purple-300'
                                  : 'bg-blue-100 text-blue-700 border-blue-300'

                return (
                  <tr key={index} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-sm text-gray-700 font-semibold">{index + 1}</td>
                    <td className="px-4 py-3 text-sm text-gray-800">
                      <div className="line-clamp-2" title={qp.question}>
                        {qp.question.substring(0, 120)}{qp.question.length > 120 ? '...' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-3 py-1 rounded-lg text-xs font-semibold border-2 ${typeColor}`}>
                        {typeLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-3 py-1 rounded-lg text-xs font-semibold border-2 ${difficultyColor}`}>
                        {difficultyLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={totalPoints}
                        value={qp.points}
                        onChange={(e) => handlePointChange(index, e.target.value)}
                        className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-semibold"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => applyToSameType(qp.type, qp.points)}
                        className="text-xs bg-gradient-to-r from-gray-200 to-gray-300 hover:from-gray-300 hover:to-gray-400 text-gray-700 px-3 py-1.5 rounded-lg transition font-medium shadow-sm"
                        title={`Áp dụng ${qp.points} điểm cho tất cả câu ${typeLabel}`}
                      >
                        Áp dụng cho tất cả cùng loại
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="bg-gradient-to-r from-slate-100 to-blue-100 border-t-2 border-gray-300 p-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {!isValid && (
              <div className="flex items-center gap-2 text-red-600 text-sm font-semibold bg-red-50 border-2 border-red-300 rounded-lg px-4 py-2">
                <span className="text-xl">⚠️</span>
                <span>
                  Tổng điểm chưa hợp lệ! 
                  {currentTotal > totalPoints 
                    ? ` Vượt quá ${(currentTotal - totalPoints).toFixed(2)} điểm`
                    : ` Còn thiếu ${(totalPoints - currentTotal).toFixed(2)} điểm`
                  }
                </span>
              </div>
            )}
            {isValid && (
              <div className="flex items-center gap-2 text-green-600 text-sm font-semibold bg-green-50 border-2 border-green-300 rounded-lg px-4 py-2">
                <MdCheckCircle size={20} />
                <span>✅ Tổng điểm hợp lệ! Có thể tiếp tục.</span>
              </div>
            )}
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-6 py-2.5 border-2 border-gray-300 rounded-lg hover:bg-gray-100 transition text-gray-700 font-semibold"
            >
              ❌ Hủy
            </button>
            <button
              onClick={handleSave}
              disabled={!isValid}
              className={`px-6 py-2.5 rounded-lg font-semibold transition shadow-lg ${
                isValid
                  ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-xl'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              ✅ Lưu và tiếp tục
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
