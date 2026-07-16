'use client'

import React, { createContext, useContext, useState, useEffect } from 'react'
import type { AuthUser } from '../types'
import { getOrCreateDeviceId, clearDeviceId } from '@/lib/deviceIdGenerator'

interface AuthContextType {
  user: AuthUser | null

  login: (emailOrUsername: string, password: string) => Promise<{
    success: boolean;
    error?: string;
    code?: string; // Thêm code để phân biệt loại lỗi
    redirectTo?: string; // URL redirect nếu có bài làm dở
  }>



  register: (userData: {
    username: string
    email: string
    password: string
    fullName: string
    role: 'teacher' | 'student'
    verificationCode?: string
  }) => Promise<{ success: boolean; error?: string }>
  updateProfile: (userData: {
    fullName: string
    email: string
    username: string
  }) => Promise<{ success: boolean; error?: string }>

  updateProfileWithVerification: (userData: {
    fullName?: string
    email?: string
    verificationCode: string
  }) => Promise<{ success: boolean; error?: string }>

  sendProfileVerification: (userData: {
    fullName?: string
    email?: string
  }) => Promise<{ success: boolean; error?: string }>

  changePasswordWithVerification: (passwordData: {
    currentPassword: string
    newPassword: string
    verificationCode: string
  }) => Promise<{ success: boolean; error?: string }>

  sendPasswordVerification: (currentPassword: string) => Promise<{ success: boolean; error?: string }>
  logout: (redirectUrl?: string) => void
  loading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  // Helper: Tạo device session sau khi login thành công
  const createDeviceSession = async (userId: string, userFullName?: string): Promise<{ pausedTest?: { testId: string; sessionId: string } } | null> => {
    try {
      const deviceId = getOrCreateDeviceId()

      const response = await fetch('/api/auth/device-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, deviceId })
      })

      if (response.ok) {
        const result = await response.json()
        console.log(' Device session created:', result)

        // Nếu có bài làm dở từ thiết bị khác, lưu vào localStorage để take-test page tự khôi phục
        if (result.pausedTest?.testId && result.pausedTest?.sessionId) {
          console.log('🔄 Found paused test from another device:', result.pausedTest)
          localStorage.setItem('testSessionId', result.pausedTest.sessionId)
          localStorage.setItem('studentId', userId)
          localStorage.setItem('studentName', userFullName || '')
        }

        return result
      } else {
        console.error('❌ Failed to create device session')
        return null
      }
    } catch (error) {
      console.error('Error creating device session:', error)
      return null
    }
  }

  // Helper: Xóa device session khi logout
  const deleteDeviceSession = async (userId: string) => {
    try {
      const deviceId = localStorage.getItem('device_id_v1')
      if (!deviceId) return

      const response = await fetch(
        `/api/auth/device-sessions?userId=${userId}&deviceId=${encodeURIComponent(deviceId)}`,
        { method: 'DELETE' }
      )

      if (response.ok) {
        console.log(' Device session deleted')
      }
    } catch (error) {
      console.error('Error deleting device session:', error)
    }
  }

  useEffect(() => {
    const restoreSession = async () => {
      try {
        // Kiểm tra xem URL hiện tại có chứa reason=session_expired hoặc force_logout không
        // Nếu có, xóa sạch localStorage/cookie cũ ngay lập tức để tránh vòng lặp redirect
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search)
          const reason = params.get('reason')
          if (reason === 'session_expired' || reason === 'force_logout') {
            localStorage.removeItem('auth_user')
            document.cookie = 'auth_user=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
            setUser(null)
            setLoading(false)
            return
          }
        }

        // Luôn verify với server trước — đây là nguồn sự thật duy nhất
        const response = await fetch('/api/auth/me', {
          credentials: 'include'
        })

        if (response.ok) {
          const result = await response.json()
          if (result.user) {
            setUser(result.user)
            // Đồng bộ lại localStorage cho các lần render tiếp theo
            localStorage.setItem('auth_user', JSON.stringify(result.user))
            setLoading(false)
            return
          }
        }

        // Server nói không hợp lệ → xóa sạch dữ liệu cũ
        localStorage.removeItem('auth_user')
        document.cookie = 'auth_user=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
        setUser(null)
      } catch (error) {
        console.error('Error restoring session:', error)
        // Nếu fetch thất bại (mất mạng), fallback đọc localStorage tạm thời
        const savedUser = localStorage.getItem('auth_user')
        if (savedUser) {
          try {
            const user = JSON.parse(savedUser)
            if (user._id && !user.id) {
              user.id = user._id.toString()
            }
            setUser(user)
          } catch {
            localStorage.removeItem('auth_user')
          }
        }
      } finally {
        setLoading(false)
      }
    }

    restoreSession()
  }, [])


  const login = async (emailOrUsername: string, password: string): Promise<{
    success: boolean;
    error?: string;
    code?: string;
    redirectTo?: string;
  }> => {



    try {
      setLoading(true)

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ emailOrUsername, password }),
      })

      if (response.ok) {
        const userData = await response.json()

        // Đảm bảo user có id (từ _id nếu cần)
        const user = userData.user
        if (user._id && !user.id) {
          user.id = user._id.toString()
        }

        // Lưu auth data vào localStorage và cookie TRƯỚC
        
        document.cookie = `auth_user=${encodeURIComponent(JSON.stringify(user))}; path=/; max-age=86400; SameSite=Lax`

        // 🔧 FIX: Gọi createDeviceSession TRƯỚC setUser() để tránh race condition
        // setUser() trigger re-render → useEffect redirect về /dashboard
        // Nếu gọi createDeviceSession sau setUser, nó chưa kịp hoàn tất
        let redirectTo: string | undefined
        const deviceResult = await createDeviceSession(user.id, user.fullName)
        if (deviceResult?.pausedTest?.testId) {
          console.log('🚀 Found paused test:', deviceResult.pausedTest.testId)
          redirectTo = `/take-test/${deviceResult.pausedTest.testId}`
        }

        // GIỜ mới setUser → trigger re-render
        setUser(user)

        return { success: true, redirectTo }
      } else {
        const errorData = await response.json()

        return {
          success: false,
          error: errorData.message || 'Đăng nhập thất bại',
          code: errorData.code // Trả về code từ API
        }



      }
    } catch {
      // For now, simulate login with dummy data
      if ((emailOrUsername === 'teacher@test.com' || emailOrUsername === 'teacher_demo') && password === '123456') {
        const dummyUser: AuthUser = {
          id: '1',
          username: 'teacher_demo',
          email: 'teacher@test.com',
          role: 'teacher',
          fullName: 'Giảng viên Demo',
          avatar: undefined
        }
        localStorage.setItem('auth_user', JSON.stringify(dummyUser))
        document.cookie = `auth_user=${encodeURIComponent(JSON.stringify(dummyUser))}; path=/; max-age=86400; SameSite=Lax`
        let redirectTo1: string | undefined
        const deviceResult1 = await createDeviceSession(dummyUser.id, dummyUser.fullName)
        if (deviceResult1?.pausedTest?.testId) {
          redirectTo1 = `/take-test/${deviceResult1.pausedTest.testId}`
        }
        setUser(dummyUser)
        return { success: true, redirectTo: redirectTo1 }
      } else if ((emailOrUsername === 'student@test.com' || emailOrUsername === 'student_demo') && password === '123456') {
        const dummyUser: AuthUser = {
          id: '2',
          username: 'student_demo',
          email: 'student@test.com',
          role: 'student',
          fullName: 'Sinh viên Demo',
          avatar: undefined
        }
        localStorage.setItem('auth_user', JSON.stringify(dummyUser))
        document.cookie = `auth_user=${encodeURIComponent(JSON.stringify(dummyUser))}; path=/; max-age=86400; SameSite=Lax`
        let redirectTo2: string | undefined
        const deviceResult2 = await createDeviceSession(dummyUser.id, dummyUser.fullName)
        if (deviceResult2?.pausedTest?.testId) {
          redirectTo2 = `/take-test/${deviceResult2.pausedTest.testId}`
        }
        setUser(dummyUser)
        return { success: true, redirectTo: redirectTo2 }

      } else if ((emailOrUsername === 'admin@ctut.edu.vn' || emailOrUsername === 'admin') && password === '123456') {
        const dummyUser: AuthUser = {
          id: '3',
          username: 'admin',
          email: 'admin@ctut.edu.vn',
          role: 'admin',
          fullName: 'Administrator',
          avatar: undefined
        }
        localStorage.setItem('auth_user', JSON.stringify(dummyUser))
        document.cookie = `auth_user=${encodeURIComponent(JSON.stringify(dummyUser))}; path=/; max-age=86400; SameSite=Lax`
        let redirectTo3: string | undefined
        const deviceResult3 = await createDeviceSession(dummyUser.id, dummyUser.fullName)
        if (deviceResult3?.pausedTest?.testId) {
          redirectTo3 = `/take-test/${deviceResult3.pausedTest.testId}`
        }
        setUser(dummyUser)
        return { success: true, redirectTo: redirectTo3 }

      }
      return { success: false, error: 'Email/Username hoặc mật khẩu không đúng' }
    } finally {
      setLoading(false)
    }
  }

  const register = async (userData: {
    username: string
    email: string
    password: string
    fullName: string
    role: 'teacher' | 'student'
    verificationCode?: string
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      setLoading(true)

      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      })

      if (response.ok) {
        await response.json()
        return { success: true }
      } else {
        const errorData = await response.json()
        return { success: false, error: errorData.message || 'Đăng ký thất bại' }
      }
    } catch (error) {
      console.error('Register error:', error)
      return { success: false, error: 'Lỗi kết nối. Vui lòng thử lại.' }
    } finally {
      setLoading(false)
    }
  }

  const updateProfile = async (userData: {
    fullName: string
    email: string
    username: string
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      setLoading(true)

      if (!user) {
        return { success: false, error: 'Không tìm thấy thông tin user' }
      }

      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          ...userData
        }),
      })

      if (response.ok) {
        await response.json()
        // Cập nhật user context với thông tin mới
        const updatedUser = {
          ...user,
          fullName: userData.fullName,
          email: userData.email,
          username: userData.username
        }
        setUser(updatedUser)
        
        return { success: true }
      } else {
        const errorData = await response.json()
        return { success: false, error: errorData.message || 'Cập nhật thất bại' }
      }
    } catch {
      return { success: false, error: 'Lỗi kết nối mạng' }
    } finally {
      setLoading(false)
    }
  }

  const sendProfileVerification = async (userData: {
    fullName?: string
    email?: string
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      if (!user) {
        return { success: false, error: 'Không tìm thấy thông tin user' }
      }

      const response = await fetch('/api/user/profile/update-with-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          currentEmail: user.email,
          action: 'send_verification',
          ...userData
        }),
      })

      if (response.ok) {
        return { success: true }
      } else {
        const errorData = await response.json()
        return { success: false, error: errorData.message || 'Gửi mã xác nhận thất bại' }
      }
    } catch {
      return { success: false, error: 'Lỗi kết nối mạng' }
    }
  }

  const updateProfileWithVerification = async (userData: {
    fullName?: string
    email?: string
    verificationCode: string
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      setLoading(true)

      if (!user) {
        return { success: false, error: 'Không tìm thấy thông tin user' }
      }

      const response = await fetch('/api/user/profile/update-with-verification', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          currentEmail: user.email,
          ...userData
        }),
      })

      if (response.ok) {
        const result = await response.json()
        // Cập nhật user context với thông tin mới
        const updatedUser = {
          ...user,
          fullName: userData.fullName || user.fullName,
          email: userData.email || user.email
        }
        setUser(updatedUser)
        
        return { success: true }
      } else {
        const errorData = await response.json()
        return { success: false, error: errorData.message || 'Cập nhật thất bại' }
      }
    } catch {
      return { success: false, error: 'Lỗi kết nối mạng' }
    } finally {
      setLoading(false)
    }
  }

  const sendPasswordVerification = async (currentPassword: string): Promise<{ success: boolean; error?: string }> => {
    try {
      if (!user) {
        return { success: false, error: 'Không tìm thấy thông tin user' }
      }

      const response = await fetch('/api/user/change-password/with-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          email: user.email,
          action: 'send_verification',
          currentPassword: currentPassword
        }),
      })

      if (response.ok) {
        return { success: true }
      } else {
        const errorData = await response.json()
        return { success: false, error: errorData.message || 'Gửi mã xác nhận thất bại' }
      }
    } catch {
      return { success: false, error: 'Lỗi kết nối mạng' }
    }
  }

  const changePasswordWithVerification = async (passwordData: {
    currentPassword: string
    newPassword: string
    verificationCode: string
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      setLoading(true)

      if (!user) {
        return { success: false, error: 'Không tìm thấy thông tin user' }
      }

      const response = await fetch('/api/user/change-password/with-verification', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          email: user.email,
          ...passwordData
        }),
      })

      if (response.ok) {
        return { success: true }
      } else {
        const errorData = await response.json()
        return { success: false, error: errorData.message || 'Đổi mật khẩu thất bại' }
      }
    } catch {
      return { success: false, error: 'Lỗi kết nối mạng' }
    } finally {
      setLoading(false)
    }
  }

  const logout = async (redirectUrl?: string) => {
    // 🆕 Xóa device session nếu user tồn tại
    if (user) {
      deleteDeviceSession(user.id)
    }

    // Clear auth state
    setUser(null)
    
    // KHÔNG xóa device_id_v1 — giữ nguyên để nhận diện lại thiết bị này sau đăng nhập

    try {
      // Đợi clear cookie trên server xong mới redirect
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch (error) {
      console.error('Logout error', error)
    }

    // Chuyển hướng sau khi đăng xuất
    ; (window as Window & { __skipBeforeUnload?: boolean }).__skipBeforeUnload = true
    window.location.href = redirectUrl || '/'
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        updateProfile,
        updateProfileWithVerification,
        sendProfileVerification,
        changePasswordWithVerification,
        sendPasswordVerification,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
