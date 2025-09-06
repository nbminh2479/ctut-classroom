'use client'

import { SidebarProvider } from '@/app/contexts/sidebarContext'
import { QuestionProvider } from '@/app/contexts/questionContext'
import { AuthProvider } from '@/app/contexts/authContext'
import { ReactNode } from 'react'

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SidebarProvider>
        <QuestionProvider>
          {children}
        </QuestionProvider>
      </SidebarProvider>
    </AuthProvider>
  )
}
