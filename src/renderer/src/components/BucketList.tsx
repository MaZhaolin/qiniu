import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '../stores/app-store'
import {
  Database,
  LogOut,
  RefreshCw,
  ChevronRight,
  HardDrive,
  Loader2,
  Search
} from 'lucide-react'
import { cn } from '../lib/utils'

export default function BucketList() {
  const {
    buckets,
    currentBucket,
    setCurrentBucket,
    setBucketDomains,
    addToast,
    setPage,
    reset,
    setLoading: setGlobalLoading
  } = useAppStore()
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState('')

  const loadDomains = useCallback(
    async (bucket: string) => {
      try {
        const res = await window.api.getBucketDomains(bucket)
        if (res.success) {
          setBucketDomains(res.data || [])
        }
      } catch {
        // ignore
      }
    },
    [setBucketDomains]
  )

  const handleSelectBucket = async (bucket: string) => {
    if (bucket === currentBucket) return
    setCurrentBucket(bucket)
    setGlobalLoading(true)
    await loadDomains(bucket)
  }

  const handleRefresh = async () => {
    setLoading(true)
    try {
      const res = await window.api.listBuckets()
      if (res.success) {
        useAppStore.getState().setBuckets(res.data || [])
        addToast('刷新成功', 'success')
      }
    } catch {
      addToast('刷新失败', 'error')
    }
    setLoading(false)
  }

  const handleLogout = () => {
    window.api.logout()
    reset()
  }

  const filteredBuckets = buckets.filter((b) =>
    b.toLowerCase().includes(filter.toLowerCase())
  )

  return (
    <div className="h-full flex flex-col bg-white border-r border-gray-100">
      {/* Header drag region */}
      <div className="drag-region h-12 shrink-0 flex items-end px-4 pb-0">
        <div className="flex items-center gap-2 pl-16">
          <HardDrive className="w-4 h-4 text-primary-600" />
          <span className="text-sm font-semibold text-gray-800">存储空间</span>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-300" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="搜索存储空间..."
            className="no-drag w-full h-8 pl-8 pr-3 rounded-lg border border-gray-100 bg-gray-50 text-xs text-gray-700 placeholder:text-gray-300 outline-none focus:border-primary-300 focus:bg-white transition-all"
          />
        </div>
      </div>

      {/* Bucket list */}
      <div className="flex-1 overflow-y-auto px-2 py-1">
        {filteredBuckets.length === 0 ? (
          <div className="text-center py-8 text-xs text-gray-300">
            {buckets.length === 0 ? '暂无存储空间' : '无匹配结果'}
          </div>
        ) : (
          <div className="space-y-0.5">
            {filteredBuckets.map((bucket) => (
              <button
                key={bucket}
                onClick={() => handleSelectBucket(bucket)}
                className={cn(
                  'no-drag w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm transition-all group',
                  currentBucket === bucket
                    ? 'bg-primary-50 text-primary-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                )}
              >
                <Database
                  className={cn(
                    'w-4 h-4 shrink-0',
                    currentBucket === bucket ? 'text-primary-500' : 'text-gray-300 group-hover:text-gray-400'
                  )}
                />
                <span className="truncate flex-1">{bucket}</span>
                {currentBucket === bucket && (
                  <ChevronRight className="w-3.5 h-3.5 text-primary-400" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="no-drag border-t border-gray-100 px-3 py-2.5 flex items-center gap-1">
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-all"
          title="刷新列表"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
        </button>
        <div className="flex-1" />
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all"
          title="退出登录"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>退出</span>
        </button>
      </div>
    </div>
  )
}
