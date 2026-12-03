import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Info,
  Lock,
  LogIn,
  Mail,
  PackageCheck,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'

export default function LoginPage() {
  const { login, addToast, toasts, removeToast } = useApp()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password || submitting) return

    setSubmitting(true)
    try {
      await login(email, password)
    } catch (err) {
      addToast(
        err.message || 'Não foi possível autenticar. Verifique as credenciais.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-container">
        <section className="login-hero">
          <div className="login-brand">
            <div className="brand-logo brand-logo-lg">AL</div>
            <div>
              <h1 className="login-brand-title">AssetLog</h1>
              <span className="login-brand-sub">Natixis IT Asset Portal</span>
            </div>
          </div>

          <div className="login-hero-body">
            <h2>Gestão corporativa de material informático sem fricção.</h2>
            <p>
              Requisite equipamentos, acompanhe aprovações de IT em tempo real e
              mantenha total rastreabilidade sobre todo o ciclo de vida do
              inventário da organização.
            </p>
          </div>

          <div className="login-features">
            <div className="login-feature-card">
              <div className="login-feature-icon">
                <PackageCheck size={20} />
              </div>
              <div>
                <h3>Gestão de Stock &amp; Aprovações</h3>
                <p>
                  Controlo automático de stock reservado, bloqueio preventivo em
                  rutura e fluxo de aprovação dedicado à equipa de IT.
                </p>
              </div>
            </div>

            <div className="login-feature-card">
              <div className="login-feature-icon">
                <ClipboardCheck size={20} />
              </div>
              <div>
                <h3>Acompanhamento Transparente</h3>
                <p>
                  Histórico completo de auditoria por pedido, notificações
                  imediatas e visibilidade clara sobre equipamentos em posse.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="login-form-panel">
          <div className="login-form-header">
            <h2>Iniciar Sessão</h2>
            <p>
              Introduza as suas credenciais corporativas Natixis para aceder ao
              portal.
            </p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="login-email" className="form-label">
                E-mail Corporativo
              </label>
              <div className="input-with-icon">
                <Mail size={16} className="input-icon" />
                <input
                  id="login-email"
                  type="email"
                  className="form-input"
                  placeholder="nome.apelido@natixis.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="login-password" className="form-label">
                Palavra-passe
              </label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  id="login-password"
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block login-submit-btn"
              disabled={submitting}
            >
              <LogIn size={17} />
              <span>{submitting ? 'A autenticar...' : 'Entrar no AssetLog'}</span>
            </button>
          </form>

          <div className="login-form-footer">
            <span>Autenticação protegida por JWT • Natixis Portugal</span>
          </div>
        </section>
      </div>

      {toasts.length > 0 && (
        <div className="toast-container" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast-item toast-${toast.type}`}>
              <span className="toast-icon">
                {toast.type === 'success' && <CheckCircle2 size={18} />}
                {toast.type === 'error' && <AlertCircle size={18} />}
                {toast.type === 'info' && <Info size={18} />}
              </span>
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
      )}
    </div>
  )
}
