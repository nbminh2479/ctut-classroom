import React from 'react'

interface AttemptLimitModalProps {
  isOpen: boolean
  onClose: () => void
  attemptCount: number
  maxAttempts: number
  testTitle?: string
}

const AttemptLimitModal: React.FC<AttemptLimitModalProps> = ({
  isOpen,
  onClose,
  attemptCount,
  maxAttempts,
  testTitle
}) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 transform transition-all">
        <div className="p-6">
          {/* Icon và tiêu đề */}
          <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>

          <div className="text-center">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Đã hết lượt làm bài
            </h3>
            
            {testTitle && (
              <p className="text-sm text-gray-600 mb-4">
                Bài kiểm tra: <span className="font-medium">{testTitle}</span>
              </p>
            )}

            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <div className="flex items-center justify-center space-x-2 text-red-800">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <span className="font-medium">Bạn đã sử dụng hết số lần làm bài</span>
              </div>
              
              <div className="mt-3 text-center">
                <div className="inline-flex items-center bg-white rounded-lg px-3 py-1 border border-red-300">
                  <span className="text-red-600 font-bold text-lg">{attemptCount}</span>
                  <span className="text-gray-400 mx-1">/</span>
                  <span className="text-gray-600 font-medium">
                    {maxAttempts === -1 ? '∞' : maxAttempts}
                  </span>
                  <span className="text-gray-500 text-sm ml-2">lần</span>
                </div>
              </div>
            </div>

            <p className="text-sm text-gray-600 mb-6">
              Vui lòng liên hệ với giáo viên để được hỗ trợ hoặc xin thêm lượt làm bài nếu cần thiết.
            </p>

            <button
              onClick={onClose}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AttemptLimitModal
