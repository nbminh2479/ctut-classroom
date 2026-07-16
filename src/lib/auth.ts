// Auth helper functions
import { createHmac, timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import type { AuthUser } from '@/app/types'

const SESSION_COOKIE_NAME = 'auth_session'
const LEGACY_COOKIE_NAME = 'auth_user'
const SESSION_MAX_AGE_SECONDS = 24 * 60 * 60

type SessionPayload = AuthUser & {
  exp: number
}

function base64UrlEncode(value: string) {
  return Buffer.from(value, 'utf8').toString('base64url')
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, 'base64url').toString('utf8')
}

function getSessionSecret() {
  const secret = process.env.AUTH_SESSION_SECRET || process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET

  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SESSION_SECRET is required in production')
  }

  return secret || 'dev-only-auth-session-secret-change-me'
}

function sign(value: string) {
  return createHmac('sha256', getSessionSecret()).update(value).digest('base64url')
}

export function createAuthSessionValue(user: AuthUser) {
  const payload: SessionPayload = {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    avatar: user.avatar,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS
  }
  const encodedPayload = base64UrlEncode(JSON.stringify(payload))
  return `${encodedPayload}.${sign(encodedPayload)}`
}

export function verifyAuthSessionValue(value?: string): AuthUser | null {
  if (!value || !value.includes('.')) {
    return null
  }

  const [encodedPayload, signature] = value.split('.')
  if (!encodedPayload || !signature) {
    return null
  }

  const expectedSignature = sign(encodedPayload)
  const provided = Buffer.from(signature)
  const expected = Buffer.from(expectedSignature)
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return null
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null
    }

    return {
      id: payload.id,
      username: payload.username,
      email: payload.email,
      fullName: payload.fullName,
      role: payload.role,
      avatar: payload.avatar
    }
  } catch (error) {
    console.error('Error parsing auth session:', error)
    return null
  }
}

export function setAuthSessionCookie(response: NextResponse, user: AuthUser) {
  response.cookies.set(SESSION_COOKIE_NAME, createAuthSessionValue(user), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS
  })

  response.cookies.delete(LEGACY_COOKIE_NAME)
}

export function clearAuthSessionCookie(response: NextResponse) {
  response.cookies.delete(SESSION_COOKIE_NAME)
  response.cookies.delete(LEGACY_COOKIE_NAME)
}

export function getUserFromCookie(request: NextRequest): AuthUser | null {
  return verifyAuthSessionValue(request.cookies.get(SESSION_COOKIE_NAME)?.value)
}

export function validateAuthenticatedAccess(request: NextRequest): {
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

  return {
    valid: true,
    user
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
