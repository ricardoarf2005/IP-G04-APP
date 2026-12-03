import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Layers,
  Package,
  PackagePlus,
  PlusCircle,
  Power,
  Search,
  ShoppingCart,
  X,
  XCircle,
} from 'lucide-react'
import {
  CATEGORY_META,
  CategoryEnum,
  DepartmentEnum,
  RoleEnum,
} from '../constants/enums'
import { useApp } from '../context/AppContext'
import { equipmentApi } from '../services/api'
import { CategoryBadge } from '../components/StatusBadge'

const EMPTY_FORM = {
  name: '',
  category: CategoryEnum.LAPTOPS,
  description: '',
  stock: 10,
  minStock: 3,
}

export default function CatalogPage() {
  const {
    currentUser,
    equipments,
    isITStaff,
    isManager,
    cart,
    setIsCartOpen,
    addToCart,
    refreshAll,
    addToast,
  } = useApp()

  const canManageCatalog = isITStaff || isManager
  const isITDepartment = currentUser?.department === DepartmentEnum.IT
  const isITManager =
    currentUser?.role === RoleEnum.MANAGER &&
    currentUser?.department === DepartmentEnum.IT

  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [onlyAvailable, setOnlyAvailable] = useState(false)
  const [showInactive, setShowInactive] = useState(true)

  const [modalMode, setModalMode] = useState(null) // 'create' | 'edit' | 'stock' | 'restock' | null
  const [selectedEquipment, setSelectedEquipment] = useState(null)
  const [formState, setFormState] = useState(EMPTY_FORM)
  const [restockQty, setRestockQty] = useState(5)
  const [restockConfirmed, setRestockConfirmed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [togglingId, setTogglingId] = useState(null)

  const cartUnits = cart.reduce((sum, c) => sum + c.quantity, 0)

  const categoryCounts = useMemo(() => {
    const counts = { ALL: equipments.length }
    Object.keys(CATEGORY_META).forEach((cat) => {
      counts[cat] = 0
    })
    equipments.forEach((eq) => {
      if (counts[eq.category] !== undefined) {
        counts[eq.category] += 1
      }
    })
    return counts
  }, [equipments])

  const filteredEquipments = useMemo(() => {
    const query = search.trim().toLowerCase()
    return equipments.filter((eq) => {
      if (!showInactive && !eq.isActive) return false
      if (onlyAvailable && (!eq.isActive || Number(eq.stock) <= 0)) return false
      if (selectedCategory !== 'ALL' && eq.category !== selectedCategory) {
        return false
      }
      if (query) {
        const matchName = (eq.name || '').toLowerCase().includes(query)
        const matchDesc = (eq.description || '').toLowerCase().includes(query)
        if (!matchName && !matchDesc) return false
      }
      return true
    })
  }, [equipments, search, selectedCategory, onlyAvailable, showInactive])

  const openCreateModal = () => {
    setSelectedEquipment(null)
    setFormState(EMPTY_FORM)
    setModalMode('create')
  }

  const openEditModal = (eq) => {
    setSelectedEquipment(eq)
    setFormState({
      name: eq.name || '',
      category: eq.category || CategoryEnum.OTHERS,
      description: eq.description || '',
      stock: Number(eq.stock) || 0,
      minStock: Number(eq.minStock) || 0,
    })
    setModalMode('edit')
  }

  const openStockModal = (eq) => {
    if (!isITManager) return
    setSelectedEquipment(eq)
    setFormState({
      name: eq.name || '',
      category: eq.category || CategoryEnum.OTHERS,
      description: eq.description || '',
      stock: Number(eq.stock) || 0,
      minStock: Number(eq.minStock) || 0,
    })
    setModalMode('stock')
  }

  const openRestockModal = (eq) => {
    if (!isITManager) return
    setSelectedEquipment(eq)
    setRestockQty(5)
    setRestockConfirmed(false)
    setModalMode('restock')
  }

  const closeModal = () => {
    setModalMode(null)
    setSelectedEquipment(null)
    setRestockConfirmed(false)
  }

  const handleToggleActive = async (eq) => {
    if (!isITManager || togglingId) return
    setTogglingId(eq.id)
    try {
      await equipmentApi.setActiveStatus(eq.id, !eq.isActive)
      addToast(
        `Equipamento "${eq.name}" ${!eq.isActive ? 'ativado' : 'desativado'} com sucesso.`,
        'success'
      )
      await refreshAll()
    } catch (err) {
      addToast(
        err.message || 'Erro ao alterar o estado do equipamento.',
        'error'
      )
    } finally {
      setTogglingId(null)
    }
  }

  const handleModalSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return

    if (modalMode === 'restock' && selectedEquipment) {
      if (!isITManager) return
      const qtyToAdd = Number(restockQty)
      if (!Number.isInteger(qtyToAdd) || qtyToAdd <= 0) {
        addToast(
          'Indique uma quantidade válida superior a 0 para repor stock.',
          'error'
        )
        return
      }
      if (!restockConfirmed) {
        setRestockConfirmed(true)
        return
      }

      setSubmitting(true)
      try {
        const newStock = Number(selectedEquipment.stock) + qtyToAdd
        await equipmentApi.updateStock(
          selectedEquipment,
          newStock,
          Number(selectedEquipment.minStock)
        )
        addToast(
          `Reposição confirmada! Adicionadas +${qtyToAdd} un. a "${selectedEquipment.name}" (Novo stock: ${newStock} un.).`,
          'success'
        )
        closeModal()
        await refreshAll()
      } catch (err) {
        addToast(err.message || 'Erro ao repor stock.', 'error')
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (modalMode === 'create' && isITDepartment) {
      if (Number(formState.stock) < Number(formState.minStock)) {
        addToast(
          'O stock inicial não pode ser inferior ao stock mínimo definido.',
          'error'
        )
        return
      }
    }

    setSubmitting(true)
    try {
      if (modalMode === 'create') {
        await equipmentApi.create({
          name: formState.name.trim(),
          category: formState.category,
          description: formState.description.trim(),
          stock: Number(formState.stock),
          minStock: isITDepartment ? Number(formState.minStock) : 0,
        })
        addToast(`Equipamento "${formState.name}" criado com sucesso!`, 'success')
      } else if (modalMode === 'edit' && selectedEquipment) {
        await equipmentApi.updateDetails(selectedEquipment.id, {
          name: formState.name.trim(),
          category: formState.category,
          description: formState.description.trim(),
          stock: Number(selectedEquipment.stock),
          minStock: Number(selectedEquipment.minStock),
        })
        addToast(`Equipamento "${formState.name}" atualizado com sucesso!`, 'success')
      } else if (modalMode === 'stock' && selectedEquipment) {
        if (!isITManager) return
        await equipmentApi.updateStock(
          selectedEquipment,
          Number(formState.stock),
          Number(formState.minStock)
        )
        addToast(
          `Stock de "${selectedEquipment.name}" atualizado para ${formState.stock} un.`,
          'success'
        )
      }

      closeModal()
      await refreshAll()
    } catch (err) {
      addToast(err.message || 'Erro ao guardar equipamento.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Catálogo de Material</h1>
          <p className="page-subtitle">
            Explore o inventário informático disponível e adicione equipamentos
            ao seu pedido.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setIsCartOpen(true)}
          >
            <ShoppingCart size={16} />
            <span>Ver Cesto ({cartUnits})</span>
          </button>
          {canManageCatalog && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={openCreateModal}
            >
              <PackagePlus size={16} />
              <span>Novo Equipamento</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="panel filters-panel">
        <div className="filters-top-row">
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="form-input search-input"
              placeholder="Pesquisar por nome ou descrição técnica..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-checkboxes">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
              />
              <span>Apenas com stock disponível</span>
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
              />
              <span>Mostrar inativos</span>
            </label>
          </div>
        </div>

        <div className="category-tabs-bar">
          <button
            type="button"
            className={`filter-pill ${selectedCategory === 'ALL' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('ALL')}
          >
            Todas ({categoryCounts.ALL})
          </button>
          {Object.entries(CATEGORY_META).map(([catKey, meta]) => (
            <button
              key={catKey}
              type="button"
              className={`filter-pill ${selectedCategory === catKey ? 'active' : ''}`}
              onClick={() => setSelectedCategory(catKey)}
            >
              {meta.label} ({categoryCounts[catKey] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Grid */}
      {filteredEquipments.length === 0 ? (
        <div className="panel">
          <div className="empty-state">
            <Package size={38} className="empty-state-icon" />
            <h3>Nenhum equipamento encontrado</h3>
            <p>
              Ajuste os filtros de pesquisa ou categoria para visualizar outros
              artigos.
            </p>
          </div>
        </div>
      ) : (
        <div className="catalog-grid">
          {filteredEquipments.map((eq) => {
            const stock = Number(eq.stock)
            const minStock = Number(eq.minStock)
            const isInactive = !eq.isActive
            const isOutOfStock = eq.isActive && stock === 0
            const isCritical = eq.isActive && stock > 0 && stock <= minStock

            let stockBoxClass = 'stock-box-ok'
            let stockText = isITDepartment
              ? `Disponível: ${stock} un. (mín. ${minStock})`
              : `Disponível: ${stock} un.`
            let StockIcon = CheckCircle2

            if (isInactive) {
              stockBoxClass = 'stock-box-inactive'
              stockText = 'Indisponível (Inativo)'
              StockIcon = XCircle
            } else if (isOutOfStock) {
              stockBoxClass = 'stock-box-empty'
              stockText = isITDepartment
                ? `Sem Stock (0 disp. / mín. ${minStock})`
                : 'Sem Stock (0 disp.)'
              StockIcon = AlertTriangle
            } else if (isCritical && isITDepartment) {
              stockBoxClass = 'stock-box-critical'
              stockText = `Stock Crítico: ${stock} un. (mín. ${minStock})`
              StockIcon = AlertTriangle
            }

            return (
              <article
                key={eq.id}
                className={`catalog-card ${isInactive ? 'catalog-card-inactive' : ''}`}
              >
                <div className="catalog-card-top">
                  <CategoryBadge category={eq.category} />
                  <span className="catalog-id">#{eq.id}</span>
                </div>

                <h3 className="catalog-card-title">{eq.name}</h3>
                <p className="catalog-card-desc">
                  {eq.description || 'Sem descrição técnica disponível.'}
                </p>

                <div className={`catalog-stock-box ${stockBoxClass}`}>
                  <StockIcon size={15} />
                  <span>{stockText}</span>
                </div>

                <div className="catalog-card-actions">
                  {isInactive ? (
                    <div className="out-of-stock-notice">
                      <XCircle size={15} />
                      <span>Indisponível (Produto inativo)</span>
                    </div>
                  ) : isOutOfStock ? (
                    isITManager ? (
                      <button
                        type="button"
                        className="btn btn-success btn-block"
                        onClick={() => openRestockModal(eq)}
                      >
                        <PlusCircle size={15} />
                        <span>Repor Stock</span>
                      </button>
                    ) : (
                      <div className="out-of-stock-notice">
                        <AlertTriangle size={15} />
                        <span>Indisponível — Produto fora de stock</span>
                      </div>
                    )
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-block"
                      onClick={() => addToCart(eq, 1)}
                    >
                      <ShoppingCart size={15} />
                      <span>Adicionar ao Pedido</span>
                    </button>
                  )}

                  {(canManageCatalog || isITManager) && (
                    <div className="catalog-manage-bar">
                      {isITManager && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => openStockModal(eq)}
                        >
                          <Layers size={14} />
                          <span>Stock</span>
                        </button>
                      )}
                      {canManageCatalog && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => openEditModal(eq)}
                        >
                          <Edit3 size={14} />
                          <span>Editar</span>
                        </button>
                      )}
                      {isITManager && (
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            eq.isActive ? 'btn-ghost' : 'btn-success'
                          }`}
                          disabled={togglingId === eq.id}
                          onClick={() => handleToggleActive(eq)}
                        >
                          <Power size={14} />
                          <span>{eq.isActive ? 'Desativar' : 'Ativar'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Multi-purpose Equipment Modal */}
      {modalMode && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div
            className="modal-panel"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-header">
              <h2>
                {modalMode === 'create' && 'Novo Equipamento'}
                {modalMode === 'edit' &&
                  `Editar Equipamento #${selectedEquipment?.id}`}
                {modalMode === 'stock' &&
                  `Gerir Stock — ${selectedEquipment?.name}`}
                {modalMode === 'restock' &&
                  `Repor Stock — ${selectedEquipment?.name}`}
              </h2>
              <button
                type="button"
                className="icon-btn"
                onClick={closeModal}
                aria-label="Fechar modal"
              >
                <X size={18} />
              </button>
            </div>

            <form className="modal-body" onSubmit={handleModalSubmit}>
              {(modalMode === 'create' || modalMode === 'edit') && (
                <>
                  <div className="form-group">
                    <label htmlFor="eq-name" className="form-label">
                      Nome do Equipamento *
                    </label>
                    <input
                      id="eq-name"
                      type="text"
                      className="form-input"
                      value={formState.name}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, name: e.target.value }))
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="eq-category" className="form-label">
                      Categoria *
                    </label>
                    <select
                      id="eq-category"
                      className="form-select"
                      value={formState.category}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          category: e.target.value,
                        }))
                      }
                      required
                    >
                      {Object.entries(CATEGORY_META).map(([key, meta]) => (
                        <option key={key} value={key}>
                          {meta.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="eq-desc" className="form-label">
                      Descrição Técnica
                    </label>
                    <textarea
                      id="eq-desc"
                      className="form-textarea"
                      rows={3}
                      value={formState.description}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          description: e.target.value,
                        }))
                      }
                    />
                  </div>
                </>
              )}

              {modalMode === 'restock' && selectedEquipment && (
                <>
                  <div className="form-group">
                    <label htmlFor="restock-qty" className="form-label">
                      Quantas unidades pretende repor? *
                    </label>
                    <input
                      id="restock-qty"
                      type="number"
                      min="1"
                      step="1"
                      className="form-input"
                      value={restockQty}
                      disabled={restockConfirmed}
                      onChange={(e) => setRestockQty(e.target.value)}
                      required
                    />
                    <span className="form-hint">
                      Stock atual: <strong>{selectedEquipment.stock} un.</strong>{' '}
                      → Novo stock:{' '}
                      <strong>
                        {Number(selectedEquipment.stock) +
                          Math.max(0, Number(restockQty) || 0)}{' '}
                        un.
                      </strong>
                    </span>
                  </div>

                  {restockConfirmed && (
                    <div className="restock-confirm-box">
                      <CheckCircle2 size={16} />
                      <span>
                        Confirma a reposição de{' '}
                        <strong>+{Number(restockQty)} unidades</strong> em{' '}
                        <strong>{selectedEquipment.name}</strong>? O stock
                        passará de {selectedEquipment.stock} para{' '}
                        {Number(selectedEquipment.stock) + Number(restockQty)}{' '}
                        unidades.
                      </span>
                    </div>
                  )}
                </>
              )}

              {(modalMode === 'create' || modalMode === 'stock') && (
                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="eq-stock" className="form-label">
                      Quantidade em Stock *
                    </label>
                    <input
                      id="eq-stock"
                      type="number"
                      min="0"
                      className="form-input"
                      value={formState.stock}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, stock: e.target.value }))
                      }
                      required
                    />
                  </div>

                  {isITDepartment && (
                    <div className="form-group">
                      <label htmlFor="eq-min-stock" className="form-label">
                        Stock Mínimo *
                      </label>
                      <input
                        id="eq-min-stock"
                        type="number"
                        min="0"
                        className="form-input"
                        value={formState.minStock}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            minStock: e.target.value,
                          }))
                        }
                        required
                      />
                    </div>
                  )}
                </div>
              )}

              {modalMode === 'create' && isITDepartment && (
                <p className="form-hint">
                  Nota: Na criação de um novo equipamento, o stock inicial deve
                  ser igual ou superior ao stock mínimo.
                </p>
              )}

              <div className="modal-footer">
                {modalMode === 'restock' && restockConfirmed ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setRestockConfirmed(false)}
                      disabled={submitting}
                    >
                      Voltar
                    </button>
                    <button
                      type="submit"
                      className="btn btn-success"
                      disabled={submitting}
                    >
                      {submitting ? 'A repor...' : 'Confirmar Reposição'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={closeModal}
                      disabled={submitting}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className={`btn ${
                        modalMode === 'restock' ? 'btn-success' : 'btn-primary'
                      }`}
                      disabled={submitting}
                    >
                      {submitting
                        ? 'A guardar...'
                        : modalMode === 'create'
                          ? 'Criar Equipamento'
                          : modalMode === 'edit'
                            ? 'Guardar Alterações'
                            : modalMode === 'restock'
                              ? 'Repor Stock'
                              : 'Atualizar Stock'}
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
