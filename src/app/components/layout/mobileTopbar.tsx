'use client'

import {
  MdHome,
  MdNoteAdd,
  MdAssessment,
  MdPerson,
  MdLibraryBooks,
  MdQuiz,
  MdHistory,
  MdAdminPanelSettings,
  MdPeople,
} from 'react-icons/md'
import { usePathname, useRouter } from 'next/navigation'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useAuth } from '../../contexts/authContext'

// Menu items cho admin
const adminMenuItems = [
  { icon: MdHome, label: 'Trang chủ', path: '/admin' },
  { icon: MdPeople, label: 'Người dùng', path: '/admin/account-management' },
  { icon: MdLibraryBooks, label: 'Ngân hàng câu hỏi', path: '/admin/question-bank' },
  { icon: MdPerson, label: 'Hồ sơ', path: '/profile' },
]

// Menu items cho teacher
const teacherMenuItems = [
  { icon: MdHome, label: 'Trang chủ', path: '/dashboard' },
  { icon: MdNoteAdd, label: 'Tạo đề', path: '/create-test' },
  { icon: MdAssessment, label: 'Bài kiểm tra', path: '/test-management' },
  { icon: MdLibraryBooks, label: 'Bộ câu hỏi', path: '/question-set' },
  { icon: MdPerson, label: 'Hồ sơ', path: '/profile' },
]

// Menu items cho student
const studentMenuItems = [
  { icon: MdHome, label: 'Trang chủ', path: '/dashboard' },
  { icon: MdQuiz, label: 'Làm bài', path: '/take-test' },
  { icon: MdHistory, label: 'Lịch sử', path: '/test-history' },
  { icon: MdPerson, label: 'Hồ sơ', path: '/profile' },
]

export default function MobileTopbar() {
  const isMobile = useMediaQuery('(max-width:768px)')
  const router = useRouter()
  const pathname = usePathname()
  const { user } = useAuth()

  if (!isMobile) return null

  // Chọn menu items dựa trên role của user
  const menuItems = 
    user?.role === 'student' ? studentMenuItems :
    user?.role === 'admin' ? adminMenuItems :
    teacherMenuItems

  return (
    <div className="flex items-center justify-center bg-blue-800 text-white px-4 py-2">
      <div className="flex flex-1 justify-center gap-4">
        {menuItems.map(({ icon: Icon, path }) => (
          <button
            key={path}
            onClick={() => router.push(path)}
            className={`flex flex-col items-center text-xs ${
              pathname === path ? 'text-yellow-300' : 'text-white'
            }`}
          >
            <Icon size={22} />
          </button>
        ))}
      </div>
    </div>
  )
}
