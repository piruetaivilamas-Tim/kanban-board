import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../services/api'
import { User, AuthResponse } from '../types'

interface AuthContextType {
  user: User | null
  token: string | null
  loading: boolean
  error: string | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name: string) => Promise<void>
  logout: () => void
  clearError: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(localStorage.getItem('access_token'))
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const clearError = useCallback(() => setError(null), [])

  const fetchMe = useCallback(async (authToken: string) => {
    try {
      setLoading(true)
      const res = await api.get<User>('/auth/me', {
        headers: { Authorization: `Bearer ${authToken}` }
      })
      setUser(res.data)
      setError(null)
    } catch (err: any) {
      console.error('Failed to fetch /auth/me:', err)
      setUser(null)
      setToken(null)
      localStorage.removeItem('access_token')
    } finally {
      setLoading(false)
    }
  }, [])

  const refreshUser = useCallback(async () => {
    if (token) {
      await fetchMe(token)
    }
  }, [token, fetchMe])

  useEffect(() => {
    if (token) {
      fetchMe(token)
    } else {
      setLoading(false)
    }
  }, [token, fetchMe])

  const login = async (email: string, password: string) => {
    try {
      setLoading(true)
      setError(null)
      const res = await api.post<AuthResponse>('/auth/login', { email, password })
      const newToken = res.data.access_token
      localStorage.setItem('access_token', newToken)
      setToken(newToken)
      await fetchMe(newToken)
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
      setError(msg)
      throw new Error(msg)
    } finally {
      setLoading(false)
    }
  }

  const register = async (email: string, password: string, name: string) => {
    try {
      setLoading(true)
      setError(null)
      await api.post('/auth/register', { email, password, name })
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'สมัครสมาชิกไม่สำเร็จ อีเมลอาจมีผู้ใช้งานแล้ว'
      setError(msg)
      throw new Error(msg)
    } finally {
      setLoading(false)
    }
  }

  const logout = useCallback(() => {
    localStorage.removeItem('access_token')
    setToken(null)
    setUser(null)
    setError(null)
  }, [])

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      error,
      login,
      register,
      logout,
      clearError,
      refreshUser
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
