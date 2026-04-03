import * as qiniu from 'qiniu'
import * as https from 'https'
import * as http from 'http'
import * as fs from 'fs'
import * as path from 'path'

export interface BucketInfo {
  name: string
  region: string
}

export interface FileItem {
  key: string
  hash: string
  fsize: number
  mimeType: string
  putTime: number
  type: number
}

export interface ListFilesResult {
  items: FileItem[]
  marker: string
  commonPrefixes: string[]
}

export class QiniuService {
  private mac: qiniu.auth.digest.Mac
  private config: qiniu.conf.Config
  private bucketManager: qiniu.rs.BucketManager

  constructor(accessKey: string, secretKey: string) {
    this.mac = new qiniu.auth.digest.Mac(accessKey, secretKey)
    this.config = new qiniu.conf.Config()
    // @ts-ignore
    this.config.useHttpsDomain = true
    this.bucketManager = new qiniu.rs.BucketManager(this.mac, this.config)
  }

  async listBuckets(): Promise<string[]> {
    return new Promise((resolve, reject) => {
      this.bucketManager.listBucket((err, respBody) => {
        if (err) {
          reject(err)
          return
        }
        if (Array.isArray(respBody)) {
          resolve(respBody.map((b: any) => (typeof b === 'string' ? b : b.tbl || b.name || b)))
        } else {
          resolve([])
        }
      })
    })
  }

  async getBucketDomains(bucket: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const reqUrl = `https://api.qiniu.com/v6/domain/list?tbl=${bucket}`
      const accessToken = qiniu.util.generateAccessToken(this.mac, reqUrl, null)
      qiniu.rpc.postWithoutForm(
        reqUrl,
        accessToken,
        (err: any, respBody: any) => {
          if (err) {
            reject(err)
            return
          }
          if (Array.isArray(respBody)) {
            resolve(respBody)
          } else {
            resolve([])
          }
        }
      )
    })
  }

  async listFiles(
    bucket: string,
    prefix: string = '',
    marker: string = '',
    limit: number = 100
  ): Promise<ListFilesResult> {
    return new Promise((resolve, reject) => {
      const options: any = {
        limit,
        prefix,
        delimiter: '/'
      }
      if (marker) {
        options.marker = marker
      }

      this.bucketManager.listPrefix(bucket, options, (err, respBody) => {
        if (err) {
          reject(err)
          return
        }
        resolve({
          items: (respBody?.items || []) as FileItem[],
          marker: respBody?.marker || '',
          commonPrefixes: respBody?.commonPrefixes || []
        })
      })
    })
  }

  async deleteFile(bucket: string, key: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.bucketManager.delete(bucket, key, (err) => {
        if (err) {
          reject(err)
          return
        }
        resolve()
      })
    })
  }

  async batchDelete(bucket: string, keys: string[]): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const deleteOperations = keys.map((key) => qiniu.rs.deleteOp(bucket, key))
      this.bucketManager.batch(deleteOperations, (err, respBody) => {
        if (err) {
          reject(err)
          return
        }
        resolve(respBody || [])
      })
    })
  }

  getDownloadUrl(
    domain: string,
    key: string,
    _isPrivate: boolean = false,
    expires: number = 3600
  ): string {
    const protocol = domain.startsWith('https://') || domain.startsWith('http://') ? '' : 'https://'
    const fullDomain = `${protocol}${domain}`

    // 统一使用签名 URL，对公开空间同样兼容，避免私有空间下载失败
    const deadline = Math.floor(Date.now() / 1000) + expires
    return this.bucketManager.privateDownloadUrl(fullDomain, key, deadline)
  }

  getUploadToken(bucket: string, keyPrefix?: string): string {
    const putPolicy = new qiniu.rs.PutPolicy({
      scope: keyPrefix ? `${bucket}:${keyPrefix}` : bucket,
      expires: 7200
    })
    return putPolicy.uploadToken(this.mac)
  }

  async uploadFile(
    bucket: string,
    filePath: string,
    key: string,
    onProgress?: (uploaded: number, total: number) => void
  ): Promise<any> {
    const token = this.getUploadToken(bucket, key)
    const formUploader = new qiniu.form_up.FormUploader(this.config)
    const putExtra = new qiniu.form_up.PutExtra()

    const fs = require('fs')
    const fileSize = fs.statSync(filePath).size

    return new Promise((resolve, reject) => {
      formUploader.putFile(token, key, filePath, putExtra, (err, body, info) => {
        if (err) {
          reject(err)
          return
        }
        if (info.statusCode === 200) {
          if (onProgress) onProgress(fileSize, fileSize)
          resolve(body)
        } else {
          reject(new Error(`上传失败: ${info.statusCode}`))
        }
      })

      // 模拟进度（七牛 SDK 不提供真实进度）
      if (onProgress && fileSize > 0) {
        let elapsed = 0
        const interval = setInterval(() => {
          elapsed += 100
          const progress = Math.min(fileSize * 0.95, (elapsed / 5000) * fileSize)
          onProgress(progress, fileSize)
        }, 100)

        setTimeout(() => clearInterval(interval), 5000)
      }
    })
  }

  async downloadFile(
    url: string,
    savePath: string,
    onProgress?: (received: number, total: number) => void
  ): Promise<void> {
    const dir = path.dirname(savePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }

    // Check existing file size for resume support
    let startByte = 0
    if (fs.existsSync(savePath)) {
      startByte = fs.statSync(savePath).size
    }

    return new Promise((resolve, reject) => {
      const client = url.startsWith('https') ? https : http
      const parsedUrl = new URL(url)
      const requestOptions: http.RequestOptions = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port,
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'GET',
        headers: startByte > 0 ? { Range: `bytes=${startByte}-` } : {}
      }

      const TIMEOUT_MS = 30_000
      let timeoutTimer: ReturnType<typeof setTimeout> | null = null

      const req = client.request(requestOptions, (response) => {
        if (response.statusCode === 301 || response.statusCode === 302) {
          const redirectUrl = response.headers.location
          if (redirectUrl) {
            response.resume()
            this.downloadFile(redirectUrl, savePath, onProgress).then(resolve).catch(reject)
            return
          }
        }

        // 416 Range Not Satisfiable means the file is already complete
        if (response.statusCode === 416) {
          response.resume()
          resolve()
          return
        }

        // 服务器不支持 Range 请求，重新从头下载
        if (startByte > 0 && response.statusCode === 200) {
          startByte = 0
        }

        if (
          !response.statusCode ||
          (response.statusCode !== 200 && response.statusCode !== 206)
        ) {
          response.resume()
          if (fs.existsSync(savePath)) fs.unlinkSync(savePath)
          reject(new Error(`下载失败: HTTP ${response.statusCode}`))
          return
        }

        const contentLength = parseInt(response.headers['content-length'] || '0', 10)
        const total = response.statusCode === 206 ? startByte + contentLength : contentLength
        let received = startByte

        const file = fs.createWriteStream(savePath, {
          flags: response.statusCode === 206 ? 'a' : 'w'
        })

        const clearTimer = () => {
          if (timeoutTimer) {
            clearTimeout(timeoutTimer)
            timeoutTimer = null
          }
        }

        const resetTimer = () => {
          clearTimer()
          timeoutTimer = setTimeout(() => {
            response.destroy()
            file.close()
            reject(new Error('下载超时：30秒无数据'))
          }, TIMEOUT_MS)
        }

        resetTimer()

        response.on('data', (chunk: Buffer) => {
          received += chunk.length
          resetTimer()
          if (onProgress) onProgress(received, total)
        })

        response.on('end', () => {
          clearTimer()
        })

        response.pipe(file)
        file.on('finish', () => {
          clearTimer()
          file.close()
          resolve()
        })

        file.on('error', (err) => {
          clearTimer()
          response.destroy()
          reject(err)
        })
      })

      req.on('error', (err) => {
        if (timeoutTimer) clearTimeout(timeoutTimer)
        reject(err)
      })

      req.on('timeout', () => {
        req.destroy()
        reject(new Error('下载连接超时'))
      })

      req.setTimeout(TIMEOUT_MS)
      req.end()
    })
  }
}
