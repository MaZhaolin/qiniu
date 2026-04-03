import { useAppStore } from '../stores/app-store'
import { CheckCircle, XCircle, Info, X } from 'lucide-react'
import { cn } from '../lib/utils'

export default function Toast() {
  const { toasts, removeToast } = useAppStore()

  if (toasts.length === 0) return null

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-sm">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border animate-slide-up text-sm',
            toast.type === 'success' && 'bg-white border-green-200 text-green-700',
            toast.type === 'error' && 'bg-white border-red-200 text-red-700',
            toast.type === 'info' && 'bg-white border-blue-200 text-blue-700'
          )}
        >
          {toast.type === 'success' && <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />}
          {toast.type === 'error' && <XCircle className="w-4 h-4 text-red-500 shrink-0" />}
          {toast.type === 'info' && <Info className="w-4 h-4 text-blue-500 shrink-0" />}
          <span className="flex-1">{toast.message}</span>
          <button
            onClick={() => removeToast(toast.id)}
            className="text-gray-300 hover:text-gray-500 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}
