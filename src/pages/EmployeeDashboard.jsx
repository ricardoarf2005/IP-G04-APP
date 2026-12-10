import {
  Bell,
  Check,
  ClipboardList,
  Clock,
  Eye,
  Laptop,
  PackagePlus,
} from 'lucide-react'
import {
  StatusEnum,
  getDisplayedDeliveryDate,
  getDisplayedPickupDate,
} from '../constants/enums'
import { useApp } from '../context/AppContext'
import { orderApi } from '../services/api'
import { StatusBadge } from '../components/StatusBadge'

function formatDatePT(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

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

export default function EmployeeDashboard() {
  const {
    currentUser,
    userOrders,
    notifications,
    myPossessionEquipments,
    setActiveTab,
    setSelectedOrderId,
    refreshAll,
    addToast,
  } = useApp()

  const activeStatuses = [
    StatusEnum.OPENED,
    StatusEnum.PENDING,
    StatusEnum.APPROVED,
    StatusEnum.ONGOING,
    StatusEnum.BLOCKED,
  ]
  const waitingStatuses = [
    StatusEnum.OPENED,
    StatusEnum.PENDING,
    StatusEnum.BLOCKED,
  ]

  const activeOrdersCount = userOrders.filter((o) =>
    activeStatuses.includes(o.status)
  ).length

  const waitingOrdersCount = userOrders.filter((o) =>
    waitingStatuses.includes(o.status)
  ).length

  const unreadCount = notifications.filter((n) => !n.isRead).length

  const eqLookup = new Map()
  myPossessionEquipments.forEach((eq) => {
    eqLookup.set(Number(eq.id), eq)
  })

  const possessionItems = []
  userOrders
    .filter(
      (o) => o.status === StatusEnum.ONGOING || o.status === StatusEnum.APPROVED
    )
    .forEach((order) => {
      ;(order.items || []).forEach((item, idx) => {
        const lookup = eqLookup.get(Number(item.equipmentId))
        possessionItems.push({
          key: `${order.id}-${item.equipmentId}-${idx}`,
          orderId: order.id,
          orderStatus: order.status,
          expectedDeliveryDate: order.expectedDeliveryDate,
          effectiveDeliveryDate: order.effectiveDeliveryDate,
          expectedPickupDate: order.expectedPickupDate,
          effectivePickupDate: order.effectivePickupDate,
          equipmentId: item.equipmentId,
          equipmentName:
            item.equipmentName ||
            lookup?.name ||
            `Equipamento #${item.equipmentId}`,
          quantity: Number(item.quantity) || 1,
        })
      })
    })

  const totalPossessionQty = possessionItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  )

  const recentNotifications = notifications.slice(0, 5)

  const handleMarkAsRead = async (notificationId) => {
    try {
      await orderApi.markNotificationAsRead(notificationId)
      addToast('Notificação marcada como lida.', 'success')
      await refreshAll()
    } catch (err) {
      addToast(
        err.message || 'Não foi possível marcar a notificação como lida.',
        'error'
      )
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">O Meu Painel</h1>
          <p className="page-subtitle">
            Olá, {currentUser?.name}. Acompanhe o seu material informático e o
            estado das suas requisições.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setActiveTab('catalog')}
          >
            <PackagePlus size={17} />
            <span>Requisitar Novo Material</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon-purple">
            <ClipboardList size={20} />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Pedidos Ativos</span>
            <strong className="kpi-value">{activeOrdersCount}</strong>
            <span className="kpi-sub">
              Total histórico: {userOrders.length}{' '}
              {userOrders.length === 1 ? 'pedido' : 'pedidos'}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-icon-emerald">
            <Laptop size={20} />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Material em Minha Posse</span>
            <strong className="kpi-value">{totalPossessionQty}</strong>
            <span className="kpi-sub">
              Unidades em pedidos aprovados ou em uso
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-icon-amber">
            <Clock size={20} />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Aguardam Aprovação / Stock</span>
            <strong className="kpi-value">{waitingOrdersCount}</strong>
            <span className="kpi-sub">Abertos, pendentes ou bloqueados</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-icon-blue">
            <Bell size={20} />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Notificações por Ler</span>
            <strong className="kpi-value">{unreadCount}</strong>
            <span className="kpi-sub">
              {notifications.length} notificações no total
            </span>
          </div>
        </div>
      </div>

      {/* 2-Column Section */}
      <div className="dashboard-two-col">
        {/* Possession Panel */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Material Informático em Sua Posse</h2>
              <p className="panel-subtitle">
                Equipamentos entregues ou prontos para levantamento
              </p>
            </div>
          </div>
          <div className="panel-body">
            {possessionItems.length === 0 ? (
              <div className="empty-state compact-empty">
                <Laptop size={28} className="empty-state-icon" />
                <p>Não tem equipamentos atualmente em posse.</p>
              </div>
            ) : (
              <div className="possession-list">
                {possessionItems.map((item) => {
                  const pickup = getDisplayedPickupDate(item)
                  const delivery = getDisplayedDeliveryDate(item)
                  return (
                    <div key={item.key} className="possession-item">
                      <div className="possession-item-main">
                        <div className="possession-item-title-row">
                          <span className="qty-pill">{item.quantity}x</span>
                          <strong>{item.equipmentName}</strong>
                        </div>
                        <div className="possession-item-meta">
                          <StatusBadge status={item.orderStatus} size="sm" />
                          <span>Pedido #{item.orderId}</span>
                          {pickup.date && (
                            <span>
                              {pickup.isEffective
                                ? 'Levantamento efetivo'
                                : 'Levantamento provável'}
                              : {formatDatePT(pickup.date)}
                            </span>
                          )}
                          <span>
                            {delivery.isEffective
                              ? 'Entrega efetiva'
                              : 'Entrega provável'}
                            : {formatDatePT(delivery.date)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setSelectedOrderId(item.orderId)}
                      >
                        <Eye size={14} />
                        <span>Detalhes</span>
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        {/* Recent Notifications Panel */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Notificações Recentes</h2>
              <p className="panel-subtitle">
                Últimas atualizações dos seus pedidos
              </p>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => setActiveTab('notifications')}
            >
              Ver todas
            </button>
          </div>
          <div className="panel-body">
            {recentNotifications.length === 0 ? (
              <div className="empty-state compact-empty">
                <Bell size={28} className="empty-state-icon" />
                <p>Sem notificações registadas até ao momento.</p>
              </div>
            ) : (
              <div className="recent-notifs-list">
                {recentNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`notif-mini-card ${
                      notif.isRead ? 'read' : 'unread'
                    }`}
                  >
                    <div className="notif-mini-top">
                      <div className="notif-mini-badges">
                        <StatusBadge status={notif.status} size="sm" />
                        <span className="order-tag">Pedido #{notif.orderId}</span>
                        {!notif.isRead && (
                          <span className="new-pill">Nova</span>
                        )}
                      </div>
                      <span className="notif-date">
                        {formatDateTimePT(notif.date)}
                      </span>
                    </div>
                    <p className="notif-mini-msg">{notif.message}</p>
                    <div className="notif-mini-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedOrderId(notif.orderId)}
                      >
                        Abrir Pedido
                      </button>
                      {!notif.isRead && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleMarkAsRead(notif.id)}
                        >
                          <Check size={14} />
                          <span>Marcar lida</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* User Orders Table */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Os Meus Pedidos de Material</h2>
            <p className="panel-subtitle">
              Histórico completo das suas requisições ({userOrders.length})
            </p>
          </div>
        </div>
        <div className="panel-body panel-body-table">
          {userOrders.length === 0 ? (
            <div className="empty-state">
              <ClipboardList size={34} className="empty-state-icon" />
              <h3>Ainda não submeteu nenhum pedido</h3>
              <p>
                Aceda ao catálogo de material para requisitar equipamentos
                informáticos.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nº Pedido</th>
                    <th>Equipamentos</th>
                    <th>Data de Criação</th>
                    <th>Levantamento</th>
                    <th>Data de Entrega</th>
                    <th>Responsável IT</th>
                    <th>Estado</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {userOrders.map((order) => {
                    const delivery = getDisplayedDeliveryDate(order)
                    const pickup = getDisplayedPickupDate(order)
                    return (
                      <tr key={order.id}>
                        <td>
                          <strong className="order-id-cell">#{order.id}</strong>
                        </td>
                        <td>
                          <div className="items-chips-wrap">
                            {(order.items || []).map((item, idx) => (
                              <span
                                key={item.id || `${order.id}-${item.equipmentId}-${idx}`}
                                className="item-chip"
                              >
                                {item.quantity}x{' '}
                                {item.equipmentName ||
                                  `Equipamento #${item.equipmentId}`}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>{formatDatePT(order.creationDate)}</td>
                        <td>
                          {pickup.date ? (
                            <div className="date-cell-stack">
                              <span>{formatDatePT(pickup.date)}</span>
                              <span
                                className={`date-kind-sub ${
                                  pickup.isEffective
                                    ? 'date-kind-effective'
                                    : ''
                                }`}
                              >
                                {pickup.isEffective ? 'Efetivo' : 'Provável'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td>
                          <div className="date-cell-stack">
                            <span>{formatDatePT(delivery.date)}</span>
                            <span
                              className={`date-kind-sub ${
                                delivery.isEffective
                                  ? 'date-kind-effective'
                                  : ''
                              }`}
                            >
                              {delivery.isEffective ? 'Efetiva' : 'Provável'}
                            </span>
                          </div>
                        </td>
                        <td>
                          {order.approverName || (
                            <span className="text-muted">Por atribuir</span>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={order.status} size="sm" />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setSelectedOrderId(order.id)}
                          >
                            <Eye size={14} />
                            <span>Detalhes</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
