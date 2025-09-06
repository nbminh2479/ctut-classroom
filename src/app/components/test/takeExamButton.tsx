'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'

// import modal dạng dynamic để tránh SSR
const PublicTakeExamModal = dynamic(() => import('./publicTakeExamModal'), { ssr: false })

export default function TakeExamButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="w-full bg-emerald-500 hover:bg-emerald-600 text-white px-6 sm:px-8 md:px-12 py-3 sm:py-4 md:py-5 rounded-full text-base sm:text-lg shadow-xl transition-all duration-300"
      >
        Làm bài kiểm tra
      </button>
      <PublicTakeExamModal open={open} onClose={() => setOpen(false)} />
    </>
  )
}
