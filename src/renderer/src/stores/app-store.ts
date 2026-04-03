import { create } from 'zustand'

export interface FileItem {
  key: string
  hash: string
  fsize: number
  mimeType: string
  putTime: number
  type: number
}

export type SortField = 'key' | 'fsize' | 'mimeType' | 'putTime'
export type SortOrder = 'asc' | 'desc'
export type ViewPage = 'login' | 'main'

interface UploadTask {
  id: string
  fileName: string
  key: string
  filePath: string
  status: 'pending' | 'uploading' | 'done' | 'error'
  progress: number
  total: number
  speed: number
  error?: string
}

export interface DownloadTask {
  id: string
  fileName: string
  key: string
  savePath: string
  status: 'pending' | 'downloading' | 'done' | 'error'
  received: number
  total: number
  error?: string
}

interface AppState {
  // Auth
  page: ViewPage
  accessKey: string
  secretKey: string

  // Buckets
  buckets: string[]
  currentBucket: string
  bucketDomains: string[]

  // Files
  files: FileItem[]
  allFiles: FileItem[]
  currentPrefix: string
  marker: string
  hasMore: boolean
  loading: boolean

  // Selection
  selectedKeys: Set<string>

  // Sort
  sortField: SortField
  sortOrder: SortOrder

  // Search
  searchPattern: string
  searchRegex: boolean

  // File type filter
  filterMimeType: string

  // Upload
  uploadTasks: UploadTask[]
  showUploadPanel: boolean

  // Download
  downloadTasks: DownloadTask[]
  showDownloadPanel: boolean

  // Link dialog
  linkDialogFile: FileItem | null

  // Toast
  toasts: { id: string; message: string; type: 'success' | 'error' | 'info' }[]

  // Actions
  setPage: (page: ViewPage) => void
  setCredentials: (ak: string, sk: string) => void
  setBuckets: (buckets: string[]) => void
  setCurrentBucket: (bucket: string) => void
  setBucketDomains: (domains: string[]) => void
  setFiles: (files: FileItem[]) => void
  appendFiles: (files: FileItem[]) => void
  setAllFiles: (files: FileItem[]) => void
  setCurrentPrefix: (prefix: string) => void
  setMarker: (marker: string) => void
  setHasMore: (hasMore: boolean) => void
  setLoading: (loading: boolean) => void
  toggleSelectKey: (key: string) => void
  selectAll: () => void
  clearSelection: () => void
  setSelectedKeys: (keys: Set<string>) => void
  setSortField: (field: SortField) => void
  setSortOrder: (order: SortOrder) => void
  setSearchPattern: (pattern: string) => void
  setSearchRegex: (regex: boolean) => void
  setFilterMimeType: (mimeType: string) => void
  addUploadTask: (task: UploadTask) => void
  updateUploadTask: (id: string, update: Partial<UploadTask>) => void
  removeUploadTask: (id: string) => void
  setShowUploadPanel: (show: boolean) => void
  addDownloadTask: (task: DownloadTask) => void
  updateDownloadTask: (id: string, update: Partial<DownloadTask>) => void
  removeDownloadTask: (id: string) => void
  clearDoneDownloads: () => void
  setShowDownloadPanel: (show: boolean) => void
  setLinkDialogFile: (file: FileItem | null) => void
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void
  removeToast: (id: string) => void
  reset: () => void
}

const initialState = {
  page: 'login' as ViewPage,
  accessKey: '',
  secretKey: '',
  buckets: [],
  currentBucket: '',
  bucketDomains: [],
  files: [],
  allFiles: [],
  currentPrefix: '',
  marker: '',
  hasMore: false,
  loading: false,
  selectedKeys: new Set<string>(),
  sortField: 'key' as SortField,
  sortOrder: 'asc' as SortOrder,
  searchPattern: '',
  searchRegex: false,
  filterMimeType: '',
  uploadTasks: [],
  showUploadPanel: false,
  downloadTasks: [],
  showDownloadPanel: false,
  linkDialogFile: null,
  toasts: []
}

export const useAppStore = create<AppState>((set, get) => ({
  ...initialState,

  setPage: (page) => set({ page }),
  setCredentials: (accessKey, secretKey) => set({ accessKey, secretKey }),
  setBuckets: (buckets) => set({ buckets }),
  setCurrentBucket: (bucket) =>
    set({ currentBucket: bucket, currentPrefix: '', marker: '', files: [], allFiles: [], selectedKeys: new Set() }),
  setBucketDomains: (domains) => set({ bucketDomains: domains }),
  setFiles: (files) => set({ files }),
  appendFiles: (files) => set((s) => ({ allFiles: [...s.allFiles, ...files] })),
  setAllFiles: (files) => set({ allFiles: files }),
  setCurrentPrefix: (prefix) => set({ currentPrefix: prefix, marker: '', selectedKeys: new Set() }),
  setMarker: (marker) => set({ marker }),
  setHasMore: (hasMore) => set({ hasMore }),
  setLoading: (loading) => set({ loading }),

  toggleSelectKey: (key) =>
    set((s) => {
      const next = new Set(s.selectedKeys)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return { selectedKeys: next }
    }),
  selectAll: () =>
    set((s) => ({ selectedKeys: new Set(s.files.map((f) => f.key)) })),
  clearSelection: () => set({ selectedKeys: new Set() }),
  setSelectedKeys: (keys) => set({ selectedKeys: keys }),

  setSortField: (field) => {
    const current = get()
    if (current.sortField === field) {
      set({ sortOrder: current.sortOrder === 'asc' ? 'desc' : 'asc' })
    } else {
      set({ sortField: field, sortOrder: 'asc' })
    }
  },
  setSortOrder: (order) => set({ sortOrder: order }),
  setSearchPattern: (pattern) => set({ searchPattern: pattern }),
  setSearchRegex: (regex) => set({ searchRegex: regex }),
  setFilterMimeType: (mimeType) => set({ filterMimeType: mimeType }),

  addUploadTask: (task) => set((s) => ({ uploadTasks: [...s.uploadTasks, task] })),
  updateUploadTask: (id, update) =>
    set((s) => ({
      uploadTasks: s.uploadTasks.map((t) => (t.id === id ? { ...t, ...update } : t))
    })),
  removeUploadTask: (id) =>
    set((s) => ({ uploadTasks: s.uploadTasks.filter((t) => t.id !== id) })),
  setShowUploadPanel: (show) => set({ showUploadPanel: show }),

  addDownloadTask: (task) =>
    set((s) => ({ downloadTasks: [...s.downloadTasks, task], showDownloadPanel: true })),
  updateDownloadTask: (id, update) =>
    set((s) => ({
      downloadTasks: s.downloadTasks.map((t) => (t.id === id ? { ...t, ...update } : t))
    })),
  removeDownloadTask: (id) =>
    set((s) => ({ downloadTasks: s.downloadTasks.filter((t) => t.id !== id) })),
  clearDoneDownloads: () =>
    set((s) => ({ downloadTasks: s.downloadTasks.filter((t) => t.status !== 'done' && t.status !== 'error') })),
  setShowDownloadPanel: (show) => set({ showDownloadPanel: show }),
  setLinkDialogFile: (file) => set({ linkDialogFile: file }),

  addToast: (message, type = 'info') => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2)
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }))
    setTimeout(() => get().removeToast(id), 3000)
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  reset: () => set({ ...initialState, selectedKeys: new Set<string>() })
}))
