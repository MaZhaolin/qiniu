import { useEffect, useCallback, useState, useRef } from 'react'
import { useAppStore, FileItem } from '../stores/app-store'
import FileToolbar from './FileToolbar'
import FileTable from './FileTable'
import UploadPanel from './UploadPanel'
import { Loader2, Inbox } from 'lucide-react'

export default function FileExplorer() {
  const {
    currentBucket,
    currentPrefix,
    setFiles,
    setAllFiles,
    setMarker,
    setHasMore,
    setLoading,
    loading,
    hasMore,
    allFiles,
    bucketDomains,
    selectedKeys,
    addToast,
    setLinkDialogFile,
    setCurrentPrefix,
    clearSelection,
    searchPattern,
    searchRegex
  } = useAppStore()

  const [folders, setFolders] = useState<string[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const [searching, setSearching] = useState(false)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef = useRef(0) // incremented to cancel stale searches

  // Core file loader: supports both normal listing and remote search
  const loadFiles = useCallback(
    async (append = false, searchOverride?: string) => {
      if (!currentBucket) return
      const store = useAppStore.getState()
      const currentMarker = append ? store.marker : ''
      const searchTerm = searchOverride !== undefined ? searchOverride : store.searchPattern

      // When searching, we use the prefix API to search all files under currentPrefix
      // The prefix is: currentPrefix + searchTerm (for non-regex plain text search)
      // For regex search, we load ALL files and filter client-side
      const isRegexSearch = store.searchRegex && searchTerm
      const prefix = isRegexSearch ? currentPrefix : currentPrefix + (searchTerm || '')

      setLoading(true)
      try {
        const res = await window.api.listFiles(currentBucket, prefix, currentMarker, 200)
        if (res.success) {
          const data = res.data
          let items: FileItem[] = data.items || []
          const commonPrefixes = data.commonPrefixes || []

          // For regex search, apply client-side regex filter
          if (isRegexSearch) {
            try {
              const regex = new RegExp(searchTerm, 'i')
              items = items.filter((f) => regex.test(f.key))
            } catch {
              // invalid regex, show all
            }
          }

          if (append) {
            const prev = useAppStore.getState().allFiles
            const newAll = [...prev, ...items]
            setAllFiles(newAll)
            setFiles(newAll)
          } else {
            setAllFiles(items)
            setFiles(items)
            if (!searchTerm) {
              setFolders(commonPrefixes)
            } else {
              setFolders([])
            }
          }
          setMarker(data.marker || '')
          setHasMore(!!data.marker)
        } else {
          addToast(res.error || '加载失败', 'error')
        }
      } catch (e: any) {
        addToast(e.message || '加载失败', 'error')
      }
      setLoading(false)
    },
    [currentBucket, currentPrefix, setFiles, setAllFiles, setMarker, setHasMore, setLoading, addToast]
  )

  // Load all files for regex search (need to paginate through everything)
  const loadAllForRegex = useCallback(
    async (searchTerm: string) => {
      if (!currentBucket) return
      const callId = ++abortRef.current
      setSearching(true)
      setLoading(true)
      setFiles([])
      setAllFiles([])
      setFolders([])

      let allItems: FileItem[] = []
      let nextMarker = ''
      let regex: RegExp
      try {
        regex = new RegExp(searchTerm, 'i')
      } catch {
        setSearching(false)
        setLoading(false)
        return
      }

      try {
        do {
          if (abortRef.current !== callId) return // stale search cancelled
          const res = await window.api.listFiles(currentBucket, currentPrefix, nextMarker, 1000)
          if (!res.success) break
          const items = (res.data.items || []).filter((f: FileItem) => regex.test(f.key))
          allItems = [...allItems, ...items]
          nextMarker = res.data.marker || ''

          // Update UI progressively
          if (abortRef.current === callId) {
            setAllFiles([...allItems])
            setFiles([...allItems])
          }
        } while (nextMarker)
      } catch {
        // ignore
      }

      if (abortRef.current === callId) {
        setMarker('')
        setHasMore(false)
        setSearching(false)
        setLoading(false)
      }
    },
    [currentBucket, currentPrefix, setFiles, setAllFiles, setMarker, setHasMore, setLoading]
  )

  // Trigger search when searchPattern changes (debounced)
  useEffect(() => {
    if (!currentBucket) return

    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    abortRef.current++ // cancel any in-flight search

    searchTimerRef.current = setTimeout(() => {
      const store = useAppStore.getState()
      if (store.searchRegex && store.searchPattern) {
        loadAllForRegex(store.searchPattern)
      } else {
        loadFiles(false, store.searchPattern)
      }
    }, 400)

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    }
  }, [searchPattern, searchRegex])

  // Load files when bucket or prefix changes
  useEffect(() => {
    if (currentBucket) {
      const store = useAppStore.getState()
      if (store.searchPattern) {
        // Re-search in new prefix
        if (store.searchRegex) {
          loadAllForRegex(store.searchPattern)
        } else {
          loadFiles(false, store.searchPattern)
        }
      } else {
        loadFiles(false, '')
      }
    }
  }, [currentBucket, currentPrefix])

  // Infinite scroll handler
  const handleLoadMore = useCallback(() => {
    const store = useAppStore.getState()
    if (store.hasMore && !store.loading && !searching) {
      loadFiles(true, store.searchPattern)
    }
  }, [loadFiles, searching])

  const handleRefresh = async () => {
    setRefreshing(true)
    const store = useAppStore.getState()
    if (store.searchRegex && store.searchPattern) {
      await loadAllForRegex(store.searchPattern)
    } else {
      await loadFiles(false, store.searchPattern)
    }
    setRefreshing(false)
    clearSelection()
    addToast('刷新完成', 'success')
  }

  const handleFileClick = (file: FileItem) => {
    setLinkDialogFile(file)
  }

  const handleFolderClick = (prefix: string) => {
    setCurrentPrefix(prefix)
  }

  const handleBatchDownload = async () => {
    if (selectedKeys.size === 0) return
    const dirRes = await window.api.selectDirectory()
    if (!dirRes.success || !dirRes.data) return

    const domain = bucketDomains[0]
    if (!domain) {
      addToast('此存储空间未绑定域名，无法下载', 'error')
      return
    }

    const { addDownloadTask, updateDownloadTask } = useAppStore.getState()
    const savePath = dirRes.data

    // Create all download tasks first
    const tasks: { taskId: string; key: string; url: string; fileSavePath: string }[] = []
    for (const key of selectedKeys) {
      const urlRes = await window.api.getDownloadUrl(domain, key, false)
      if (urlRes.success && urlRes.data) {
        const fileName = key.split('/').pop() || key
        const taskId = Date.now().toString() + Math.random().toString(36).slice(2)
        const fileSavePath = `${savePath}/${fileName}`
        addDownloadTask({
          id: taskId,
          fileName,
          key,
          savePath: fileSavePath,
          status: 'pending',
          received: 0,
          total: 0
        })
        tasks.push({ taskId, key, url: urlRes.data, fileSavePath })
      }
    }

    clearSelection()

    // Download concurrently (max 3 at a time)
    const concurrency = 3
    let idx = 0
    const runNext = async (): Promise<void> => {
      while (idx < tasks.length) {
        const task = tasks[idx++]
        updateDownloadTask(task.taskId, { status: 'downloading' })
        try {
          const res = await window.api.downloadFile(task.taskId, task.url, task.fileSavePath)
          if (res.success) {
            updateDownloadTask(task.taskId, { status: 'done' })
          } else {
            updateDownloadTask(task.taskId, { status: 'error', error: res.error || '下载失败' })
          }
        } catch (e: any) {
          updateDownloadTask(task.taskId, { status: 'error', error: e.message || '下载失败' })
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, () => runNext()))
  }

  const handleBatchDelete = async () => {
    if (selectedKeys.size === 0) return

    const confirmed = window.confirm(`确定要删除选中的 ${selectedKeys.size} 个文件吗？此操作不可恢复。`)
    if (!confirmed) return

    try {
      const keys = Array.from(selectedKeys)
      const res = await window.api.batchDelete(currentBucket, keys)
      if (res.success) {
        addToast(`已删除 ${keys.length} 个文件`, 'success')
        clearSelection()
        loadFiles(false)
      } else {
        addToast(res.error || '删除失败', 'error')
      }
    } catch (e: any) {
      addToast(e.message || '删除失败', 'error')
    }
  }

  if (!currentBucket) {
    return (
      <div className="h-full flex flex-col">
        <div className="drag-region h-12 shrink-0" />
        <div className="flex-1 flex flex-col items-center justify-center text-gray-300">
          <Inbox className="w-12 h-12 mb-3" />
          <p className="text-sm">请在左侧选择一个存储空间</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Drag region */}
      <div className="drag-region h-12 shrink-0 flex items-end px-4 pb-0">
        <span className="text-sm font-semibold text-gray-800">{currentBucket}</span>
        <span className="text-xs text-gray-400 ml-2">
          {allFiles.length} 个文件{hasMore && '+'}{folders.length > 0 && ` · ${folders.length} 个文件夹`}
          {searching && ' · 搜索中...'}
        </span>
      </div>

      <FileToolbar
        onRefresh={handleRefresh}
        onBatchDownload={handleBatchDownload}
        onBatchDelete={handleBatchDelete}
        refreshing={refreshing}
      />

      {loading && allFiles.length === 0 && !searching ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-primary-400 animate-spin" />
        </div>
      ) : (
        <FileTable
          onFileClick={handleFileClick}
          onFolderClick={handleFolderClick}
          folders={folders}
          onLoadMore={handleLoadMore}
          hasMore={hasMore}
          loading={loading}
        />
      )}

      <UploadPanel />
    </div>
  )
}
