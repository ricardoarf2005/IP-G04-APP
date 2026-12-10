import { useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  Minus,
  Package,
  Plus,
  Send,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { CategoryBadge } from './StatusBadge'

function getTodayDateString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function CartDrawer() {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    clearCart,
    submitCartOrder,
    addToast,
  } = useApp()

  const [expectedPickupDate, setExpectedPickupDate] = useState('')
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!isCartOpen) return null

  const totalUnits = cart.reduce((sum, item) => sum + item.quantity, 0)
  const todayStr = getTodayDateString()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (cart.length === 0 || submitting) return

    if (
      expectedPickupDate &&
      expectedDeliveryDate &&
      expectedPickupDate > expectedDeliveryDate
    ) {
      addToast(
        'A data provável de levantamento não pode ser posterior à data provável de entrega.',
        'error'
      )
      return
    }

    setSubmitting(true)
    try {
      await submitCartOrder(
        expectedDeliveryDate || null,
        expectedPickupDate || null
      )
      setExpectedPickupDate('')
      setExpectedDeliveryDate('')
    } catch (err) {
      addToast(err.message || 'Erro ao submeter pedido.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="modal-backdrop drawer-backdrop"
      onClick={() => setIsCartOpen(false)}
    >
      <aside
        className="cart-drawer"
        onClick={(e) => e.stopPropagation()}
        aria-label="Cesto de Pedido"
      >
        <div className="drawer-header">
          <div className="drawer-title-group">
            <ShoppingCart size={20} className="text-purple" />
            <div>
              <h2>Cesto de Pedido</h2>
              <p className="drawer-subtitle">
                Submissão de requisição multi-item
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setIsCartOpen(false)}
            aria-label="Fechar cesto"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {cart.length === 0 ? (
            <div className="empty-state drawer-empty">
              <Package size={40} className="empty-state-icon" />
              <h3>O seu cesto está vazio</h3>
              <p>
                Explore o Catálogo de Material para adicionar equipamentos à sua
                requisição.
              </p>
            </div>
          ) : (
            <div className="cart-items-list">
              {cart.map(({ equipment, quantity }) => {
                const exceedsStock = quantity > Number(equipment.stock)
                return (
                  <div key={equipment.id} className="cart-item-card">
                    <div className="cart-item-top">
                      <div>
                        <CategoryBadge category={equipment.category} />
                        <h4 className="cart-item-name">{equipment.name}</h4>
                        <span className="cart-item-stock">
                          Stock atual: <strong>{equipment.stock} un.</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        onClick={() => removeFromCart(equipment.id)}
                        title="Remover artigo"
                        aria-label={`Remover ${equipment.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    {exceedsStock && (
                      <div className="cart-stock-warning">
                        <AlertTriangle size={14} />
                        <span>
                          Quantidade superior ao stock disponível: ficará a
                          aguardar reposição de inventário.
                        </span>
                      </div>
                    )}

                    <div className="cart-item-bottom">
                      <span className="cart-qty-label">Quantidade</span>
                      <div className="qty-stepper">
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() =>
                            updateCartQty(equipment.id, quantity - 1)
                          }
                          aria-label="Diminuir quantidade"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="qty-value">{quantity}</span>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() =>
                            updateCartQty(equipment.id, quantity + 1)
                          }
                          aria-label="Aumentar quantidade"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <form className="drawer-footer" onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="cart-expected-pickup-date" className="form-label">
                <Calendar size={14} />
                <span>Data de Levantamento Pretendida (Opcional)</span>
              </label>
              <input
                id="cart-expected-pickup-date"
                type="date"
                className="form-input"
                min={todayStr}
                max={expectedDeliveryDate || undefined}
                value={expectedPickupDate}
                onChange={(e) => setExpectedPickupDate(e.target.value)}
              />
              <span className="form-hint">
                Pode ajustar esta data até à aprovação pelo IT.
              </span>
            </div>

            <div className="form-group">
              <label htmlFor="cart-expected-date" className="form-label">
                <Calendar size={14} />
                <span>Data de Entrega Pretendida (Opcional)</span>
              </label>
              <input
                id="cart-expected-date"
                type="date"
                className="form-input"
                min={expectedPickupDate || todayStr}
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
              />
              <span className="form-hint">
                Se deixada em branco, o prazo padrão será +7 dias.
              </span>
            </div>

            <div className="cart-summary-box">
              <div className="cart-summary-row">
                <span>Artigos diferentes</span>
                <strong>{cart.length}</strong>
              </div>
              <div className="cart-summary-row">
                <span>Total de unidades</span>
                <strong>{totalUnits}</strong>
              </div>
            </div>

            <div className="drawer-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={clearCart}
                disabled={submitting}
              >
                Limpar
              </button>
              <button
                type="submit"
                className="btn btn-primary drawer-submit-btn"
                disabled={submitting}
              >
                <Send size={15} />
                <span>{submitting ? 'A submeter...' : 'Submeter Pedido'}</span>
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  )
}
