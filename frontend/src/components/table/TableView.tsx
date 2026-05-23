import React, { useState, useMemo } from 'react'
import { Search, Filter, ArrowUpDown, Edit2, Trash2, Calendar, ArrowLeft, ArrowRight, Info } from 'lucide-react'
import { Board, Task } from '../../types'
import api from '../../services/api'

interface TableViewProps {
  board: Board
  onRefresh: () => void
  onEditTask: (task: Task) => void
}

type SortField = 'title' | 'status' | 'date'
type SortOrder = 'asc' | 'desc'

const getColumnPillClass = (name: string) => {
  const n = name.toLowerCase().trim()
  if (n.includes('todo') || n.includes('to do') || n.includes('งานใหม่')) return 'p-todo'
  if (n.includes('progress') || n.includes('doing') || n.includes('กำลังทำ')) return 'p-doing'
  if (n.includes('review') || n.includes('ตรวจ') || n.includes('สอบ')) return 'p-review'
  if (n.includes('done') || n.includes('เสร็จ') || n.includes('สำเร็จ')) return 'p-done'
  return 'p-todo'
}

const getTagStyleClass = (name: string) => {
  const n = name.toLowerCase()
  if (n.includes('feat')) return 'tg-feat'
  if (n.includes('bug')) return 'tg-bug'
  if (n.includes('design')) return 'tg-design'
  if (n.includes('backend') || n.includes('be')) return 'tg-be'
  if (n.includes('review') || n.includes('rev')) return 'tg-rev'
  if (n.includes('high') || n.includes('hi')) return 'tg-hi'
  return ''
}

const avatarBg = (name: string) => {
  const colors = ['#DBEAFE', '#BAE6FD', '#CCFBF1', '#E2E8F0', '#D1FAE5', '#FEF3C7']
  let h = 0
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h)
  return colors[Math.abs(h) % colors.length]
}

export const TableView: React.FC<TableViewProps> = ({ board, onRefresh, onEditTask }) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL') // 'ALL' or Column ID
  const [sortField, setSortField] = useState<SortField>('title')
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)

  const [error, setError] = useState<string | null>(null)

  // Get all tasks on the board
  const allTasks = useMemo(() => {
    const list: (Task & { columnName: string; columnPosition: number })[] = []
    board.columns.forEach(col => {
      col.tasks.forEach(t => {
        list.push({
          ...t,
          columnName: col.name,
          columnPosition: col.position
        })
      })
    })
    return list
  }, [board])

  // Filter and Search Tasks
  const filteredTasks = useMemo(() => {
    return allTasks
      .filter(task => {
        // Status filter
        if (statusFilter !== 'ALL' && task.column_id !== statusFilter) return false
        
        // Search query filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase()
          const titleMatch = task.title.toLowerCase().includes(q)
          const descMatch = task.description?.toLowerCase().includes(q) || false
          const tagMatch = task.tags.some(tag => tag.name.toLowerCase().includes(q))
          const assigneeMatch = task.assignees.some(a => a.name.toLowerCase().includes(q))
          
          return titleMatch || descMatch || tagMatch || assigneeMatch
        }
        
        return true
      })
  }, [allTasks, statusFilter, searchQuery])

  // Sort Tasks
  const sortedTasks = useMemo(() => {
    const sorted = [...filteredTasks]
    sorted.sort((a, b) => {
      let valA: any = ''
      let valB: any = ''

      if (sortField === 'title') {
        valA = a.title.toLowerCase()
        valB = b.title.toLowerCase()
      } else if (sortField === 'status') {
        valA = a.columnPosition
        valB = b.columnPosition
      } else if (sortField === 'date') {
        valA = new Date(a.created_at || 0).getTime()
        valB = new Date(b.created_at || 0).getTime()
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1
      return 0
    })
    return sorted
  }, [filteredTasks, sortField, sortOrder])

  // Paginated Tasks
  const paginatedTasks = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return sortedTasks.slice(startIndex, startIndex + pageSize)
  }, [sortedTasks, currentPage, pageSize])

  const totalPages = Math.ceil(sortedTasks.length / pageSize) || 1

  // Handle Sort header click
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortOrder('asc')
    }
    setCurrentPage(1)
  }

  // Handle task delete
  const handleDeleteTask = async (taskId: string) => {
    if (!window.confirm('คุณแน่ใจหรือไม่ที่จะลบงานนี้?')) return
    try {
      setError(null)
      await api.delete(`/boards/${board.id}/tasks/${taskId}`)
      onRefresh()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการลบงาน')
    }
  }

  return (
    <div className="flex h-full flex-col px-4 pb-6 text-left sm:px-6">
      {error && (
        <div className="mb-4.5 p-3 text-xs font-semibold text-danger bg-danger/10 border border-danger/20 rounded-xl">
          {error}
        </div>
      )}

      {/* Toolbar / Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 shrink-0 glass-premium p-4 rounded-3xl">
        
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-blue-300 dark:text-blue-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value)
              setCurrentPage(1)
            }}
            placeholder="ค้นหาชื่องาน, คำอธิบาย, สมาชิก, แท็ก..."
            className="w-full pl-12 pr-4 py-2.5 text-sm rounded-2xl border-2 border-blue-100/70 bg-white/80 dark:border-slate-700 dark:bg-black/20 text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:border-blue-400 focus:bg-white dark:focus:bg-black/35 focus:ring-2 focus:ring-blue-200/60 transition-all font-medium"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-3 shrink-0">
          <div className="flex items-center space-x-2 text-xs font-bold text-gray-400 dark:text-slate-400 uppercase tracking-wider font-heading">
            <Filter className="w-4 h-4 text-blue-500" />
            <span>ตัวกรองสถานะ:</span>
          </div>

          <select
            value={statusFilter}
            onChange={e => {
              setStatusFilter(e.target.value)
              setCurrentPage(1)
            }}
            className="px-4 py-2.5 text-xs font-bold rounded-2xl border-2 border-blue-100/70 bg-white/80 dark:border-slate-700 dark:bg-black/20 text-gray-700 dark:text-gray-200 focus:outline-none focus:border-blue-400 focus:bg-white dark:focus:bg-black/35 focus:ring-2 focus:ring-blue-200/60 transition-all cursor-pointer font-heading"
          >
            <option value="ALL">ทั้งหมด ({allTasks.length})</option>
            {board.columns.map(col => (
              <option key={col.id} value={col.id} className="bg-white dark:bg-[#1E141E] text-gray-800 dark:text-white">
                {col.name} ({col.tasks.length})
              </option>
            ))}
          </select>

          {/* Page size picker */}
          <select
            value={pageSize}
            onChange={e => {
              setPageSize(Number(e.target.value))
              setCurrentPage(1)
            }}
            className="px-3 py-2.5 text-xs font-bold rounded-2xl border-2 border-blue-100/70 bg-white/80 dark:border-slate-700 dark:bg-black/20 text-gray-700 dark:text-gray-200 focus:outline-none focus:border-blue-400 focus:bg-white dark:focus:bg-black/35 focus:ring-2 focus:ring-blue-200/60 transition-all cursor-pointer font-heading"
          >
            <option value={5} className="bg-white dark:bg-[#1E141E] text-gray-800 dark:text-white">5 แถว</option>
            <option value={8} className="bg-white dark:bg-[#1E141E] text-gray-800 dark:text-white">8 แถว</option>
            <option value={15} className="bg-white dark:bg-[#1E141E] text-gray-800 dark:text-white">15 แถว</option>
            <option value={25} className="bg-white dark:bg-[#1E141E] text-gray-800 dark:text-white">25 แถว</option>
          </select>
        </div>
      </div>

      {/* Table Card wrapper */}
      <div className="flex-1 min-h-[300px] overflow-hidden rounded-3xl border border-white/50 dark:border-white/10 glass-premium shadow-glass flex flex-col animate-slide-up">
        <div className="flex-1 overflow-x-auto">
          <table className="w-full min-w-[700px] table-fixed divide-y divide-blue-100/60 dark:divide-white/5">
            {/* Header */}
            <thead className="bg-white/20 dark:bg-black/10 select-none">
              <tr>
                <th
                  onClick={() => handleSort('title')}
                  className="w-[35%] px-6 py-3.5 text-left text-xs font-bold text-gray-400 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100/50 dark:hover:bg-[#2e3252]/40 transition-colors"
                >
                  <div className="flex items-center space-x-1">
                    <span>ชื่องาน</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                  </div>
                </th>
                
                <th
                  onClick={() => handleSort('status')}
                  className="w-[18%] px-6 py-3.5 text-left text-xs font-bold text-gray-400 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100/50 dark:hover:bg-[#2e3252]/40 transition-colors"
                >
                  <div className="flex items-center space-x-1">
                    <span>สถานะ</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                  </div>
                </th>

                <th className="w-[18%] px-6 py-3.5 text-left text-xs font-bold text-gray-400 dark:text-gray-400 uppercase tracking-wider">
                  แท็กสีประเภท
                </th>

                <th className="w-[15%] px-6 py-3.5 text-left text-xs font-bold text-gray-400 dark:text-gray-400 uppercase tracking-wider">
                  ผู้รับผิดชอบ
                </th>

                <th
                  onClick={() => handleSort('date')}
                  className="w-[14%] px-6 py-3.5 text-left text-xs font-bold text-gray-400 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100/50 dark:hover:bg-[#2e3252]/40 transition-colors"
                >
                  <div className="flex items-center space-x-1">
                    <span>วันที่สร้าง</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                  </div>
                </th>

                <th className="w-[10%] px-6 py-3.5 text-center text-xs font-bold text-gray-400 dark:text-gray-400 uppercase tracking-wider">
                  จัดการ
                </th>
              </tr>
            </thead>

            {/* Body */}
            <tbody className="divide-y divide-gray-100 dark:divide-[#2e3252] bg-transparent">
              {paginatedTasks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-gray-400 dark:text-gray-500">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Info className="w-8 h-8 stroke-[1.5]" />
                      <p className="text-sm font-semibold">ไม่พบข้อมูลรายการงานในระบบ</p>
                      <p className="text-xs text-gray-400">กรุณาลองเปลี่ยนคำค้นหาหรือตั้งค่าตัวกรองใหม่</p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedTasks.map(task => {
                  const pillClass = getColumnPillClass(task.columnName)
                  const createdDate = task.created_at
                    ? new Date(task.created_at).toLocaleDateString('th-TH', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric'
                      })
                    : '-'

                  return (
                    <tr
                      key={task.id}
                      className="hover:bg-gray-50/40 dark:hover:bg-[#2e3252]/15 transition-colors group"
                    >
                      {/* Title */}
                      <td className="px-6 py-4 truncate">
                        <div className="flex flex-col min-w-0">
                          <span
                            onClick={() => onEditTask(task)}
                            className="text-sm font-semibold text-gray-800 dark:text-gray-100 cursor-pointer hover:text-accent hover:underline truncate"
                          >
                            {task.title}
                          </span>
                          {task.description && (
                            <span className="text-xs text-gray-400 truncate mt-0.5 max-w-full">
                              {task.description}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2.5 py-0.7 rounded-lg text-[10px] font-extrabold tracking-wide uppercase ${pillClass}`}>
                          {task.columnName}
                        </span>
                      </td>

                      {/* Tag */}
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1 max-w-full">
                          {task.tags && task.tags.length > 0 ? (
                            task.tags.map(t => (
                              <span
                                key={t.id}
                                className={`px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider shrink-0 ${getTagStyleClass(t.name)}`}
                              >
                                {t.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-gray-300 dark:text-gray-600">-</span>
                          )}
                        </div>
                      </td>

                      {/* Assignees */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        {task.assignees && task.assignees.length > 0 ? (
                          <div className="flex -space-x-1.5 overflow-hidden">
                            {task.assignees.map(user => (
                              <div
                                key={user.id}
                                title={user.name}
                                style={{ backgroundColor: avatarBg(user.name) }}
                                className="flex items-center justify-center w-7 h-7 rounded-xl text-[#5C4D5C] font-extrabold text-[10px] border-2 border-white dark:border-[#1E141E] shadow-sm select-none"
                              >
                                {user.name.slice(0, 2).toUpperCase()}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic font-medium">ไม่มีผู้รับผิดชอบ</span>
                        )}
                      </td>

                      {/* Created At */}
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-400 dark:text-gray-400">
                        <div className="flex items-center space-x-1.5">
                          <Calendar className="w-3.5 h-3.5 text-gray-400/80" />
                          <span>{createdDate}</span>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center space-x-1 md:opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => onEditTask(task)}
                            title="แก้ไขรายละเอียดงาน"
                            className="p-1.5 text-gray-400 hover:text-accent dark:hover:text-accent rounded-lg hover:bg-gray-100 dark:hover:bg-[#2e3252]/40 transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteTask(task.id)}
                            title="ลบงานนี้"
                            className="p-1.5 text-gray-400 hover:text-danger rounded-lg hover:bg-gray-100 dark:hover:bg-[#2e3252]/40 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="px-6 py-4 border-t border-blue-100/70 dark:border-white/5 bg-white/20 dark:bg-black/10 flex items-center justify-between shrink-0 flex-col sm:flex-row gap-3">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            แสดงผล {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, sortedTasks.length)} จากทั้งหมด <span className="text-blue-700 dark:text-blue-300 font-extrabold">{sortedTasks.length}</span> รายการงาน
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-xl border border-blue-200/70 dark:border-white/5 hover:bg-white/40 dark:hover:bg-white/5 disabled:opacity-40 disabled:hover:bg-transparent text-slate-500 dark:text-slate-400 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            
            {Array.from({ length: totalPages }).map((_, index) => {
              const pNum = index + 1
              return (
                <button
                  key={pNum}
                  onClick={() => setCurrentPage(pNum)}
                  className={`w-8.5 h-8.5 text-xs font-bold rounded-xl transition-all ${
                    currentPage === pNum
                      ? 'bg-gradient-to-r from-[#123B7A] to-blue-600 text-white shadow-premium'
                      : 'border border-blue-200/70 dark:border-white/5 hover:bg-white/40 dark:hover:bg-white/5 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {pNum}
                </button>
              )
            })}

            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-xl border border-blue-200/70 dark:border-white/5 hover:bg-white/40 dark:hover:bg-white/5 disabled:opacity-40 disabled:hover:bg-transparent text-slate-500 dark:text-slate-400 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
