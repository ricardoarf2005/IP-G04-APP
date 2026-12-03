import { useMemo, useState } from 'react'
import {
  Edit3,
  ExternalLink,
  Laptop,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import {
  CONTRACT_META,
  DEPARTMENT_META,
  DepartmentEnum,
  ROLE_META,
  RoleEnum,
  TypeOfContractEnum,
} from '../constants/enums'
import { useApp } from '../context/AppContext'
import { userApi } from '../services/api'
import {
  DepartmentBadge,
  RoleBadge,
  StatusBadge,
} from '../components/StatusBadge'

const EMPTY_USER_FORM = {
  name: '',
  email: '',
  password: '',
  role: RoleEnum.EMPLOYEE,
  department: DepartmentEnum.DEV,
  typeOfContract: TypeOfContractEnum.PERMANENT,
  endDate: '',
  isActive: true,
}

function formatContractEndDate(user) {
  if (
    user.typeOfContract === TypeOfContractEnum.PERMANENT ||
    !user.endDate
  ) {
    return 'Sem termo'
  }
  const d = new Date(user.endDate)
  if (Number.isNaN(d.getTime()) || d.getFullYear() >= 9999) {
    return 'Sem termo'
  }
  return d.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function toDateInputValue(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime()) || d.getFullYear() >= 9999) return ''
  return d.toISOString().slice(0, 10)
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

export default function UsersPage() {
  const {
    currentUser,
    isManager,
    users,
    setSelectedOrderId,
    refreshAll,
    addToast,
  } = useApp()

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [deptFilter, setDeptFilter] = useState('ALL')

  const [userModalOpen, setUserModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [formState, setFormState] = useState(EMPTY_USER_FORM)
  const [submitting, setSubmitting] = useState(false)

  const [possessionModalUser, setPossessionModalUser] = useState(null)
  const [possessionItems, setPossessionItems] = useState([])
  const [loadingPossession, setLoadingPossession] = useState(false)

  const isCreating = !editingUser

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false
      if (deptFilter !== 'ALL' && u.department !== deptFilter) return false
      if (q) {
        const matchName = (u.name || '').toLowerCase().includes(q)
        const matchEmail = (u.email || '').toLowerCase().includes(q)
        const matchId = String(u.id).includes(q)
        if (!matchName && !matchEmail && !matchId) return false
      }
      return true
    })
  }, [users, search, roleFilter, deptFilter])

  const openCreateModal = () => {
    setEditingUser(null)
    setFormState(EMPTY_USER_FORM)
    setUserModalOpen(true)
  }

  const openEditModal = (u) => {
    setEditingUser(u)
    setFormState({
      name: u.name || '',
      email: u.email || '',
      password: '',
      role: u.role || RoleEnum.EMPLOYEE,
      department: u.department || DepartmentEnum.DEV,
      typeOfContract: u.typeOfContract || TypeOfContractEnum.PERMANENT,
      endDate:
        u.typeOfContract === TypeOfContractEnum.PERMANENT
          ? ''
          : toDateInputValue(u.endDate),
      isActive: u.isActive !== false,
    })
    setUserModalOpen(true)
  }

  const closeUserModal = () => {
    setUserModalOpen(false)
    setEditingUser(null)
  }

  const handleSubmitUser = async (e) => {
    e.preventDefault()
    if (submitting) return

    const isPermanent =
      formState.typeOfContract === TypeOfContractEnum.PERMANENT

    if (!isPermanent && !formState.endDate) {
      addToast(
        'Contratos temporários exigem a indicação da data de fim de contrato.',
        'error'
      )
      return
    }

    const serializedEndDate = isPermanent
      ? null
      : new Date(formState.endDate).toISOString()

    setSubmitting(true)
    try {
      if (isCreating) {
        await userApi.createUser({
          name: formState.name.trim(),
          email: formState.email.trim(),
          password: formState.password,
          role: formState.role,
          department: formState.department,
          typeOfContract: formState.typeOfContract,
          endDate: serializedEndDate,
        })
        addToast(`Utilizador "${formState.name}" criado com sucesso!`, 'success')
      } else {
        await userApi.updateUser(editingUser.id, {
          name: formState.name.trim(),
          email: editingUser.email,
          role: formState.role,
          department: formState.department,
          typeOfContract: formState.typeOfContract,
          endDate: serializedEndDate,
          isActive: formState.isActive,
        })
        addToast(
          `Utilizador "${formState.name}" atualizado com sucesso!`,
          'success'
        )
      }

      closeUserModal()
      await refreshAll()
    } catch (err) {
      addToast(err.message || 'Erro ao guardar utilizador.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteUser = async (u) => {
    const confirmed = window.confirm(
      `Tem a certeza que pretende eliminar permanentemente o utilizador "${u.name}" (${u.email})?`
    )
    if (!confirmed) return

    try {
      await userApi.deleteUser(u.id)
      addToast(`Utilizador "${u.name}" eliminado com sucesso.`, 'success')
      await refreshAll()
    } catch (err) {
      addToast(err.message || 'Erro ao eliminar utilizador.', 'error')
    }
  }

  const openPossessionModal = async (u) => {
    const isSelf = Number(u.id) === Number(currentUser?.id)
    setPossessionModalUser(u)
    setPossessionItems([])
    setLoadingPossession(true)
    try {
      const items = await userApi.getMaterialEmPosse(u.id, isSelf)
      setPossessionItems(items)
    } catch (err) {
      addToast(
        err.message || 'Erro ao consultar o material em posse do colaborador.',
        'error'
      )
    } finally {
      setLoadingPossession(false)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Gestão de Utilizadores</h1>
          <p className="page-subtitle">
            Diretório de colaboradores, perfis de acesso e consulta de material
            em posse.
          </p>
        </div>
        {isManager && (
          <div className="page-header-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={openCreateModal}
            >
              <UserPlus size={16} />
              <span>Novo Utilizador</span>
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="panel filters-panel">
        <div className="users-filter-row">
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="form-input search-input"
              placeholder="Pesquisar por nome, e-mail ou código..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-select filter-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filtrar por perfil"
          >
            <option value="ALL">Todos os Perfis</option>
            {Object.entries(ROLE_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>

          <select
            className="form-select filter-select"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filtrar por departamento"
          >
            <option value="ALL">Todos os Departamentos</option>
            {Object.entries(DEPARTMENT_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Users Table */}
      <section className="panel">
        <div className="panel-body panel-body-table">
          {filteredUsers.length === 0 ? (
            <div className="empty-state">
              <Users size={36} className="empty-state-icon" />
              <h3>Nenhum utilizador encontrado</h3>
              <p>Ajuste os critérios de pesquisa ou os filtros aplicados.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Colaborador</th>
                    <th>Perfil</th>
                    <th>Departamento</th>
                    <th>Contrato &amp; Termo</th>
                    <th>Estado</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const isSelf = Number(u.id) === Number(currentUser?.id)
                    return (
                      <tr key={u.id}>
                        <td>
                          <code>#{u.id}</code>
                        </td>
                        <td>
                          <div className="user-cell-name-row">
                            <span className="cell-strong">{u.name}</span>
                            {isSelf && (
                              <span className="self-pill">Sessão Ativa</span>
                            )}
                          </div>
                          <div className="cell-sub">{u.email}</div>
                        </td>
                        <td>
                          <RoleBadge role={u.role} />
                        </td>
                        <td>
                          <DepartmentBadge department={u.department} />
                        </td>
                        <td>
                          <div className="cell-strong">
                            {CONTRACT_META[u.typeOfContract]?.label ||
                              u.typeOfContract}
                          </div>
                          <div className="cell-sub">
                            {formatContractEndDate(u)}
                          </div>
                        </td>
                        <td>
                          <span
                            className={`status-badge status-size-sm ${
                              u.isActive !== false
                                ? 'status-emerald'
                                : 'status-slate'
                            }`}
                          >
                            <span className="status-dot" />
                            <span>
                              {u.isActive !== false ? 'Ativo' : 'Inativo'}
                            </span>
                          </span>
                        </td>
                        <td>
                          <div className="table-actions-row">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openPossessionModal(u)}
                            >
                              <Laptop size={14} />
                              <span>Material em Posse</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => openEditModal(u)}
                            >
                              <Edit3 size={14} />
                              <span>Editar</span>
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDeleteUser(u)}
                              >
                                <Trash2 size={14} />
                                <span>Eliminar</span>
                              </button>
                            )}
                          </div>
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

      {/* Create / Edit User Modal */}
      {userModalOpen && (
        <div className="modal-backdrop" onClick={closeUserModal}>
          <div
            className="modal-panel"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-header">
              <h2>
                {isCreating
                  ? 'Novo Utilizador'
                  : `Editar Utilizador #${editingUser?.id}`}
              </h2>
              <button
                type="button"
                className="icon-btn"
                onClick={closeUserModal}
                aria-label="Fechar modal"
              >
                <X size={18} />
              </button>
            </div>

            <form className="modal-body" onSubmit={handleSubmitUser}>
              <div className="form-group">
                <label htmlFor="user-name" className="form-label">
                  Nome Completo *
                </label>
                <input
                  id="user-name"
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
                <label htmlFor="user-email" className="form-label">
                  E-mail Corporativo *
                </label>
                <input
                  id="user-email"
                  type="email"
                  className="form-input"
                  value={formState.email}
                  disabled={!isCreating}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, email: e.target.value }))
                  }
                  required
                />
                {!isCreating && (
                  <span className="form-hint">
                    O endereço de e-mail não pode ser alterado após a criação da
                    conta.
                  </span>
                )}
              </div>

              {isCreating && (
                <div className="form-group">
                  <label htmlFor="user-password" className="form-label">
                    Palavra-passe Inicial *
                  </label>
                  <input
                    id="user-password"
                    type="password"
                    className="form-input"
                    value={formState.password}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, password: e.target.value }))
                    }
                    required
                  />
                </div>
              )}

              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="user-role" className="form-label">
                    Perfil *
                  </label>
                  <select
                    id="user-role"
                    className="form-select"
                    value={formState.role}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, role: e.target.value }))
                    }
                    required
                  >
                    {Object.entries(ROLE_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="user-dept" className="form-label">
                    Departamento *
                  </label>
                  <select
                    id="user-dept"
                    className="form-select"
                    value={formState.department}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        department: e.target.value,
                      }))
                    }
                    required
                  >
                    {Object.entries(DEPARTMENT_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="user-contract" className="form-label">
                    Tipo de Contrato *
                  </label>
                  <select
                    id="user-contract"
                    className="form-select"
                    value={formState.typeOfContract}
                    onChange={(e) => {
                      const nextContract = e.target.value
                      setFormState((p) => ({
                        ...p,
                        typeOfContract: nextContract,
                        endDate:
                          nextContract === TypeOfContractEnum.PERMANENT
                            ? ''
                            : p.endDate,
                      }))
                    }}
                    required
                  >
                    {Object.entries(CONTRACT_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="user-end-date" className="form-label">
                    Data de Fim de Contrato
                    {formState.typeOfContract === TypeOfContractEnum.TEMPORARY
                      ? ' *'
                      : ''}
                  </label>
                  <input
                    id="user-end-date"
                    type="date"
                    className="form-input"
                    value={formState.endDate}
                    disabled={
                      formState.typeOfContract === TypeOfContractEnum.PERMANENT
                    }
                    required={
                      formState.typeOfContract === TypeOfContractEnum.TEMPORARY
                    }
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, endDate: e.target.value }))
                    }
                  />
                </div>
              </div>

              {!isCreating && (
                <div className="form-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={formState.isActive}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          isActive: e.target.checked,
                        }))
                      }
                    />
                    <span>Conta de utilizador ativa</span>
                  </label>
                </div>
              )}

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={closeUserModal}
                  disabled={submitting}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting
                    ? 'A guardar...'
                    : isCreating
                      ? 'Criar Utilizador'
                      : 'Guardar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Possession Modal */}
      {possessionModalUser && (
        <div
          className="modal-backdrop"
          onClick={() => setPossessionModalUser(null)}
        >
          <div
            className="modal-panel"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-header">
              <div>
                <h2>Material em Posse</h2>
                <p className="modal-subtitle">
                  {possessionModalUser.name} ({possessionModalUser.email})
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setPossessionModalUser(null)}
                aria-label="Fechar modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              {loadingPossession ? (
                <div className="loading-state">
                  A consultar equipamentos em posse...
                </div>
              ) : possessionItems.length === 0 ? (
                <div className="empty-state compact-empty">
                  <Laptop size={32} className="empty-state-icon" />
                  <p>
                    Este colaborador não tem equipamentos atualmente em posse.
                  </p>
                </div>
              ) : (
                <div className="possession-list">
                  {possessionItems.map((item) => (
                    <div key={item.id} className="possession-item">
                      <div className="possession-item-main">
                        <div className="possession-item-title-row">
                          <span className="qty-pill">{item.quantity}x</span>
                          <strong>{item.equipmentName}</strong>
                        </div>
                        <div className="possession-item-meta">
                          <StatusBadge status={item.orderStatus} size="sm" />
                          <span>Pedido #{item.orderId}</span>
                          <span>
                            Expectável: {formatDatePT(item.expectedDeliveryDate)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setPossessionModalUser(null)
                          setSelectedOrderId(item.orderId)
                        }}
                      >
                        <ExternalLink size={14} />
                        <span>Abrir Pedido</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
