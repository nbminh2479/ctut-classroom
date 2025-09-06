'use client'

import React from 'react'
import { MdWarning, MdClose, MdSecurity, MdBlock } from 'react-icons/md'

interface ViolationModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  message: string
  type?: 'warning' | 'danger' | 'block' | 'critical'
  showCloseButton?: boolean
}

export default function ViolationModal({
  isOpen,
  onClose,
  title,
  message,
  type = 'warning',
  showCloseButton = true
}: ViolationModalProps) {
  if (!isOpen) return null

  const getIcon = () => {
    switch (type) {
      case 'critical':
        return <MdSecurity className="w-8 h-8 text-red-700" />
      case 'danger':
        return <MdBlock className="w-8 h-8 text-red-500" />
      case 'block':
        return <MdSecurity className="w-8 h-8 text-red-600" />
      default:
        return <MdWarning className="w-8 h-8 text-yellow-500" />
    }
  }

  const getThemeColors = () => {
    switch (type) {
      case 'critical':
        return {
          backdrop: 'bg-red-700/20',
          border: 'border-red-700/40',
          glow: 'shadow-red-700/30',
          button: 'bg-red-700 hover:bg-red-800',
          iconBg: 'from-red-200 to-red-300 dark:from-red-900/70 dark:to-red-800/70'
        }
      case 'danger':
        return {
          backdrop: 'bg-red-500/10',
          border: 'border-red-500/30',
          glow: 'shadow-red-500/20',
          button: 'bg-red-500 hover:bg-red-600',
          iconBg: 'from-red-100 to-red-200 dark:from-red-900/50 dark:to-red-800/50'
        }
      case 'block':
        return {
          backdrop: 'bg-red-600/10',
          border: 'border-red-600/30',
          glow: 'shadow-red-600/20',
          button: 'bg-red-600 hover:bg-red-700',
          iconBg: 'from-red-200 to-red-300 dark:from-red-900/70 dark:to-red-800/70'
        }
      default:
        return {
          backdrop: 'bg-yellow-500/10',
          border: 'border-yellow-500/30',
          glow: 'shadow-yellow-500/20',
          button: 'bg-yellow-500 hover:bg-yellow-600',
          iconBg: 'from-yellow-100 to-yellow-200 dark:from-yellow-900/50 dark:to-yellow-800/50'
        }
    }
  }

  const colors = getThemeColors()

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Glass Morphism Backdrop with Enhanced Effects */}
      <div 
        className={`
          absolute inset-0 backdrop-blur-md bg-white/10 ${colors.backdrop}
          transition-all duration-300 ease-out
        `}
        onClick={showCloseButton ? onClose : undefined}
      />
      
      {/* Modal Container */}
      <div className={`relative w-full max-w-md mx-auto animate-fade-in-up`}>
        {/* Glass Morphism Card with Enhanced Effects */}
        <div className={`
          relative overflow-hidden rounded-2xl border ${colors.border}
          bg-white/90 backdrop-blur-xl shadow-2xl ${colors.glow}
          dark:bg-gray-900/90 dark:border-gray-700/50
          ${type === 'danger' || type === 'critical' ? 'animate-pulse-danger' : ''}
          transform transition-all duration-300 hover:scale-[1.02]
        `}>
          {/* Animated Background Pattern with Enhanced Glass Effect */}
          <div className="absolute inset-0">
            <div className="absolute inset-0 bg-gradient-to-br from-white/30 to-transparent opacity-60" />
            <div className="absolute -top-12 -right-12 w-24 h-24 bg-gradient-to-br from-white/20 to-transparent rounded-full blur-xl animate-pulse" />
            <div className="absolute -bottom-8 -left-8 w-20 h-20 bg-gradient-to-br from-white/15 to-transparent rounded-full blur-lg animate-pulse" />
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-gradient-to-r from-transparent via-white/5 to-transparent rounded-full blur-2xl" />
          </div>
          
          {/* Content */}
          <div className="relative p-6">
            {/* Header with Enhanced Styling */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className={`
                  p-2 rounded-full bg-gradient-to-br
                  ${colors.iconBg}
                  shadow-lg
                `}>
                  {getIcon()}
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white tracking-tight">
                  {title}
                </h3>
              </div>
              
              {showCloseButton && (
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg hover:bg-gray-200/50 dark:hover:bg-gray-700/50 transition-all duration-200 hover:scale-110"
                >
                  <MdClose className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                </button>
              )}
            </div>
            
            {/* Message with Enhanced Typography */}
            <div className="mb-6">
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line text-sm">
                {message}
              </p>
            </div>
            
            {/* Action Button with Enhanced Effects */}
            <div className="flex justify-end">
              <button
                onClick={onClose}
                className={`
                  px-6 py-2.5 rounded-lg font-medium text-white
                  ${colors.button} transition-all duration-200
                  shadow-lg hover:shadow-xl transform hover:scale-105
                  active:scale-95 focus:outline-none focus:ring-2 focus:ring-offset-2
                  relative overflow-hidden group
                `}
              >
                <span className="relative z-10">Đã hiểu</span>
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// CSS animations (add to globals.css)
const styles = `
@keyframes fade-in-up {
  0% {
    opacity: 0;
    transform: translateY(20px) scale(0.95);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.animate-fade-in-up {
  animation: fade-in-up 0.3s ease-out;
}

/* Glass morphism enhancements */
.backdrop-blur-xl {
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
}

.backdrop-blur-md {
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
`
