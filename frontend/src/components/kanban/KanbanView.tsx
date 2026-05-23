import React, { useState } from 'react'
import {
  DndContext,
  closestCorners,
  useSensor,
  useSensors,
  PointerSensor,
  KeyboardSensor,
  DragEndEvent,
  useDroppable,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Plus, Edit2, Trash2, Calendar, X } from 'lucide-react'
import { Board, Column, Task } from '../../types'
import api from '../../services/api'

interface KanbanViewProps {
  board: Board
  onRefresh: () => void
  onEditTask: (task: Task) => void
  onCreateTask: (columnId: string) => void
}

const getColumnAccent = (name: string) => {
  const n = name.toLowerCase().trim()
  if (n.includes('todo') || n.includes('to do') || n.includes('งานใหม่') || n.includes('ready'))
    return { dot: '#2563EB', topBar: '#2563EB', badgeBg: '#EFF6FF', badgeColor: '#1D4ED8', badgeBorder: '#DBEAFE' }
  if (n.includes('progress') || n.includes('doing') || n.includes('กำลังทำ'))
    return { dot: '#D97706', topBar: '#D97706', badgeBg: '#FFFBEB', badgeColor: '#B45309', badgeBorder: '#FEF3C7' }
  if (n.includes('review') || n.includes('ตรวจ'))
    return { dot: '#7C3AED', topBar: '#7C3AED', badgeBg: '#F5F3FF', badgeColor: '#5B21B6', badgeBorder: '#EDE9FE' }
  if (n.includes('done') || n.includes('เสร็จ') || n.includes('สำเร็จ'))
    return { dot: '#059669', topBar: '#059669', badgeBg: '#ECFDF5', badgeColor: '#065F46', badgeBorder: '#D1FAE5' }
  return { dot: '#64748B', topBar: '#64748B', badgeBg: '#F8FAFC', badgeColor: '#475569', badgeBorder: '#E2E8F0' }
}

const getTagStyle = (name: string) => {
  const n = name.toLowerCase()
  if (n.includes('feat'))    return 'bg-blue-50 text-blue-600 border-blue-100'
  if (n.includes('bug'))     return 'bg-red-50 text-red-500 border-red-100'
  if (n.includes('design'))  return 'bg-sky-50 text-sky-600 border-sky-100'
  if (n.includes('backend')) return 'bg-teal-50 text-teal-600 border-teal-100'
  if (n.includes('review'))  return 'bg-amber-50 text-amber-600 border-amber-100'
  if (n.includes('high'))    return 'bg-red-50 text-red-500 border-red-100'
  return 'bg-slate-50 text-slate-500 border-slate-200'
}

const avatarBg = (name: string) => {
  const colors = ['#DBEAFE', '#BAE6FD', '#CCFBF1', '#E2E8F0', '#D1FAE5', '#FEF3C7']
  let h = 0
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h)
  return colors[Math.abs(h) % colors.length]
}

// ══════════════════════════════════════════════════════════════
// Task Card
// ══════════════════════════════════════════════════════════════
interface TaskCardProps {
  task: Task
  onEdit: () => void
  accentColor: string
}

const TaskCard: React.FC<TaskCardProps> = ({ task, onEdit, accentColor }) => {
  const {
    attributes, listeners, setNodeRef,
    transform, transition, isDragging,
  } = useSortable({ id: task.id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: isDragging ? 'grabbing' : 'grab',
  }

  const formattedDate = task.created_at
    ? new Date(task.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
    : ''

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={(e) => { e.stopPropagation(); onEdit() }}
      className="group relative bg-white rounded-xl border border-[#E8ECF4]
                 hover:border-[#BFDBFE] transition-all duration-200 p-3.5 overflow-hidden"
    >
      {/* top accent bar */}
      <div className="absolute top-0 left-0 right-0 h-[3px]" style={{ background: accentColor }} />

      {/* Tags */}
      {task.tags && task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2 mt-1">
          {task.tags.map((tag) => (
            <span
              key={tag.id}
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${getTagStyle(tag.name)}`}
            >
              #{tag.name}
            </span>
          ))}
        </div>
      )}

      {/* Title */}
      <h4 className="text-[13px] font-semibold text-[#1E293B] leading-snug mb-1.5 line-clamp-2">
        {task.title}
      </h4>

      {/* Description */}
      {task.description && (
        <p className="text-[11px] text-[#94A3B8] line-clamp-2 mb-3 leading-relaxed">
          {task.description}
        </p>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-2.5 border-t border-[#F1F5F9] mt-auto">
        <div className="flex -space-x-1.5">
          {task.assignees?.slice(0, 3).map((u) => (
            <div
              key={u.id}
              title={u.name}
              style={{ backgroundColor: avatarBg(u.name) }}
              className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center
                         text-[8px] font-bold text-[#334155] select-none"
            >
              {u.name.slice(0, 2).toUpperCase()}
            </div>
          ))}
          {task.assignees && task.assignees.length > 3 && (
            <div className="w-6 h-6 rounded-full border-2 border-white bg-[#F1F5F9] flex items-center justify-center
                            text-[8px] font-bold text-[#64748B]">
              +{task.assignees.length - 3}
            </div>
          )}
        </div>
        {formattedDate && (
          <span className="text-[10px] text-[#CBD5E1] flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {formattedDate}
          </span>
        )}
      </div>

      {/* Edit button on hover */}
      <button
        className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100
                   text-[#94A3B8] hover:text-[#2563EB] bg-white rounded-lg p-1.5
                   border border-[#E8ECF4] transition-all"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); onEdit() }}
        title="แก้ไขงาน"
      >
        <Edit2 className="w-3 h-3" />
      </button>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════
// Main KanbanView
// ══════════════════════════════════════════════════════════════
interface ColumnDropZoneProps {
  column: Column
  children: React.ReactNode
}

const ColumnDropZone: React.FC<ColumnDropZoneProps> = ({ column, children }) => {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-drop-${column.id}`,
    data: { type: 'column', columnId: column.id },
  })

  return (
    <div
      ref={setNodeRef}
      className={`flex-1 overflow-y-auto p-3 space-y-2 min-h-[150px] rounded-b-xl transition-colors ${
        isOver ? 'bg-blue-50/70' : ''
      }`}
      style={{ scrollbarWidth: 'thin', scrollbarColor: '#E0EAFF transparent' }}
    >
      {children}
    </div>
  )
}

export const KanbanView: React.FC<KanbanViewProps> = ({
  board, onRefresh, onEditTask, onCreateTask,
}) => {
  const [newColName, setNewColName] = useState('')
  const [editingColId, setEditingColId] = useState<string | null>(null)
  const [editingColName, setEditingColName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over) return

    const taskId = active.id.toString()
    const overId = over.id.toString()

    let sourceCol: Column | null = null
    let activeTask: Task | null = null
    for (const col of board.columns) {
      const t = col.tasks.find((tk) => tk.id === taskId)
      if (t) { activeTask = t; sourceCol = col; break }
    }
    if (!activeTask || !sourceCol) return

    let targetColumn: Column | undefined
    let newPosition = 0
    const columnDropData = over.data.current

    if (columnDropData?.type === 'column') {
      targetColumn = board.columns.find((column) => column.id === columnDropData.columnId)
      if (!targetColumn) return
      const tasksWithoutActive = targetColumn.tasks.filter((task) => task.id !== taskId)
      newPosition = tasksWithoutActive.length + 1
    } else {
      targetColumn = board.columns.find((column) =>
        column.tasks.some((task) => task.id === overId)
      )
      if (!targetColumn || overId === taskId) return
      const sortedTargetTasks = [...targetColumn.tasks].sort((a, b) => a.position - b.position)
      const targetIndex = sortedTargetTasks.findIndex((task) => task.id === overId)
      if (targetIndex === -1) return
      newPosition = targetIndex + 1
    }

    const targetColumnId = targetColumn.id
    if (sourceCol.id === targetColumnId && activeTask.position === newPosition) return

    try {
      await api.patch(`/boards/${board.id}/tasks/${taskId}`, {
        column_id: targetColumnId,
        position: newPosition,
      })
      onRefresh()
    } catch {
      setError('ไม่สามารถเคลื่อนย้ายการ์ดงานได้ กรุณาลองใหม่อีกครั้ง')
    }
  }

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newColName.trim()) return
    try {
      setLoading(true); setError(null)
      await api.post(`/boards/${board.id}/columns`, { name: newColName.trim() })
      setNewColName(''); onRefresh()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการสร้างคอลัมน์')
    } finally { setLoading(false) }
  }

  const handleDeleteColumn = async (columnId: string) => {
    if (!window.confirm('คุณแน่ใจหรือไม่ที่จะลบคอลัมน์นี้? งานทั้งหมดในคอลัมน์จะถูกลบไปด้วย')) return
    try {
      setLoading(true); setError(null)
      await api.delete(`/boards/${board.id}/columns/${columnId}`)
      onRefresh()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการลบคอลัมน์')
    } finally { setLoading(false) }
  }

  const startEditColumn = (col: Column) => {
    setEditingColId(col.id); setEditingColName(col.name)
  }

  const handleSaveColumnName = async (columnId: string) => {
    if (!editingColName.trim()) return
    try {
      setLoading(true); setError(null)
      await api.patch(`/boards/${board.id}/columns/${columnId}`, { name: editingColName.trim() })
      setEditingColId(null); onRefresh()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการแก้ไขชื่อคอลัมน์')
    } finally { setLoading(false) }
  }

  const sortedColumns = [...board.columns].sort((a, b) => a.position - b.position)

  return (
    <div className="flex flex-col h-full flex-1">

      {/* Error Banner */}
      {error && (
        <div className="mx-6 mb-4 p-3.5 text-sm font-semibold text-red-500
                        bg-red-50 border border-red-200 rounded-xl
                        flex items-center justify-between shrink-0">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Board Scroll Area */}
      <div className="flex-1 min-h-0 px-4 pb-6 select-none sm:px-6">
        <div className="h-full overflow-x-auto overflow-y-hidden p-4 bg-[#F7F8FC] rounded-xl">
          <div className="flex h-full items-start gap-3 pb-2">
            <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
              {sortedColumns.map((col) => {
                const accent = getColumnAccent(col.name)
                const taskIds = col.tasks.map((t) => t.id)
                const sortedTasks = [...col.tasks].sort((a, b) => a.position - b.position)

                return (
                  <div
                    key={col.id}
                    className="flex max-h-full w-[240px] shrink-0 flex-col overflow-hidden
                               rounded-xl border border-[#E8ECF4] bg-[#F7F8FC]"
                  >
                    {/* Column Header */}
                    <div className="px-4 py-3 flex items-center justify-between border-b border-[#E8ECF4] bg-white shrink-0">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: accent.dot }}
                        />
                        {editingColId === col.id ? (
                          <input
                            type="text"
                            value={editingColName}
                            onChange={(e) => setEditingColName(e.target.value)}
                            onBlur={() => handleSaveColumnName(col.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveColumnName(col.id)
                              if (e.key === 'Escape') setEditingColId(null)
                            }}
                            className="w-full px-2 py-1 text-xs font-semibold bg-white border border-[#BFDBFE]
                                       rounded-lg text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-blue-200"
                            autoFocus
                            disabled={loading}
                          />
                        ) : (
                          <>
                            <h2 className="text-[11px] font-bold text-[#475569] uppercase tracking-wider truncate">
                              {col.name}
                            </h2>
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                              style={{
                                background: accent.badgeBg,
                                color: accent.badgeColor,
                                borderColor: accent.badgeBorder,
                              }}
                            >
                              {col.tasks.length}
                            </span>
                          </>
                        )}
                      </div>

                      {editingColId !== col.id && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          {[
                            { icon: Edit2, action: () => startEditColumn(col), title: 'แก้ไขชื่อ' },
                            { icon: Trash2, action: () => handleDeleteColumn(col.id), title: 'ลบ' },
                            { icon: Plus, action: () => onCreateTask(col.id), title: 'เพิ่มงาน' },
                          ].map(({ icon: Icon, action, title }) => (
                            <button
                              key={title}
                              onClick={action}
                              title={title}
                              className="p-1.5 text-[#CBD5E1] hover:text-[#2563EB] hover:bg-[#EFF6FF] rounded-lg transition-all"
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Tasks area */}
                    <ColumnDropZone column={col}>
                      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
                        {sortedTasks.map((task) => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            onEdit={() => onEditTask(task)}
                            accentColor={accent.topBar}
                          />
                        ))}
                      </SortableContext>

                      {sortedTasks.length === 0 && (
                        <div className="flex flex-col items-center justify-center rounded-lg p-5 text-center
                                        border border-dashed border-[#E0EAFF] bg-white">
                          <p className="text-[11px] text-[#CBD5E1] mb-2">ยังไม่มีงานในคอลัมน์นี้</p>
                          <button
                            onClick={() => onCreateTask(col.id)}
                            className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                          >
                            + เพิ่มงานแรก
                          </button>
                        </div>
                      )}
                    </ColumnDropZone>

                    {/* Add task footer */}
                    <div className="p-2.5 border-t border-[#E8ECF4] bg-white shrink-0">
                      <button
                        onClick={() => onCreateTask(col.id)}
                        className="w-full flex items-center justify-center gap-1.5 py-2 px-3
                                   text-[11px] font-semibold text-[#94A3B8] hover:text-[#2563EB]
                                   rounded-lg hover:bg-[#EFF6FF] border border-transparent
                                   hover:border-[#DBEAFE] transition-all duration-150"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        เพิ่มงานใหม่
                      </button>
                    </div>
                  </div>
                )
              })}
            </DndContext>

            {/* Add Column */}
            <form
              onSubmit={handleAddColumn}
              className="flex w-[240px] shrink-0 flex-col gap-2.5 rounded-xl border border-dashed
                         border-[#DBEAFE] bg-[#FAFBFF] p-4 hover:border-[#BFDBFE] transition-all duration-200"
            >
              <p className="text-[11px] font-bold text-[#CBD5E1] text-center uppercase tracking-wider">
                + คอลัมน์ใหม่
              </p>
              <input
                type="text"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="ชื่อคอลัมน์ เช่น In Review..."
                className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-white
                           border border-[#E0EAFF] text-[#334155] placeholder-[#CBD5E1]
                           focus:outline-none focus:border-[#2563EB] transition-all"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !newColName.trim()}
                className="w-full py-2 text-xs font-bold text-white rounded-lg
                           bg-[#2563EB] hover:bg-[#1D4ED8]
                           disabled:bg-[#E8ECF4] disabled:text-[#CBD5E1]
                           transition-all"
              >
                {loading ? 'กำลังสร้าง...' : '+ เพิ่มคอลัมน์'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
