'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import Tooltip from '@mui/material/Tooltip'
import React from 'react'

type Props = {
  icon: React.ReactNode
  label: string
  path: string
  isBottom?: boolean
}

export default function MenuItemClient({ icon, label, path }: Props) {
  const pathname = usePathname()
  const isActive = pathname === path

  return (
    <li className="w-full">
      <Tooltip title={label} placement="right">
        <Link
          href={path}
          prefetch
          className={`w-full flex justify-center items-center cursor-pointer my-2 px-4 py-4 rounded-l-full transition
            ${
              isActive
                ? 'bg-gradient-to-r from-slate-100 to-blue-100 text-sky-600'
                : 'text-slate-100 hover:bg-sky-600'
            }`}
        >
          <div className={`w-6 h-6 ${isActive ? 'text-sky-600' : 'text-white'}`}>{icon}</div>
        </Link>
      </Tooltip>
    </li>
  )
}
