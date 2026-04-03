import { useMemo, useRef, useEffect, useCallback, useState } from 'react'
import { useAppStore, FileItem, SortField } from '../stores/app-store'
import { formatFileSize, formatDate, getFileName, cn } from '../lib/utils'
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Check,
  Image,
  Film,
  Music,
  FileText,
  FileArchive,
  FileCode,
  File,
  FileSpreadsheet,
  Folder,
  Loader2
} from 'lucide-react'

function FileIcon({ mimeType, isFolder }: { mimeType: string; isFolder?: boolean }) {
  if (isFolder) return <Folder className="w-4 h-4 text-primary-400" />
  const cls = 'w-4 h-4'
  if (mimeType.startsWith('image/')) return <Image className={cn(cls, 'text-pink-400')} />
  if (mimeType.startsWith('video/')) return <Film className={cn(cls, 'text-purple-400')} />
  if (mimeType.startsWith('audio/')) return <Music className={cn(cls, 'text-green-400')} />
  if (mimeType.includes('pdf')) return <FileText className={cn(cls, 'text-red-400')} />
  if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('tar'))
    return <FileArchive className={cn(cls, 'text-amber-400')} />
  if (mimeType.includes('text') || mimeType.includes('json') || mimeType.includes('javascript'))
    return <FileCode className={cn(cls, 'text-blue-400')} />
  if (mimeType.includes('sheet') || mimeType.includes('excel'))
    return <FileSpreadsheet className={cn(cls, 'text-emerald-400')} />
  return <File className={cn(cls, 'text-gray-300')} />
}

function SortIcon({
  field,
  currentField,
  order
}: {
  field: SortField
  currentField: SortField
  order: string
}) {
  if (field !== currentField) return <ArrowUpDown className="w-3 h-3 text-gray-300" />
  return order === 'asc' ? (
    <ArrowUp className="w-3 h-3 text-primary-500" />
  ) : (
    <ArrowDown className="w-3 h-3 text-primary-500" />
  )
}

interface FileTableProps {
  onFileClick: (file: FileItem) => void
  onFolderClick: (prefix: string) => void
  folders: string[]
  onLoadMore: () => void
  hasMore: boolean
  loading: boolean
}

export default function FileTable({
  onFileClick,
  onFolderClick,
  folders,
  onLoadMore,
  hasMore,
  loading
}: FileTableProps) {
  const {
    files,
    selectedKeys,
    toggleSelectKey,
    clearSelection,
    sortField,
    sortOrder,
    setSortField,
    searchPattern,
    currentPrefix,
    filterMimeType,
    currentBucket,
    addToast
  } = useAppStore()

  const sentinelRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null)

  const handleFolderDrop = async (e: React.DragEvent, folderPrefix: string) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOverFolder(null)

    const files = e.dataTransfer.files
    if (files.length === 0) return

    const paths: string[] = []
    for (let i = 0; i < files.length; i++) {
      const file = files[i] as any
      if (file.path) paths.push(file.path)
    }

    if (paths.length === 0) return

    for (const filePath of paths) {
      const fileName = filePath.split('/').pop() || filePath.split('\\').pop() || filePath
      const key = folderPrefix + fileName
      try {
        const res = await window.api.uploadFile(currentBucket, filePath, key)
        if (!res.success) {
          addToast(res.error || '上传失败', 'error')
        }
      } catch {
        addToast('上传失败', 'error')
      }
    }
    addToast(`已上传 ${paths.length} 个文件`, 'success')
  }

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          onLoadMore()
        }
      },
      { root: scrollContainerRef.current, threshold: 0 }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMore, loading, onLoadMore])

  // Filter by file type, then sort
  const sortedFiles = useMemo(() => {
    let result = [...files]

    // Apply file type filter
    if (filterMimeType) {
      result = result.filter((f) => {
        const mime = f.mimeType.toLowerCase()
        if (filterMimeType === 'document') {
          return (
            mime.includes('word') ||
            mime.includes('document') ||
            mime.includes('msword') ||
            mime.includes('presentation') ||
            mime.includes('powerpoint')
          )
        }
        if (filterMimeType === 'archive') {
          return (
            mime.includes('zip') ||
            mime.includes('rar') ||
            mime.includes('tar') ||
            mime.includes('gz') ||
            mime.includes('7z') ||
            mime.includes('archive') ||
            mime.includes('compressed')
          )
        }
        return mime.startsWith(filterMimeType)
      })
    }

    result.sort((a, b) => {
      let cmp = 0
      switch (sortField) {
        case 'key':
          cmp = getFileName(a.key).localeCompare(getFileName(b.key))
          break
        case 'fsize':
          cmp = a.fsize - b.fsize
          break
        case 'mimeType':
          cmp = a.mimeType.localeCompare(b.mimeType)
          break
        case 'putTime':
          cmp = a.putTime - b.putTime
          break
      }
      return sortOrder === 'asc' ? cmp : -cmp
    })
    return result
  }, [files, sortField, sortOrder, filterMimeType])

  const allSelected = sortedFiles.length > 0 && sortedFiles.every((f) => selectedKeys.has(f.key))
  const someSelected = sortedFiles.some((f) => selectedKeys.has(f.key))

  const handleHeaderCheck = () => {
    if (allSelected) clearSelection()
    else {
      const keys = new Set(sortedFiles.map((f) => f.key))
      useAppStore.getState().setSelectedKeys(keys)
    }
  }

  const handleSort = (field: SortField) => setSortField(field)

  const columns: { label: string; field: SortField; width: string }[] = [
    { label: '文件名', field: 'key', width: 'flex-1 min-w-0' },
    { label: '大小', field: 'fsize', width: 'w-24' },
    { label: '类型', field: 'mimeType', width: 'w-32' },
    { label: '修改时间', field: 'putTime', width: 'w-40' }
  ]

  if (sortedFiles.length === 0 && folders.length === 0 && !loading) {
    return (
      <div className="flex flex-1 justify-center items-center text-sm text-gray-300">
        {searchPattern ? '无匹配文件' : '此目录下暂无文件'}
      </div>
    )
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Table header */}
      <div className="flex items-center px-4 h-9 text-xs font-medium text-gray-400 border-b border-gray-100 bg-gray-50/60 shrink-0">
        <div className="flex justify-center items-center w-8 shrink-0">
          <button
            onClick={handleHeaderCheck}
            className={cn(
              'flex justify-center items-center w-4 h-4 rounded border transition-all',
              allSelected
                ? 'bg-primary-600 border-primary-600'
                : someSelected
                  ? 'bg-primary-100 border-primary-400'
                  : 'border-gray-300 hover:border-gray-400'
            )}
          >
            {(allSelected || someSelected) && <Check className="w-3 h-3 text-white" />}
          </button>
        </div>
        <div className="w-6 shrink-0" />
        {columns.map((col) => (
          <button
            key={col.field}
            onClick={() => handleSort(col.field)}
            className={cn(
              'flex items-center gap-1 hover:text-gray-600 transition-colors',
              col.width
            )}
          >
            <span>{col.label}</span>
            <SortIcon field={col.field} currentField={sortField} order={sortOrder} />
          </button>
        ))}
      </div>

      {/* Table body */}
      <div className="overflow-y-auto flex-1" ref={scrollContainerRef}>
        {/* Folders */}
        {folders.map((prefix) => {
          const name = prefix.replace(currentPrefix, '').replace(/\/$/, '')
          return (
            <button
              key={prefix}
              onClick={() => onFolderClick(prefix)}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOverFolder(prefix)
              }}
              onDragLeave={() => setDragOverFolder(null)}
              onDrop={(e) => handleFolderDrop(e, prefix)}
              className={cn(
                'w-full flex items-center h-10 px-4 transition-colors text-sm text-left group',
                dragOverFolder === prefix
                  ? 'bg-primary-50 border-l-2 border-primary-500'
                  : 'hover:bg-gray-50'
              )}
            >
              <div className="w-8 shrink-0" />
              <div className="flex justify-center items-center w-6 shrink-0">
                <Folder className="w-4 h-4 text-primary-400" />
              </div>
              <div className="flex-1 min-w-0 font-medium text-gray-700 truncate">{name}/</div>
              <div className="w-24 text-gray-300">--</div>
              <div className="w-32 text-gray-300">文件夹</div>
              <div className="w-40 text-gray-300">--</div>
            </button>
          )
        })}

        {/* Files */}
        {sortedFiles.map((file) => {
          const name = getFileName(file.key)
          const selected = selectedKeys.has(file.key)

          return (
            <div
              key={file.key}
              className={cn(
                'flex items-center px-4 h-10 text-sm transition-colors cursor-default group',
                selected ? 'bg-primary-50' : 'hover:bg-gray-50'
              )}
            >
              <div className="flex justify-center items-center w-8 shrink-0">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleSelectKey(file.key)
                  }}
                  className={cn(
                    'flex justify-center items-center w-4 h-4 rounded border transition-all',
                    selected
                      ? 'bg-primary-600 border-primary-600'
                      : 'border-gray-200 group-hover:border-gray-400'
                  )}
                >
                  {selected && <Check className="w-3 h-3 text-white" />}
                </button>
              </div>
              <div className="flex justify-center items-center w-6 shrink-0">
                <FileIcon mimeType={file.mimeType} />
              </div>
              <button
                onClick={() => onFileClick(file)}
                className="flex-1 min-w-0 text-left text-gray-700 truncate transition-colors hover:text-primary-600"
                title={name}
              >
                {name}
              </button>
              <div className="w-24 text-xs text-gray-400">{formatFileSize(file.fsize)}</div>
              <div className="w-32 text-xs text-gray-400 truncate" title={file.mimeType}>
                {file.mimeType.split('/').pop()}
              </div>
              <div className="w-40 text-xs text-gray-400">{formatDate(file.putTime)}</div>
            </div>
          )
        })}

        {/* Infinite scroll sentinel */}
        <div ref={sentinelRef} className="h-1" />

        {/* Loading indicator at bottom */}
        {loading && sortedFiles.length > 0 && (
          <div className="flex gap-2 justify-center items-center h-10 text-xs text-gray-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary-400" />
            加载中...
          </div>
        )}
      </div>
    </div>
  )
}
