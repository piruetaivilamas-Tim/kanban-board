// BoardListPage.tsx
import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Topbar } from '../components/layout/Topbar'
import { BoardModal } from '../components/modals/BoardModal'
import { Plus, Edit2, ClipboardList, LayoutGrid, ArrowRight, Clock3 } from 'lucide-react'
import api from '../services/api'
import { Board } from '../types'

export const BoardListPage: React.FC = () => {
  const [boards, setBoards] = useState<Board[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Modals state
  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create')
  const [selectedBoard, setSelectedBoard] = useState<Board | null>(null)

  const navigate = useNavigate()

  const fetchBoards = async () => {
    try {
      setLoading(true)
      const res = await api.get<Board[]>('/boards')
      setBoards(res.data)
      setError(null)
    } catch (err: any) {
      console.error(err)
      setError('ไม่สามารถเรียกดูรายการบอร์ดได้ กรุณาลองใหม่อีกครั้ง')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBoards()
  }, [])

  // Create Board
  const handleCreateBoardSubmit = async (name: string) => {
    const res = await api.post('/boards', { name })
    // Automatically seed standard tags for the new board (Feature, Bug, Design, Backend, Review, High)
    const newBoard = res.data
    const seedTags = [
          { name: 'Feature', color: '#b8bcff' },
          { name: 'Bug', color: '#ffaaaa' },
          { name: 'Design', color: '#d4a0ff' },
          { name: 'Backend', color: '#7fffd4' },
          { name: 'Review', color: '#ffcf75' },
          { name: 'High', color: '#ffb3b3' },
    ]
    try {
      await api.post(`/boards/${newBoard.id}/tags/seed`, seedTags)
    } catch (tagErr) {
      console.warn('Failed to seed standard tags:', tagErr)
    }
    fetchBoards()
  }

  // Edit Board Name
  const handleEditBoardSubmit = async (name: string) => {
    if (!selectedBoard) return
    await api.patch(`/boards/${selectedBoard.id}`, { name })
    fetchBoards()
  }

  // Delete Board
  const handleDeleteBoard = async () => {
    if (!selectedBoard) return
    await api.delete(`/boards/${selectedBoard.id}`)
    fetchBoards()
  }

  const openCreateModal = () => {
    setModalMode('create')
    setSelectedBoard(null)
    setModalOpen(true)
  }

  const openEditModal = (e: React.MouseEvent, board: Board) => {
    e.stopPropagation() // Avoid card click redirect
    setModalMode('edit')
    setSelectedBoard(board)
    setModalOpen(true)
  }

  const recentlyUpdatedBoard = boards.reduce<Board | null>((latest, board) => {
    if (!latest) return board
    return new Date(board.updated_at).getTime() > new Date(latest.updated_at).getTime()
      ? board
      : latest
  }, null)

  return (
    <div className="min-h-screen flex flex-col bg-theme transition-colors duration-300">
      <Topbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 text-left sm:px-6 sm:py-8">
        {/* Page Header */}
        <section className="workspace-band mb-6 overflow-hidden rounded-[28px] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/70 px-3 py-1 text-[11px] font-extrabold uppercase text-slate-500 dark:border-white/5 dark:bg-white/5 dark:text-slate-400">
                <LayoutGrid className="h-3.5 w-3.5 text-blue-500" />
                <span>Workspace</span>
              </div>
              <h1 className="text-2xl font-black font-heading text-gray-900 dark:text-white sm:text-3xl">
                กระดานงานของฉัน
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                สร้างบอร์ดเพื่อจัดระเบียบโครงการ มอบหมายงานให้ทีม และติดตามความก้าวหน้าอย่างชัดเจน
              </p>
            </div>

            <button
              onClick={openCreateModal}
              className="flex shrink-0 items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-[#123B7A] to-blue-600 px-5 py-3 font-bold text-white shadow-md shadow-blue-200/50 transition-all hover:-translate-y-0.5 hover:from-[#0D2E61] hover:to-blue-500 hover:shadow-lg hover:shadow-blue-300/50 active:translate-y-0 active:scale-[0.98]"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              <span>สร้างบอร์ดใหม่</span>
            </button>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="workspace-stat flex items-center justify-between rounded-2xl px-4 py-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400">Boards</p>
                <p className="mt-1 text-2xl font-black font-heading text-gray-900 dark:text-white">{boards.length}</p>
              </div>
              <ClipboardList className="h-7 w-7 text-blue-300" />
            </div>
            <div className="workspace-stat flex items-center gap-3 rounded-2xl px-4 py-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-100/80 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">
                <Clock3 className="h-4 w-4" />
              </div>
              <div  className="bg-[#F7F8FC] border border-[#E8ECF4] rounded-xl px-3 py-2.5 text-center">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">Recently updated</p>
                        <p className="mt-1 text-xl font-extrabold text-[#2563EB]">
                  {recentlyUpdatedBoard?.name || 'ยังไม่มีบอร์ด'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Error State */}
        {error && (
          <div className="mb-6 p-4 text-sm font-semibold text-rose-500 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/30 rounded-2xl animate-in fade-in duration-200">
            {error}
          </div>
        )}

        {/* Loading / Content Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4].map(idx => (
              <div
                key={idx}
                className="shimmer h-52 rounded-[28px] border border-blue-100/40 shadow-sm dark:border-white/5"
              />
            ))}
          </div>
        ) : boards.length === 0 ? (
          <div className="workspace-band mx-auto flex max-w-2xl flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-blue-200/70 px-6 py-16 text-center shadow-sm dark:border-blue-900/40">
            <ClipboardList className="w-14 h-14 mb-4 text-blue-500 animate-float stroke-[1.5]" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">ยังไม่มีบอร์ดคัมบังเลย</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 max-w-sm leading-relaxed">
              คุณสามารถกดสร้างบอร์ดแรกเพื่อเริ่มต้นวางแผนโปรเจกต์งานต่างๆ และทำงานร่วมกับทีมของคุณได้ทันที
            </p>
            <button
              onClick={openCreateModal}
              className="flex items-center space-x-1.5 px-5 py-2.5 bg-gradient-to-r from-[#123B7A] to-blue-600 hover:from-[#0D2E61] hover:to-blue-500 text-white rounded-xl font-bold shadow-md shadow-blue-200/50 active:scale-95 transition-all"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>เริ่มสร้างบอร์ดแรก</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 animate-slide-up sm:grid-cols-2 lg:grid-cols-3">
            {boards.map((board, index) => {
              const colCount = board.columns_count
              const taskCount = board.tasks_count
              const memberCount = board.members_count
              const formattedDate = board.updated_at
                ? new Date(board.updated_at).toLocaleDateString('th-TH', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })
                : '-'

              return (
                <div
                  key={board.id}
                  onClick={() => navigate(`/boards/${board.id}`)}
                  className="group relative flex min-h-52 cursor-pointer flex-col justify-between overflow-hidden rounded-[28px] border border-white/50 p-5 text-left transition-all duration-300 glass-premium hover-lift card-glow-border animate-scale-in dark:border-white/10"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  {/* Top Details */}
                  <div className="relative z-10 min-w-0 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-extrabold text-gray-800 dark:text-white line-clamp-1 font-heading group-hover:text-blue-600 dark:group-hover:text-blue-300 transition-colors">
                        {board.name}
                      </h3>
                      <button
                        onClick={(e) => openEditModal(e, board)}
                        title="ตั้งค่าบอร์ด"
                        className="p-1.5 text-gray-400 hover:text-blue-600 rounded-xl hover:bg-white dark:hover:bg-[#252840] transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 shrink-0 shadow-sm"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="inline-flex items-center space-x-1 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold uppercase text-slate-500 dark:bg-white/5 dark:text-slate-400">
                      <span>อัปเดต:</span>
                      <span>{formattedDate}</span>
                    </div>
                  </div>

                  {/* Bottom Stats */}
                  <div className="relative z-10 flex items-end justify-between gap-4 border-t border-blue-100/60 pt-4 dark:border-white/5">
                    <div className="grid flex-1 grid-cols-3 gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                      <div className="rounded-2xl bg-white/40 px-2.5 py-2 dark:bg-white/5">
                        <span className="mb-1 block text-base font-black leading-none text-blue-700 dark:text-blue-300">{colCount}</span>
                        <span className="block text-[9px] uppercase tracking-wider opacity-85">คอลัมน์</span>
                      </div>
                      <div className="rounded-2xl bg-white/40 px-2.5 py-2 dark:bg-white/5">
                        <span className="mb-1 block text-base font-black leading-none text-blue-700 dark:text-blue-300">{taskCount}</span>
                        <span className="block text-[9px] uppercase tracking-wider opacity-85">งาน</span>
                      </div>
                      <div className="rounded-2xl bg-white/40 px-2.5 py-2 dark:bg-white/5">
                        <span className="mb-1 block text-base font-black leading-none text-blue-700 dark:text-blue-300">{memberCount}</span>
                        <span className="block text-[9px] uppercase tracking-wider opacity-85">สมาชิก</span>
                      </div>
                    </div>

                    <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-700 dark:text-blue-300 flex items-center justify-center opacity-0 group-hover:opacity-100 transform translate-x-2 group-hover:translate-x-0 transition-all duration-300 shadow-inner">
                      <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* BoardModal popup */}
      <BoardModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={modalMode === 'create' ? handleCreateBoardSubmit : handleEditBoardSubmit}
        onDelete={modalMode === 'edit' ? handleDeleteBoard : undefined}
        initialName={selectedBoard?.name || ''}
        mode={modalMode}
      />
    </div>
  )
}
export default BoardListPage
