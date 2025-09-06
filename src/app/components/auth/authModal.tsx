'use client'

import React, { useState } from 'react'
import { MdClose } from 'react-icons/md'
import AuthForm from './authForm'

interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export default function AuthModal({ isOpen, onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login')

  if (!isOpen) return null

  const handleSuccess = () => {
    onSuccess?.()
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="relative bg-white rounded-xl shadow-lg max-w-md w-full max-h-[90vh] overflow-auto">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 z-10"
        >
          <MdClose size={24} />
        </button>
        
        <div className="p-6">
          <AuthForm 
            mode={mode} 
            onModeChange={setMode} 
            onSuccess={handleSuccess}
          />
        </div>
      </div>
    </div>
  )
}
