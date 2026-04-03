import { useState, useEffect } from 'react'
import { useAppStore } from '../stores/app-store'
import { X, Copy, Clock, Check, FileText } from 'lucide-react'
import { getFileName, cn, formatFileSize, formatDate } from '../lib/utils'

export default function LinkDialog() {
  const { linkDialogFile, setLinkDialogFile, bucketDomains, addToast } = useAppStore()
  const [isPrivate, setIsPrivate] = useState(false)
  const [expires, setExpires] = useState(3600)
  const [generatedUrl, setGeneratedUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [selectedDomain, setSelectedDomain] = useState('')

  const domain = selectedDomain || bucketDomains[0] || ''

  useEffect(() => {
    if (linkDialogFile && domain) {
      handleGenerate()
    }
  }, [linkDialogFile, domain, isPrivate, expires])

  if (!linkDialogFile) return null

  const handleGenerate = async () => {
    if (!domain) return
    try {
      const res = await window.api.getDownloadUrl(domain, linkDialogFile.key, isPrivate, expires)
      if (res.success) {
        setGeneratedUrl(res.data!)
      }
    } catch {
      // ignore
    }
  }

  const handleCopy = async () => {
    if (!generatedUrl) return
    try {
      await navigator.clipboard.writeText(generatedUrl)
      setCopied(true)
      addToast('已复制到剪贴板', 'success')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      addToast('复制失败', 'error')
    }
  }

  const handleClose = () => {
    setLinkDialogFile(null)
    setGeneratedUrl('')
    setCopied(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 animate-fade-in" onClick={handleClose}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-base font-semibold text-gray-900">文件预览</h3>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Preview */}
          {generatedUrl && (
            <div className="bg-gray-900 rounded-xl overflow-hidden">
              {linkDialogFile.mimeType.startsWith('image/') ? (
                <img src={generatedUrl} alt={getFileName(linkDialogFile.key)} className="w-full max-h-96 object-contain" />
              ) : linkDialogFile.mimeType.startsWith('video/') ? (
                <video src={generatedUrl} controls className="w-full max-h-96" />
              ) : linkDialogFile.mimeType.startsWith('audio/') ? (
                <div className="p-4">
                  <audio src={generatedUrl} controls className="w-full" />
                </div>
              ) : linkDialogFile.mimeType === 'application/pdf' ? (
                <iframe src={generatedUrl} className="w-full h-96" />
              ) : (
                <div className="p-8 text-center text-gray-400 text-sm">
                  <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>此文件类型不支持预览</p>
                </div>
              )}
            </div>
          )}

          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-gray-400" />
              <span className="text-xs font-medium text-gray-500">文件信息</span>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">文件名</span>
                <span className="text-gray-800 font-medium truncate ml-4 max-w-xs" title={linkDialogFile.key}>
                  {getFileName(linkDialogFile.key)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">大小</span>
                <span className="text-gray-800">{formatFileSize(linkDialogFile.fsize)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">类型</span>
                <span className="text-gray-800">{linkDialogFile.mimeType || '未知'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">修改时间</span>
                <span className="text-gray-800">{formatDate(linkDialogFile.putTime)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">哈希</span>
                <span className="text-gray-600 text-xs font-mono truncate ml-4 max-w-xs" title={linkDialogFile.hash}>
                  {linkDialogFile.hash}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">域名</label>
            {bucketDomains.length > 0 ? (
              <select
                value={domain}
                onChange={(e) => setSelectedDomain(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 outline-none focus:border-primary-400"
              >
                {bucketDomains.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            ) : (
              <div className="text-sm text-amber-600 bg-amber-50 px-3 py-2 rounded-lg">
                此存储空间未绑定域名
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-medium text-gray-500 mb-2 block">访问类型</label>
            <div className="flex gap-2">
              <button
                onClick={() => setIsPrivate(false)}
                className={cn(
                  'flex-1 h-9 rounded-lg text-sm font-medium transition-all',
                  !isPrivate ? 'bg-primary-50 text-primary-600 border border-primary-200' : 'border border-gray-200 text-gray-500 hover:bg-gray-50'
                )}
              >
                公开
              </button>
              <button
                onClick={() => setIsPrivate(true)}
                className={cn(
                  'flex-1 h-9 rounded-lg text-sm font-medium transition-all',
                  isPrivate ? 'bg-primary-50 text-primary-600 border border-primary-200' : 'border border-gray-200 text-gray-500 hover:bg-gray-50'
                )}
              >
                私有
              </button>
            </div>
          </div>

          {isPrivate && (
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block flex items-center gap-1">
                <Clock className="w-3 h-3" />
                过期时间
              </label>
              <select
                value={expires}
                onChange={(e) => setExpires(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 outline-none focus:border-primary-400"
              >
                <option value={3600}>1 小时</option>
                <option value={86400}>1 天</option>
                <option value={604800}>7 天</option>
              </select>
            </div>
          )}

          {generatedUrl && (
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block">文件链接</label>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={generatedUrl}
                  className="flex-1 h-9 px-3 rounded-lg border border-gray-200 bg-gray-50 text-xs text-gray-600 outline-none"
                />
                <button
                  onClick={handleCopy}
                  className={cn(
                    'h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all',
                    copied ? 'bg-green-50 text-green-600' : 'bg-primary-50 text-primary-600 hover:bg-primary-100'
                  )}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? '已复制' : '复制'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
