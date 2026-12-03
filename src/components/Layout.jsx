import {
  AlertCircle,
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardList,
  Info,
  LayoutDashboard,
  LogOut,
  Package,
  Shield,
  ShoppingCart,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { DepartmentBadge, RoleBadge } from './StatusBadge'

function getInitials(name) {
  if (!name) return 'AL'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function Layout({ children }) {
  const {
    currentUser,
    isManager,
    isITStaff,
    activeTab,
    setActiveTab,
    cart,
    setIsCartOpen,
    totalUnreadCount,
    logout,
    toasts,
    removeToast,
  } = useApp()

  const cartTotalUnits = cart.reduce((sum, item) => sum + item.quantity, 0)

  const navItems = [
    {
      id: 'dashboard',
      label: 'O Meu Painel',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      id: 'manager-dashboard',
      label: 'Painel de Gestão',
      icon: BarChart3,
      visible: isManager,
    },
    {
      id: 'catalog',
      label: 'Catálogo de Material',
      icon: Package,
      visible: true,
    },
    {
      id: 'orders',
      label: 'Pedidos de Material',
      icon: ClipboardList,
      visible: true,
    },
    {
      id: 'notifications',
      label: 'Notificações',
      icon: Bell,
      visible: true,
      badge: totalUnreadCount,
    },
    {
      id: 'users',
      label: 'Utilizadores',
      icon: Users,
      visible: isManager,
    },
  ].filter((item) => item.visible)

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="sidebar-brand">
          <div className="brand-logo">AL</div>
          <div className="brand-text">
            <span className="brand-title">AssetLog</span>
            <span className="brand-subtitle">Natixis IT Asset Portal</span>
          </div>
        </div>

        {currentUser && (
          <div className="sidebar-user-card">
            <div className="user-avatar">{getInitials(currentUser.name)}</div>
            <div className="user-card-info">
              <div className="user-card-name" title={currentUser.name}>
                {currentUser.name}
              </div>
              <div className="user-card-email" title={currentUser.email}>
                {currentUser.email}
              </div>
              <div className="user-card-badges">
                <RoleBadge role={currentUser.role} />
                <DepartmentBadge department={currentUser.department} />
              </div>
            </div>
          </div>
        )}

        <nav className="sidebar-nav" aria-label="Navegação principal">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={18} />
                <span className="nav-item-label">{item.label}</span>
                {item.badge > 0 && (
                  <span className="nav-badge">{item.badge}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <span className="sidebar-footer-text">Natixis Portugal • IT Portal</span>
        </div>
      </aside>

      <div className="app-main-wrapper">
        <header className="app-topbar">
          <div className="topbar-left">
            {isManager || isITStaff ? (
              <Shield size={18} className="topbar-role-icon" />
            ) : (
              <UserCheck size={18} className="topbar-role-icon" />
            )}
            <span className="topbar-user-name">{currentUser?.name}</span>
            <div className="topbar-badges">
              <RoleBadge role={currentUser?.role} />
              <DepartmentBadge department={currentUser?.department} />
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-ghost btn-sm topbar-notif-btn"
              onClick={() => setActiveTab('notifications')}
              title="Ver Notificações"
            >
              <Bell size={16} />
              <span>Notificações</span>
              {totalUnreadCount > 0 && (
                <span className="topbar-badge-red">{totalUnreadCount}</span>
              )}
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm topbar-cart-btn"
              onClick={() => setIsCartOpen(true)}
            >
              <ShoppingCart size={16} />
              <span>Cesto de Pedido</span>
              {cartTotalUnits > 0 && (
                <span className="topbar-cart-count">{cartTotalUnits}</span>
              )}
            </button>

            <button
              type="button"
              className="icon-btn topbar-logout-btn"
              onClick={logout}
              title="Terminar Sessão"
              aria-label="Terminar Sessão"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>

        <main className="app-content">
          <div className="app-content-inner">{children}</div>
        </main>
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
