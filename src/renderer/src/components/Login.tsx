import { useState, useEffect } from 'react'
import { useAppStore } from '../stores/app-store'
import { Cloud, Eye, EyeOff, LogIn, Loader2 } from 'lucide-react'

export default function Login() {
  const { setPage, setCredentials, setBuckets, addToast } = useAppStore()
  const [ak, setAk] = useState('')
  const [sk, setSk] = useState('')
  const [showSk, setShowSk] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [remember, setRemember] = useState(true)
  const [autoLogging, setAutoLogging] = useState(true)

  // Try auto-login with saved credentials on mount
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const creds = await window.api.getSavedCredentials()
        if (cancelled) return
        if (creds.success && creds.data) {
          setAk(creds.data.accessKey)
          setSk(creds.data.secretKey)
          // Auto-login
          const res = await window.api.login(creds.data.accessKey, creds.data.secretKey, true)
          if (cancelled) return
          if (res.success) {
            setCredentials(creds.data.accessKey, creds.data.secretKey)
            setBuckets(res.data || [])
            setPage('main')
            return
          }
        }
      } catch {
        // ignore
      }
      if (!cancelled) setAutoLogging(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const handleLogin = async () => {
    if (!ak.trim() || !sk.trim()) {
      setError('请输入 AccessKey 和 SecretKey')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await window.api.login(ak.trim(), sk.trim(), remember)
      if (res.success) {
        setCredentials(ak.trim(), sk.trim())
        setBuckets(res.data || [])
        addToast('登录成功', 'success')
        setPage('main')
      } else {
        setError(res.error || '登录失败，请检查密钥是否正确')
      }
    } catch (e: any) {
      setError(e.message || '连接失败')
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) handleLogin()
  }

  if (autoLogging) {
    return (
      <div className="h-full flex flex-col">
        <div className="drag-region h-12 shrink-0" />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center animate-fade-in">
            <Loader2 className="w-8 h-8 text-primary-500 animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-400">自动登录中...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Drag region */}
      <div className="drag-region h-12 shrink-0" />

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md animate-fade-in">
          {/* Logo */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-50 mb-4">
              <Cloud className="w-8 h-8 text-primary-600" />
            </div>
            <h1 className="text-2xl font-semibold text-gray-900">七牛云客户端</h1>
            <p className="text-sm text-gray-400 mt-1.5">使用 Access Key 登录管理您的云存储</p>
          </div>

          {/* Form */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1.5">AccessKey ID</label>
              <input
                type="text"
                value={ak}
                onChange={(e) => setAk(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入您的 AccessKey ID"
                className="w-full h-11 px-4 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 placeholder:text-gray-300 outline-none transition-all focus:border-primary-400 focus:ring-2 focus:ring-primary-100"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1.5">AccessKey Secret</label>
              <div className="relative">
                <input
                  type={showSk ? 'text' : 'password'}
                  value={sk}
                  onChange={(e) => setSk(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="输入您的 AccessKey Secret"
                  className="w-full h-11 px-4 pr-11 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 placeholder:text-gray-300 outline-none transition-all focus:border-primary-400 focus:ring-2 focus:ring-primary-100"
                />
                <button
                  onClick={() => setShowSk(!showSk)}
                  className="no-drag absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {showSk ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-gray-500">记住密钥</span>
            </label>

            {error && (
              <div className="text-sm text-red-500 bg-red-50 rounded-xl px-4 py-2.5 animate-fade-in">
                {error}
              </div>
            )}

            <button
              onClick={handleLogin}
              disabled={loading}
              className="no-drag w-full h-11 rounded-xl bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white text-sm font-medium transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              {loading ? '登录中...' : '登录'}
            </button>
          </div>

          <p className="text-xs text-gray-300 text-center mt-8">
            密钥仅在本地使用，不会上传至任何服务器
          </p>
        </div>
      </div>
    </div>
  )
}
