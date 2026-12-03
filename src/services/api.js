import { StatusEnum, TypeOfContractEnum } from '../constants/enums'

const JWT_STORAGE_KEY = 'assetlog_jwt'

async function fetchApi(url, options = {}) {
  const token = localStorage.getItem(JWT_STORAGE_KEY)
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  let response
  try {
    response = await fetch(url, {
      ...options,
      headers,
    })
  } catch {
    throw new Error(
      'Não foi possível contactar o servidor. Verifique a sua ligação e tente novamente.'
    )
  }

  const text = await response.text()
  let parsed = null
  if (text) {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = text
    }
  }

  if (response.ok) {
    return parsed
  }

  if (response.status === 401) {
    const msg =
      (typeof parsed === 'string' && parsed.trim()) ||
      parsed?.message ||
      'Sessão expirada ou credenciais inválidas.'
    throw new Error(msg)
  }

  if (response.status === 403) {
    throw new Error('Não tem permissão para realizar esta operação.')
  }

  const message =
    parsed?.message ||
    parsed?.title ||
    (typeof parsed === 'string' && parsed.trim() ? parsed : null) ||
    'Ocorreu um erro ao processar o pedido.'

  throw new Error(message)
}

export const userApi = {
  async login(email, password) {
    const authData = await fetchApi('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim(),
        password,
      }),
    })

    if (!authData?.token) {
      throw new Error('Token de autenticação inválido recebido do servidor.')
    }

    localStorage.setItem(JWT_STORAGE_KEY, authData.token)

    try {
      const me = await userApi.getMe()
      if (me?.isActive === false) {
        localStorage.removeItem(JWT_STORAGE_KEY)
        throw new Error(
          'A sua conta está desativada. Contacte um gestor ou a equipa de IT.'
        )
      }
      return { token: authData.token, user: me }
    } catch (err) {
      localStorage.removeItem(JWT_STORAGE_KEY)
      throw err
    }
  },

  async getMe() {
    let me
    try {
      me = await fetchApi('/api/users/me')
    } catch {
      me = await fetchApi('/api/auth/me')
    }
    return {
      ...me,
      id: Number(me.id),
    }
  },

  async getUsers() {
    const data = await fetchApi('/api/users')
    return Array.isArray(data) ? data : []
  },

  async getUserById(userId) {
    return fetchApi(`/api/users/${userId}`)
  },

  async createUser(payload) {
    const isPermanent = payload.typeOfContract === TypeOfContractEnum.PERMANENT
    return fetchApi('/api/users', {
      method: 'POST',
      body: JSON.stringify({
        name: payload.name,
        email: payload.email,
        password: payload.password,
        role: payload.role,
        department: payload.department,
        typeOfContract: payload.typeOfContract,
        endDate: isPermanent ? null : payload.endDate || null,
      }),
    })
  },

  async updateUser(id, payload) {
    const isPermanent = payload.typeOfContract === TypeOfContractEnum.PERMANENT
    return fetchApi(`/api/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        id: Number(id),
        name: payload.name,
        email: payload.email,
        role: payload.role,
        department: payload.department,
        isActive: Boolean(payload.isActive),
        typeOfContract: payload.typeOfContract,
        endDate: isPermanent ? null : payload.endDate || null,
      }),
    })
  },

  async deleteUser(id) {
    return fetchApi(`/api/users/${id}`, {
      method: 'DELETE',
    })
  },

  async getMyEquipmentInPossession() {
    const data = await fetchApi('/api/users/me/material-em-posse')
    return Array.isArray(data) ? data : []
  },

  async getMaterialEmPosse(userId, isSelf = false) {
    const [orders, myEquipments] = await Promise.all([
      orderApi.getUserOrders(userId).catch(() => []),
      isSelf ? userApi.getMyEquipmentInPossession().catch(() => []) : Promise.resolve([]),
    ])

    const eqLookup = new Map()
    myEquipments.forEach((eq) => {
      eqLookup.set(Number(eq.id), eq)
    })

    const relevantOrders = orders.filter(
      (o) => o.status === StatusEnum.ONGOING || o.status === StatusEnum.APPROVED
    )

    const items = []
    relevantOrders.forEach((order) => {
      ;(order.items || []).forEach((item) => {
        const lookup = eqLookup.get(Number(item.equipmentId))
        items.push({
          id: `${order.id}-${item.equipmentId}-${item.id ?? ''}`,
          orderId: order.id,
          orderStatus: order.status,
          expectedDeliveryDate: order.expectedDeliveryDate,
          equipmentId: item.equipmentId,
          equipmentName: item.equipmentName || lookup?.name || `Equipamento #${item.equipmentId}`,
          category: item.category || lookup?.category || null,
          quantity: Number(item.quantity) || 1,
        })
      })
    })

    return items
  },
}

export const equipmentApi = {
  async getAll() {
    const data = await fetchApi('/api/equipment')
    return Array.isArray(data) ? data : []
  },

  async getById(id) {
    return fetchApi(`/api/equipment/${id}`)
  },

  async create(payload) {
    return fetchApi('/api/equipment', {
      method: 'POST',
      body: JSON.stringify({
        name: payload.name,
        description: payload.description || '',
        category: payload.category,
        minStock: Number(payload.minStock),
        stock: Number(payload.stock),
      }),
    })
  },

  async update(equipmentId, fields = {}) {
    return fetchApi(`/api/equipment/${equipmentId}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: fields.name !== undefined ? fields.name : null,
        description: fields.description !== undefined ? fields.description : null,
        category: fields.category !== undefined ? fields.category : null,
        minStock:
          fields.minStock !== undefined && fields.minStock !== null
            ? Number(fields.minStock)
            : null,
        stock:
          fields.stock !== undefined && fields.stock !== null
            ? Number(fields.stock)
            : null,
      }),
    })
  },

  async updateStock(equipment, newStock, minStock) {
    const eq =
      typeof equipment === 'object' && equipment !== null
        ? equipment
        : await equipmentApi.getById(equipment)

    return equipmentApi.update(eq.id, {
      name: eq.name,
      description: eq.description ?? '',
      category: eq.category,
      stock: Number(newStock),
      minStock:
        minStock !== undefined && minStock !== null
          ? Number(minStock)
          : Number(eq.minStock),
    })
  },

  async updateDetails(equipmentId, fields) {
    return equipmentApi.update(equipmentId, fields)
  },

  async setActiveStatus(equipmentId, isActive) {
    const action = isActive ? 'activate' : 'deactivate'
    return fetchApi(`/api/equipment/${equipmentId}/${action}`, {
      method: 'PUT',
    })
  },
}

export const orderApi = {
  async getUserOrders(userId) {
    const data = await fetchApi(`/api/order/user/${userId}`)
    return Array.isArray(data) ? data : []
  },

  async getApproverOrders(approverId) {
    const data = await fetchApi(`/api/order/approver/${approverId}`)
    return Array.isArray(data) ? data : []
  },

  async getOrdersByStatus(status) {
    const data = await fetchApi(`/api/order/status/${status}`)
    return Array.isArray(data) ? data : []
  },

  async getAllOrders() {
    const statuses = Object.values(StatusEnum)
    const results = await Promise.all(
      statuses.map((st) => orderApi.getOrdersByStatus(st).catch(() => []))
    )

    const orderMap = new Map()
    results.flat().forEach((o) => {
      if (o && o.id !== undefined && o.id !== null) {
        orderMap.set(Number(o.id), o)
      }
    })

    return Array.from(orderMap.values()).sort(
      (a, b) => new Date(b.creationDate) - new Date(a.creationDate)
    )
  },

  async getOrderDetails(orderId, userId = null) {
    if (userId !== null && userId !== undefined) {
      return fetchApi(`/api/order/user/${userId}/${orderId}`)
    }
    return fetchApi(`/api/order/${orderId}`)
  },

  async createOrder({ userId, items, expectedDeliveryDate }) {
    const body = {
      userId: Number(userId),
      items: items.map((item) => ({
        equipmentId: Number(item.equipmentId),
        quantity: Number(item.quantity),
      })),
    }

    if (expectedDeliveryDate) {
      body.expectedDeliveryDate = new Date(expectedDeliveryDate).toISOString()
    }

    return fetchApi('/api/order', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  async updateOrderStatus(orderId, { approverId, status, comments }) {
    return fetchApi(`/api/order/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({
        approverId: Number(approverId),
        status,
        comments: comments || null,
      }),
    })
  },

  async updateExpectedDeliveryDate(
    orderId,
    { approverId, expectedDeliveryDate, comments }
  ) {
    return fetchApi(`/api/order/${orderId}/expected-delivery-date`, {
      method: 'PUT',
      body: JSON.stringify({
        approverId: Number(approverId),
        expectedDeliveryDate: new Date(expectedDeliveryDate).toISOString(),
        comments: comments || null,
      }),
    })
  },

  async getUserNotifications(userId, isRead = null) {
    const query =
      isRead !== null && isRead !== undefined ? `?isRead=${Boolean(isRead)}` : ''
    const data = await fetchApi(`/api/order/notification/user/${userId}${query}`)
    return Array.isArray(data) ? data : []
  },

  async markNotificationAsRead(notificationId) {
    return fetchApi(`/api/order/notification/${notificationId}/read`, {
      method: 'PUT',
    })
  },

  async markAllUserNotificationsAsRead(userId, notificationIds = null) {
    return fetchApi(`/api/order/notification/user/${userId}/read`, {
      method: 'PUT',
      body: JSON.stringify(notificationIds),
    })
  },
}

export const trackingApi = {
  async getAllTrackings() {
    const data = await fetchApi('/api/tracking')
    return Array.isArray(data) ? data : []
  },

  async getTrackingDetails(trackingId) {
    return fetchApi(`/api/tracking/${trackingId}`)
  },

  async getOrderTrackings(orderId) {
    const data = await fetchApi(`/api/tracking/order/${orderId}`)
    return Array.isArray(data) ? data : []
  },
}
