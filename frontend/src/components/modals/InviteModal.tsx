import React, { useState, useEffect } from 'react'
import { X, UserPlus, Trash2, Shield, LogOut } from 'lucide-react'
import api from '../../services/api'
import { BoardMember, User } from '../../types'

interface InviteModalProps {
  isOpen: boolean
  onClose: () => void
  boardId: string
  members: BoardMember[]
  currentUser: User | null
  ownerId: string
  onRefresh: () => void
}

export const InviteModal: React.FC<InviteModalProps> = ({
  isOpen,
  onClose,
  boardId,
  members,
  currentUser,
  ownerId,
  onRefresh
}) => {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const isOwner = currentUser?.id === ownerId

  useEffect(() => {
    if (isOpen) {
      setEmail('')
      setError(null)
      setSuccess(null)
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return

    try {
      setLoading(true)
      setError(null)
      setSuccess(null)
      await api.post(`/boards/${boardId}/members`, { email: email.trim() })
      setSuccess(`เชิญสมาชิกสำเร็จแล้ว!`)
      setEmail('')
      onRefresh()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการเชิญสมาชิก')
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveMember = async (userId: string) => {
    try {
      setLoading(true)
      setError(null)
      setSuccess(null)
      await api.delete(`/boards/${boardId}/members/${userId}`)
      setSuccess(
        userId === currentUser?.id
          ? 'ออกจากบอร์ดเรียบร้อยแล้ว'
          : 'ลบสมาชิกออกจากบอร์ดเรียบร้อยแล้ว'
      )
      onRefresh()
      if (userId === currentUser?.id) {
        onClose()
        window.location.href = '/#/boards'
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการลบสมาชิก')
    } finally {
      setLoading(false)
    }
  }

  // Helper for name-based avatar pastel background colors
  const avatarBg = (name: string) => {
    const colors = ['#DBEAFE', '#BAE6FD', '#CCFBF1', '#E2E8F0', '#D1FAE5', '#FEF3C7']
    let h = 0
    for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h)
    return colors[Math.abs(h) % colors.length]
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-2xl shadow-slate-950/20 animate-scale-in dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between mb-4.5 z-10 relative">
          <h3 className="text-lg font-bold font-heading text-gray-900 dark:text-white flex items-center space-x-2">
            <span>จัดการสมาชิกบอร์ด</span>
          </h3>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-blue-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 text-xs font-semibold text-danger bg-danger/10 rounded-2xl border border-danger/20 z-10 relative">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 text-xs font-semibold text-success bg-success/10 rounded-2xl border border-success/20 z-10 relative">
            {success}
          </div>
        )}

        {/* Invite Form - Only visible to board owner */}
        {isOwner ? (
          <form onSubmit={handleInvite} className="mb-6 z-10 relative">
            <label className="mb-2 block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              เชิญสมาชิกใหม่เข้าร่วมทีม (ป้อนอีเมล)
            </label>
            <div className="flex space-x-2">
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="member@example.com"
                className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold text-slate-950 placeholder-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-400 dark:focus:ring-blue-500/20"
                disabled={loading}
              />
              <button
                type="submit"
                className="flex shrink-0 items-center space-x-1 rounded-2xl bg-[#123B7A] px-5 py-2.5 text-sm font-bold text-white shadow-premium transition-all hover:bg-[#0D2E61] active:scale-[0.97]"
                disabled={loading}
              >
                <UserPlus className="w-4 h-4" />
                <span>เชิญ</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="relative z-10 mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            * เฉพาะหัวหน้าทีม (Owner) เท่านั้นที่สามารถเชิญสมาชิกใหม่เข้าร่วมทีมได้
          </div>
        )}

        {/* Members List */}
        <div className="z-10 relative">
          <label className="mb-2.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            สมาชิกทั้งหมดในบอร์ด ({members.length} คน)
          </label>
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-slate-50 p-3 pr-1 dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-800/55"
               style={{ scrollbarWidth: 'thin', scrollbarColor: '#60A5FA transparent' }}>
            {members.map(m => {
              const isUserSelf = m.id === currentUser?.id
              const isTargetOwner = m.role === 'owner'

              return (
                <div key={m.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center space-x-3 min-w-0">
                    <div
                      style={{ backgroundColor: avatarBg(m.name) }}
                      className="flex items-center justify-center w-9 h-9 rounded-xl text-[#5C4D5C] font-extrabold uppercase shrink-0 shadow-sm"
                    >
                      {m.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 text-left">
                      <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                        {m.name} {isUserSelf && <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">(คุณ)</span>}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 truncate mt-0.5">{m.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {/* Role Pill */}
                    <span
                      className={`inline-flex items-center px-2 py-0.8 rounded-lg text-[10px] font-bold tracking-wide uppercase ${
                        isTargetOwner
                          ? 'bg-amber-100/80 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                          : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {isTargetOwner ? (
                        <>
                          <Shield className="w-2.5 h-2.5 mr-1" />
                          <span>Owner</span>
                        </>
                      ) : (
                        <span>Member</span>
                      )}
                    </span>

                    {/* Action Button */}
                    {isTargetOwner ? (
                      // Owner cannot be removed
                      <div className="w-8" />
                    ) : isOwner ? (
                      // Owners can remove any member
                      <button
                        onClick={() => handleRemoveMember(m.id)}
                        className="flex items-center justify-center w-8 h-8 rounded-xl hover:bg-danger/10 text-danger transition-colors"
                        title="ลบสมาชิก"
                        disabled={loading}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : isUserSelf ? (
                      // Members can leave board (remove themselves)
                      <button
                        onClick={() => handleRemoveMember(m.id)}
                        className="flex items-center justify-center w-8 h-8 rounded-xl hover:bg-danger/10 text-danger transition-colors"
                        title="ออกจากบอร์ด"
                        disabled={loading}
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    ) : (
                      // Other members can't be touched by normal members
                      <div className="w-8" />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
