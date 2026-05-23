// src/layout/Topbar
import React, { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../store/authStore'
import { useTheme } from './ThemeProvider'
import { Bell, Sun, Moon, LogOut, Trello, Table, LineChart, UserPlus, ChevronDown, CheckCheck } from 'lucide-react'
import api from '../../services/api'
import { Notification } from '../../types'

interface TopbarProps {
  boardId?: string
  boardName?: string
  activeTab?: 'kanban' | 'table' | 'dashboard'
  setActiveTab?: (tab: 'kanban' | 'table' | 'dashboard') => void
  onInviteClick?: () => void
  onBoardTitleClick?: () => void
}

const avatarBg = (name: string) => {
  const colors = ['#DBEAFE', '#BAE6FD', '#CCFBF1', '#E2E8F0', '#D1FAE5', '#FEF3C7']
  let h = 0
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h)
  return colors[Math.abs(h) % colors.length]
}

export const Topbar: React.FC<TopbarProps> = ({
  boardId,
  boardName,
  activeTab,
  setActiveTab,
  onInviteClick,
  onBoardTitleClick,
}) => {
  const { user, logout } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [showNotifDropdown, setShowNotifDropdown] = useState(false)
  const [showProfileDropdown, setShowProfileDropdown] = useState(false)

  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      const res = await api.get<Notification[]>('/notifications')
      setNotifications(res.data)
    } catch (err) {
      console.error('Failed to fetch notifications:', err)
    }
  }

  useEffect(() => {
    fetchNotifications()
    // Poll notifications every 30 seconds
    const interval = setInterval(fetchNotifications, 30000)
    return () => clearInterval(interval)
  }, [])

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifDropdown(false)
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const handleMarkAsRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`)
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, is_read: true } : n))
      )
    } catch (err) {
      console.error('Failed to mark notification as read:', err)
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all')
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    } catch (err) {
      console.error('Failed to mark all notifications read:', err)
    }
  }

  const unreadCount = notifications.filter(n => !n.is_read).length

  return (
    <header className="sticky top-0 z-40 w-full border-b border-blue-100/50 bg-white/80 backdrop-blur-xl transition-colors duration-300 dark:border-white/5 dark:bg-slate-950/80">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center justify-between gap-3">
          {/* Left Section: Logo & Board Name */}
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <a href="/boards" className="group flex items-center space-x-2 text-accent transition-transform duration-200 hover:scale-105">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 font-bold text-accent shadow-sm">
                <Trello className="h-5 w-5 text-accent transition-transform duration-300 group-hover:rotate-6" />
              </div>
              <span className="hidden text-lg font-extrabold tracking-wider font-heading text-gray-900 dark:text-white sm:inline">
                KanbanBoard
              </span>
            </a>

            {boardName && (
              <div className="min-w-0 border-l border-blue-100/60 pl-3 dark:border-white/5 sm:pl-5">
                <button
                  onClick={onBoardTitleClick}
                  className="flex max-w-[48vw] items-center space-x-1.5 rounded-xl border border-transparent px-2.5 py-1.5 font-heading font-bold text-gray-800 transition-all duration-200 hover:border-blue-200/60 hover:bg-blue-50/50 dark:text-white dark:hover:bg-white/10 sm:max-w-sm"
                >
                  <span className="truncate">{boardName}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />
                </button>
              </div>
            )}
          </div>

          {/* Right Section: Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {boardId && onInviteClick && (
              <button
                onClick={onInviteClick}
                className="flex items-center space-x-1.5 rounded-xl bg-gradient-to-r from-[#123B7A] to-blue-600 px-3 py-2 text-xs font-bold text-white shadow-md shadow-blue-200/50 transition-all duration-200 hover:-translate-y-0.5 hover:from-[#0D2E61] hover:to-blue-500 hover:shadow-lg hover:shadow-blue-300/50 active:translate-y-0 active:scale-95 sm:text-sm"
              >
                <UserPlus className="w-4 h-4" />
                <span className="hidden sm:inline">เชิญสมาชิก</span>
              </button>
            )}

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="flex items-center justify-center w-10 h-10 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-gray-500 dark:text-gray-400 transition-colors duration-200"
              title={isDark ? 'เปิดธีมสว่าง' : 'เปิดธีมมืด'}
            >
              {isDark ? <Sun className="w-5 h-5 text-amber-400 animate-pulse" /> : <Moon className="w-5 h-5" />}
            </button>

            {/* Notifications Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setShowNotifDropdown(!showNotifDropdown)}
                className="relative flex items-center justify-center w-10 h-10 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-gray-500 dark:text-gray-400 transition-colors duration-200"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-danger rounded-full ring-2 ring-white dark:ring-[#150E15] animate-pulse" />
                )}
              </button>

              {showNotifDropdown && (
                <div className="absolute right-0 mt-2 w-80 max-h-[480px] flex flex-col rounded-2xl glass-premium shadow-glass overflow-hidden animate-scale-in duration-200 z-50">
                  <div className="flex items-center justify-between p-4 border-b border-blue-100/50 dark:border-white/5 bg-white/40 dark:bg-black/20">
                    <h4 className="font-heading font-extrabold text-sm text-gray-900 dark:text-white">การแจ้งเตือน</h4>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="flex items-center space-x-1 text-xs font-bold text-blue-600 hover:text-blue-500 transition-colors"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>อ่านทั้งหมด</span>
                      </button>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-blue-100/40 dark:divide-white/5 max-h-[350px]"
                    style={{ scrollbarWidth: 'thin', scrollbarColor: '#BFDBFE transparent' }}>
                    {notifications.length === 0 ? (
                      <div className="flex flex-col items-center justify-center p-8 text-center text-slate-500">
                        <Bell className="w-8 h-8 mb-2 opacity-30 animate-float" />
                        <p className="text-xs font-semibold">ไม่มีการแจ้งเตือนในขณะนี้</p>
                      </div>
                    ) : (
                      notifications.map(n => (
                        <div
                          key={n.id}
                          onClick={() => !n.is_read && handleMarkAsRead(n.id)}
                          className={`flex items-start space-x-3 p-4 text-left transition-colors duration-150 cursor-pointer ${n.is_read
                              ? 'hover:bg-white/40 dark:hover:bg-white/5'
                              : 'bg-blue-50 hover:bg-blue-100/70 dark:bg-blue-400/5 dark:hover:bg-blue-400/10'
                            }`}
                        >
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs text-gray-800 dark:text-gray-200 leading-normal ${!n.is_read ? 'font-bold text-blue-700 dark:text-blue-300' : 'font-medium'}`}>
                              {n.message}
                            </p>
                            <span className="text-[9px] text-slate-500 block mt-1.5 font-bold">
                              {new Date(n.created_at).toLocaleString('th-TH', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                            </span>
                          </div>
                          {!n.is_read && (
                            <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-blue-600" />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative border-l border-blue-100/60 dark:border-white/5 pl-3" ref={profileRef}>
              <button
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                className="flex items-center space-x-2 focus:outline-none transition-transform duration-200 hover:scale-[1.02]"
              >
                <div
                  style={{ backgroundColor: user ? avatarBg(user.name) : undefined }}
                  className="flex items-center justify-center w-9 h-9 rounded-xl text-slate-700 font-extrabold text-sm uppercase border border-white/60 dark:border-white/10 shadow-sm"
                >
                  {user?.name.slice(0, 2) || 'US'}
                </div>
                <ChevronDown className="w-4 h-4 text-slate-500 hidden sm:inline" />
              </button>

              {showProfileDropdown && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl glass-premium shadow-glass p-2 overflow-hidden animate-scale-in duration-200 z-50">
                  <div className="px-3 py-2.5 mb-1 border-b border-blue-100/50 dark:border-white/5 text-left">
                    <p className="text-sm font-extrabold text-gray-900 dark:text-white truncate font-heading">
                      {user?.name || 'User'}
                    </p>
                    <p className="text-[10px] font-bold text-slate-500 truncate mt-0.5">
                      {user?.email || 'email@example.com'}
                    </p>
                  </div>
                  <button
                    onClick={logout}
                    className="flex items-center space-x-2 w-full px-3 py-2 text-left text-xs text-danger hover:bg-danger/10 rounded-xl transition-all duration-150 font-bold"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>ออกจากระบบ</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* View Tabs */}
        {setActiveTab && activeTab && (
          <nav className="glass grid grid-cols-3 gap-1 rounded-2xl border border-white/45 p-1 shadow-sm">
            <button
              onClick={() => setActiveTab('kanban')}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition-all duration-300 ${activeTab === 'kanban'
                  ? 'bg-white text-blue-600 shadow-premium dark:bg-white/10 dark:text-blue-300'
                  : 'text-gray-500 hover:text-blue-500 dark:text-gray-400 dark:hover:text-blue-300'
                }`}
            >
              <Trello className="h-3.5 w-3.5" />
              <span>Kanban</span>
            </button>
            <button
              onClick={() => setActiveTab('table')}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition-all duration-300 ${activeTab === 'table'
                  ? 'bg-white text-blue-600 shadow-premium dark:bg-white/10 dark:text-blue-300'
                  : 'text-gray-500 hover:text-blue-500 dark:text-gray-400 dark:hover:text-blue-300'
                }`}
            >
              <Table className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition-all duration-300 ${activeTab === 'dashboard'
                  ? 'bg-white text-blue-600 shadow-premium dark:bg-white/10 dark:text-blue-300'
                  : 'text-gray-500 hover:text-blue-500 dark:text-gray-400 dark:hover:text-blue-300'
                }`}
            >
              <LineChart className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </button>
          </nav>
        )}
      </div>
    </header>
  )
}
