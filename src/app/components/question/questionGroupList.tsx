'use client'

import React from 'react'

type Question = {
  question: string
  answer: string[]
  image?: string
}

type Props = {
  understandQuestions: Question[]
  applyQuestions: Question[]
  analyzeQuestions: Question[]
  onRemove: (level: 'understand' | 'apply' | 'analyze', index: number) => void
}

export default function QuestionGroupList({
  understandQuestions,
  applyQuestions,
  analyzeQuestions,
  onRemove,
}: Props) {
  const levels = [
    { label: 'Thông hiểu', list: understandQuestions, color: 'text-blue-600', level: 'understand' },
    { label: 'Vận dụng', list: applyQuestions, color: 'text-green-600', level: 'apply' },
    { label: 'Vận dụng cao', list: analyzeQuestions, color: 'text-red-600', level: 'analyze' }
  ] as const

  return (
    <div className="mt-8 bg-gray-100 p-4 rounded">
      <p className="font-semibold mb-2 text-blue-800">Danh sách câu đã phân loại:</p>
      {levels.map(({ label, list, color, level }) => (
        <div className="mb-4" key={level}>
          <strong className={color}>{label} ({list.length}):</strong>
          {list.length > 0 ? (
            <ul className="ml-4 list-disc">
              {list.map((q, idx) => (
                <li key={idx} className="flex items-center justify-between">
                  <span>{q.question.slice(0, 50)}...</span>
                  <button
                    onClick={() => onRemove(level, idx)}
                    className="text-xs text-red-500 hover:underline ml-2"
                  >
                    Hoàn tác
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="ml-4 italic text-gray-500">Chưa có câu hỏi</div>
          )}
        </div>
      ))}
    </div>
  )
}
