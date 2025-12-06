import React from 'react'
import { useRouter } from 'next/navigation'

interface TestSubmissionResultProps {
  testId: string
  attemptId: string
  hasEssayQuestions: boolean
  score?: number
  correctAnswers?: number
  totalQuestions: number
  timeSpent: number
}

const TestSubmissionResult: React.FC<TestSubmissionResultProps> = ({
  testId,
  attemptId,
  hasEssayQuestions,
  score,
  correctAnswers,
  totalQuestions,
  timeSpent
}) => {
  const router = useRouter()

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-600'
    if (score >= 5) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getScoreBgColor = (score: number) => {
    if (score >= 8) return 'bg-green-50 border-green-200'
    if (score >= 5) return 'bg-yellow-50 border-yellow-200'
    return 'bg-red-50 border-red-200'
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
      <div className="bg-white/90 backdrop-blur-lg rounded-3xl shadow-2xl p-8 max-w-2xl w-full border border-white/20">
        {/* Header with icon */}
        <div className="text-center mb-8">
          <div className="inline-block p-4 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full shadow-lg mb-4 animate-bounce">
            <svg className="w-16 h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            {hasEssayQuestions ? 'Đã nộp bài thành công!' : 'Hoàn thành bài kiểm tra!'}
          </h1>
          <p className="text-gray-600">
            {hasEssayQuestions 
              ? 'Bài làm của bạn đã được lưu lại. Kết quả sẽ được công bố sau khi giáo viên chấm bài.'
              : 'Chúc mừng bạn đã hoàn thành bài kiểm tra!'}
          </p>
        </div>

        {/* Results Section */}
        <div className="space-y-4 mb-8">
          {!hasEssayQuestions && score !== undefined && correctAnswers !== undefined ? (
            // Multiple choice only - show score
            <>
              {/* Score Display */}
              <div className={`p-6 rounded-2xl border-2 ${getScoreBgColor(score)} transition-all duration-300`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 mb-1">Điểm số của bạn</p>
                    <p className={`text-5xl font-bold ${getScoreColor(score)}`}>
                      {score.toFixed(1)}
                      <span className="text-2xl text-gray-500">/10</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <div className={`text-6xl ${getScoreColor(score)}`}>
                      {score >= 8 ? '🎉' : score >= 5 ? '😊' : '📚'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Detailed Stats */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-500 rounded-lg">
                      <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600 font-medium">Số câu đúng</p>
                      <p className="text-2xl font-bold text-gray-800">
                        {Math.ceil(correctAnswers)}/{totalQuestions}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border border-purple-200">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-500 rounded-lg">
                      <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600 font-medium">Thời gian</p>
                      <p className="text-2xl font-bold text-gray-800">{formatTime(timeSpent)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Percentage Bar */}
              <div className="p-4 bg-gray-50 rounded-xl">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Tỷ lệ chính xác</span>
                  <span className="text-sm font-bold text-gray-800">
                    {((correctAnswers / totalQuestions) * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-1000 ${
                      (correctAnswers / totalQuestions) >= 0.8 ? 'bg-gradient-to-r from-green-400 to-emerald-500' :
                      (correctAnswers / totalQuestions) >= 0.5 ? 'bg-gradient-to-r from-yellow-400 to-orange-500' :
                      'bg-gradient-to-r from-red-400 to-pink-500'
                    }`}
                    style={{ width: `${(correctAnswers / totalQuestions) * 100}%` }}
                  />
                </div>
              </div>
            </>
          ) : (
            // Has essay questions - show waiting message
            <>
              <div className="p-6 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl border-2 border-blue-200">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-blue-500 rounded-xl flex-shrink-0">
                    <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-gray-800 mb-2">
                      📝 Bài kiểm tra có câu tự luận
                    </h3>
                    <p className="text-gray-700 mb-3">
                      Bài làm của bạn đã được ghi nhận và lưu trữ an toàn. Điểm số sẽ được công bố sau khi giáo viên hoàn tất việc chấm bài tự luận.
                    </p>
                    <div className="flex items-center gap-2 text-sm text-gray-600 bg-white/50 p-3 rounded-lg">
                      <svg className="w-5 h-5 text-purple-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                      </svg>
                      <span>Thời gian làm bài: <strong>{formatTime(timeSpent)}</strong></span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-yellow-50 rounded-xl border border-yellow-200">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  <div className="text-sm text-yellow-800">
                    <strong>Lưu ý:</strong> Bạn sẽ không thể xem lại lịch sử làm bài cho đến khi giáo viên chấm xong tất cả câu tự luận.
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          {!hasEssayQuestions && (
            <button
              onClick={() => router.push(`/test-result/${attemptId}`)}
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-semibold shadow-lg hover:from-blue-600 hover:to-indigo-700 transition-all duration-300 hover:shadow-xl transform hover:scale-105"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              Xem lại lịch sử làm bài
            </button>
          )}
          
          <button
            onClick={() => router.push('/dashboard')}
            className={`${!hasEssayQuestions ? 'flex-1' : 'w-full'} flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-gray-500 to-gray-600 text-white rounded-xl font-semibold shadow-lg hover:from-gray-600 hover:to-gray-700 transition-all duration-300 hover:shadow-xl transform hover:scale-105`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            Về trang chủ
          </button>
        </div>

        {/* Motivational Message */}
        {!hasEssayQuestions && score !== undefined && (
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600 italic">
              {score >= 8 
                ? '🎯 Xuất sắc! Hãy tiếp tục phát huy!' 
                : score >= 5 
                ? '💪 Tốt lắm! Còn một chút nữa thôi!' 
                : '📖 Đừng nản chí! Hãy cố gắng lần sau nhé!'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default TestSubmissionResult
