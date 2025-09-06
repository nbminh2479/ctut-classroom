'use client'

import React from 'react'
import { scoringUtils, timeUtils } from '../../../app/utils/testUtils'

interface TestResult {
  score: number
  correct: number
  total: number
  timeSpent: number
  passingScore: number
  grade: string
  isPassing: boolean
}

interface TestResultDisplayProps {
  result: TestResult
  testTitle: string
  onClose: () => void
  onRetry?: () => void
  showDetails?: boolean
}

export default function TestResultDisplay({
  result,
  testTitle,
  onClose,
  onRetry,
  showDetails = true
}: TestResultDisplayProps) {
  const { grade, color } = scoringUtils.getGrade(result.score)
  const hasPassingScore = result.passingScore !== undefined && result.passingScore > 0

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className={`text-8xl mb-4 ${hasPassingScore ? (result.isPassing ? 'text-green-500' : 'text-red-500') : 'text-blue-500'}`}>
            {hasPassingScore ? (result.isPassing ? '🎉' : '😞') : '📊'}
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            {hasPassingScore ? (result.isPassing ? 'Chúc mừng!' : 'Hãy cố gắng hơn!') : 'Kết quả bài kiểm tra'}
          </h1>
          <p className="text-gray-600">{testTitle}</p>
        </div>

        {/* Score Display */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-6 mb-6">
          <div className="text-center">
            <div className={`text-6xl font-bold ${color} mb-2`}>
              {result.score}/10
            </div>
            <div className={`text-2xl font-semibold ${color} mb-4`}>
              Xếp loại: {grade}
            </div>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{result.correct}</div>
                <div className="text-gray-600">Đúng</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{result.total - result.correct}</div>
                <div className="text-gray-600">Sai</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{result.total}</div>
                <div className="text-gray-600">Tổng</div>
              </div>
            </div>
          </div>
        </div>

        {/* Details */}
        {showDetails && (
          <div className="grid grid-cols-2 gap-4 mb-6">
            {result.passingScore && (
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Điểm qua môn</span>
                  <span className="font-semibold">{result.passingScore}/10</span>
                </div>
              </div>
            )}
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Thời gian làm bài</span>
                <span className="font-semibold">{timeUtils.formatTime(result.timeSpent)}</span>
              </div>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Tỷ lệ chính xác</span>
                <span className="font-semibold">{Math.round((result.correct / result.total) * 100)}%</span>
              </div>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Kết quả</span>
                {hasPassingScore ? (
                  <span className={`font-semibold ${result.isPassing ? 'text-green-600' : 'text-red-600'}`}>
                    {result.isPassing ? 'ĐẠT' : 'KHÔNG ĐẠT'}
                  </span>
                ) : (
                  <span className="font-semibold text-blue-600">HOÀN THÀNH</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>Tiến độ hoàn thành</span>
            <span>{Math.round((result.correct / result.total) * 100)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div 
              className={`h-3 rounded-full transition-all duration-1000 ${
                hasPassingScore ? (result.score >= result.passingScore ? 'bg-green-500' : 'bg-red-500') : 'bg-blue-500'
              }`}
              style={{ width: `${(result.correct / result.total) * 100}%` }}
            />
          </div>
        </div>

        {/* Performance Message */}
        <div className={`p-4 rounded-lg mb-6 ${
          result.score >= 90 ? 'bg-green-50 border border-green-200' :
          result.score >= 70 ? 'bg-blue-50 border border-blue-200' :
          result.score >= 50 ? 'bg-yellow-50 border border-yellow-200' :
          'bg-red-50 border border-red-200'
        }`}>
          <p className={`text-sm ${
            result.score >= 90 ? 'text-green-700' :
            result.score >= 70 ? 'text-blue-700' :
            result.score >= 50 ? 'text-yellow-700' :
            'text-red-700'
          }`}>
            {result.score >= 90 && '🌟 Xuất sắc! Bạn đã thể hiện sự hiểu biết rất tốt về chủ đề này.'}
            {result.score >= 70 && result.score < 90 && '👍 Tốt! Bạn đã nắm vững phần lớn kiến thức.'}
            {result.score >= 50 && result.score < 70 && '📚 Trung bình. Bạn nên ôn tập thêm để nâng cao kết quả.'}
            {result.score < 50 && '📖 Cần cố gắng hơn. Hãy dành thời gian ôn tập kỹ lưỡng hơn.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-500 text-white py-3 rounded-lg hover:bg-gray-600 transition font-medium"
          >
            Đóng
          </button>
          {onRetry && (
            <button
              onClick={onRetry}
              className="flex-1 bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition font-medium"
            >
              Làm lại
            </button>
          )}
          <button
            onClick={() => window.location.href = '/dashboard'}
            className="flex-1 bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition font-medium"
          >
            Về Dashboard
          </button>
        </div>

        {/* Share Results */}
        <div className="mt-4 text-center">
          <button
            onClick={() => {
              if (navigator.share) {
                navigator.share({
                  title: `Kết quả bài kiểm tra: ${testTitle}`,
                  text: `Tôi đã đạt ${result.score}% trong bài kiểm tra "${testTitle}"`,
                })
              } else {
                // Fallback copy to clipboard
                const text = `Kết quả bài kiểm tra: ${testTitle}\nĐiểm số: ${result.score}%\nXếp loại: ${grade}`
                navigator.clipboard.writeText(text)
                alert('Đã copy kết quả vào clipboard!')
              }
            }}
            className="text-blue-600 hover:text-blue-800 text-sm underline"
          >
            Chia sẻ kết quả
          </button>
        </div>
      </div>
    </div>
  )
}
