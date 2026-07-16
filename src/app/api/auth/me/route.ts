import { NextRequest, NextResponse } from 'next/server'
import { validateAuthenticatedAccess } from '@/lib/auth'

export async function GET(request: NextRequest) {
  const authResult = validateAuthenticatedAccess(request)

  if (!authResult.valid || !authResult.user) {
    return NextResponse.json(
      { authenticated: false },
      { status: authResult.status || 401 }
    )
  }

  return NextResponse.json({
    authenticated: true,
    user: authResult.user
  })
}
