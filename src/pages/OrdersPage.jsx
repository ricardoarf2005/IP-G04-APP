import { useEffect, useMemo, useState } from 'react'
import {
  ClipboardList,
  Eye,
  Hash,
  PackagePlus,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import {
  STATUS_META,
  StatusEnum,
  canManageOrder,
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

export default function OrdersPage() {
  const {
    currentUser,
    isITStaff,
    isManager,
    allOrders,
    userOrders,
    setActiveTab,
    setSelectedOrderId,
    addToast,
  } = useApp()

  const canBrowseAllOrders = isITStaff || isManager
  const [viewMode, setViewMode] = useState(canBrowseAllOrders ? 'all' : 'user')
  const effectiveViewMode = canBrowseAllOrders ? viewMode : 'user'
  const [statusFilter, setStatusFilter] = useState(StatusEnum.OPENED)
  const [fetchedOrders, setFetchedOrders] = useState([])
  const [loadingList, setLoadingList] = useState(false)
  const [localSearch, setLocalSearch] = useState('')
  const [directOrderId, setDirectOrderId] = useState('')

  useEffect(() => {
    if (!currentUser) return
    if (effectiveViewMode === 'all') return

    let active = true
    ;(async () => {
      setLoadingList(true)
      try {
        let data = []
        if (effectiveViewMode === 'user') {
          data = await orderApi.getUserOrders(currentUser.id)
        } else if (effectiveViewMode === 'approver') {
          data = await orderApi.getApproverOrders(currentUser.id)
        } else if (effectiveViewMode === 'status') {
          data = await orderApi.getOrdersByStatus(statusFilter)
        }
        if (!active) return
        const sorted = [...data].sort(
          (a, b) => new Date(b.creationDate) - new Date(a.creationDate)
        )
        setFetchedOrders(sorted)
      } catch (err) {
        if (!active) return
        addToast(err.message || 'Erro ao carregar pedidos.', 'error')
        setFetchedOrders([])
      } finally {
        if (active) setLoadingList(false)
      }
    })()

    return () => {
      active = false
    }
  }, [effectiveViewMode, statusFilter, currentUser, allOrders, userOrders, addToast])

  const displayedOrders = useMemo(() => {
    const base = effectiveViewMode === 'all' ? allOrders : fetchedOrders
    const q = localSearch.trim().toLowerCase()
    if (!q) return base

    return base.filter((order) => {
      if (String(order.id).includes(q)) return true
      if ((order.userName || '').toLowerCase().includes(q)) return true
      if ((order.approverName || '').toLowerCase().includes(q)) return true
      if (
        (order.items || []).some((item) =>
          (item.equipmentName || '').toLowerCase().includes(q)
        )
      ) {
        return true
      }
      return false
    })
  }, [effectiveViewMode, allOrders, fetchedOrders, localSearch])

  const handleDirectLookup = (e) => {
    e.preventDefault()
    const num = Number(directOrderId)
    if (!num || num <= 0) {
      addToast('Introduza um número de pedido válido.', 'error')
      return
    }
    setSelectedOrderId(num)
    setDirectOrderId('')
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Pedidos de Material</h1>
          <p className="page-subtitle">
            Consulte, filtre e acompanhe requisições de material informático.
          </p>
        </div>

        <div className="page-header-actions orders-header-actions">
          <form className="direct-lookup-form" onSubmit={handleDirectLookup}>
            <div className="input-with-icon direct-lookup-input">
              <Hash size={15} className="input-icon" />
              <input
                type="number"
                min="1"
                className="form-input"
                placeholder="Ir para Pedido #"
                value={directOrderId}
                onChange={(e) => setDirectOrderId(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-secondary btn-sm">
              Abrir
            </button>
          </form>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setActiveTab('catalog')}
          >
            <PackagePlus size={16} />
            <span>Novo Pedido</span>
          </button>
        </div>
      </div>

      {/* View Tabs */}
      <div className="endpoint-tabs-bar">
        {canBrowseAllOrders && (
          <button
            type="button"
            className={`endpoint-tab ${effectiveViewMode === 'all' ? 'active' : ''}`}
            onClick={() => setViewMode('all')}
          >
            <span>Todos os Pedidos</span>
            <span className="tab-count">{allOrders.length}</span>
          </button>
        )}

        <button
          type="button"
          className={`endpoint-tab ${effectiveViewMode === 'user' ? 'active' : ''}`}
          onClick={() => setViewMode('user')}
        >
          <span>Os Meus Pedidos</span>
          <span className="tab-count">{userOrders.length}</span>
        </button>

        {canBrowseAllOrders && (
          <>
            <button
              type="button"
              className={`endpoint-tab ${effectiveViewMode === 'approver' ? 'active' : ''}`}
              onClick={() => setViewMode('approver')}
            >
              <span>Atribuídos a Mim</span>
            </button>

            <button
              type="button"
              className={`endpoint-tab ${effectiveViewMode === 'status' ? 'active' : ''}`}
              onClick={() => setViewMode('status')}
            >
              <span>Por Estado</span>
            </button>
          </>
        )}
      </div>

      {/* Status Secondary Pills Bar */}
      {canBrowseAllOrders && effectiveViewMode === 'status' && (
        <div className="panel filters-panel status-pills-panel">
          <div className="category-tabs-bar">
            {Object.values(StatusEnum).map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-pill ${statusFilter === st ? 'active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {STATUS_META[st]?.label || st}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Local Search & Table */}
      <section className="panel">
        <div className="panel-header orders-table-toolbar">
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="form-input search-input"
              placeholder="Filtrar por nº pedido, requisitante, responsável IT ou equipamento..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
            />
          </div>
          <span className="table-count-label">
            {displayedOrders.length}{' '}
            {displayedOrders.length === 1 ? 'pedido' : 'pedidos'}
          </span>
        </div>

        <div className="panel-body panel-body-table">
          {loadingList && effectiveViewMode !== 'all' ? (
            <div className="loading-state">A carregar pedidos...</div>
          ) : displayedOrders.length === 0 ? (
            <div className="empty-state">
              <ClipboardList size={36} className="empty-state-icon" />
              <h3>Nenhum pedido encontrado</h3>
              <p>
                Não existem pedidos correspondentes à vista ou critérios de
                pesquisa selecionados.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nº Pedido</th>
                    <th>Requisitante</th>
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
                  {displayedOrders.map((order) => {
                    const manageable = canManageOrder(order, currentUser)
                    const delivery = getDisplayedDeliveryDate(order)
                    const pickup = getDisplayedPickupDate(order)
                    return (
                      <tr key={order.id}>
                        <td>
                          <strong className="order-id-cell">#{order.id}</strong>
                        </td>
                        <td>
                          <span className="cell-strong">
                            {order.userName || `Utilizador #${order.userId}`}
                          </span>
                        </td>
                        <td>
                          <div className="items-chips-wrap">
                            {(order.items || []).map((item, idx) => (
                              <span
                                key={
                                  item.id ||
                                  `${order.id}-${item.equipmentId}-${idx}`
                                }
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
                            className={`btn btn-sm ${
                              manageable ? 'btn-primary' : 'btn-ghost'
                            }`}
                            onClick={() => setSelectedOrderId(order.id)}
                          >
                            {manageable ? (
                              <>
                                <SlidersHorizontal size={14} />
                                <span>Gerir Pedido</span>
                              </>
                            ) : (
                              <>
                                <Eye size={14} />
                                <span>Ver Detalhes</span>
                              </>
                            )}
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
