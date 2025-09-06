'use client'

import dynamic from 'next/dynamic'

//dynamic import của client component
const SidebarClient = dynamic(() => import('./sidebarClient'), {
  ssr: false,
})

export default function SidebarShell() {
  return <SidebarClient />
}
