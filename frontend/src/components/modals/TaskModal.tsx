// frontend/src/components/modals/TaskModal.tsx
import React, { useState, useEffect } from 'react'
import { X, Trash2, Tag as TagIcon, Users, Check, Plus } from 'lucide-react'
import { Task, Tag, BoardMember } from '../../types'
import api from '../../services/api'

interface TaskModalProps {
  isOpen: boolean
  onClose: () => void
  task?: Task | null // If null, we are in 'create' mode
  boardId: string
  columnId?: string // Required in 'create' mode
  boardTags: Tag[]
  boardMembers: BoardMember[]
  onRefresh: () => void
}

const defaultTagColor = '#6366f1'

const tagColorOptions = [
  { label: 'Red', value: '#ef4444' },
  { label: 'Orange', value: '#f97316' },
  { label: 'Yellow', value: '#eab308' },
  { label: 'Green', value: '#22c55e' },
  { label: 'Blue', value: defaultTagColor },
  { label: 'Purple', value: '#a855f7' }
]

const sortTagsByName = (tags: Tag[]) =>
  [...tags].sort((first, second) => first.name.localeCompare(second.name))

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  task,
  boardId,
  columnId,
  boardTags,
  boardMembers,
  onRefresh
}) => {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([]) // Array of tag IDs
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]) // Array of user IDs
  const [availableTags, setAvailableTags] = useState<Tag[]>(() => sortTagsByName(boardTags))
  const [newTagName, setNewTagName] = useState('')
  const [newTagColor, setNewTagColor] = useState(defaultTagColor)
  const [tagListLoading, setTagListLoading] = useState(false)
  const [tagSaving, setTagSaving] = useState(false)
  const [deletingTagId, setDeletingTagId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isEdit = !!task

  useEffect(() => {
    if (isOpen) {
      if (task) {
        setTitle(task.title)
        setDescription(task.description || '')
        setSelectedTags(task.tags.map(t => t.id))
        setSelectedAssignees(task.assignees.map(a => a.id))
      } else {
        setTitle('')
        setDescription('')
        setSelectedTags([])
        setSelectedAssignees([])
      }
      setNewTagName('')
      setNewTagColor(defaultTagColor)
      setDeletingTagId(null)
      setError(null)
    }
  }, [isOpen, task])


  useEffect(() => {
    if (!isOpen) return

    let active = true

    const fetchBoardTags = async () => {
      try {
        setTagListLoading(true)
        const res = await api.get<Tag[]>(`/boards/${boardId}/tags`)
        if (active) setAvailableTags(sortTagsByName(res.data))
      } catch (err: any) {
        if (active) setError(err.response?.data?.detail || 'Unable to load tags for this board.')
      } finally {
        if (active) setTagListLoading(false)
      }
    }

    fetchBoardTags()

    return () => {
      active = false
    }
  }, [boardId, isOpen])

  if (!isOpen) return null

  // Helper to check if a tag is attached
  const isTagSelected = (tagId: string) => selectedTags.includes(tagId)
  
  // Helper to check if a user is assigned
  const isAssigneeSelected = (userId: string) => selectedAssignees.includes(userId)

  // Handle Tag toggle
  const handleTagToggle = async (tagId: string) => {
    if (!isEdit) {
      // Local state toggle for new task creation
      setSelectedTags(prev =>
        prev.includes(tagId) ? prev.filter(id => id !== tagId) : [...prev, tagId]
      )
      return
    }

    try {
      setLoading(true)
      if (isTagSelected(tagId)) {
        await api.delete(`/boards/${boardId}/tasks/${task.id}/tags/${tagId}`)
        setSelectedTags(prev => prev.filter(id => id !== tagId))
      } else {
        await api.post(`/boards/${boardId}/tasks/${task.id}/tags`, { tag_id: tagId })
        setSelectedTags(prev => [...prev, tagId])
      }
      onRefresh()
      const updated = await api.get<Tag[]>(`/boards/${boardId}/tags`)
      setAvailableTags(sortTagsByName(updated.data))
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการตั้งค่าแท็ก')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateTag = async () => {
    const name = newTagName.trim()
    if (!name || tagSaving) return

    try {
      setTagSaving(true)
      setError(null)
      const res = await api.post<Tag>(`/boards/${boardId}/tags`, {
        name,
        color: newTagColor
      })
      setAvailableTags(prev => sortTagsByName([...prev, res.data]))
      setNewTagName('')
      setNewTagColor(defaultTagColor)
      onRefresh()
      const updated = await api.get<Tag[]>(`/boards/${boardId}/tags`)
setAvailableTags(sortTagsByName(updated.data))
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Unable to create this tag.')
    } finally {
      setTagSaving(false)
    }
  }

  const handleDeleteTag = async (tag: Tag) => {
    if (!window.confirm(`Delete tag "${tag.name}"?`)) return

    try {
      setDeletingTagId(tag.id)
      setError(null)
      await api.delete(`/boards/${boardId}/tags/${tag.id}`)
      setAvailableTags(prev => prev.filter(item => item.id !== tag.id))
      setSelectedTags(prev => prev.filter(id => id !== tag.id))
      onRefresh()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Unable to delete this tag.')
    } finally {
      setDeletingTagId(null)
    }
  }

  // Handle Assignee toggle
  const handleAssigneeToggle = async (userId: string) => {
    if (!isEdit) {
      // Local state toggle for new task creation
      setSelectedAssignees(prev =>
        prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
      )
      return
    }

    try {
      setLoading(true)
      if (isAssigneeSelected(userId)) {
        await api.delete(`/boards/${boardId}/tasks/${task.id}/assignees/${userId}`)
        setSelectedAssignees(prev => prev.filter(id => id !== userId))
      } else {
        await api.post(`/boards/${boardId}/tasks/${task.id}/assignees`, { user_id: userId })
        setSelectedAssignees(prev => [...prev, userId])
      }
      onRefresh()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการมอบหมายงาน')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('กรุณากรอกหัวข้องาน')
      return
    }

    try {
      setLoading(true)
      setError(null)

      if (isEdit && task) {
        // 1. Update task title & description
        await api.patch(`/boards/${boardId}/tasks/${task.id}`, {
          title: title.trim(),
          description: description.trim()
        })
      } else {
        if (!columnId) return
        // 1. Create task
        const res = await api.post(`/boards/${boardId}/columns/${columnId}/tasks`, {
          title: title.trim(),
          description: description.trim()
        })
        const createdTask = res.data

        // 2. Attach tags sequentially
        for (const tagId of selectedTags) {
          await api.post(`/boards/${boardId}/tasks/${createdTask.id}/tags`, { tag_id: tagId })
        }

        // 3. Attach assignees sequentially
        for (const userId of selectedAssignees) {
          await api.post(`/boards/${boardId}/tasks/${createdTask.id}/assignees`, { user_id: userId })
        }
      }

      onRefresh()
      onClose()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!task) return
    try {
      setLoading(true)
      setError(null)
      await api.delete(`/boards/${boardId}/tasks/${task.id}`)
      onRefresh()
      onClose()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'เกิดข้อผิดพลาดในการลบงาน')
    } finally {
      setLoading(false)
    }
  }

  // Get matching style class name for predefined tags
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

  // Helper for name-based avatar pastel background colors
  const avatarBg = (name: string) => {
    const colors = ['#DBEAFE', '#BAE6FD', '#CCFBF1', '#E2E8F0', '#D1FAE5', '#FEF3C7']
    let h = 0
    for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h)
    return colors[Math.abs(h) % colors.length]
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-2xl shadow-slate-950/20 animate-scale-in dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4.5 shrink-0 z-10">
          <h3 className="text-lg font-bold font-heading text-slate-950 dark:text-white">
            {isEdit ? 'แก้ไขรายละเอียดงาน' : 'เพิ่มงานใหม่'}
          </h3>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-blue-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 text-xs font-semibold text-danger bg-danger/10 rounded-2xl border border-danger/20 shrink-0 z-10">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="z-10 flex-1 overflow-y-auto pr-1">
          <div className="task-modal-grid">
            <div className="space-y-4">
              {/* Title */}
              <div>
            <label className="mb-2 block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              หัวข้องาน
            </label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="เช่น ออกแบบหน้าหลัก, ทำ API..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold text-slate-950 placeholder-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-400 dark:focus:border-blue-400 dark:focus:bg-slate-800 dark:focus:ring-blue-500/20"
              disabled={loading}
              autoFocus
            />
              </div>

              {/* Description */}
              <div>
            <label className="mb-2 block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              คำอธิบายรายละเอียด
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="อธิบายรายละเอียดงานที่จะต้องทำ..."
              rows={3}
              className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold text-slate-950 placeholder-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-400 dark:focus:border-blue-400 dark:focus:bg-slate-800 dark:focus:ring-blue-500/20"
              disabled={loading}
            />
              </div>
            </div>

            <div className="space-y-4 rounded-[24px] border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/55 sm:p-4">
              {/* Tag Picker */}
              <div>
            <label className="mb-2 flex items-center text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <TagIcon className="mr-1 h-3.5 w-3.5 text-blue-600 dark:text-blue-300" />
              <span>ติดแท็กงาน (คลิกสลับเพื่อเลือก)</span>
            </label>
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900/70">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8.75rem_auto]">
                <input
                  type="text"
                  value={newTagName}
                  onChange={event => setNewTagName(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      handleCreateTag()
                    }
                  }}
                  placeholder="New tag name"
                  className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-950 placeholder-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-400 dark:focus:ring-blue-500/20"
                  disabled={tagSaving || tagListLoading}
                />
                <label className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 transition-all focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:focus-within:border-blue-400 dark:focus-within:ring-blue-500/20">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: newTagColor }}
                  />
                  <span className="sr-only">Tag color</span>
                  <select
                    value={newTagColor}
                    onChange={event => setNewTagColor(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent py-2 outline-none"
                    disabled={tagSaving || tagListLoading}
                  >
                    {tagColorOptions.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={handleCreateTag}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#123B7A] px-3 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#0D2E61] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-700 dark:disabled:text-slate-500"
                  disabled={!newTagName.trim() || tagSaving || tagListLoading}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{tagSaving ? 'Adding...' : 'Add Tag'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                {tagListLoading ? (
                  <span className="p-1 text-xs italic text-slate-400">Loading tags...</span>
                ) : availableTags.length === 0 ? (
                  <span className="text-xs text-gray-400 italic p-1">ไม่มีแท็กในบอร์ดนี้</span>
                ) : (
                  availableTags.map(tag => {
                    const selected = isTagSelected(tag.id)
                    const styleClass = getTagStyleClass(tag.name)
                    
                    return (
                      <div
                        key={tag.id}
                        className="inline-flex min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
                      >
                        <button
                          type="button"
                          onClick={() => handleTagToggle(tag.id)}
                          className={`inline-flex min-w-0 items-center gap-1.5 px-2.5 py-1 text-xs font-bold tracking-wide transition-all ${
                            selected
                              ? styleClass
                                ? `${styleClass} text-slate-950`
                                : 'bg-blue-600 text-white'
                              : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-blue-200'
                          }`}
                          disabled={loading || tagSaving || tagListLoading || !!deletingTagId}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/80 shadow-sm"
                            style={{ backgroundColor: tag.color }}
                          />
                          <span className="truncate">{tag.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTag(tag)}
                          className="inline-flex w-7 shrink-0 items-center justify-center border-l border-slate-200 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:text-slate-300 dark:border-slate-700 dark:hover:bg-red-500/10"
                          aria-label={`Delete tag ${tag.name}`}
                          title={`Delete ${tag.name}`}
                          disabled={loading || tagSaving || tagListLoading || !!deletingTagId}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
              </div>

              {/* Assignees Picker */}
              <div>
            <label className="mb-2 flex items-center text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Users className="mr-1 h-3.5 w-3.5 text-blue-600 dark:text-blue-300" />
              <span>มอบหมายงาน (ติ๊กเลือกสมาชิก)</span>
            </label>
            <div className="max-h-44 overflow-y-auto divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-slate-100 p-3 dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900/65"
                 style={{ scrollbarWidth: 'thin', scrollbarColor: '#60A5FA transparent' }}>
              {boardMembers.length === 0 ? (
                <p className="text-xs text-gray-400 italic text-center py-2">ไม่มีสมาชิกให้ระบุงาน</p>
              ) : (
                boardMembers.map(m => {
                  const selected = isAssigneeSelected(m.id)
                  return (
                    <div
                      key={m.id}
                      onClick={() => handleAssigneeToggle(m.id)}
                      className="group flex cursor-pointer items-center justify-between rounded-xl px-2 py-2 transition-colors hover:bg-white dark:hover:bg-slate-800"
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <div
                          style={{ backgroundColor: avatarBg(m.name) }}
                          className="flex items-center justify-center w-8 h-8 rounded-xl text-[#5C4D5C] font-extrabold text-xs shrink-0 shadow-sm"
                        >
                          {m.name.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {m.name}
                        </span>
                      </div>
                      
                      <div className={`w-5.5 h-5.5 rounded-xl border flex items-center justify-center transition-all ${
                        selected
                          ? 'border-blue-500 bg-blue-500 text-white'
                          : 'border-slate-300 bg-white text-transparent group-hover:border-blue-400 dark:border-slate-600 dark:bg-slate-800'
                      }`}>
                        {selected && <Check className="w-3.5 h-3.5 stroke-[3px]" />}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="mt-5 flex shrink-0 items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-700">
            {isEdit ? (
              <button
                type="button"
                onClick={handleDelete}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-danger hover:bg-danger/10 transition-colors"
                disabled={loading}
              >
                <Trash2 className="w-4 h-4" />
                <span>ลบงานนี้</span>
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
      </div>
    </div>
  )
}
