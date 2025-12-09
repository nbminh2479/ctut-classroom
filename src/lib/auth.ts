// Auth helper functions
import { NextRequest } from 'next/server'
import type { AuthUser } from '@/app/types'

export function getUserFromCookie(request: NextRequest): AuthUser | null {
  const authCookie = request.cookies.get('auth_user')
  
  if (!authCookie) {
    return null
  }

  try {
    const cookieValue = decodeURIComponent(authCookie.value)
    const user = JSON.parse(cookieValue)
    return user
  } catch (error) {
    console.error('Error parsing auth cookie:', error)
    return null
  }
}

export function validateTeacherAccess(request: NextRequest): { 
  valid: boolean
  user?: AuthUser
  error?: string
  status?: number
} {
  const user = getUserFromCookie(request)
  
  if (!user) {
    return {
      valid: false,
      error: 'Unauthorized - No authentication',
      status: 401
    }
  }

  if (user.role !== 'teacher') {
    return {
      valid: false,
      error: 'Forbidden - Teacher access only',
      status: 403
    }
  }

  return {
    valid: true,
    user
  }
}

export function validateAdminAccess(request: NextRequest): {
  valid: boolean
  user?: AuthUser
  error?: string
  status?: number
} {
  const user = getUserFromCookie(request)
  
  if (!user) {
    return {
      valid: false,
      error: 'Unauthorized - No authentication',
      status: 401
    }
  }

  if (user.role !== 'admin') {
    return {
      valid: false,
      error: 'Forbidden - Admin access only',
      status: 403
    }
  }

  return {
    valid: true,
    user
  }
}
