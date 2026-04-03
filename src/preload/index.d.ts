import { ElectronAPI } from '@electron-toolkit/preload'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

interface QiniuAPI {
  login(accessKey: string, secretKey: string, remember?: boolean): Promise<IpcResult<string[]>>
  logout(): Promise<IpcResult>
  getSavedCredentials(): Promise<IpcResult<{ accessKey: string; secretKey: string }>>
  listBuckets(): Promise<IpcResult<string[]>>
  getBucketDomains(bucket: string): Promise<IpcResult<string[]>>
  listFiles(bucket: string, prefix: string, marker: string, limit: number): Promise<IpcResult>
  deleteFile(bucket: string, key: string): Promise<IpcResult>
  batchDelete(bucket: string, keys: string[]): Promise<IpcResult>
  getDownloadUrl(domain: string, key: string, isPrivate: boolean, expires?: number): Promise<IpcResult<string>>
  uploadFile(taskId: string, bucket: string, filePath: string, key: string): Promise<IpcResult>
  getUploadToken(bucket: string): Promise<IpcResult<string>>
  downloadFile(taskId: string, url: string, savePath: string): Promise<IpcResult>
  onDownloadProgress(callback: (data: { taskId: string; received: number; total: number }) => void): () => void
  onUploadProgress(callback: (data: { taskId: string; uploaded: number; total: number }) => void): () => void
  selectDirectory(): Promise<IpcResult<string>>
  selectFiles(): Promise<IpcResult<string[]>>
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: QiniuAPI
  }
}
