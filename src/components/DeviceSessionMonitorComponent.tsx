/**
 * Device Session Monitor Component
 * Monitors device session status and triggers logout if needed
 * Place this in the root layout to monitor all authenticated users
 */

'use client'

import { useDeviceSessionMonitor } from '@/hooks/useDeviceSessionMonitor'

export function DeviceSessionMonitorComponent() {
  const { isMonitoring } = useDeviceSessionMonitor()

  // Component không render gì, chỉ monitor background
  if (!isMonitoring) {
    return null
  }

  return null
}
