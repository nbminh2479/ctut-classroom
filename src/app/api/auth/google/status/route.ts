import { NextRequest, NextResponse } from 'next/server'
import { getUserTokens } from '@/lib/tokenStorage'

export async function GET(request: NextRequest) {
  try {
    // Get actual user ID from Google auth cookie
    const userId = request.cookies.get('google_user_id')?.value;
    
    if (!userId) {
      return NextResponse.json({
        hasTokens: false,
        hasAccessToken: false,
        hasRefreshToken: false,
        message: 'No user authenticated'
      })
    }
    
    const tokens = getUserTokens(userId)
    
    return NextResponse.json({
      hasTokens: !!tokens,
      hasAccessToken: !!(tokens?.access_token),
      hasRefreshToken: !!(tokens?.refresh_token),
      userId: userId,
      message: tokens ? 'Tokens available' : 'No tokens found'
    })
  } catch (error) {
    return NextResponse.json(
      { error: 'Error checking tokens' },
      { status: 500 }
    )
  }
}