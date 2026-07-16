import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  // Kiểm tra routes cần authentication
  const protectedRoutes = [
    '/dashboard',
    '/new-test',
    '/new-review',
    '/profile',
    '/test-management',
    '/question-set',
    '/test-history',
    '/create-test',
    '/admin',
    '/online-classroom',
    '/exam-schedule'
  ]

  const isProtectedRoute = protectedRoutes.some(route =>
    request.nextUrl.pathname.startsWith(route)
  )

  // Routes chỉ dành cho admin
  const adminOnlyRoutes = ['/admin']
  const isAdminOnlyRoute = adminOnlyRoutes.some(route =>
    request.nextUrl.pathname.startsWith(route)
  )

  // Routes chỉ dành cho giảng viên
  const teacherOnlyRoutes = ['/new-test', '/test-management', '/question-set', '/create-test']
  const isTeacherOnlyRoute = teacherOnlyRoutes.some(route =>
    request.nextUrl.pathname.startsWith(route)
  )

  // Routes chỉ dành cho sinh viên
  const studentOnlyRoutes = ['/test-history', '/exam-schedule']
  const isStudentOnlyRoute = studentOnlyRoutes.some(route =>
    request.nextUrl.pathname.startsWith(route)
  )

  if (isProtectedRoute) {
    // Kiểm tra cookie hoặc header authentication
    const authCookie = request.cookies.get('auth_session')

    // Nếu không có authentication, redirect về login
    if (!authCookie) {
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('from', request.nextUrl.pathname)
      return NextResponse.redirect(loginUrl)
    }

    // Kiểm tra role-based access
    try {
      const sessionPayload = authCookie.value.split('.')[0]
      const base64 = sessionPayload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(sessionPayload.length / 4) * 4, '=')
      const user = JSON.parse(atob(base64))

      if (user.exp && user.exp < Math.floor(Date.now() / 1000)) {
        throw new Error('Session expired')
      }

      // Quản lý quyền truy cập nghiêm ngặt cho Admin
      if (user.role === 'admin') {
        // Admin chỉ được truy cập /admin và /profile
        const isAdminAllowed = request.nextUrl.pathname.startsWith('/admin') || request.nextUrl.pathname.startsWith('/profile');
        if (!isAdminAllowed) {
          return NextResponse.redirect(new URL('/admin', request.url))
        }
      }
      // Quản lý quyền cho Giảng viên
      else if (user.role === 'teacher') {
        // Giảng viên không được vào trang Admin
        if (isAdminOnlyRoute) {
          return NextResponse.redirect(new URL('/dashboard', request.url))
        }

        // Giảng viên không được vào trang Sinh viên, ngoại trừ xem thử bài kiểm tra (teacherOverride=true)
        if (isStudentOnlyRoute) {
          const isPreview = request.nextUrl.searchParams.get('teacherOverride') === 'true'
          if (!isPreview) {
            return NextResponse.redirect(new URL('/dashboard', request.url))
          }
        }
      }
      // Quản lý quyền cho Sinh viên
      else if (user.role === 'student') {
        // Sinh viên không được vào trang Admin hoặc Giảng viên
        if (isAdminOnlyRoute || isTeacherOnlyRoute) {
          return NextResponse.redirect(new URL('/dashboard', request.url))
        }
      }
    } catch (error: any) {
      // Nếu không thể parse user data, hoặc session expired, redirect về login
      const loginUrl = new URL('/login', request.url)
      if (error?.message === 'Session expired') {
        loginUrl.searchParams.set('reason', 'session_expired')
      }
      loginUrl.searchParams.set('from', request.nextUrl.pathname)
      
      const response = NextResponse.redirect(loginUrl)
      if (error?.message === 'Session expired') {
        response.cookies.delete('auth_session')
      }
      return response
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/new-test/:path*',
    '/new-review/:path*',
    '/profile/:path*',
    '/test-management/:path*',
    '/question-set/:path*',
    '/create-test/:path*',
    '/test-history/:path*',
    '/admin/:path*',
    '/online-classroom/:path*',
    '/exam-schedule/:path*'
  ]
}
