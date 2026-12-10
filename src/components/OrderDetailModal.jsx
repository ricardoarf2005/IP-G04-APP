import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  Edit3,
  Info,
  Package,
  Shield,
  User,
  X,
} from 'lucide-react'
import {
  STATUS_META,
  StatusEnum,
  canEditExpectedDeliveryDate,
  canEditExpectedPickupDate,
  canManageOrder,
  getAvailableTransitions,
  getDisplayedDeliveryDate,
  getDisplayedPickupDate,
} from '../constants/enums'
import { useApp } from '../context/AppContext'
import { orderApi } from '../services/api'
import { CategoryBadge, StatusBadge } from './StatusBadge'

const LINEAR_STEPS = [
  StatusEnum.OPENED,
  StatusEnum.PENDING,
  StatusEnum.APPROVED,
  StatusEnum.ONGOING,
  StatusEnum.RETURNED,
  StatusEnum.CLOSED,
]

const EXCEPTION_STATUSES = [
  StatusEnum.BLOCKED,
  StatusEnum.REJECTED,
  StatusEnum.RETURNREJECTED,
]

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

function toDateInputValue(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

function getTodayDateString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function OrderDetailModal({ orderId, onClose }) {
  const { currentUser, isITStaff, equipments, refreshAll, addToast } = useApp()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(false)
  const [selectedTransition, setSelectedTransition] = useState(null)
  const [transitionComment, setTransitionComment] = useState('')
  const [transitionPickupDate, setTransitionPickupDate] = useState('')
  const [submittingTransition, setSubmittingTransition] = useState(false)

  const [editingDate, setEditingDate] = useState(false)
  const [newExpectedDate, setNewExpectedDate] = useState('')
  const [dateComment, setDateComment] = useState('')
  const [submittingDate, setSubmittingDate] = useState(false)

  const [editingPickupDate, setEditingPickupDate] = useState(false)
  const [newExpectedPickupDate, setNewExpectedPickupDate] = useState('')
  const [pickupDateComment, setPickupDateComment] = useState('')
  const [submittingPickupDate, setSubmittingPickupDate] = useState(false)

  useEffect(() => {
    if (!orderId) return
    let active = true

    ;(async () => {
      setLoading(true)
      try {
        const data = await orderApi.getOrderDetails(orderId)
        if (!active) return
        setOrder(data)
        setNewExpectedDate(toDateInputValue(data?.expectedDeliveryDate))
        setNewExpectedPickupDate(toDateInputValue(data?.expectedPickupDate))
      } catch (err) {
        if (!active) return
        addToast(err.message || `Erro ao carregar o pedido #${orderId}.`, 'error')
        onClose()
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [orderId, addToast, onClose])

  if (!orderId) return null

  const equipmentStockMap = new Map()
  equipments.forEach((eq) => {
    equipmentStockMap.set(Number(eq.id), eq)
  })

  const userCanManageAsApprover = order
    ? canManageOrder(order, currentUser)
    : false
  const userCanEditExpectedDate = order
    ? canEditExpectedDeliveryDate(order, currentUser)
    : false
  const userCanEditExpectedPickupDate = order
    ? canEditExpectedPickupDate(order, currentUser)
    : false
  const transitions = order ? getAvailableTransitions(order, currentUser) : []

  const displayedDelivery = getDisplayedDeliveryDate(order)
  const displayedPickup = getDisplayedPickupDate(order)
  const todayStr = getTodayDateString()
  const maxPickupDateStr = toDateInputValue(order?.expectedDeliveryDate)
  const minDeliveryDateStr =
    order?.status !== StatusEnum.ONGOING && order?.expectedPickupDate
      ? [todayStr, toDateInputValue(order.expectedPickupDate)]
          .filter(Boolean)
          .sort()
          .pop()
      : todayStr

  const isException = order && EXCEPTION_STATUSES.includes(order.status)
  const linearIndex = order ? LINEAR_STEPS.indexOf(order.status) : -1

  const isOwnOrder =
    order && currentUser && Number(order.userId) === Number(currentUser.id)
  const isAssignedToAnother =
    order &&
    currentUser &&
    order.approverId !== null &&
    order.approverId !== undefined &&
    Number(order.approverId) !== Number(currentUser.id)

  const handleConfirmTransition = async (e) => {
    e.preventDefault()
    if (!order || !selectedTransition || submittingTransition) return

    if (selectedTransition.requiresComment && !transitionComment.trim()) {
      addToast(
        'É obrigatório indicar um comentário/justificação para esta ação.',
        'error'
      )
      return
    }

    if (selectedTransition.requiresPickupDate) {
      if (!transitionPickupDate) {
        addToast(
          'É obrigatório indicar a data provável de levantamento ao aprovar o pedido.',
          'error'
        )
        return
      }
      if (transitionPickupDate < todayStr) {
        addToast(
          'A data provável de levantamento não pode ser anterior à data atual.',
          'error'
        )
        return
      }
      if (maxPickupDateStr && transitionPickupDate > maxPickupDateStr) {
        addToast(
          'A data provável de levantamento não pode ser posterior à data provável de entrega.',
          'error'
        )
        return
      }
    }

    setSubmittingTransition(true)
    try {
      const updated = await orderApi.updateOrderStatus(order.id, {
        status: selectedTransition.targetStatus,
        comments: transitionComment.trim() || null,
        expectedPickupDate: selectedTransition.requiresPickupDate
          ? transitionPickupDate
          : null,
      })

      if (
        selectedTransition.targetStatus === StatusEnum.APPROVED &&
        updated?.status === StatusEnum.BLOCKED
      ) {
        addToast(
          `O Pedido #${order.id} ficou bloqueado automaticamente por falta de stock disponível.`,
          'error'
        )
      } else {
        const meta = STATUS_META[updated?.status || selectedTransition.targetStatus]
        addToast(
          `Pedido #${order.id} atualizado para "${meta?.label || updated?.status}".`,
          'success'
        )
      }

      setSelectedTransition(null)
      setTransitionComment('')
      setTransitionPickupDate('')
      setEditingDate(false)
      setEditingPickupDate(false)

      const fresh = await orderApi.getOrderDetails(order.id).catch(() => updated)
      setOrder(fresh)
      await refreshAll()
    } catch (err) {
      addToast(err.message || 'Não foi possível atualizar o estado do pedido.', 'error')
    } finally {
      setSubmittingTransition(false)
    }
  }

  const handleSaveExpectedDate = async (e) => {
    e.preventDefault()
    if (!order || !userCanEditExpectedDate || !newExpectedDate || submittingDate) {
      return
    }

    setSubmittingDate(true)
    try {
      const updated = await orderApi.updateExpectedDeliveryDate(order.id, {
        expectedDeliveryDate: newExpectedDate,
        comments: dateComment.trim() || null,
      })
      addToast(
        `Data de entrega provável do Pedido #${order.id} atualizada.`,
        'success'
      )
      setEditingDate(false)
      setDateComment('')
      const fresh = await orderApi.getOrderDetails(order.id).catch(() => updated)
      setOrder(fresh)
      await refreshAll()
    } catch (err) {
      addToast(
        err.message || 'Erro ao atualizar data de entrega provável.',
        'error'
      )
    } finally {
      setSubmittingDate(false)
    }
  }

  const handleSaveExpectedPickupDate = async (e) => {
    e.preventDefault()
    if (
      !order ||
      !userCanEditExpectedPickupDate ||
      !newExpectedPickupDate ||
      submittingPickupDate
    ) {
      return
    }

    if (maxPickupDateStr && newExpectedPickupDate > maxPickupDateStr) {
      addToast(
        'A data provável de levantamento não pode ser posterior à data provável de entrega.',
        'error'
      )
      return
    }

    setSubmittingPickupDate(true)
    try {
      const updated = await orderApi.updateExpectedPickupDate(order.id, {
        expectedPickupDate: newExpectedPickupDate,
        comments: pickupDateComment.trim() || null,
      })
      addToast(
        `Data provável de levantamento do Pedido #${order.id} atualizada.`,
        'success'
      )
      setEditingPickupDate(false)
      setPickupDateComment('')
      const fresh = await orderApi.getOrderDetails(order.id).catch(() => updated)
      setOrder(fresh)
      await refreshAll()
    } catch (err) {
      addToast(
        err.message || 'Erro ao atualizar data provável de levantamento.',
        'error'
      )
    } finally {
      setSubmittingPickupDate(false)
    }
  }

  const showStockWarningStatuses = [
    StatusEnum.OPENED,
    StatusEnum.PENDING,
    StatusEnum.BLOCKED,
  ]

  const sortedTrackings = order?.trackings
    ? [...order.trackings].sort((a, b) => new Date(b.date) - new Date(a.date))
    : []

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel modal-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Detalhes do Pedido #${orderId}`}
      >
        <div className="modal-header">
          <div className="modal-title-row">
            <h2>Pedido #{orderId}</h2>
            {order && <StatusBadge status={order.status} size="md" />}
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Fechar modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {loading && !order ? (
            <div className="loading-state">A carregar detalhes do pedido...</div>
          ) : order ? (
            <div className="order-detail-stack">
              {/* Workflow Stepper */}
              <div className="workflow-stepper">
                {LINEAR_STEPS.map((stepStatus, idx) => {
                  const meta = STATUS_META[stepStatus]
                  let stepState = 'upcoming'
                  if (!isException) {
                    if (idx < linearIndex) stepState = 'completed'
                    else if (idx === linearIndex) stepState = 'current'
                  } else {
                    if (stepStatus === StatusEnum.OPENED) stepState = 'completed'
                    else if (
                      order.status === StatusEnum.RETURNREJECTED &&
                      idx <= LINEAR_STEPS.indexOf(StatusEnum.RETURNED)
                    ) {
                      stepState = 'completed'
                    }
                  }

                  return (
                    <div
                      key={stepStatus}
                      className={`stepper-step stepper-${stepState}`}
                    >
                      <div className="stepper-circle">
                        {stepState === 'completed' ? (
                          <Check size={14} />
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </div>
                      <span className="stepper-label">{meta.label}</span>
                    </div>
                  )
                })}

                {isException && (
                  <div className="stepper-step stepper-exception">
                    <div className="stepper-circle">
                      <AlertTriangle size={14} />
                    </div>
                    <span className="stepper-label">
                      {STATUS_META[order.status]?.label || order.status}
                    </span>
                  </div>
                )}
              </div>

              {/* Metadata Grid */}
              <div className="detail-meta-grid">
                <div className="meta-card">
                  <span className="meta-label">
                    <User size={13} /> Requisitante
                  </span>
                  <strong className="meta-value">
                    {order.userName || `Utilizador #${order.userId}`}
                  </strong>
                </div>

                <div className="meta-card">
                  <span className="meta-label">
                    <Shield size={13} /> Responsável IT
                  </span>
                  <strong className="meta-value">
                    {order.approverName ||
                      (order.approverId
                        ? `Aprovador #${order.approverId}`
                        : 'Por atribuir')}
                  </strong>
                </div>

                <div className="meta-card">
                  <span className="meta-label">
                    <Clock size={13} /> Data de Criação
                  </span>
                  <strong className="meta-value">
                    {formatDateTimePT(order.creationDate)}
                  </strong>
                </div>

                <div className="meta-card">
                  <div className="meta-card-top">
                    <span className="meta-label">
                      <Calendar size={13} />{' '}
                      {displayedPickup.isEffective
                        ? 'Levantamento Efetivo'
                        : 'Levantamento Provável'}
                    </span>
                    {userCanEditExpectedPickupDate && (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => {
                          setNewExpectedPickupDate(
                            toDateInputValue(order.expectedPickupDate)
                          )
                          setEditingDate(false)
                          setEditingPickupDate((prev) => !prev)
                        }}
                      >
                        <Edit3 size={12} /> Alterar
                      </button>
                    )}
                  </div>
                  <strong
                    className={`meta-value ${
                      displayedPickup.isEffective ? 'meta-value-effective' : ''
                    }`}
                  >
                    {displayedPickup.date ? (
                      formatDatePT(displayedPickup.date)
                    ) : (
                      <span className="text-muted">Por definir</span>
                    )}
                  </strong>
                </div>

                <div className="meta-card">
                  <div className="meta-card-top">
                    <span className="meta-label">
                      <Calendar size={13} />{' '}
                      {displayedDelivery.isEffective
                        ? 'Entrega Efetiva'
                        : 'Entrega / Devolução Provável'}
                    </span>
                    {userCanEditExpectedDate && (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => {
                          setNewExpectedDate(
                            toDateInputValue(order.expectedDeliveryDate)
                          )
                          setEditingPickupDate(false)
                          setEditingDate((prev) => !prev)
                        }}
                      >
                        <Edit3 size={12} /> Alterar
                      </button>
                    )}
                  </div>
                  <strong
                    className={`meta-value ${
                      displayedDelivery.isEffective ? 'meta-value-effective' : ''
                    }`}
                  >
                    {formatDatePT(displayedDelivery.date)}
                  </strong>
                </div>
              </div>

              {/* Info Banner for IT staff who cannot manage this specific order */}
              {isITStaff && !userCanManageAsApprover && (
                <div className="info-banner">
                  <Info size={16} />
                  <span>
                    {isOwnOrder
                      ? 'Este pedido foi submetido por si. Por regras de segregação de funções, um aprovador de IT não pode aprovar ou gerir os seus próprios pedidos.'
                      : isAssignedToAnother
                        ? `Este pedido já se encontra atribuído ao aprovador IT ${order.approverName || `#${order.approverId}`}. Apenas o responsável atribuído pode realizar alterações.`
                        : 'Não tem permissão para efetuar ações de aprovação neste pedido.'}
                  </span>
                </div>
              )}

              {/* Inline Expected Pickup Date Edit Form (Requester before approval) */}
              {editingPickupDate && userCanEditExpectedPickupDate && (
                <form
                  className="inline-action-box"
                  onSubmit={handleSaveExpectedPickupDate}
                >
                  <h4>Alterar Data Provável de Levantamento</h4>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label
                        htmlFor="edit-expected-pickup-date"
                        className="form-label"
                      >
                        Nova Data de Levantamento *
                      </label>
                      <input
                        id="edit-expected-pickup-date"
                        type="date"
                        className="form-input"
                        min={todayStr}
                        max={maxPickupDateStr || undefined}
                        value={newExpectedPickupDate}
                        onChange={(e) => setNewExpectedPickupDate(e.target.value)}
                        required
                      />
                      {maxPickupDateStr && (
                        <span className="form-hint">
                          Deve ser igual ou anterior à entrega provável (
                          {formatDatePT(order.expectedDeliveryDate)}).
                        </span>
                      )}
                    </div>
                    <div className="form-group">
                      <label
                        htmlFor="edit-pickup-date-comment"
                        className="form-label"
                      >
                        Comentário (Opcional)
                      </label>
                      <input
                        id="edit-pickup-date-comment"
                        type="text"
                        className="form-input"
                        placeholder="Motivo ou disponibilidade para levantamento..."
                        value={pickupDateComment}
                        onChange={(e) => setPickupDateComment(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="inline-action-buttons">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditingPickupDate(false)}
                      disabled={submittingPickupDate}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={submittingPickupDate}
                    >
                      {submittingPickupDate
                        ? 'A guardar...'
                        : 'Guardar Data de Levantamento'}
                    </button>
                  </div>
                </form>
              )}

              {/* Inline Expected Date Edit Form */}
              {editingDate && userCanEditExpectedDate && (
                <form
                  className="inline-action-box"
                  onSubmit={handleSaveExpectedDate}
                >
                  <h4>Alterar Data de Entrega / Devolução Provável</h4>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label htmlFor="edit-expected-date" className="form-label">
                        Nova Data *
                      </label>
                      <input
                        id="edit-expected-date"
                        type="date"
                        className="form-input"
                        min={minDeliveryDateStr}
                        value={newExpectedDate}
                        onChange={(e) => setNewExpectedDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="edit-date-comment" className="form-label">
                        Comentário (Opcional)
                      </label>
                      <input
                        id="edit-date-comment"
                        type="text"
                        className="form-input"
                        placeholder="Motivo do ajuste de data..."
                        value={dateComment}
                        onChange={(e) => setDateComment(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="inline-action-buttons">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditingDate(false)}
                      disabled={submittingDate}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={submittingDate}
                    >
                      {submittingDate ? 'A guardar...' : 'Guardar Nova Data'}
                    </button>
                  </div>
                </form>
              )}

              {/* Available Actions Box */}
              {transitions.length > 0 && (
                <div className="actions-box">
                  <h4>Ações Disponíveis</h4>
                  <div className="transition-buttons-row">
                    {transitions.map((t) => (
                      <button
                        key={`${t.targetStatus}-${t.label}`}
                        type="button"
                        className={`btn btn-${t.variant} btn-sm ${
                          selectedTransition?.targetStatus === t.targetStatus &&
                          selectedTransition?.label === t.label
                            ? 'btn-selected-ring'
                            : ''
                        }`}
                        onClick={() => {
                          setSelectedTransition(t)
                          setTransitionComment('')
                          if (t.requiresPickupDate) {
                            const suggested = toDateInputValue(
                              order.expectedPickupDate
                            )
                            setTransitionPickupDate(
                              suggested && suggested >= todayStr ? suggested : ''
                            )
                          } else {
                            setTransitionPickupDate('')
                          }
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {selectedTransition && (
                    <form
                      className="transition-confirm-form"
                      onSubmit={handleConfirmTransition}
                    >
                      <div className="transition-confirm-header">
                        Confirmar ação:{' '}
                        <strong>{selectedTransition.label}</strong>
                      </div>

                      {selectedTransition.isRescheduleRequest && (
                        <div className="info-banner">
                          <Info size={16} />
                          <span>
                            O pedido voltará para análise (Pendente) junto do
                            responsável IT para definição de uma nova data de
                            levantamento. O stock reservado será temporariamente
                            reposto.
                          </span>
                        </div>
                      )}

                      {selectedTransition.requiresPickupDate && (
                        <div className="form-group">
                          <label
                            htmlFor="transition-pickup-date"
                            className="form-label"
                          >
                            Data de Levantamento{' '}
                            <span className="required-mark">* Obrigatória</span>
                          </label>
                          <input
                            id="transition-pickup-date"
                            type="date"
                            className="form-input"
                            min={todayStr}
                            max={maxPickupDateStr || undefined}
                            value={transitionPickupDate}
                            onChange={(e) =>
                              setTransitionPickupDate(e.target.value)
                            }
                            required
                          />
                          <span className="form-hint">
                            {order.expectedPickupDate
                              ? `Sugestão do colaborador: ${formatDatePT(order.expectedPickupDate)}. `
                              : ''}
                            Deve ser igual ou anterior à data provável de entrega (
                            {formatDatePT(order.expectedDeliveryDate)}).
                          </span>
                        </div>
                      )}

                      <div className="form-group">
                        <label
                          htmlFor="transition-comment"
                          className="form-label"
                        >
                          Comentário{' '}
                          {selectedTransition.requiresComment ? (
                            <span className="required-mark">* Obrigatório</span>
                          ) : (
                            <span className="optional-mark">(Opcional)</span>
                          )}
                        </label>
                        <textarea
                          id="transition-comment"
                          className="form-textarea"
                          rows={3}
                          placeholder={
                            selectedTransition.isRescheduleRequest
                              ? 'Indique o motivo e/ou a nova data de levantamento pretendida...'
                              : selectedTransition.requiresComment
                                ? 'Indique a justificação para esta decisão...'
                                : 'Adicione notas ou observações de acompanhamento (opcional)...'
                          }
                          value={transitionComment}
                          onChange={(e) => setTransitionComment(e.target.value)}
                          required={selectedTransition.requiresComment}
                        />
                      </div>
                      <div className="inline-action-buttons">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setSelectedTransition(null)
                            setTransitionComment('')
                            setTransitionPickupDate('')
                          }}
                          disabled={submittingTransition}
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className={`btn btn-${selectedTransition.variant} btn-sm`}
                          disabled={submittingTransition}
                        >
                          {submittingTransition
                            ? 'A processar...'
                            : `Confirmar: ${selectedTransition.label}`}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* Requested Equipment Table */}
              <div className="detail-section">
                <h4 className="detail-section-title">
                  <Package size={16} /> Equipamentos Requisitados (
                  {order.items?.length || 0})
                </h4>
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Equipamento</th>
                        <th>Categoria</th>
                        <th>Qtd. Pedida</th>
                        {isITStaff && <th>Stock Atual</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {(order.items || []).map((item, idx) => {
                        const liveEq = equipmentStockMap.get(
                          Number(item.equipmentId)
                        )
                        const liveStock =
                          liveEq !== undefined ? Number(liveEq.stock) : null
                        const insufficient =
                          liveStock !== null &&
                          liveStock < Number(item.quantity) &&
                          showStockWarningStatuses.includes(order.status)

                        return (
                          <tr
                            key={
                              item.id || `${item.equipmentId}-${idx}`
                            }
                          >
                            <td>
                              <code>#{item.equipmentId}</code>
                            </td>
                            <td>
                              <div className="cell-strong">
                                {item.equipmentName ||
                                  liveEq?.name ||
                                  `Equipamento #${item.equipmentId}`}
                              </div>
                              {(item.description || liveEq?.description) && (
                                <div className="cell-sub">
                                  {item.description || liveEq?.description}
                                </div>
                              )}
                            </td>
                            <td>
                              <CategoryBadge
                                category={item.category || liveEq?.category}
                              />
                            </td>
                            <td>
                              <span className="qty-pill">{item.quantity}x</span>
                            </td>
                            {isITStaff && (
                              <td>
                                {liveStock === null ? (
                                  <span className="text-muted">—</span>
                                ) : insufficient ? (
                                  <span className="stock-inline-danger">
                                    {liveStock} un. (Stock insuficiente)
                                  </span>
                                ) : (
                                  <span className="stock-inline-ok">
                                    {liveStock} un.
                                  </span>
                                )}
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tracking Timeline */}
              <div className="detail-section">
                <h4 className="detail-section-title">
                  <Clock size={16} /> Histórico de Atualizações (
                  {sortedTrackings.length})
                </h4>
                {sortedTrackings.length === 0 ? (
                  <p className="text-muted">
                    Ainda não existem registos de acompanhamento para este
                    pedido.
                  </p>
                ) : (
                  <div className="tracking-timeline">
                    {sortedTrackings.map((tr) => (
                      <div key={tr.id} className="timeline-item">
                        <div className="timeline-dot" />
                        <div className="timeline-content">
                          <div className="timeline-header">
                            <StatusBadge status={tr.status} size="sm" />
                            <span className="timeline-author">
                              {tr.approverName ||
                                (tr.approverId
                                  ? `Utilizador #${tr.approverId}`
                                  : 'Sistema')}
                            </span>
                            <span className="timeline-date">
                              {formatDateTimePT(tr.date)}
                            </span>
                          </div>
                          {tr.comments && (
                            <p className="timeline-comment">{tr.comments}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
