import React from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './store/authStore'
import { ThemeProvider } from './components/layout/ThemeProvider'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import BoardListPage from './pages/BoardListPage'
import BoardDetailPage from './pages/BoardDetailPage'
import { RefreshCw } from 'lucide-react'

// Protected Route wrapper component
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-theme text-theme space-y-4 font-heading">
        <RefreshCw className="w-9 h-9 text-accent animate-spin" />
        <p className="text-sm font-bold tracking-wide">กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...</p>
      </div>
    )
  }

  if (!token) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

// Public-only Route wrapper (redirects to boards if logged in)
const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-theme text-theme space-y-4 font-heading">
        <RefreshCw className="w-9 h-9 text-accent animate-spin" />
        <p className="text-sm font-bold tracking-wide">กำลังโหลด...</p>
      </div>
    )
  }

  if (token) {
    return <Navigate to="/boards" replace />
  }

  return <>{children}</>
}

export const App: React.FC = () => {
  return (
    <HashRouter>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            {/* Auth Routes */}
            <Route
              path="/login"
              element={
                <PublicRoute>
                  <LoginPage />
                </PublicRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicRoute>
                  <RegisterPage />
                </PublicRoute>
              }
            />

            {/* Protected Workspace Routes */}
            <Route
              path="/boards"
              element={
                <ProtectedRoute>
                  <BoardListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/boards/:boardId"
              element={
                <ProtectedRoute>
                  <BoardDetailPage />
                </ProtectedRoute>
              }
            />

            {/* Fallback redirects */}
            <Route path="*" element={<Navigate to="/boards" replace />} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </HashRouter>
  )
}

export default App
