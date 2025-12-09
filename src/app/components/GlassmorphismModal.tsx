'use client'

import { useEffect } from 'react'
import { MdCheckCircle, MdClose, MdError, MdInfo, MdWarning } from 'react-icons/md'

interface GlassmorphismModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  message: string
  type?: 'success' | 'error' | 'info' | 'warning'
  autoClose?: number // milliseconds
}

export default function GlassmorphismModal({
  isOpen,
  onClose,
  title,
  message,
  type = 'success',
  autoClose
}: GlassmorphismModalProps) {
  useEffect(() => {
    if (isOpen && autoClose) {
      const timer = setTimeout(() => {
        onClose()
      }, autoClose)
      return () => clearTimeout(timer)
    }
  }, [isOpen, autoClose, onClose])

  if (!isOpen) return null

  const iconMap = {
    success: <MdCheckCircle size={48} className="text-green-500" />,
    error: <MdError size={48} className="text-red-500" />,
    warning: <MdWarning size={48} className="text-yellow-500" />,
    info: <MdInfo size={48} className="text-blue-500" />
  }

  const bgColorMap = {
    success: 'from-green-500/20 to-emerald-500/20',
    error: 'from-red-500/20 to-rose-500/20',
    warning: 'from-yellow-500/20 to-amber-500/20',
    info: 'from-blue-500/20 to-cyan-500/20'
  }

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      {/* Backdrop with blur */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      
      {/* Modal */}
      <div 
        className={`relative bg-gradient-to-br ${bgColorMap[type]} backdrop-blur-xl border border-white/30 rounded-3xl shadow-2xl p-8 max-w-md w-full transform transition-all duration-300 animate-scale-in`}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'rgba(255, 255, 255, 0.1)',
          boxShadow: '0 8px 32px 0 rgba(31, 38, 135, 0.37)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.18)'
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-white/20 hover:bg-white/30 transition-all duration-200 group"
        >
          <MdClose size={24} className="text-gray-700 group-hover:text-gray-900" />
        </button>

        {/* Icon */}
        <div className="flex justify-center mb-6">
          <div className="p-4 rounded-full bg-white/50 backdrop-blur-sm">
            {iconMap[type]}
          </div>
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold text-gray-800 text-center mb-4">
          {title}
        </h2>

        {/* Message */}
        <p className="text-gray-700 text-center leading-relaxed mb-6">
          {message}
        </p>

        {/* Action button */}
        <button
          onClick={onClose}
          className="w-full py-3 px-6 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
        >
          Đóng
        </button>
      </div>

      <style jsx global>{`
        @keyframes fade-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes scale-in {
          from {
            opacity: 0;
            transform: scale(0.9);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        .animate-fade-in {
          animation: fade-in 0.2s ease-out;
        }

        .animate-scale-in {
          animation: scale-in 0.3s ease-out;
        }
      `}</style>
    </div>
  )
}
