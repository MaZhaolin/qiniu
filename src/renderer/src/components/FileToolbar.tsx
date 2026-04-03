import { useState, useRef, useCallback } from 'react'
import { useAppStore } from '../stores/app-store'
import {
  Search,
  Regex,
  Download,
  Trash2,
  Upload,
  Link,
  ChevronRight,
  Home,
  Loader2,
  RefreshCw,
  X,
  FolderUp,
  Filter,
  FolderPlus
} from 'lucide-react'
import { cn } from '../lib/utils'

interface FileToolbarProps {
  onRefresh: () => void
  onBatchDownload: () => void
  onBatchDelete: () => void
  refreshing: boolean
}

export default function FileToolbar({ onRefresh, onBatchDownload, onBatchDelete, refreshing }: FileToolbarProps) {
  const {
    currentBucket,
    currentPrefix,
    setCurrentPrefix,
    selectedKeys,
    searchPattern,
    setSearchPattern,
    searchRegex,
    setSearchRegex,
    setShowUploadPanel,
    showUploadPanel,
    loading,
    filterMimeType,
    setFilterMimeType,
    addToast
  } = useAppStore()

  const [showCreateFolder, setShowCreateFolder] = useState(false)
  const [folderName, setFolderName] = useState('')

  const handleCreateFolder = async () => {
    if (!folderName.trim()) return
    const key = currentPrefix + folderName.trim() + '/.keep'
    try {
      const res = await window.api.uploadFile(currentBucket, '', key)
      if (res.success) {
        addToast('文件夹创建成功', 'success')
        setShowCreateFolder(false)
        setFolderName('')
        onRefresh()
      } else {
        addToast(res.error || '创建失败', 'error')
      }
    } catch {
      addToast('创建失败', 'error')
    }
  }

  const FILE_TYPE_OPTIONS = [
    { label: '全部类型', value: '' },
    { label: '图片', value: 'image/' },
    { label: '视频', value: 'video/' },
    { label: '音频', value: 'audio/' },
    { label: 'PDF', value: 'application/pdf' },
    { label: '文档', value: 'document' },
    { label: '压缩包', value: 'archive' },
    { label: '代码/文本', value: 'text/' }
  ]

  const searchRef = useRef<HTMLInputElement>(null)

  // Breadcrumb
  const breadcrumbs = currentPrefix
    .split('/')
    .filter(Boolean)
    .reduce<{ label: string; path: string }[]>((acc, part, i) => {
      const path = acc.length > 0 ? acc[acc.length - 1].path + part + '/' : part + '/'
      acc.push({ label: part, path })
      return acc
    }, [])

  const handleBreadcrumbClick = (path: string) => {
    setCurrentPrefix(path)
  }

  const handleGoUp = () => {
    if (!currentPrefix) return
    const parts = currentPrefix.split('/').filter(Boolean)
    parts.pop()
    setCurrentPrefix(parts.length > 0 ? parts.join('/') + '/' : '')
  }

  return (
    <div className="shrink-0 border-b border-gray-100">
      {/* Breadcrumb row */}
      <div className="flex items-center h-10 px-4 gap-1.5 text-sm">
        <button
          onClick={() => setCurrentPrefix('')}
          className="flex items-center text-gray-400 hover:text-primary-600 transition-colors"
          title="根目录"
        >
          <Home className="w-3.5 h-3.5" />
        </button>
        {currentBucket && (
          <>
            <ChevronRight className="w-3 h-3 text-gray-300" />
            <span className="text-primary-600 font-medium">{currentBucket}</span>
          </>
        )}
        {currentPrefix && (
          <button
            onClick={handleGoUp}
            className="flex items-center text-gray-400 hover:text-primary-600 transition-colors ml-1"
            title="返回上一级"
          >
            <FolderUp className="w-3.5 h-3.5" />
          </button>
        )}
        {breadcrumbs.map((bc, i) => (
          <div key={bc.path} className="flex items-center gap-1.5">
            <ChevronRight className="w-3 h-3 text-gray-300" />
            <button
              onClick={() => handleBreadcrumbClick(bc.path)}
              className={cn(
                'transition-colors',
                i === breadcrumbs.length - 1
                  ? 'text-gray-800 font-medium'
                  : 'text-gray-400 hover:text-primary-600'
              )}
            >
              {bc.label}
            </button>
          </div>
        ))}
        {!currentBucket && <span className="text-gray-300">请选择存储空间</span>}
      </div>

      {/* Toolbar row */}
      <div className="flex items-center h-10 px-4 gap-2">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-300" />
          <input
            ref={searchRef}
            type="text"
            value={searchPattern}
            onChange={(e) => setSearchPattern(e.target.value)}
            placeholder={searchRegex ? '正则表达式远程搜索...' : '远程搜索文件名 (按前缀匹配)...'}
            className="w-full h-8 pl-8 pr-16 rounded-lg border border-gray-100 bg-gray-50 text-xs text-gray-700 placeholder:text-gray-300 outline-none focus:border-primary-300 focus:bg-white transition-all"
          />
          <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
            {searchPattern && (
              <button
                onClick={() => setSearchPattern('')}
                className="p-1 rounded text-gray-300 hover:text-gray-500 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={() => setSearchRegex(!searchRegex)}
              className={cn(
                'p-1 rounded text-xs transition-all',
                searchRegex
                  ? 'bg-primary-100 text-primary-600'
                  : 'text-gray-300 hover:text-gray-500'
              )}
              title="正则表达式"
            >
              <Regex className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* File type filter */}
        <div className="relative">
          <Filter className={cn('absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3', filterMimeType ? 'text-primary-500' : 'text-gray-300')} />
          <select
            value={filterMimeType}
            onChange={(e) => setFilterMimeType(e.target.value)}
            className={cn(
              'h-8 pl-7 pr-6 rounded-lg border text-xs outline-none appearance-none cursor-pointer transition-all',
              filterMimeType
                ? 'border-primary-200 bg-primary-50 text-primary-700'
                : 'border-gray-100 bg-gray-50 text-gray-500 hover:bg-gray-100'
            )}
          >
            {FILE_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div className="flex-1" />

        {/* Action buttons */}
        <button
          onClick={onRefresh}
          disabled={refreshing || !currentBucket}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-all disabled:opacity-40"
          title="刷新"
        >
          {refreshing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          onClick={() => setShowUploadPanel(!showUploadPanel)}
          disabled={!currentBucket}
          className={cn(
            'flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs transition-all disabled:opacity-40',
            showUploadPanel
              ? 'bg-primary-600 text-white'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
          )}
          title="上传文件"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>上传</span>
        </button>

        <button
          onClick={() => setShowCreateFolder(true)}
          disabled={!currentBucket}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-all disabled:opacity-40"
          title="新建文件夹"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span>新建文件夹</span>
        </button>

        {selectedKeys.size > 0 && (
          <>
            <button
              onClick={onBatchDownload}
              className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs text-primary-600 hover:bg-primary-50 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>下载 ({selectedKeys.size})</span>
            </button>
            <button
              onClick={onBatchDelete}
              className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs text-red-500 hover:bg-red-50 transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>删除 ({selectedKeys.size})</span>
            </button>
          </>
        )}
      </div>

      {/* Create folder dialog */}
      {showCreateFolder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={() => setShowCreateFolder(false)}>
          <div className="bg-white rounded-xl shadow-xl w-96 p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-semibold text-gray-900 mb-4">新建文件夹</h3>
            <input
              type="text"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
              placeholder="输入文件夹名称"
              className="w-full h-10 px-3 rounded-lg border border-gray-200 text-sm outline-none focus:border-primary-400"
              autoFocus
            />
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setShowCreateFolder(false)}
                className="flex-1 h-9 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={handleCreateFolder}
                disabled={!folderName.trim()}
                className="flex-1 h-9 rounded-lg bg-primary-600 text-white text-sm hover:bg-primary-700 disabled:opacity-50"
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
