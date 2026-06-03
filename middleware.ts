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
    '/take-test', 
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

  // Routes chỉ dành cho giáo viên
  const teacherOnlyRoutes = ['/new-test', '/test-management', '/question-set', '/create-test']
  const isTeacherOnlyRoute = teacherOnlyRoutes.some(route => 
    request.nextUrl.pathname.startsWith(route)
  )

  // Routes chỉ dành cho học sinh
  const studentOnlyRoutes = ['/take-test', '/test-history', '/exam-schedule']
  const isStudentOnlyRoute = studentOnlyRoutes.some(route => 
    request.nextUrl.pathname.startsWith(route)
  )

  if (isProtectedRoute) {
    // Kiểm tra cookie hoặc header authentication
    const authCookie = request.cookies.get('auth_user')
    
    // Nếu không có authentication, redirect về login
    if (!authCookie) {
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('from', request.nextUrl.pathname)
      return NextResponse.redirect(loginUrl)
    }

    // Kiểm tra role-based access
    try {
      const cookieValue = decodeURIComponent(authCookie.value)
      const user = JSON.parse(cookieValue)
      
      // Quản lý quyền truy cập nghiêm ngặt cho Admin
      if (user.role === 'admin') {
        // Admin chỉ được truy cập /admin và /profile
        const isAdminAllowed = request.nextUrl.pathname.startsWith('/admin') || request.nextUrl.pathname.startsWith('/profile');
        if (!isAdminAllowed) {
          return NextResponse.redirect(new URL('/admin', request.url))
        }
      } 
      // Quản lý quyền cho Giáo viên
      else if (user.role === 'teacher') {
        // Giáo viên không được vào trang Admin
        if (isAdminOnlyRoute) {
          return NextResponse.redirect(new URL('/dashboard', request.url))
        }
        
        // Giáo viên không được vào trang Học sinh, ngoại trừ xem thử bài kiểm tra (teacherOverride=true)
        if (isStudentOnlyRoute) {
          const isPreview = request.nextUrl.searchParams.get('teacherOverride') === 'true'
          if (!isPreview) {
            return NextResponse.redirect(new URL('/dashboard', request.url))
          }
        }
      } 
      // Quản lý quyền cho Học sinh
      else if (user.role === 'student') {
        // Học sinh không được vào trang Admin hoặc Giáo viên
        if (isAdminOnlyRoute || isTeacherOnlyRoute) {
          return NextResponse.redirect(new URL('/dashboard', request.url))
        }
      }
    } catch (error) {
      // Nếu không thể parse user data, redirect về login
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('from', request.nextUrl.pathname)
      return NextResponse.redirect(loginUrl)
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
    '/take-test/:path*',
    '/test-history/:path*',
    '/admin/:path*',
    '/online-classroom/:path*',
    '/exam-schedule/:path*'
  ]
}
