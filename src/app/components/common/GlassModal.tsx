'use client'

import { MdClose, MdCheckCircle, MdError, MdWarning, MdInfo } from 'react-icons/md'

interface GlassModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm?: () => void
  title: string
  message: string
  type?: 'success' | 'error' | 'warning' | 'info' | 'confirm'
  confirmText?: string
  cancelText?: string
}

export default function GlassModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  type = 'info',
  confirmText = 'OK',
  cancelText = 'Hủy'
}: GlassModalProps) {
  if (!isOpen) return null

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <MdCheckCircle className="w-16 h-16 text-green-500" />
      case 'error':
        return <MdError className="w-16 h-16 text-red-500" />
      case 'warning':
        return <MdWarning className="w-16 h-16 text-yellow-500" />
      case 'confirm':
        return <MdWarning className="w-16 h-16 text-orange-500" />
      default:
        return <MdInfo className="w-16 h-16 text-blue-500" />
    }
  }

  const getIconBgColor = () => {
    switch (type) {
      case 'success':
        return 'bg-gradient-to-br from-green-400 to-green-600'
      case 'error':
        return 'bg-gradient-to-br from-red-400 to-red-600'
      case 'warning':
        return 'bg-gradient-to-br from-yellow-400 to-yellow-600'
      case 'confirm':
        return 'bg-gradient-to-br from-orange-400 to-orange-600'
      default:
        return 'bg-gradient-to-br from-blue-400 to-blue-600'
    }
  }

  const getButtonColor = () => {
    switch (type) {
      case 'success':
        return 'bg-gradient-to-r from-green-600 to-blue-600 shadow-green-500/30'
      case 'error':
        return 'bg-gradient-to-r from-red-600 to-pink-600 shadow-red-500/30'
      case 'warning':
        return 'bg-gradient-to-r from-yellow-600 to-orange-600 shadow-yellow-500/30'
      case 'confirm':
        return 'bg-gradient-to-r from-orange-600 to-red-600 shadow-orange-500/30'
      default:
        return 'bg-gradient-to-r from-blue-600 to-purple-600 shadow-blue-500/30'
    }
  }

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose()
    }
  }

  return (
    <div 
      className="fixed inset-0 backdrop-blur-md bg-gradient-to-br from-white/20 via-blue-500/10 to-purple-500/10 flex items-center justify-center z-[100] p-4"
      onClick={handleBackdropClick}
    >
      {/* Glassmorphism floating elements */}
      <div className="absolute top-20 left-20 w-32 h-32 bg-white/20 rounded-full blur-3xl animate-pulse"></div>
      <div className="absolute bottom-20 right-20 w-40 h-40 bg-blue-400/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
      <div className="absolute top-1/2 left-1/3 w-24 h-24 bg-purple-400/20 rounded-full blur-2xl animate-pulse delay-500"></div>
      
      <div className="relative bg-white/90 backdrop-blur-xl rounded-2xl w-full max-w-md p-8 shadow-2xl border border-white/30 transform transition-all animate-scale-in">
        {/* Glass shine effects */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/10 to-transparent rounded-2xl pointer-events-none"></div>
        <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"></div>
        <div className="absolute top-0 left-0 w-px h-full bg-gradient-to-b from-white/60 via-white/20 to-transparent"></div>
        
        <div className="relative z-10 text-center">
          {/* Icon */}
          <div className={`mx-auto w-20 h-20 ${getIconBgColor()} rounded-full flex items-center justify-center mb-6 shadow-lg animate-bounce-in`}>
            <div className="text-white">
              {getIcon()}
            </div>
          </div>
          
          <h3 className="text-2xl font-bold text-gray-900 mb-3">
            {title}
          </h3>
          <p className="text-gray-600 mb-6 whitespace-pre-line">
            {message}
          </p>
          
          <div className="flex gap-3">
            {type === 'confirm' ? (
              <>
                <button
                  onClick={onClose}
                  className="flex-1 px-5 py-3 bg-white/60 backdrop-blur-sm border border-white/40 text-gray-700 font-medium rounded-xl hover:bg-white/80 transition-all"
                >
                  {cancelText}
                </button>
                <button
                  onClick={() => {
                    onConfirm?.()
                    onClose()
                  }}
                  className={`flex-1 ${getButtonColor()} text-white font-medium px-5 py-3 rounded-xl hover:opacity-90 transition-all shadow-lg`}
                >
                  {confirmText}
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  onConfirm?.()
                  onClose()
                }}
                className={`w-full ${getButtonColor()} text-white font-medium px-6 py-3 rounded-xl hover:opacity-90 transition-all shadow-lg`}
              >
                {confirmText}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
