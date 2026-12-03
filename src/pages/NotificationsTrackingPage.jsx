import { useEffect, useState } from 'react'
import { Bell, Check, CheckCheck, ExternalLink } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { orderApi } from '../services/api'
import { StatusBadge } from '../components/StatusBadge'

function formatDateTimePT(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function NotificationsTrackingPage() {
  const {
    currentUser,
    unreadOrderNotifsCount,
    setSelectedOrderId,
    refreshAll,
    addToast,
  } = useApp()

  const [filter, setFilter] = useState('all') // 'all' | 'unread' | 'read'
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (!currentUser) return
    let active = true

    ;(async () => {
      setLoading(true)
      try {
        const isReadParam =
          filter === 'unread' ? false : filter === 'read' ? true : null
        const data = await orderApi.getUserNotifications(
          currentUser.id,
          isReadParam
        )
        if (!active) return
        const sorted = [...data].sort(
          (a, b) => new Date(b.date) - new Date(a.date)
        )
        setItems(sorted)
      } catch (err) {
        if (!active) return
        addToast(err.message || 'Erro ao carregar notificações.', 'error')
        setItems([])
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [currentUser, filter, reloadTick, addToast])

  const handleMarkSingleRead = async (notificationId) => {
    try {
      await orderApi.markNotificationAsRead(notificationId)
      addToast('Notificação marcada como lida.', 'success')
      await refreshAll()
      setReloadTick((t) => t + 1)
    } catch (err) {
      addToast(
        err.message || 'Não foi possível marcar a notificação como lida.',
        'error'
      )
    }
  }

  const handleMarkAllRead = async () => {
    if (!currentUser || markingAll) return
    setMarkingAll(true)
    try {
      const res = await orderApi.markAllUserNotificationsAsRead(currentUser.id)
      const countMsg =
        res && typeof res.updatedCount === 'number'
          ? ` (${res.updatedCount} atualizadas)`
          : ''
      addToast(`Todas as notificações marcadas como lidas${countMsg}.`, 'success')
      await refreshAll()
      setReloadTick((t) => t + 1)
    } catch (err) {
      addToast(
        err.message || 'Erro ao marcar todas as notificações como lidas.',
        'error'
      )
    } finally {
      setMarkingAll(false)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Centro de Notificações</h1>
          <p className="page-subtitle">
            Consulte todas as alterações de estado e atualizações dos seus
            pedidos.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={markingAll || unreadOrderNotifsCount === 0}
            onClick={handleMarkAllRead}
          >
            <CheckCheck size={16} />
            <span>
              {markingAll ? 'A atualizar...' : 'Marcar Todas como Lidas'}
            </span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="panel filters-panel">
        <div className="category-tabs-bar">
          <button
            type="button"
            className={`filter-pill ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Todas
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'unread' ? 'active' : ''}`}
            onClick={() => setFilter('unread')}
          >
            Não Lidas ({unreadOrderNotifsCount})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'read' ? 'active' : ''}`}
            onClick={() => setFilter('read')}
          >
            Lidas
          </button>
        </div>
      </div>

      {/* Notifications List */}
      <section className="panel">
        <div className="panel-body">
          {loading ? (
            <div className="loading-state">A carregar notificações...</div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <Bell size={38} className="empty-state-icon" />
              <h3>Sem notificações nesta vista</h3>
              <p>
                {filter === 'unread'
                  ? 'Está totalmente em dia! Não existem notificações por ler.'
                  : 'Não foram encontradas notificações para o filtro selecionado.'}
              </p>
            </div>
          ) : (
            <div className="notifications-list">
              {items.map((notif) => (
                <article
                  key={notif.id}
                  className={`notification-card ${
                    notif.isRead ? 'read' : 'unread'
                  }`}
                >
                  <div className="notification-card-top">
                    <div className="notification-card-meta">
                      <StatusBadge status={notif.status} size="sm" />
                      <span className="order-tag">Pedido #{notif.orderId}</span>
                      {!notif.isRead && <span className="new-pill">Nova</span>}
                    </div>
                    <span className="notif-date">
                      {formatDateTimePT(notif.date)}
                    </span>
                  </div>

                  <p className="notification-card-message">{notif.message}</p>

                  <div className="notification-card-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setSelectedOrderId(notif.orderId)}
                    >
                      <ExternalLink size={14} />
                      <span>Ver Pedido</span>
                    </button>
                    {!notif.isRead && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleMarkSingleRead(notif.id)}
                      >
                        <Check size={14} />
                        <span>Marcar Lida</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
