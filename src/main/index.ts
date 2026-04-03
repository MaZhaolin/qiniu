import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { QiniuService } from './qiniu-service'
import * as fs from 'fs'
import * as path from 'path'

let qiniuService: QiniuService | null = null

// Simple JSON file-based credential storage
const credentialsPath = path.join(app.getPath('userData'), 'credentials.json')

function saveCredentials(accessKey: string, secretKey: string): void {
  const data = JSON.stringify({ accessKey, secretKey })
  fs.writeFileSync(credentialsPath, Buffer.from(data).toString('base64'), 'utf-8')
}

function loadCredentials(): { accessKey: string; secretKey: string } | null {
  try {
    if (!fs.existsSync(credentialsPath)) return null
    const raw = fs.readFileSync(credentialsPath, 'utf-8')
    return JSON.parse(Buffer.from(raw, 'base64').toString('utf-8'))
  } catch {
    return null
  }
}

function clearCredentials(): void {
  try {
    if (fs.existsSync(credentialsPath)) fs.unlinkSync(credentialsPath)
  } catch {
    // ignore
  }
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: false,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('qiniu:login', async (_e, accessKey: string, secretKey: string, remember: boolean = true) => {
    try {
      qiniuService = new QiniuService(accessKey, secretKey)
      const buckets = await qiniuService.listBuckets()
      if (remember) {
        saveCredentials(accessKey, secretKey)
      }
      return { success: true, data: buckets }
    } catch (err: any) {
      qiniuService = null
      return { success: false, error: err.message || '登录失败' }
    }
  })

  ipcMain.handle('qiniu:logout', async () => {
    qiniuService = null
    clearCredentials()
    return { success: true }
  })

  ipcMain.handle('qiniu:getSavedCredentials', async () => {
    const creds = loadCredentials()
    if (creds) {
      return { success: true, data: creds }
    }
    return { success: false }
  })

  ipcMain.handle('qiniu:listBuckets', async () => {
    if (!qiniuService) return { success: false, error: '未登录' }
    try {
      const data = await qiniuService.listBuckets()
      return { success: true, data }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('qiniu:getBucketDomains', async (_e, bucket: string) => {
    if (!qiniuService) return { success: false, error: '未登录' }
    try {
      const data = await qiniuService.getBucketDomains(bucket)
      return { success: true, data }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle(
    'qiniu:listFiles',
    async (_e, bucket: string, prefix: string, marker: string, limit: number) => {
      if (!qiniuService) return { success: false, error: '未登录' }
      try {
        const data = await qiniuService.listFiles(bucket, prefix, marker, limit)
        return { success: true, data }
      } catch (err: any) {
        return { success: false, error: err.message }
      }
    }
  )

  ipcMain.handle('qiniu:deleteFile', async (_e, bucket: string, key: string) => {
    if (!qiniuService) return { success: false, error: '未登录' }
    try {
      await qiniuService.deleteFile(bucket, key)
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('qiniu:batchDelete', async (_e, bucket: string, keys: string[]) => {
    if (!qiniuService) return { success: false, error: '未登录' }
    try {
      const data = await qiniuService.batchDelete(bucket, keys)
      return { success: true, data }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle(
    'qiniu:getDownloadUrl',
    async (_e, domain: string, key: string, isPrivate: boolean, expires?: number) => {
      if (!qiniuService) return { success: false, error: '未登录' }
      try {
        const url = qiniuService.getDownloadUrl(domain, key, isPrivate, expires)
        return { success: true, data: url }
      } catch (err: any) {
        return { success: false, error: err.message }
      }
    }
  )

  ipcMain.handle(
    'qiniu:uploadFile',
    async (e, taskId: string, bucket: string, filePath: string, key: string) => {
      if (!qiniuService) return { success: false, error: '未登录' }
      const maxRetries = 3
      const sender = e.sender

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          // If filePath is empty, create a placeholder file for folder creation
          if (!filePath) {
            const tmpPath = path.join(app.getPath('temp'), '.keep')
            fs.writeFileSync(tmpPath, '')
            const data = await qiniuService.uploadFile(bucket, tmpPath, key, (uploaded, total) => {
              sender.send('upload:progress', { taskId, uploaded, total })
            })
            fs.unlinkSync(tmpPath)
            return { success: true, data }
          }
          const data = await qiniuService.uploadFile(bucket, filePath, key, (uploaded, total) => {
            sender.send('upload:progress', { taskId, uploaded, total })
          })
          return { success: true, data }
        } catch (err: any) {
          if (attempt < maxRetries) {
            continue
          }
          return { success: false, error: err.message }
        }
      }
      return { success: false, error: '上传失败：超过最大重试次数' }
    }
  )

  ipcMain.handle('qiniu:getUploadToken', async (_e, bucket: string) => {
    if (!qiniuService) return { success: false, error: '未登录' }
    try {
      const token = qiniuService.getUploadToken(bucket)
      return { success: true, data: token }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle(
    'qiniu:downloadFile',
    async (e, taskId: string, url: string, savePath: string) => {
      if (!qiniuService) return { success: false, error: '未登录' }
      const maxRetries = 3
      const sender = e.sender
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          await qiniuService.downloadFile(url, savePath, (received, total) => {
            sender.send('download:progress', { taskId, received, total })
          })
          return { success: true }
        } catch (err: any) {
          const isTimeout = err.message?.includes('超时')
          if (isTimeout && attempt < maxRetries) {
            continue // retry with resume
          }
          return { success: false, error: err.message }
        }
      }
      return { success: false, error: '下载失败：超过最大重试次数' }
    }
  )

  ipcMain.handle('dialog:selectDirectory', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled) return { success: false, error: '取消选择' }
    return { success: true, data: result.filePaths[0] }
  })

  ipcMain.handle('dialog:selectFiles', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections']
    })
    if (result.canceled) return { success: false, error: '取消选择' }
    return { success: true, data: result.filePaths }
  })
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.qiniu.client')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerIpcHandlers()
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
