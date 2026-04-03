import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

export interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

const api = {
  login: (accessKey: string, secretKey: string, remember: boolean = true): Promise<IpcResult<string[]>> =>
    ipcRenderer.invoke('qiniu:login', accessKey, secretKey, remember),

  logout: (): Promise<IpcResult> => ipcRenderer.invoke('qiniu:logout'),

  getSavedCredentials: (): Promise<IpcResult<{ accessKey: string; secretKey: string }>> =>
    ipcRenderer.invoke('qiniu:getSavedCredentials'),

  listBuckets: (): Promise<IpcResult<string[]>> => ipcRenderer.invoke('qiniu:listBuckets'),

  getBucketDomains: (bucket: string): Promise<IpcResult<string[]>> =>
    ipcRenderer.invoke('qiniu:getBucketDomains', bucket),

  listFiles: (
    bucket: string,
    prefix: string,
    marker: string,
    limit: number
  ): Promise<IpcResult> => ipcRenderer.invoke('qiniu:listFiles', bucket, prefix, marker, limit),

  deleteFile: (bucket: string, key: string): Promise<IpcResult> =>
    ipcRenderer.invoke('qiniu:deleteFile', bucket, key),

  batchDelete: (bucket: string, keys: string[]): Promise<IpcResult> =>
    ipcRenderer.invoke('qiniu:batchDelete', bucket, keys),

  getDownloadUrl: (
    domain: string,
    key: string,
    isPrivate: boolean,
    expires?: number
  ): Promise<IpcResult<string>> =>
    ipcRenderer.invoke('qiniu:getDownloadUrl', domain, key, isPrivate, expires),

  uploadFile: (taskId: string, bucket: string, filePath: string, key: string): Promise<IpcResult> =>
    ipcRenderer.invoke('qiniu:uploadFile', taskId, bucket, filePath, key),

  onUploadProgress: (
    callback: (data: { taskId: string; uploaded: number; total: number }) => void
  ): (() => void) => {
    const handler = (_e: any, data: { taskId: string; uploaded: number; total: number }) =>
      callback(data)
    ipcRenderer.on('upload:progress', handler)
    return () => ipcRenderer.removeListener('upload:progress', handler)
  },

  getUploadToken: (bucket: string): Promise<IpcResult<string>> =>
    ipcRenderer.invoke('qiniu:getUploadToken', bucket),

  downloadFile: (taskId: string, url: string, savePath: string): Promise<IpcResult> =>
    ipcRenderer.invoke('qiniu:downloadFile', taskId, url, savePath),

  onDownloadProgress: (
    callback: (data: { taskId: string; received: number; total: number }) => void
  ): (() => void) => {
    const handler = (_e: any, data: { taskId: string; received: number; total: number }) =>
      callback(data)
    ipcRenderer.on('download:progress', handler)
    return () => ipcRenderer.removeListener('download:progress', handler)
  },

  selectDirectory: (): Promise<IpcResult<string>> =>
    ipcRenderer.invoke('dialog:selectDirectory'),

  selectFiles: (): Promise<IpcResult<string[]>> =>
    ipcRenderer.invoke('dialog:selectFiles')
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
  // @ts-ignore
  window.api = api
}
