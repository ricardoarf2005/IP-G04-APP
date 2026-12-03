import {
  CATEGORY_META,
  DEPARTMENT_META,
  ROLE_META,
  STATUS_META,
} from '../constants/enums'

export function StatusBadge({ status, size = 'md' }) {
  const meta = STATUS_META[status] || {
    label: status || 'Desconhecido',
    color: 'slate',
    description: '',
  }

  return (
    <span
      className={`status-badge status-${meta.color} status-size-${size}`}
      title={meta.description}
    >
      <span className="status-dot" />
      <span>{meta.label}</span>
    </span>
  )
}

export function CategoryBadge({ category }) {
  const meta = CATEGORY_META[category] || {
    label: category || 'Outros',
  }
  return <span className="category-pill">{meta.label}</span>
}

export function RoleBadge({ role }) {
  const meta = ROLE_META[role] || {
    label: role || 'Colaborador',
    color: 'slate',
  }
  return <span className={`role-badge role-${meta.color}`}>{meta.label}</span>
}

export function DepartmentBadge({ department }) {
  const meta = DEPARTMENT_META[department] || {
    label: department || 'Geral',
  }
  return <span className="dept-badge">{meta.label}</span>
}
