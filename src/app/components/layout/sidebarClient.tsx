'use client'

import { useSidebar } from '../../contexts/sidebarContext'
import { useAuth } from '../../contexts/authContext'
import Image from 'next/image'

import { teacherMenuItems, studentMenuItems, adminMenuItems, bottomMenuItems } from '@/app/constants/menuData'



import MenuItemClient from './menuItemClient'
import { useEffect } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'

export default function SidebarClient() {
  const { isOpen, setIsOpen } = useSidebar()
  const { user } = useAuth()
  const isMobile = useMediaQuery('(max-width:768px)')


  // Tự động đóng sidebar khi thay đổi breakpoint từ mobile -> desktop
  useEffect(() => {
    if (!isMobile && isOpen) {
      setIsOpen(false)
    }
  }, [isMobile, isOpen, setIsOpen])

  // Chọn menu items dựa trên role
  const getMenuItems = () => {
    if (!user) return teacherMenuItems // Default
    
    switch (user.role) {
      case 'admin':
        return adminMenuItems
      case 'student':
        return studentMenuItems
      case 'teacher':
      default:
        return teacherMenuItems
    }
  }

  const menuItems = getMenuItems()
  // const menuItems = user?.role === 'student' ? studentMenuItems : teacherMenuItems

  // Tự động đóng sidebar khi thay đổi breakpoint từ mobile -> desktop
  useEffect(() => {
    if (!isMobile && isOpen) {
      setIsOpen(false)
    }
  }, [isMobile, isOpen, setIsOpen])

  return (
    <>
      {/* Overlay for mobile */}
      {isMobile && isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}

      <nav
        className={`
          ${isOpen ? 'fixed z-50 flex' : 'hidden md:flex'}
          shadow-md bg-blue-800 min-h-screen flex-col
          overflow-y-auto overflow-x-hidden transition-all flex-shrink-0
          ${isOpen ? 'w-60 max-w-60 left-0 top-0' : 'w-20 max-w-20'}
        `}
      >
        <div className="flex justify-center items-center h-20">
          <Image
            src="/assets/logo.png"
            alt="logo"
            width={70}
            height={70}
            className="w-20 h-20"
            loading="lazy"
          />
        </div>

        <div className="px-4 mt-4 border-t border-white/40 mb-2" />

        <ul className="flex flex-col flex-grow">
          {menuItems.map(item => (
            <MenuItemClient
              key={item.path}
              icon={<item.icon size={22} />}
              label={item.label}
              path={item.path}
            />
          ))}
        </ul>


          {bottomMenuItems.length > 0 && (
          <ul className="flex flex-col mt-auto mb-8 pb-4">
            {bottomMenuItems.map(item => (
              <MenuItemClient
                key={item.path}
                icon={<item.icon size={28} />}
                label={item.label}
                path={item.path}
                isBottom
              />
            ))}
          </ul>
        )}

        

      </nav>
    </>
  )
}
