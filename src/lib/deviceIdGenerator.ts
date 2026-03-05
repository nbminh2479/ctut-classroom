/**
 * Device ID Generation Utility
 * Generates a unique device ID based on browser fingerprinting
 * Used to identify the same device across sessions
 */

function getBrowserFingerprint(): string {
  const components = [
    navigator.userAgent,
    navigator.language,
    new Date().getTimezoneOffset(),
    !!window.sessionStorage,
    !!window.localStorage,
    navigator.hardwareConcurrency || 0,
    (navigator as any).deviceMemory || 0,
    screen.width + 'x' + screen.height,
    screen.colorDepth,
  ]

  return components.join('|')
}

function simpleHash(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36)
}

/**
 * Generate device ID (phải persistent trong localStorage)
 */
export function getOrCreateDeviceId(): string {
  const storageKey = 'device_id_v1'
  
  // Nếu đã có device ID trong localStorage, return nó
  let deviceId = localStorage.getItem(storageKey)
  
  if (deviceId) {
    return deviceId
  }

  // Nếu chưa có, generate mới
  const fingerprint = getBrowserFingerprint()
  deviceId = 'device_' + simpleHash(fingerprint) + '_' + Date.now()
  
  localStorage.setItem(storageKey, deviceId)
  return deviceId
}

/**
 * Lấy browser/device information cho logging
 */
export function getDeviceInfo() {
  return {
    userAgent: navigator.userAgent,
    language: navigator.language,
    platform: navigator.platform,
    timezone: new Date().getTimezoneOffset(),
    screenResolution: screen.width + 'x' + screen.height,
  }
}

/**
 * Clear device ID (gọi khi user logout)
 */
export function clearDeviceId() {
  localStorage.removeItem('device_id_v1')
}
