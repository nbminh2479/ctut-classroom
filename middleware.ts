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
    '/admin'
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
  const studentOnlyRoutes = ['/take-test', '/test-history']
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
      
      // Nếu là route chỉ dành cho admin mà user không phải admin
      if (isAdminOnlyRoute && user.role !== 'admin') {
        return NextResponse.redirect(new URL('/dashboard', request.url))
      }
      
      // Nếu là route chỉ dành cho giáo viên mà user là học sinh
      if (isTeacherOnlyRoute && user.role === 'student') {
        return NextResponse.redirect(new URL('/dashboard', request.url))
      }
      
      // Nếu là route chỉ dành cho học sinh mà user là giáo viên hoặc admin
      if (isStudentOnlyRoute && (user.role === 'teacher' || user.role === 'admin')) {
        return NextResponse.redirect(new URL('/dashboard', request.url))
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
    '/admin/:path*'
  ]
}
