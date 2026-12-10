export const StatusEnum = {
  OPENED: 'OPENED',
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  ONGOING: 'ONGOING',
  REJECTED: 'REJECTED',
  BLOCKED: 'BLOCKED',
  RETURNED: 'RETURNED',
  RETURNREJECTED: 'RETURNREJECTED',
  CLOSED: 'CLOSED',
}

export const STATUS_META = {
  [StatusEnum.OPENED]: {
    label: 'Aberto',
    labelEn: 'Opened',
    color: 'blue',
    description: 'Pedido criado pelo colaborador, aguarda triagem.',
  },
  [StatusEnum.PENDING]: {
    label: 'Pendente',
    labelEn: 'Pending',
    color: 'amber',
    description: 'Em análise pelo aprovador de IT.',
  },
  [StatusEnum.APPROVED]: {
    label: 'Aprovado',
    labelEn: 'Approved',
    color: 'emerald',
    description: 'Aprovado e stock reservado na base de dados.',
  },
  [StatusEnum.ONGOING]: {
    label: 'Entregue / Em Uso',
    labelEn: 'Ongoing',
    color: 'purple',
    description: 'Material entregue e atualmente na posse do colaborador.',
  },
  [StatusEnum.REJECTED]: {
    label: 'Rejeitado',
    labelEn: 'Rejected',
    color: 'red',
    description: 'Pedido recusado pelo aprovador com justificação.',
  },
  [StatusEnum.BLOCKED]: {
    label: 'Bloqueado (Sem Stock)',
    labelEn: 'Blocked',
    color: 'orange',
    description: 'Bloqueado automaticamente por falta de stock disponível.',
  },
  [StatusEnum.RETURNED]: {
    label: 'Devolvido',
    labelEn: 'Returned',
    color: 'teal',
    description: 'Material devolvido pelo colaborador, aguarda verificação de condições.',
  },
  [StatusEnum.RETURNREJECTED]: {
    label: 'Devolução Rejeitada',
    labelEn: 'Return Rejected',
    color: 'rose',
    description: 'Devolução rejeitada após verificação (equipamento danificado ou em mau estado).',
  },
  [StatusEnum.CLOSED]: {
    label: 'Fechado / Cancelado',
    labelEn: 'Closed',
    color: 'slate',
    description: 'Processo de pedido concluído (material em boas condições e reposto em stock) ou cancelado.',
  },
}

// Mantém CONECTIVITY com um único "N" para corresponder exatamente a CategoryEnum.cs no backend
export const CategoryEnum = {
  PERIPHERALS: 'PERIPHERALS',
  MONITORS: 'MONITORS',
  AUDIO: 'AUDIO',
  LAPTOPS: 'LAPTOPS',
  SMARTPHONES: 'SMARTPHONES',
  CONECTIVITY: 'CONECTIVITY',
  OTHERS: 'OTHERS',
}

export const CATEGORY_META = {
  [CategoryEnum.PERIPHERALS]: { label: 'Periféricos', labelEn: 'Peripherals' },
  [CategoryEnum.MONITORS]: { label: 'Monitores', labelEn: 'Monitors' },
  [CategoryEnum.AUDIO]: { label: 'Áudio & Headsets', labelEn: 'Audio' },
  [CategoryEnum.LAPTOPS]: { label: 'Portáteis', labelEn: 'Laptop' },
  [CategoryEnum.SMARTPHONES]: { label: 'Smartphones', labelEn: 'Smartphones' },
  [CategoryEnum.CONECTIVITY]: { label: 'Conectividade & Docks', labelEn: 'Connectivity' },
  [CategoryEnum.OTHERS]: { label: 'Outros', labelEn: 'Others' },
}

export const DepartmentEnum = {
  IT: 'IT',
  DEV: 'DEV',
  HR: 'HR',
  ACCOUNTING: 'ACCOUNTING',
  SALES: 'SALES',
  MARKETING: 'MARKETING',
}

export const DEPARTMENT_META = {
  [DepartmentEnum.IT]: { label: 'IT & Infraestrutura' },
  [DepartmentEnum.DEV]: { label: 'Engenharia / DEV' },
  [DepartmentEnum.HR]: { label: 'Recursos Humanos (HR)' },
  [DepartmentEnum.ACCOUNTING]: { label: 'Contabilidade & Finanças' },
  [DepartmentEnum.SALES]: { label: 'Comercial / Sales' },
  [DepartmentEnum.MARKETING]: { label: 'Marketing & Comunicação' },
}

export const RoleEnum = {
  TRAINEE: 'TRAINEE',
  EMPLOYEE: 'EMPLOYEE',
  MANAGER: 'MANAGER',
}

export const ROLE_META = {
  [RoleEnum.TRAINEE]: { label: 'Trainee (Estagiário)', color: 'blue' },
  [RoleEnum.EMPLOYEE]: { label: 'Colaborador (Employee)', color: 'purple' },
  [RoleEnum.MANAGER]: { label: 'Gestor (Manager)', color: 'emerald' },
}

export const TypeOfContractEnum = {
  TEMPORARY: 'TEMPORARY',
  PERMANENT: 'PERMANENT',
}

export const CONTRACT_META = {
  [TypeOfContractEnum.TEMPORARY]: { label: 'Temporário / Termo Certo' },
  [TypeOfContractEnum.PERMANENT]: { label: 'Permanente / Efetivo' },
}

export function canActAsITApprover(user) {
  if (!user) return false
  return (
    user.department === DepartmentEnum.IT &&
    (user.role === RoleEnum.MANAGER || user.role === RoleEnum.EMPLOYEE)
  )
}

export function canManageOrder(order, user) {
  if (!order || !user) return false
  if (Number(user.id) === Number(order.userId)) return false
  if (!canActAsITApprover(user)) return false
  if (order.approverId !== null && order.approverId !== undefined) {
    return Number(order.approverId) === Number(user.id)
  }
  return true
}

const DATE_EDITABLE_STATUSES = [
  StatusEnum.OPENED,
  StatusEnum.PENDING,
  StatusEnum.BLOCKED,
  StatusEnum.APPROVED,
  StatusEnum.ONGOING,
]

const PICKUP_DATE_EDITABLE_STATUSES = [
  StatusEnum.OPENED,
  StatusEnum.PENDING,
  StatusEnum.BLOCKED,
]

export function getDisplayedDeliveryDate(order) {
  if (!order) return { date: null, isEffective: false }
  if (order.effectiveDeliveryDate) {
    return { date: order.effectiveDeliveryDate, isEffective: true }
  }
  return { date: order.expectedDeliveryDate || null, isEffective: false }
}

export function getDisplayedPickupDate(order) {
  if (!order) return { date: null, isEffective: false }
  if (order.effectivePickupDate) {
    return { date: order.effectivePickupDate, isEffective: true }
  }
  return { date: order.expectedPickupDate || null, isEffective: false }
}

export function canEditExpectedDeliveryDate(order, user) {
  if (!order || !user) return false
  if (order.effectiveDeliveryDate) return false
  if (!DATE_EDITABLE_STATUSES.includes(order.status)) return false
  return canManageOrder(order, user)
}

export function canEditExpectedPickupDate(order, user) {
  if (!order || !user) return false
  if (order.effectivePickupDate) return false
  if (!PICKUP_DATE_EDITABLE_STATUSES.includes(order.status)) return false
  return Number(user.id) === Number(order.userId)
}

export function getAvailableTransitions(order, user) {
  if (!order || !user) return []

  const terminalStatuses = [
    StatusEnum.REJECTED,
    StatusEnum.RETURNREJECTED,
    StatusEnum.CLOSED,
  ]
  if (terminalStatuses.includes(order.status)) return []

  const transitions = []
  const isRequester = Number(user.id) === Number(order.userId)
  const isApprover = canManageOrder(order, user)

  if (isRequester && order.status === StatusEnum.APPROVED) {
    transitions.push({
      targetStatus: StatusEnum.PENDING,
      label: 'Pedir Nova Data de Levantamento',
      variant: 'secondary',
      requiresComment: true,
      isRescheduleRequest: true,
    })
  }

  if (
    isRequester &&
    [
      StatusEnum.OPENED,
      StatusEnum.PENDING,
      StatusEnum.BLOCKED,
      StatusEnum.APPROVED,
    ].includes(order.status)
  ) {
    transitions.push({
      targetStatus: StatusEnum.CLOSED,
      label: 'Cancelar Pedido',
      variant: 'danger',
      requiresComment: true,
    })
  }

  if (isApprover) {
    switch (order.status) {
      case StatusEnum.OPENED:
        transitions.push(
          {
            targetStatus: StatusEnum.PENDING,
            label: 'Marcar Em Análise',
            variant: 'secondary',
            requiresComment: false,
          },
          {
            targetStatus: StatusEnum.APPROVED,
            label: 'Aprovar Pedido',
            variant: 'success',
            requiresComment: false,
            requiresPickupDate: true,
          },
          {
            targetStatus: StatusEnum.REJECTED,
            label: 'Rejeitar Pedido',
            variant: 'danger',
            requiresComment: true,
          }
        )
        break

      case StatusEnum.PENDING:
        transitions.push(
          {
            targetStatus: StatusEnum.APPROVED,
            label: 'Aprovar Pedido',
            variant: 'success',
            requiresComment: false,
            requiresPickupDate: true,
          },
          {
            targetStatus: StatusEnum.REJECTED,
            label: 'Rejeitar Pedido',
            variant: 'danger',
            requiresComment: true,
          }
        )
        break

      case StatusEnum.BLOCKED:
        transitions.push(
          {
            targetStatus: StatusEnum.APPROVED,
            label: 'Reaprovar (Verificar Stock)',
            variant: 'success',
            requiresComment: false,
            requiresPickupDate: true,
          },
          {
            targetStatus: StatusEnum.REJECTED,
            label: 'Rejeitar Pedido',
            variant: 'danger',
            requiresComment: true,
          }
        )
        break

      case StatusEnum.APPROVED:
        transitions.push(
          {
            targetStatus: StatusEnum.ONGOING,
            label: 'Registar Entrega (Em Uso)',
            variant: 'primary',
            requiresComment: false,
          },
          {
            targetStatus: StatusEnum.CLOSED,
            label: 'Fechar Pedido (Repor Stock)',
            variant: 'secondary',
            requiresComment: false,
          }
        )
        break

      case StatusEnum.ONGOING:
        transitions.push({
          targetStatus: StatusEnum.RETURNED,
          label: 'Registar Devolução',
          variant: 'primary',
          requiresComment: false,
        })
        break

      case StatusEnum.RETURNED:
        transitions.push(
          {
            targetStatus: StatusEnum.CLOSED,
            label: 'Confirmar Boas Condições (Fechar e Repor Stock)',
            variant: 'success',
            requiresComment: false,
          },
          {
            targetStatus: StatusEnum.RETURNREJECTED,
            label: 'Rejeitar Devolução (Avaria/Mau Estado)',
            variant: 'danger',
            requiresComment: true,
          }
        )
        break

      default:
        break
    }
  }

  return transitions
}
