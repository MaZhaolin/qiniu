import { useCallback, useRef, useState, useEffect } from 'react'
import { useAppStore } from '../stores/app-store'
import {
  Upload,
  X,
  FileUp,
  FolderUp,
  Check,
  AlertCircle,
  Loader2,
  ChevronUp,
  ChevronDown,
  RefreshCw
} from 'lucide-react'
import { cn, getFileName, formatFileSize } from '../lib/utils'

interface SpeedTracker {
  lastUploaded: number
  lastTime: number
  speeds: number[]
}

export default function UploadPanel() {
  const {
    showUploadPanel,
    setShowUploadPanel,
    currentBucket,
    currentPrefix,
    uploadTasks,
    addUploadTask,
    updateUploadTask,
    removeUploadTask,
    addToast
  } = useAppStore()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const speedTrackers = useRef<Map<string, SpeedTracker>>(new Map())

  // 监听上传进度
  useEffect(() => {
    if (!window.api.onUploadProgress) return

    try {
      const cleanup = window.api.onUploadProgress(({ taskId, uploaded, total }) => {
        updateUploadTask(taskId, { progress: uploaded, total })

        // 计算上传速度
        const now = Date.now()
        let tracker = speedTrackers.current.get(taskId)
        if (!tracker) {
          tracker = { lastUploaded: uploaded, lastTime: now, speeds: [] }
          speedTrackers.current.set(taskId, tracker)
        } else {
          const timeDiff = (now - tracker.lastTime) / 1000
          if (timeDiff > 0) {
            const bytesDiff = uploaded - tracker.lastUploaded
            const currentSpeed = bytesDiff / timeDiff

            // 保存最近 5 个速度样本，取平均值
            tracker.speeds.push(currentSpeed)
            if (tracker.speeds.length > 5) {
              tracker.speeds.shift()
            }
            const avgSpeed = tracker.speeds.reduce((a, b) => a + b, 0) / tracker.speeds.length

            updateUploadTask(taskId, { speed: avgSpeed })
            tracker.lastUploaded = uploaded
            tracker.lastTime = now
          }
        }
      })

      return cleanup
    } catch (e) {
      console.error('Failed to setup upload progress listener:', e)
    }
  }, [updateUploadTask])

  const uploadFile = useCallback(
    async (filePath: string, key: string, taskId: string) => {
      updateUploadTask(taskId, { status: 'uploading', progress: 0, total: 0, speed: 0 })
      speedTrackers.current.delete(taskId)

      try {
        const res = await window.api.uploadFile(taskId, currentBucket, filePath, key)
        if (res.success) {
          updateUploadTask(taskId, { status: 'done', progress: 100, speed: 0 })
        } else {
          updateUploadTask(taskId, { status: 'error', error: res.error, speed: 0 })
        }
      } catch (e: any) {
        updateUploadTask(taskId, { status: 'error', error: e.message, speed: 0 })
      }
    },
    [currentBucket, updateUploadTask]
  )

  const retryUpload = useCallback(
    (taskId: string) => {
      const task = uploadTasks.find((t) => t.id === taskId)
      if (!task) return
      updateUploadTask(taskId, { status: 'pending', error: undefined, progress: 0, total: 0, speed: 0 })
      uploadFile(task.filePath, task.key, taskId)
    },
    [uploadTasks, updateUploadTask, uploadFile]
  )

  const handleFiles = useCallback(
    (paths: string[]) => {
      for (const filePath of paths) {
        const fileName = filePath.split('/').pop() || filePath.split('\\').pop() || filePath
        const key = currentPrefix + fileName
        const taskId = Date.now().toString() + Math.random().toString(36).slice(2)
        addUploadTask({
          id: taskId,
          fileName,
          key,
          filePath,
          status: 'pending',
          progress: 0,
          total: 0,
          speed: 0
        })
        uploadFile(filePath, key, taskId)
      }
    },
    [currentPrefix, addUploadTask, uploadFile]
  )

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const files = e.dataTransfer.files
    if (files.length === 0) return

    const paths: string[] = []
    for (let i = 0; i < files.length; i++) {
      const file = files[i] as any
      if (file.path) {
        paths.push(file.path)
      }
    }
    if (paths.length > 0) {
      handleFiles(paths)
    }
  }

  const handleSelectFiles = async () => {
    const res = await window.api.selectFiles()
    if (res.success && res.data) {
      handleFiles(res.data)
    }
  }

  const handleSelectFolder = () => {
    folderInputRef.current?.click()
  }

  const doneCount = uploadTasks.filter((t) => t.status === 'done').length
  const errorCount = uploadTasks.filter((t) => t.status === 'error').length
  const activeCount = uploadTasks.filter((t) => t.status === 'uploading' || t.status === 'pending').length

  if (!showUploadPanel) return null

  return (
    <div className="shrink-0 border-t border-gray-100 bg-white animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between h-10 px-4 border-b border-gray-50">
        <div className="flex items-center gap-2 text-sm">
          <Upload className="w-3.5 h-3.5 text-primary-500" />
          <span className="font-medium text-gray-700">上传文件</span>
          {uploadTasks.length > 0 && (
            <span className="text-xs text-gray-400">
              {doneCount}/{uploadTasks.length} 完成
              {errorCount > 0 && <span className="text-red-400 ml-1">{errorCount} 失败</span>}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1 rounded text-gray-400 hover:text-gray-600 transition-colors"
          >
            {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setShowUploadPanel(false)}
            className="p-1 rounded text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4">
          {/* Drop zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              'border-2 border-dashed rounded-xl p-6 text-center transition-all',
              isDragging
                ? 'border-primary-400 bg-primary-50'
                : 'border-gray-200 hover:border-gray-300'
            )}
          >
            <div className="flex flex-col items-center gap-2">
              <FileUp className={cn('w-8 h-8', isDragging ? 'text-primary-500' : 'text-gray-300')} />
              <p className="text-sm text-gray-500">
                拖拽文件或文件夹到此处上传
              </p>
              <div className="flex items-center gap-2 mt-1">
                <button
                  onClick={handleSelectFiles}
                  className="h-8 px-4 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-medium transition-all flex items-center gap-1.5"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  选择文件
                </button>
                <button
                  onClick={handleSelectFolder}
                  className="h-8 px-4 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 text-xs font-medium transition-all flex items-center gap-1.5"
                >
                  <FolderUp className="w-3.5 h-3.5" />
                  选择文件夹
                </button>
              </div>
            </div>
          </div>

          {/* Upload task list */}
          {uploadTasks.length > 0 && (
            <div className="mt-3 max-h-48 overflow-y-auto space-y-2">
              {uploadTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-col gap-1 p-2 rounded-lg bg-gray-50 text-xs"
                >
                  <div className="flex items-center gap-2">
                    {task.status === 'uploading' || task.status === 'pending' ? (
                      <Loader2 className="w-3.5 h-3.5 text-primary-500 animate-spin shrink-0" />
                    ) : task.status === 'done' ? (
                      <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    )}
                    <span className="flex-1 truncate text-gray-600">{task.fileName}</span>

                    {/* 速率显示 */}
                    {(task.status === 'uploading' && task.speed > 0) && (
                      <span className="text-gray-400 shrink-0">
                        {formatFileSize(task.speed)}/s
                      </span>
                    )}

                    {/* 重试按钮 */}
                    {task.status === 'error' && (
                      <button
                        onClick={() => retryUpload(task.id)}
                        className="text-blue-500 hover:text-blue-600 transition-colors shrink-0 p-0.5"
                        title="重新上传"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => removeUploadTask(task.id)}
                      className="text-gray-300 hover:text-gray-500 transition-colors shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  {/* 进度条 */}
                  {(task.status === 'uploading' || task.status === 'pending') && task.total > 0 && (
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary-500 rounded-full transition-all duration-100"
                          style={{ width: `${Math.min(100, (task.progress / task.total) * 100)}%` }}
                        />
                      </div>
                      <span className="text-gray-400 shrink-0">
                        {formatFileSize(task.progress)} / {formatFileSize(task.total)}
                      </span>
                    </div>
                  )}

                  {/* 已完成进度条 */}
                  {task.status === 'done' && task.total > 0 && (
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 rounded-full" style={{ width: '100%' }} />
                      </div>
                      <span className="text-gray-400 shrink-0">{formatFileSize(task.total)}</span>
                    </div>
                  )}

                  {/* 错误信息 */}
                  {task.error && (
                    <span className="text-red-400 truncate" title={task.error}>
                      {task.error}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
