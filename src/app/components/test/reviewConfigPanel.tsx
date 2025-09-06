'use client'
import { useSidebar } from '../../contexts/sidebarContext'
import { MdSettings, MdSave, MdLibraryBooks, MdCreate } from 'react-icons/md'
import { useRouter, usePathname } from 'next/navigation'
import useMediaQuery from '@mui/material/useMediaQuery'
import Tooltip from '@mui/material/Tooltip'

const menuItems = [
  {
    icon: MdLibraryBooks,
    label: "Nhập từ ngân hàng câu hỏi",
    path: '/dashboard',
  },
  {
    icon: MdCreate,
    label: "Tự tạo bài kiểm tra",
    path: '/create-test'
  },
  {
    label: "Tùy chọn 8",
    path: '/test-management',
  },
]

const bottomMenuItems = [
  {
    icon: MdSave,
    label: "Áp dụng",
    path: '/profile',
  }
]

function ReviewConfigPanel() {
  const { isOpen, setIsOpen } = useSidebar()
  const router = useRouter()
  const pathname = usePathname()
  const isMobile = useMediaQuery('(max-width: 768px)')

  return (
    <nav className={`shadow-lg shadow-blue-900 bg-blue-800 min-h-screen overflow-y-auto overflow-x-hidden flex flex-col  
      ${isOpen ? (isMobile ? 'w-70 fixed z-50 top-0 left-0' : 'w-90') : 'w-20'} 
      transition-all duration-300`}
    >
      {/* Nút Settings */}
      <Tooltip
        title={isOpen ? '' : 'Tùy chỉnh bài kiểm tra'}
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
          className={`group w-full flex items-center transition duration-300 cursor-pointer my-3 px-4 py-4 rounded-l-full
            ${isOpen ? 'justify-start' : 'justify-center'}
            bg-white/90 hover:bg-white text-blue-800
            shadow-md border border-blue-400
          `}
          onClick={() => setIsOpen(!isOpen)}
        >
          <MdSettings size={28} className="flex-shrink-0" />
          <span
            className={`
              ml-4 text-lg font-semibold whitespace-nowrap transition-all duration-300
              ${isOpen ? 'opacity-100 visible w-auto' : 'opacity-0 invisible w-0'}
              group-hover:text-blue-900
            `}
          >
            Tùy chỉnh bài kiểm tra
          </span>
        </div>
      </Tooltip>

      <div className="flex flex-col flex-grow">
        <ul className='flex flex-col items-start'>
          {menuItems.map((item, index) => {
            const isActive = pathname === item.path
            return (
              <li key={index} className='w-full'>
                <div
                  className={`group w-full flex items-center transition duration-300 my-2 px-4 py-4 rounded-l-full
                    ${isOpen ? 'justify-start cursor-pointer hover:bg-sky-600' : 'justify-center cursor-pointer'}
                    ${isActive ? 'bg-white text-blue-800' : 'text-white'}
                  `}
                >
                  {/* Click được dù sidebar đóng */}
                  <div
                    onClick={() => {
                      if (item.path) {
                        if (isMobile) setIsOpen(true)
                        router.push(item.path)
                      }
                    }}
                    className="flex items-center"
                  >
                    {item.icon && (
                      <item.icon
                        className={`w-6 h-6 flex-shrink-0
                          ${isActive ? 'text-blue-800' : 'text-white'}
                        `}
                      />
                    )}
                  </div>

                  {/* Label chỉ hiển thị nếu sidebar mở */}
                  <span
                    className={`
                      ml-4 text-lg font-medium whitespace-nowrap transition-all duration-300
                      ${isOpen ? 'opacity-100 visible w-auto' : 'opacity-0 invisible w-0'}
                      ${isActive ? 'text-blue-800' : 'text-white'}
                    `}
                  >
                    {item.label}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>

        <ul className='flex flex-col items-start mt-auto mb-4'>
          {bottomMenuItems.map((item, index) => {
            const isActive = pathname === item.path
            return (
              <li key={index} className='w-full' onClick={() => {
                if (item.path) {
                  if (isMobile) setIsOpen(true)
                  router.push(item.path)
                }
              }}>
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
                      ${isActive ? 'bg-white text-blue-800' : 'text-white hover:bg-sky-600'}
                    `}
                  >
                    <item.icon
                      className={`w-8 h-8 flex-shrink-0
                        ${isActive ? 'text-blue-800' : 'text-white border-2 border-white rounded-full'}
                      `}
                    />
                    <span className={`
                      ml-4 text-lg font-medium whitespace-nowrap transition-all duration-300
                      ${isOpen ? 'opacity-100 visible w-auto' : 'opacity-0 invisible w-0'}
                      ${isActive ? 'text-blue-800' : 'text-white group-hover:text-white'}
                    `}>
                      {item.label}
                    </span>
                  </div>
                </Tooltip>
              </li>
            )
          })}
        </ul>

        <div className='h-[1px] bg-white/40 rounded-full mb-2' />
      </div>
    </nav>
  )
}

export default ReviewConfigPanel
