import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Topbar } from '../components/layout/Topbar'
import { KanbanView } from '../components/kanban/KanbanView'
import { TableView } from '../components/table/TableView'
import { DashboardView } from '../components/dashboard/DashboardView'
import { TaskModal } from '../components/modals/TaskModal'
import { InviteModal } from '../components/modals/InviteModal'
import { BoardModal } from '../components/modals/BoardModal'
import { AlertCircle, RefreshCw } from 'lucide-react'
import api from '../services/api'
import { Board, Task } from '../types'

export const BoardDetailPage: React.FC = () => {
  const { boardId } = useParams<{ boardId: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [board, setBoard] = useState<Board | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<'kanban' | 'table' | 'dashboard'>('kanban')

  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [activeColumnId, setActiveColumnId] = useState<string | undefined>(undefined)
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [boardModalOpen, setBoardModalOpen] = useState(false)

  const fetchBoardDetail = async () => {
    if (!boardId) return
    try {
      setLoading(true)
      const res = await api.get<Board>(`/boards/${boardId}`)
      const boardData = res.data
      if (!boardData.tags || boardData.tags.length === 0) {
        const seedTags = [
          { name: 'Feature', color: '#b8bcff' },
          { name: 'Bug', color: '#ffaaaa' },
          { name: 'Design', color: '#d4a0ff' },
          { name: 'Backend', color: '#7fffd4' },
          { name: 'Review', color: '#ffcf75' },
          { name: 'High', color: '#ffb3b3' },
        ]
        try {
          await api.post(`/boards/${boardId}/tags/seed`, seedTags)
          const refreshed = await api.get<Board>(`/boards/${boardId}`)
          setBoard(refreshed.data)
        } catch {
          setBoard(boardData)
        }
      } else {
        setBoard(boardData)
      }
      setError(null)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'ไม่สามารถโหลดข้อมูลบอร์ดนี้ได้ หรือคุณอาจไม่มีสิทธิ์เข้าถึง')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchBoardDetail() }, [boardId])

  const handleBoardUpdateSubmit = async (name: string) => {
    if (!boardId) return
    await api.patch(`/boards/${boardId}`, { name })
    fetchBoardDetail()
  }

  const handleBoardDelete = async () => {
    if (!boardId) return
    await api.delete(`/boards/${boardId}`)
    navigate('/boards')
  }

  const handleCreateTaskOpen = (columnId: string) => {
    setSelectedTask(null)
    setActiveColumnId(columnId)
    setTaskModalOpen(true)
  }

  const handleEditTaskOpen = (task: Task) => {
    setSelectedTask(task)
    setActiveColumnId(undefined)
    setTaskModalOpen(true)
  }

  const totalTasks = board?.columns.reduce((count, col) => count + col.tasks.length, 0) || 0
  const assignedTasks = board?.columns.reduce(
    (count, col) => count + col.tasks.filter((t) => t.assignees.length > 0).length, 0
  ) || 0

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FC] transition-colors duration-300">
      <Topbar
        boardId={boardId}
        boardName={board?.name}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onInviteClick={() => setInviteModalOpen(true)}
        onBoardTitleClick={() => setBoardModalOpen(true)}
      />

      <main className="flex min-h-0 flex-1 flex-col pt-4">

        {/* Loading */}
        {loading && !board ? (
          <div className="flex-1 flex flex-col items-center justify-center select-none">
            <div className="w-12 h-12 rounded-xl bg-[#2563EB] flex items-center justify-center mb-4">
              <RefreshCw className="w-5 h-5 text-white animate-spin" style={{ animationDuration: '1.2s' }} />
            </div>
            <p className="text-sm font-semibold text-[#94A3B8]">กำลังโหลดข้อมูลบอร์ด...</p>
          </div>

        /* Error */
        ) : error ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-red-50 border border-red-200 rounded-2xl p-6">
              <div className="flex items-center gap-2 text-red-500 mb-3">
                <AlertCircle className="w-5 h-5" />
                <h3 className="text-sm font-bold">ไม่สามารถดำเนินการต่อได้</h3>
              </div>
              <p className="text-sm text-[#64748B] mb-5 leading-relaxed">{error}</p>
              <button
                onClick={() => navigate('/boards')}
                className="w-full py-2 bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] rounded-xl text-xs font-semibold transition-all"
              >
                ย้อนกลับไปหน้ารายการบอร์ด
              </button>
            </div>
          </div>

        /* Board Content */
        ) : board ? (
          <>
            {/* Board Header / Stats */}
            <section className="px-4 pb-4 sm:px-6">
              <div className="mx-auto w-full max-w-7xl bg-white border border-[#E8ECF4] rounded-2xl p-4 sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">
                      Board workspace
                    </p>
                    <h1 className="mt-1 truncate text-xl font-extrabold text-[#0F172A] sm:text-2xl">
                      {board.name}
                    </h1>
                  </div>

                  <div className="grid grid-cols-4 gap-2 lg:min-w-[480px]">
                    {[
                      { label: 'Columns', value: board.columns.length },
                      { label: 'Tasks', value: totalTasks },
                      { label: 'Assigned', value: assignedTasks },
                      { label: 'Members', value: board.members.length },
                    ].map(({ label, value }) => (
                      <div key={label} className="bg-[#F7F8FC] border border-[#E8ECF4] rounded-xl px-3 py-2.5 text-center">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">{label}</p>
                        <p className="mt-1 text-xl font-extrabold text-[#2563EB]">{value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* View Router */}
            <div className="flex-1 flex flex-col min-h-0">
              {activeTab === 'kanban' && (
                <KanbanView
                  board={board}
                  onRefresh={fetchBoardDetail}
                  onEditTask={handleEditTaskOpen}
                  onCreateTask={handleCreateTaskOpen}
                />
              )}
              {activeTab === 'table' && (
                <TableView board={board} onRefresh={fetchBoardDetail} onEditTask={handleEditTaskOpen} />
              )}
              {activeTab === 'dashboard' && <DashboardView board={board} />}
            </div>
          </>

        ) : (
          <div className="flex-1 flex items-center justify-center text-[#94A3B8] text-sm">
            ไม่มีบอร์ดที่กำหนด
          </div>
        )}
      </main>

      {board && (
        <TaskModal
          isOpen={taskModalOpen}
          onClose={() => setTaskModalOpen(false)}
          task={selectedTask}
          boardId={board.id}
          columnId={activeColumnId}
          boardTags={board.tags || []}
          boardMembers={board.members || []}
          onRefresh={fetchBoardDetail}
        />
      )}
      {board && (
        <InviteModal
          isOpen={inviteModalOpen}
          onClose={() => setInviteModalOpen(false)}
          boardId={board.id}
          members={board.members || []}
          currentUser={user}
          ownerId={board.owner_id}
          onRefresh={fetchBoardDetail}
        />
      )}
      {board && (
        <BoardModal
          isOpen={boardModalOpen}
          onClose={() => setBoardModalOpen(false)}
          onSubmit={handleBoardUpdateSubmit}
          onDelete={handleBoardDelete}
          initialName={board.name}
          mode="edit"
        />
      )}
    </div>
  )
}
export default BoardDetailPage
