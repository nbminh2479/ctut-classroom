import { NextRequest, NextResponse } from 'next/server';
import { getTokensFromCode } from '@/lib/googleOAuth';
import { setUserTokens } from '@/lib/tokenStorage';
import { saveTokensToFile } from '@/lib/fileTokenStorage';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const error = searchParams.get('error');

    console.log('OAuth callback received:', { code: code?.substring(0, 20) + '...', error });

    if (error) {
      console.log('OAuth error from Google:', error);
      return NextResponse.json(
        { error: 'Authorization denied' },
        { status: 400 }
      );
    }

    if (!code) {
      console.log('No authorization code received');
      return NextResponse.json(
        { error: 'Authorization code not found' },
        { status: 400 }
      );
    }

    console.log('Exchanging code for tokens...');
    // Exchange code for tokens
    const tokens = await getTokensFromCode(code);
    console.log('Tokens received:', { 
      access_token: tokens.access_token ? 'present' : 'missing',
      refresh_token: tokens.refresh_token ? 'present' : 'missing' 
    });
    
    // Get user info from Google to use as unique userId
    const oauth2Client = new (await import('googleapis')).google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      'http://localhost:3000/api/auth/google/callback'
    );
    oauth2Client.setCredentials(tokens);
    
    const oauth2 = (await import('googleapis')).google.oauth2({ version: 'v2', auth: oauth2Client });
    const userInfo = await oauth2.userinfo.get();
    
    const userId = userInfo.data.id!; // Google user ID as unique identifier
    const userEmail = userInfo.data.email;
    
    console.log('User info:', { userId, email: userEmail });
    
    // Store tokens for this specific user
    setUserTokens(userId, tokens);
    saveTokensToFile(userId, tokens); // Also save to file for persistence

    // Create success page that auto-closes popup and refreshes parent
    const successPageHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Kết nối thành công</title>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin: 0; padding: 0; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); min-height: 100vh; display: flex; align-items: center; justify-content: center;">
          <div style="text-align: center; padding: 40px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background: white; border-radius: 16px; box-shadow: 0 20px 40px rgba(0,0,0,0.1); max-width: 400px; margin: 20px;">
            <div style="font-size: 48px; margin-bottom: 16px;">✅</div>
            <h2 style="color: #22c55e; margin: 0 0 16px 0; font-size: 24px; font-weight: 600;">Kết nối thành công!</h2>
            <p style="color: #64748b; margin: 0 0 24px 0; font-size: 16px; line-height: 1.5;">
              Google Drive đã được kết nối với tài khoản của bạn.<br>
              Đang quay về trang chính...
            </p>
            <div style="margin: 20px 0;">
              <div style="display: inline-block; width: 24px; height: 24px; border: 3px solid #22c55e; border-top: 3px solid transparent; border-radius: 50%; animation: spin 1s linear infinite;"></div>
            </div>
            <p style="color: #94a3b8; font-size: 14px; margin: 0;">Cửa sổ này sẽ tự động đóng trong 2 giây</p>
          </div>
          
          <style>
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
          
          <script>
            let countdown = 2;
            const timer = setInterval(() => {
              countdown--;
              if (countdown <= 0) {
                clearInterval(timer);
                
                try {
                  if (window.opener && !window.opener.closed) {
                    // Notify parent window about successful auth
                    window.opener.postMessage({ type: 'GOOGLE_AUTH_SUCCESS' }, '*');
                    
                    // Small delay then close
                    setTimeout(() => {
                      window.close();
                    }, 500);
                  } else {
                    // If not popup or parent is closed, redirect to dashboard
                    window.location.href = '/dashboard';
                  }
                } catch (error) {
                  console.error('Error closing popup:', error);
                  // Fallback: redirect to dashboard
                  window.location.href = '/dashboard';
                }
              }
            }, 1000);
          </script>
        </body>
      </html>
    `;

    const response = new Response(successPageHtml, {
      headers: {
        'Content-Type': 'text/html'
      }
    });

    // Set cookies
    response.headers.set('Set-Cookie', `google_user_id=${userId}; Path=/; HttpOnly; Max-Age=${30 * 24 * 60 * 60}; ${process.env.NODE_ENV === 'production' ? 'Secure' : ''}`);
    
    if (tokens.access_token) {
      response.headers.append('Set-Cookie', `google_access_token=${tokens.access_token}; Path=/; HttpOnly; Max-Age=3600; ${process.env.NODE_ENV === 'production' ? 'Secure' : ''}`);
    }
    
    if (tokens.refresh_token) {
      response.headers.append('Set-Cookie', `google_refresh_token=${tokens.refresh_token}; Path=/; HttpOnly; Max-Age=${30 * 24 * 60 * 60}; ${process.env.NODE_ENV === 'production' ? 'Secure' : ''}`);
    }

    return response;
  } catch (error: any) {
    console.error('OAuth callback error:', error);
    console.error('Error details:', error.message);
    return NextResponse.json(
      { error: 'Authentication failed', details: error.message },
      { status: 500 }
    );
  }
}