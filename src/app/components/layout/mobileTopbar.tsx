'use client'

import { usePathname, useRouter } from 'next/navigation'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useAuth } from '../../contexts/authContext'
import {
  adminMenuItems,
  teacherMenuItems,
  studentMenuItems,
  bottomMenuItems,
} from '@/app/constants/menuData'

export default function MobileTopbar() {
  const isMobile = useMediaQuery('(max-width:768px)')
  const router = useRouter()
  const pathname = usePathname()
  const { user } = useAuth()

  if (!isMobile) return null

  // Chọn menu items dựa trên role của user
  const baseMenuItems = 
    user?.role === 'student' ? studentMenuItems :
    user?.role === 'admin' ? adminMenuItems :
    teacherMenuItems

  // Kết hợp với các menu items ở dưới cùng (như Profile)
  const menuItems = [...baseMenuItems, ...bottomMenuItems]

  return (
    <div className="flex items-center justify-center bg-blue-800 text-white px-4 py-2 overflow-x-auto">
      <div className="flex justify-center gap-4">
        {menuItems.map(({ icon: Icon, path }) => (
          <button
            key={path}
            onClick={() => router.push(path)}
            className={`flex flex-col items-center flex-shrink-0 text-xs p-1 ${
              pathname === path ? 'text-yellow-300' : 'text-white'
            }`}
          >
            <Icon size={24} />
          </button>
        ))}
      </div>
    </div>
  )
}
