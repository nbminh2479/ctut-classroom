'use client'

import React from 'react'

type Props = {
  total: number
  current: number
  setCurrent: (index: number) => void
}

export default function SlideNavigator({ total, current, setCurrent }: Props) {
  return (
    <div className="mb-4">
      <div className="hidden md:flex flex-wrap gap-2 justify-center">
        {Array.from({ length: total }).map((_, idx) => (
          <button
            key={idx}
            onClick={() => setCurrent(idx)}
            className={`w-10 h-10 rounded-full border text-sm font-semibold ${idx === current ? 'bg-blue-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
          >
            {idx + 1}
          </button>
        ))}
      </div>
      <div className="md:hidden text-center">
        <label className="block mb-2 font-semibold text-gray-700">Chọn câu hỏi:</label>
        <select
          value={current}
          onChange={(e) => setCurrent(Number(e.target.value))}
          className="w-full border px-3 py-2 rounded"
        >
          {Array.from({ length: total }).map((_, idx) => (
            <option key={idx} value={idx}>Câu {idx + 1}</option>
          ))}
        </select>
      </div>
      <div className="text-center mt-2">
        <label className="block mb-1 font-semibold text-gray-700">Nhập số câu muốn đến:</label>
        <input
          type="number"
          min={1}
          max={total}
          className="border px-3 py-2 rounded w-40 text-center"
          placeholder={`Từ 1 → ${total}`}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const value = Number((e.target as HTMLInputElement).value)
              if (value >= 1 && value <= total) {
                setCurrent(value - 1)
                ; (e.target as HTMLInputElement).value = ''
              }
            }
          }}
        />
      </div>
    </div>
  )
}
