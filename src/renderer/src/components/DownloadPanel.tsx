import { useEffect } from 'react'
import { useAppStore, DownloadTask } from '../stores/app-store'
import {
  Download,
  X,
  Check,
  AlertCircle,
  Loader2,
  ChevronUp,
  ChevronDown,
  Trash2,
  FolderOpen
} from 'lucide-react'
import { cn, formatFileSize } from '../lib/utils'
import { useState } from 'react'

function ProgressBar({ received, total }: { received: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0
  return (
    <div className="flex items-center gap-2 flex-1 min-w-0">
      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-primary-500 rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[10px] text-gray-400 w-10 text-right shrink-0">
        {total > 0 ? `${pct}%` : '...'}
      </span>
    </div>
  )
}

function TaskRow({ task }: { task: DownloadTask }) {
  const { removeDownloadTask } = useAppStore()

  return (
    <div className="flex items-center gap-2 h-9 px-3 rounded-lg bg-gray-50/80 text-xs group">
      <div className="shrink-0">
        {task.status === 'downloading' || task.status === 'pending' ? (
          <Loader2 className="w-3.5 h-3.5 text-primary-500 animate-spin" />
        ) : task.status === 'done' ? (
          <Check className="w-3.5 h-3.5 text-green-500" />
        ) : (
          <AlertCircle className="w-3.5 h-3.5 text-red-400" />
        )}
      </div>
      <span className="truncate text-gray-600 min-w-0 max-w-[140px]" title={task.fileName}>
        {task.fileName}
      </span>
      {task.status === 'downloading' ? (
        <ProgressBar received={task.received} total={task.total} />
      ) : task.status === 'done' ? (
        <span className="flex-1 text-right text-gray-300">{formatFileSize(task.total || task.received)}</span>
      ) : task.status === 'error' ? (
        <span className="flex-1 text-right text-red-400 truncate" title={task.error}>
          {task.error || '下载失败'}
        </span>
      ) : (
        <span className="flex-1 text-right text-gray-300">等待中</span>
      )}
      <button
        onClick={() => removeDownloadTask(task.id)}
        className="text-gray-200 hover:text-gray-500 transition-colors shrink-0 opacity-0 group-hover:opacity-100"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  )
}

export default function DownloadPanel() {
  const { showDownloadPanel, setShowDownloadPanel, downloadTasks, clearDoneDownloads, updateDownloadTask } =
    useAppStore()
  const [collapsed, setCollapsed] = useState(false)

  // Listen for progress events from main process
  useEffect(() => {
    const unsubscribe = window.api.onDownloadProgress((data) => {
      const task = useAppStore.getState().downloadTasks.find((t) => t.id === data.taskId)
      if (task && (task.status === 'done' || task.status === 'error')) return
      updateDownloadTask(data.taskId, {
        received: data.received,
        total: data.total,
        status: 'downloading'
      })
    })
    return unsubscribe
  }, [updateDownloadTask])

  const doneCount = downloadTasks.filter((t) => t.status === 'done').length
  const errorCount = downloadTasks.filter((t) => t.status === 'error').length
  const activeCount = downloadTasks.filter(
    (t) => t.status === 'downloading' || t.status === 'pending'
  ).length

  if (!showDownloadPanel || downloadTasks.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 w-96 bg-white rounded-xl shadow-lg border border-gray-100 animate-slide-up z-50 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between h-11 px-4 border-b border-gray-50">
        <div className="flex items-center gap-2 text-sm">
          <Download className="w-3.5 h-3.5 text-primary-500" />
          <span className="font-medium text-gray-700">下载列表</span>
          <span className="text-xs text-gray-400">
            {activeCount > 0 && `${activeCount} 进行中`}
            {activeCount > 0 && doneCount > 0 && ' · '}
            {doneCount > 0 && `${doneCount} 完成`}
            {errorCount > 0 && (
              <span className="text-red-400 ml-1">{errorCount} 失败</span>
            )}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          {doneCount > 0 && (
            <button
              onClick={clearDoneDownloads}
              className="p-1.5 rounded text-gray-300 hover:text-gray-500 transition-colors"
              title="清除已完成"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded text-gray-300 hover:text-gray-500 transition-colors"
          >
            {collapsed ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={() => setShowDownloadPanel(false)}
            className="p-1.5 rounded text-gray-300 hover:text-gray-500 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Task list */}
      {!collapsed && (
        <div className="p-2 max-h-64 overflow-y-auto space-y-1">
          {downloadTasks.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  )
}
