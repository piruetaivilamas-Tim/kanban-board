import React, { useState, useEffect } from 'react'
import { X, Trash2 } from 'lucide-react'

interface BoardModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (name: string) => Promise<void>
  onDelete?: () => Promise<void>
  initialName?: string
  mode: 'create' | 'edit'
}

export const BoardModal: React.FC<BoardModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  onDelete,
  initialName = '',
  mode
}) => {
  const [name, setName] = useState(initialName)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setName(initialName)
      setError(null)
      setConfirmDelete(false)
    }
  }, [isOpen, initialName])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('กรุณากรอกชื่อบอร์ด')
      return
    }
    try {
      setLoading(true)
      setError(null)
      await onSubmit(name.trim())
      onClose()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการดำเนินการ')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!onDelete) return
    try {
      setLoading(true)
      setError(null)
      await onDelete()
      onClose()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการลบบอร์ด')
      setConfirmDelete(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-2xl shadow-slate-950/20 animate-scale-in dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between mb-4.5 z-10 relative">
          <h3 className="text-lg font-bold font-heading text-gray-900 dark:text-white">
            {mode === 'create' ? 'สร้างบอร์ดใหม่' : 'ตั้งค่าบอร์ด'}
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

        {confirmDelete ? (
          <div className="space-y-4 z-10 relative">
            <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              คุณต้องการลบบอร์ด <strong className="text-gray-900 dark:text-white">"{initialName}"</strong> ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้ และข้อมูล column, task, tag และการแจ้งเตือนทั้งหมดจะถูกลบถาวร
            </p>
            <div className="flex items-center space-x-3 justify-end">
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 text-sm font-semibold rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                disabled={loading}
              >
                ยกเลิก
              </button>
              <button
                onClick={handleDelete}
                className="px-5 py-2 text-sm font-bold rounded-xl bg-danger hover:bg-danger/80 text-white shadow-premium transition-colors"
                disabled={loading}
              >
                {loading ? 'กำลังลบ...' : 'ลบบอร์ดนี้'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4.5 z-10 relative">
            <div>
              <label className="mb-2 block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                ชื่อบอร์ด
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="เช่น Sprint 1, งานส่วนตัว..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-950 placeholder-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-400 dark:focus:ring-blue-500/20"
                disabled={loading}
                autoFocus
              />
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-4.5 dark:border-slate-700">
              {mode === 'edit' && onDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-danger hover:bg-danger/10 transition-colors"
                  disabled={loading}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>ลบบอร์ด</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  disabled={loading}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#123B7A] px-5 py-2 text-sm font-bold text-white shadow-premium transition-all hover:bg-[#0D2E61] active:scale-[0.97]"
                  disabled={loading}
                >
                  {loading ? 'กำลังบันทึก...' : 'บันทึก'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
