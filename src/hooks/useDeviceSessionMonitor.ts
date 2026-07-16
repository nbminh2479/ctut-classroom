/**
 * Hook để monitor device session status
 * Poll /api/auth/device-status mỗi 5 giây
 * Nếu device bị force logout, trigger logout immediately
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/app/contexts/authContext'

export interface DeviceStatusResponse {
  success: boolean
  status: 'ACTIVE' | 'FORCE_LOGOUT' | 'EXPIRED' | 'NOT_FOUND'
  message: string
  testId?: string
  forceLogoutAt?: string
}

export function useDeviceSessionMonitor() {
  const { user, logout } = useAuth()
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const [isMonitoring, setIsMonitoring] = useState(false)
  const [lastCheckTime, setLastCheckTime] = useState<Date | null>(null)
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatusResponse | null>(null)

  useEffect(() => {
    if (!user) {
      // Stop monitoring nếu user logout
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
        pollingIntervalRef.current = null
      }
      setIsMonitoring(false)
      return
    }

    // Get device ID từ localStorage
    const deviceId = localStorage.getItem('device_id_v1')
    if (!deviceId) {
      console.warn(' Device ID not found')
      return
    }

    // Function để check device status
    const checkDeviceStatus = async () => {
      try {
        const response = await fetch(
          `/api/auth/device-status?userId=${user.id}&deviceId=${encodeURIComponent(deviceId)}`,
          { method: 'GET' }
        )

        if (!response.ok) {
          console.error('Failed to check device status:', response.statusText)
          return
        }

        const data: DeviceStatusResponse = await response.json()
        setDeviceStatus(data)
        setLastCheckTime(new Date())

        // LOG cho debugging
        if (data.status !== 'ACTIVE') {
          console.log('📱 Device Status:', data.status, data.message)
        }

        // Nếu bị force logout, trigger logout ngay
        if (data.status === 'FORCE_LOGOUT') {
          console.warn(' FORCE_LOGOUT detected! User logged in from another device.')

            // 🔧 FIX: Set __skipBeforeUnload NGAY LẬP TỨC trước mọi thứ khác
            // Để ExamSecurityMonitor's beforeunload handler không block redirect
            ; (window as Window & { __skipBeforeUnload?: boolean }).__skipBeforeUnload = true

          // Save test data trước logout nếu có testId
          if (data.testId) {
            try {
              console.log('💾 Saving test data before logout...')
              // Gửi signal tới TakeTestComponent để save all answers
              window.dispatchEvent(new CustomEvent('forceLogout', {
                detail: { testId: data.testId }
              }))

              // Đợi một chút để component có thời gian save
              await new Promise(resolve => setTimeout(resolve, 2000))
            } catch (saveError) {
              console.error('Error preparing test data:', saveError)
            }
          }

          // Clear monitoring
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current)
            pollingIntervalRef.current = null
          }

          // Logout ngay và chuyển về trang login với thông báo
          logout('/login?reason=force_logout')
        } else if (data.status === 'EXPIRED') {
          console.warn('Session expired')
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current)
            pollingIntervalRef.current = null
          }
          logout('/login?reason=session_expired')
        }
      } catch (error) {
        console.error('Error checking device status:', error)
      }
    }

    // Start polling immediately
    checkDeviceStatus()

    // Set up polling interval (mỗi 30 giây thay vì 5 giây để tiết kiệm request Vercel)
    pollingIntervalRef.current = setInterval(checkDeviceStatus, 30000)
    setIsMonitoring(true)

    // Cleanup
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
        pollingIntervalRef.current = null
      }
    }
  }, [user])

  return {
    isMonitoring,
    lastCheckTime,
    deviceStatus
  }
}
