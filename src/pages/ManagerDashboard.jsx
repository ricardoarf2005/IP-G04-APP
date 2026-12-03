import { useMemo, useState } from 'react'
import {
  AlertOctagon,
  AlertTriangle,
  ClipboardList,
  Clock,
  Package,
  Plus,
  SlidersHorizontal,
} from 'lucide-react'
import {
  DEPARTMENT_META,
  DepartmentEnum,
  RoleEnum,
  STATUS_META,
  StatusEnum,
} from '../constants/enums'
import { useApp } from '../context/AppContext'
import { equipmentApi } from '../services/api'
import { CategoryBadge, StatusBadge } from '../components/StatusBadge'

const MONTH_LABELS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
]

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

export default function ManagerDashboard() {
  const {
    currentUser,
    allOrders,
    equipments,
    users,
    trackings,
    setActiveTab,
    setSelectedOrderId,
    refreshAll,
    addToast,
  } = useApp()

  const isITDepartment = currentUser?.department === DepartmentEnum.IT
  const isITManager =
    currentUser?.role === RoleEnum.MANAGER &&
    currentUser?.department === DepartmentEnum.IT

  const [restockingId, setRestockingId] = useState(null)

  const pendingOrOpenedCount = useMemo(
    () =>
      allOrders.filter(
        (o) =>
          o.status === StatusEnum.OPENED || o.status === StatusEnum.PENDING
      ).length,
    [allOrders]
  )

  const blockedOrdersCount = useMemo(
    () => allOrders.filter((o) => o.status === StatusEnum.BLOCKED).length,
    [allOrders]
  )

  const criticalEquipments = useMemo(
    () =>
      equipments
        .filter((eq) => eq.isActive && Number(eq.stock) <= Number(eq.minStock))
        .sort((a, b) => Number(a.stock) - Number(b.stock)),
    [equipments]
  )

  const decisionQueue = useMemo(
    () =>
      allOrders.filter((o) =>
        [StatusEnum.OPENED, StatusEnum.PENDING, StatusEnum.BLOCKED].includes(
          o.status
        )
      ),
    [allOrders]
  )

  // KPI 2: Tempo Médio de 1ª Resposta (horas)
  const avgFirstResponseHours = useMemo(() => {
    if (!allOrders.length || !trackings.length) return null

    const trackingsByOrder = new Map()
    trackings.forEach((tr) => {
      const oid = Number(tr.orderId)
      if (!trackingsByOrder.has(oid)) trackingsByOrder.set(oid, [])
      trackingsByOrder.get(oid).push(tr)
    })

    const diffs = []
    allOrders.forEach((order) => {
      const orderTracks = trackingsByOrder.get(Number(order.id))
      if (!orderTracks || !orderTracks.length || !order.creationDate) return

      const sorted = [...orderTracks].sort(
        (a, b) => new Date(a.date) - new Date(b.date)
      )
      const firstTrack = sorted[0]
      const diffMs =
        new Date(firstTrack.date).getTime() -
        new Date(order.creationDate).getTime()
      const diffHours = diffMs / (1000 * 60 * 60)
      if (Number.isFinite(diffHours) && diffHours > 0) {
        diffs.push(diffHours)
      }
    })

    if (!diffs.length) return null
    const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length
    return avg.toFixed(1)
  }, [allOrders, trackings])

  // Chart 1: Pedidos por Estado
  const statusChartData = useMemo(() => {
    const counts = {}
    Object.values(StatusEnum).forEach((st) => {
      counts[st] = 0
    })
    allOrders.forEach((o) => {
      if (counts[o.status] !== undefined) counts[o.status] += 1
    })

    const alwaysVisible = [
      StatusEnum.OPENED,
      StatusEnum.APPROVED,
      StatusEnum.ONGOING,
      StatusEnum.BLOCKED,
    ]

    const entries = Object.values(StatusEnum)
      .filter((st) => counts[st] > 0 || alwaysVisible.includes(st))
      .map((st) => ({
        status: st,
        label: STATUS_META[st]?.label || st,
        color: STATUS_META[st]?.color || 'slate',
        count: counts[st],
      }))

    const max = Math.max(1, ...entries.map((e) => e.count))
    return { entries, max }
  }, [allOrders])

  // Chart 2: Top 5 Materiais Mais Requisitados
  const topMaterialsData = useMemo(() => {
    const map = new Map()
    allOrders.forEach((order) => {
      ;(order.items || []).forEach((item) => {
        const eqId = Number(item.equipmentId)
        const current = map.get(eqId) || {
          equipmentId: eqId,
          name: item.equipmentName || `Equipamento #${eqId}`,
          quantity: 0,
        }
        current.quantity += Number(item.quantity) || 1
        map.set(eqId, current)
      })
    })

    const top5 = Array.from(map.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5)

    const max = Math.max(1, ...top5.map((m) => m.quantity))
    return { items: top5, max }
  }, [allOrders])

  // Chart 3: Pedidos por Departamento
  const deptChartData = useMemo(() => {
    const userDeptMap = new Map()
    users.forEach((u) => {
      userDeptMap.set(Number(u.id), u.department)
    })

    const counts = {}
    Object.keys(DEPARTMENT_META).forEach((d) => {
      counts[d] = 0
    })

    allOrders.forEach((order) => {
      const dept = userDeptMap.get(Number(order.userId))
      if (dept && counts[dept] !== undefined) {
        counts[dept] += 1
      }
    })

    const entries = Object.entries(DEPARTMENT_META).map(([deptKey, meta]) => ({
      department: deptKey,
      label: meta.label,
      count: counts[deptKey] || 0,
    }))

    const max = Math.max(1, ...entries.map((e) => e.count))
    return { entries, max }
  }, [allOrders, users])

  // Chart 4: Evolução de Pedidos por Mês (últimos 6 meses)
  const monthlyChartData = useMemo(() => {
    const now = new Date()
    const buckets = []
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1)
      buckets.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: `${MONTH_LABELS_PT[d.getMonth()]}`,
        count: 0,
      })
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]))
    allOrders.forEach((order) => {
      if (!order.creationDate) return
      const d = new Date(order.creationDate)
      if (Number.isNaN(d.getTime())) return
      const key = `${d.getFullYear()}-${d.getMonth()}`
      const bucket = bucketMap.get(key)
      if (bucket) bucket.count += 1
    })

    const max = Math.max(1, ...buckets.map((b) => b.count))
    return { buckets, max }
  }, [allOrders])

  const handleQuickRestock = async (eq) => {
    if (!isITManager || restockingId) return
    setRestockingId(eq.id)
    try {
      const newStock = Number(eq.stock) + 5
      await equipmentApi.updateStock(eq, newStock, eq.minStock)
      addToast(
        `Stock de "${eq.name}" reposto (+5) para ${newStock} un.`,
        'success'
      )
      await refreshAll()
    } catch (err) {
      addToast(err.message || 'Erro ao repor stock.', 'error')
    } finally {
      setRestockingId(null)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Painel Executivo de Gestão</h1>
          <p className="page-subtitle">
            Indicadores de desempenho operacional, saúde do inventário e fila de
            decisão IT.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setActiveTab('catalog')}
          >
            <Package size={16} />
            <span>Gerir Catálogo &amp; Stock</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setActiveTab('orders')}
          >
            <ClipboardList size={16} />
            <span>
              Fila de Pedidos ({pendingOrOpenedCount + blockedOrdersCount})
            </span>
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
            <span className="kpi-label">Total de Pedidos</span>
            <strong className="kpi-value">{allOrders.length}</strong>
            <span className="kpi-sub">
              {pendingOrOpenedCount} abertos ou em análise
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-icon-blue">
            <Clock size={20} />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Tempo Médio de 1ª Resposta</span>
            <strong className="kpi-value">
              {avgFirstResponseHours !== null
                ? `${avgFirstResponseHours}h`
                : '—'}
            </strong>
            <span className="kpi-sub">
              SLA médio entre submissão e 1ª ação IT
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-icon-amber">
            <AlertTriangle size={20} />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Stock Crítico / Esgotado</span>
            <strong className="kpi-value">{criticalEquipments.length}</strong>
            <span className="kpi-sub">
              Equipamentos ativos com stock &le; mínimo
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-icon-red">
            <AlertOctagon size={20} />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Pedidos Retidos por Stock</span>
            <strong className="kpi-value">{blockedOrdersCount}</strong>
            <span className="kpi-sub">
              Pedidos em estado bloqueado (sem stock)
            </span>
          </div>
        </div>
      </div>

      {/* 4 Analytical Charts (2x2 Pure CSS Grid) */}
      <div className="charts-grid">
        {/* Chart 1: Pedidos por Estado */}
        <section className="panel chart-panel">
          <div className="panel-header">
            <h2 className="panel-title">Pedidos por Estado</h2>
          </div>
          <div className="panel-body">
            <div className="hbar-chart">
              {statusChartData.entries.map((entry) => {
                const pct = Math.round((entry.count / statusChartData.max) * 100)
                return (
                  <div key={entry.status} className="hbar-row">
                    <div className="hbar-label-row">
                      <span className="hbar-label">{entry.label}</span>
                      <strong className="hbar-value">{entry.count}</strong>
                    </div>
                    <div className="hbar-track">
                      <div
                        className={`hbar-fill bar-color-${entry.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Chart 2: Materiais Mais Requisitados (Top 5) */}
        <section className="panel chart-panel">
          <div className="panel-header">
            <h2 className="panel-title">Materiais Mais Requisitados (Top 5)</h2>
          </div>
          <div className="panel-body">
            {topMaterialsData.items.length === 0 ? (
              <div className="empty-state compact-empty">
                <p>Sem dados de requisições suficientes.</p>
              </div>
            ) : (
              <div className="hbar-chart">
                {topMaterialsData.items.map((item) => {
                  const pct = Math.round(
                    (item.quantity / topMaterialsData.max) * 100
                  )
                  return (
                    <div key={item.equipmentId} className="hbar-row">
                      <div className="hbar-label-row">
                        <span className="hbar-label" title={item.name}>
                          {item.name}
                        </span>
                        <strong className="hbar-value">
                          {item.quantity} un.
                        </strong>
                      </div>
                      <div className="hbar-track">
                        <div
                          className="hbar-fill bar-color-purple"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        {/* Chart 3: Pedidos por Departamento */}
        <section className="panel chart-panel">
          <div className="panel-header">
            <h2 className="panel-title">Pedidos por Departamento</h2>
          </div>
          <div className="panel-body">
            <div className="hbar-chart">
              {deptChartData.entries.map((entry) => {
                const pct = Math.round((entry.count / deptChartData.max) * 100)
                return (
                  <div key={entry.department} className="hbar-row">
                    <div className="hbar-label-row">
                      <span className="hbar-label">{entry.label}</span>
                      <strong className="hbar-value">{entry.count}</strong>
                    </div>
                    <div className="hbar-track">
                      <div
                        className="hbar-fill bar-color-blue"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Chart 4: Evolução de Pedidos por Mês (Últimos 6 meses) */}
        <section className="panel chart-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              Evolução de Pedidos por Mês (6 Meses)
            </h2>
          </div>
          <div className="panel-body">
            <div className="vbar-chart">
              {monthlyChartData.buckets.map((bucket) => {
                const pct =
                  bucket.count === 0
                    ? 4
                    : Math.max(
                        10,
                        Math.round((bucket.count / monthlyChartData.max) * 100)
                      )
                return (
                  <div key={bucket.key} className="vbar-col">
                    <span className="vbar-count">{bucket.count}</span>
                    <div className="vbar-track">
                      <div
                        className={`vbar-fill ${
                          bucket.count === 0 ? 'vbar-fill-empty' : ''
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="vbar-label">{bucket.label}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      </div>

      {/* 2 Operational Tables */}
      <div className="dashboard-two-col">
        {/* Critical Stock Alerts */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Alertas de Stock Crítico</h2>
              <p className="panel-subtitle">
                Reposição rápida de equipamentos ativos em rutura ou abaixo do
                mínimo
              </p>
            </div>
          </div>
          <div className="panel-body panel-body-table">
            {criticalEquipments.length === 0 ? (
              <div className="empty-state compact-empty">
                <Package size={28} className="empty-state-icon" />
                <p>Todos os equipamentos ativos têm stock saudável.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Equipamento</th>
                      <th>Categoria</th>
                      <th>{isITDepartment ? 'Stock / Mín.' : 'Stock'}</th>
                      {isITManager && <th>Ação Rápida</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {criticalEquipments.map((eq) => (
                      <tr key={eq.id}>
                        <td>
                          <span className="cell-strong">{eq.name}</span>
                        </td>
                        <td>
                          <CategoryBadge category={eq.category} />
                        </td>
                        <td>
                          <span
                            className={
                              Number(eq.stock) === 0
                                ? 'stock-inline-danger'
                                : 'stock-inline-warn'
                            }
                          >
                            {isITDepartment
                              ? `${eq.stock} / ${eq.minStock}`
                              : `${eq.stock} un.`}
                          </span>
                        </td>
                        {isITManager && (
                          <td>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              disabled={restockingId === eq.id}
                              onClick={() => handleQuickRestock(eq)}
                            >
                              <Plus size={14} />
                              <span>
                                {restockingId === eq.id ? '...' : '+5 Stock'}
                              </span>
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Decision / Unblock Queue */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">
                Pedidos a Aguardar Decisão / Desbloqueio
              </h2>
              <p className="panel-subtitle">
                Requisições em estado Aberto, Pendente ou Bloqueado (
                {decisionQueue.length})
              </p>
            </div>
          </div>
          <div className="panel-body panel-body-table">
            {decisionQueue.length === 0 ? (
              <div className="empty-state compact-empty">
                <ClipboardList size={28} className="empty-state-icon" />
                <p>Não existem pedidos pendentes de decisão neste momento.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Pedido</th>
                      <th>Requisitante</th>
                      <th>Data</th>
                      <th>Estado</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {decisionQueue.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <strong className="order-id-cell">#{order.id}</strong>
                        </td>
                        <td>
                          <span className="cell-strong">
                            {order.userName || `Utilizador #${order.userId}`}
                          </span>
                        </td>
                        <td>{formatDatePT(order.creationDate)}</td>
                        <td>
                          <StatusBadge status={order.status} size="sm" />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => setSelectedOrderId(order.id)}
                          >
                            <SlidersHorizontal size={14} />
                            <span>Decidir</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
