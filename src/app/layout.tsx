import './globals.css'
import { SidebarProvider } from './contexts/sidebarContext'
import { AuthProvider } from './contexts/authContext'
import { DeviceSessionMonitorComponent } from '@/components/DeviceSessionMonitorComponent'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-sans-google',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'CTUT Classroom',
  description: 'Hệ thống tạo bài kiểm tra',
  viewport: 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={inter.variable}>
      <head>
        <script src='https://meet.jit.si/external_api.js' async></script>
      </head>
      <body className="antialiased">
        <AuthProvider>
          <DeviceSessionMonitorComponent />
          <SidebarProvider>
            {children}
          </SidebarProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
