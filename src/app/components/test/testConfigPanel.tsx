'use client'
import { useSidebar } from '../../contexts/sidebarContext'
import { MdSettings, MdSave, MdLibraryBooks, MdCreate, MdTimer } from 'react-icons/md'
import { useRouter, usePathname } from 'next/navigation'
import useMediaQuery from '@mui/material/useMediaQuery'
import Tooltip from '@mui/material/Tooltip'
import React, { useState } from 'react'

const menuItems = [
  {
    icon: MdLibraryBooks,
    label: "Nhập từ ngân hàng câu hỏi",
    path: '/dashboard',
  },
  {
    icon: MdCreate,
    label: "Tự tạo bài kiểm tra",
    path: '/create-test',
  },
  {
    label: "Tùy chọn nâng cao",
    children: [
      {
        label: "Phân cấp câu hỏi",
        key: "question-levels",
        children: [
          { label: "+ Thông hiểu", key: "understand" },
          { label: "+ Vận dụng", key: "apply" },
          { label: "+ Vận dụng cao", key: "analyze" },
        ],
      },
    ],
  },
  {
    label: "Số lượng câu hỏi",
    key: "question-count",
  },
  {
    icon: MdTimer,
    label: "Thiết lập thời gian",
    key: "time-config",
  },
]

const bottomMenuItems = [
  {
    icon: MdSave,
    label: "Áp dụng",
  },
]

function TestConfigPanel() {
  const { isOpen, setIsOpen } = useSidebar()
  const router = useRouter()
  const pathname = usePathname()
  const isMobile = useMediaQuery('(max-width: 768px)')
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const [showQuestionCountInput, setShowQuestionCountInput] = useState(false)
  const [questionCount, setQuestionCount] = useState<number | ''>('')
  const [showTimeConfig, setShowTimeConfig] = useState(false)
  const [examDate, setExamDate] = useState('')
  const [examTime, setExamTime] = useState('')

  return (
    <nav className={`shadow-lg shadow-blue-900 bg-blue-800 min-h-screen overflow-y-auto flex flex-col overflow-x-hidden  
      ${isOpen ? (isMobile ? 'w-70 fixed z-50 top-0 left-0' : 'w-90') : 'w-20'} 
      transition-all duration-300`}
    >
      {/* Nút mở / đóng sidebar */}
      <Tooltip
        title={isOpen ? '' : 'Tùy chỉnh bài kiểm tra'}
        placement="right"
        slotProps={{
          popper: { modifiers: [{ name: 'offset', options: { offset: [0, 10] } }] },
          tooltip: {
            sx: {
              fontSize: '1rem',
              fontWeight: '500',
              backgroundColor: '#ffffff',
              color: '#0c4a6e',
              borderRadius: 2,
              boxShadow: 3,
              px: 2,
              py: 1,
            },
          },
        }}
      >
        <div
          className={`group w-full flex items-center transition duration-300 cursor-pointer my-3 px-4 py-4 rounded-l-full
            ${isOpen ? 'justify-start' : 'justify-center'}
            bg-white/90 hover:bg-white text-blue-800 shadow-md border border-blue-400`}
          onClick={() => setIsOpen(!isOpen)}
        >
          <MdSettings size={28} className="flex-shrink-0" />
          <span className={`ml-4 text-lg font-semibold whitespace-nowrap transition-all duration-300
              ${isOpen ? 'opacity-100 visible w-auto' : 'opacity-0 invisible w-0'}
              group-hover:text-blue-900`}
          >
            Tùy chỉnh bài kiểm tra
          </span>
        </div>
      </Tooltip>

      <div className="flex flex-col flex-grow">
        <ul className='flex flex-col items-start'>
          {menuItems.map((item, index) => {
            const isActive = pathname === item.path
            const hasChildren = item.children && item.children.length > 0
            const isDropdownOpen = openDropdown === item.label

            return (
              <li key={index} className="w-full">
                <div
                  className={`group w-full flex items-center justify-between transition duration-300 my-2 px-4 py-4 rounded-l-full
                    ${isOpen ? 'justify-start cursor-pointer hover:bg-sky-600' : 'justify-center cursor-pointer'}
                    ${isActive ? 'bg-white text-blue-800' : 'text-white'}`}
                  onClick={() => {
                    if (hasChildren) {
                      setOpenDropdown(isDropdownOpen ? null : item.label)
                    } else {
                      switch (item.key) {
                        case 'question-count':
                          setShowQuestionCountInput(true)
                          setShowTimeConfig(false)
                          break
                        case 'time-config':
                          setShowTimeConfig(true)
                          setShowQuestionCountInput(false)
                          break
                        default:
                          if (item.path) {
                            if (isMobile) setIsOpen(true)
                            router.push(item.path)
                          }
                      }
                    }
                  }}
                >
                  <div className="flex items-center">
                    {hasChildren && isOpen && (
                      <span className={`mr-2 transition-transform ${isDropdownOpen ? 'rotate-90' : ''}`}>▶</span>
                    )}
                    {item.icon && (
                      <item.icon className={`w-6 h-6 flex-shrink-0 ${isActive ? 'text-blue-800' : 'text-white'}`} />
                    )}
                    <span
                      className={`ml-4 text-lg font-medium whitespace-nowrap transition-all duration-300
                        ${isOpen ? 'opacity-100 visible w-auto' : 'opacity-0 invisible w-0'}
                        ${isActive ? 'text-blue-800' : 'text-white'}`}
                    >
                      {item.label}
                    </span>
                  </div>
                </div>

                {/* Dropdown các tùy chọn nâng cao */}
                {hasChildren && isDropdownOpen && isOpen && (
                  <ul className="ml-10 mt-1 space-y-1">
                    {item.children.map((child, idx) => {
                      const hasSubChildren = child.children && child.children.length > 0

                      return (
                        <li key={idx} className="w-full">
                          <div className="px-2 py-2 rounded text-white">
                            {child.label}
                          </div>
                          {hasSubChildren && (
                            <ul className="mt-1 space-y-1">
                             {child.children.map((sub, subIdx) => (
                              <li key={subIdx}>
                                <button
                                  className="w-35 ml-3 text-left text-white rounded-xl hover:bg-sky-600 cursor-pointer py-1 px-1"
                                  onClick={() => {
                                    if (typeof window !== 'undefined') {
                                      const event = new CustomEvent('add-to-level', { detail: sub.key })
                                      window.dispatchEvent(event)
                                    }
                                  }}
                                >
                                  {sub.label}
                                </button>
                              </li>
                            ))}

                            </ul>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>

        {/* Nhập số lượng câu hỏi */}
        {showQuestionCountInput && (
          <div className="px-4 py-2 text-white">
            <label className="block mb-1">Nhập số lượng câu hỏi:</label>
            <input
              type="number"
              min={1}
              value={questionCount}
              onChange={(e) => {
                const val = e.target.value
                if (/^\d*$/.test(val)) setQuestionCount(val === '' ? '' : parseInt(val))
              }}
              className="w-full px-2 py-1 rounded text-black"
            />
          </div>
        )}

        {/* Thiết lập thời gian */}
        {showTimeConfig && (
          <div className="px-4 py-2 text-white">
            <label className="block mb-1">Ngày hết hạn:</label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full px-2 py-1 mb-2 rounded text-black"
            />
            <label className="block mb-1">Thời gian làm bài (phút):</label>
            <input
              type="number"
              min={1}
              value={examTime}
              onChange={(e) => setExamTime(e.target.value)}
              className="w-full px-2 py-1 rounded text-black"
            />
          </div>
        )}

        {/* Bottom buttons */}
        <ul className='flex flex-col items-start mt-auto mb-4'>
          {bottomMenuItems.map((item, index) => (
            <li key={index} className='w-full'>
              <div className='h-[1px] bg-white/40 rounded-full mb-2' />
              <Tooltip
                title={isOpen ? '' : item.label}
                placement="right"
                slotProps={{
                  popper: {
                    modifiers: [{ name: 'offset', options: { offset: [0, 10] } }],
                  },
                  tooltip: {
                    sx: {
                      fontSize: '1rem',
                      fontWeight: '500',
                      backgroundColor: '#ffffff',
                      color: '#0c4a6e',
                      borderRadius: 2,
                      boxShadow: 3,
                      px: 2,
                      py: 1,
                    },
                  },
                }}
              >
                <div
                  className={`group w-full flex items-center transition duration-300 cursor-pointer my-2 px-4 py-4 rounded-l-full
                    ${isOpen ? 'justify-start' : 'justify-center'}
                    hover:bg-sky-600 text-white`}
                >
                  <item.icon className="w-8 h-8 flex-shrink-0 border-2 border-white rounded-full" />
                  <span className={`ml-4 text-lg font-medium whitespace-nowrap transition-all duration-300
                    ${isOpen ? 'opacity-100 visible w-auto' : 'opacity-0 invisible w-0'}
                    group-hover:text-white`}>
                    {item.label}
                  </span>
                </div>
              </Tooltip>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}

export default TestConfigPanel
