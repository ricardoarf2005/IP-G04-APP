import {
  AlertCircle,
  CheckCircle2,
  Info,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'

function renderToastIcon(toast) {
  if (toast.icon === 'wifi-off') return <WifiOff size={18} />
  if (toast.icon === 'wifi') return <Wifi size={18} />
  if (toast.type === 'success') return <CheckCircle2 size={18} />
  if (toast.type === 'error') return <AlertCircle size={18} />
  return <Info size={18} />
}

export default function ToastContainer() {
  const { toasts, removeToast } = useApp()

  if (toasts.length === 0) return null

  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-item toast-${toast.type}`}>
          <span className="toast-icon">{renderToastIcon(toast)}</span>
          <span className="toast-message">{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            onClick={() => removeToast(toast.id)}
            aria-label="Fechar aviso"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
