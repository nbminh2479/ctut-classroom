/**
 * Safe logging utilities to prevent large base64 content from cluttering logs
 */

export interface SafeLogOptions {
  maxStringLength?: number
  truncateImages?: boolean
  showImageInfo?: boolean
}

/**
 * Create a safe version of data for logging (removes/truncates base64 images)
 */
export function safeLog(data: any, options: SafeLogOptions = {}): any {
  const {
    maxStringLength = 200,
    truncateImages = true,
    showImageInfo = true
  } = options

  if (data === null || data === undefined) {
    return data
  }

  // Handle primitives
  if (typeof data === 'string') {
    if (truncateImages && data.includes('data:image/')) {
      return showImageInfo ? `[BASE64_IMAGE:${data.length}chars]` : '[BASE64_IMAGE]'
    }
    if (data.length > maxStringLength) {
      return showImageInfo ? `[LONG_STRING:${data.length}chars]` : data.substring(0, maxStringLength) + '...'
    }
    return data
  }

  if (typeof data === 'number' || typeof data === 'boolean') {
    return data
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data.map(item => safeLog(item, options))
  }

  // Handle objects
  if (typeof data === 'object') {
    const safeObj: any = {}
    for (const [key, value] of Object.entries(data)) {
      safeObj[key] = safeLog(value, options)
    }
    return safeObj
  }

  return data
}

/**
 * Safe console.log wrapper
 */
export function safeConsoleLog(message: string, data?: any, options?: SafeLogOptions): void {
  if (data !== undefined) {
    console.log(message, safeLog(data, options))
  } else {
    console.log(message)
  }
}

/**
 * Create safe response for API endpoints (removes base64 images)
 */
export function safeApiResponse(data: any): any {
  return safeLog(data, { truncateImages: true, showImageInfo: false, maxStringLength: 100 })
}

/**
 * Check if a string contains base64 image data
 */
export function containsBase64Image(str: string): boolean {
  return typeof str === 'string' && str.includes('data:image/')
}

/**
 * Get safe string representation for logging
 */
export function getSafeString(str: string, maxLength: number = 100): string {
  if (!str || typeof str !== 'string') {
    return str
  }
  
  if (containsBase64Image(str)) {
    return `[BASE64_IMAGE:${str.length}chars]`
  }
  
  if (str.length > maxLength) {
    return `[STRING:${str.length}chars]${str.substring(0, maxLength)}...`
  }
  
  return str
}

/**
 * Performance-optimized check for base64 in object
 */
export function hasBase64Content(obj: any): boolean {
  if (!obj) return false
  
  if (typeof obj === 'string') {
    return containsBase64Image(obj)
  }
  
  if (Array.isArray(obj)) {
    return obj.some(item => hasBase64Content(item))
  }
  
  if (typeof obj === 'object') {
    return Object.values(obj).some(value => hasBase64Content(value))
  }
  
  return false
}