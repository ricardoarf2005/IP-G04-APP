import { StatusEnum, TypeOfContractEnum } from '../constants/enums'

const JWT_STORAGE_KEY = 'assetlog_jwt'
const REQUEST_TIMEOUT_MS = 10000
const UNAVAILABLE_STATUS_CODES = new Set([502, 503, 504])

export const API_CONNECTION_ERROR_MESSAGE =
  'Sem ligação à API. Verifique a sua ligação e tente novamente.'

const connectionListeners = new Set()
const unauthorizedListeners = new Set()

export function subscribeApiConnection(listener) {
  connectionListeners.add(listener)
  return () => {
    connectionListeners.delete(listener)
  }
}

export function subscribeUnauthorized(listener) {
  unauthorizedListeners.add(listener)
  return () => {
    unauthorizedListeners.delete(listener)
  }
}

function notifyApiConnection(isConnected) {
  connectionListeners.forEach((listener) => {
    try {
      listener(isConnected)
    } catch {
      // Ignore listener failures
    }
  })
}

function notifyUnauthorized(message) {
  unauthorizedListeners.forEach((listener) => {
    try {
      listener(message)
    } catch {
      // Ignore listener failures
    }
  })
}

function createConnectionError() {
  const err = new Error(API_CONNECTION_ERROR_MESSAGE)
  err.isConnectionError = true
  return err
}

async function fetchApi(url, options = {}) {
  const { skipUnauthorizedHandler = false, ...fetchOptions } = options
  const token = localStorage.getItem(JWT_STORAGE_KEY)
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(fetchOptions.headers || {}),
  }

  const controller = new AbortController()
  const externalSignal = fetchOptions.signal
  let timedOut = false

  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort()
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  const timeoutId = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, REQUEST_TIMEOUT_MS)

  let response
  try {
    response = await fetch(url, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    })
  } catch (err) {
    if (!timedOut && externalSignal?.aborted) {
      throw err
    }
    notifyApiConnection(false)
    throw createConnectionError()
  } finally {
    clearTimeout(timeoutId)
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }

  if (UNAVAILABLE_STATUS_CODES.has(response.status)) {
    notifyApiConnection(false)
    throw createConnectionError()
  }

  notifyApiConnection(true)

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
      parsed?.message ||
      parsed?.title ||
      (typeof parsed === 'string' && parsed.trim() ? parsed.trim() : null) ||
      'Sessão expirada ou credenciais inválidas.'
    if (!skipUnauthorizedHandler) {
      notifyUnauthorized(msg)
    }
    const error = new Error(msg)
    error.status = 401
    throw error
  }

  if (response.status === 403) {
    const msg =
      parsed?.message ||
      parsed?.title ||
      (typeof parsed === 'string' && parsed.trim() ? parsed.trim() : null) ||
      'Não tem permissão para realizar esta operação.'
    const error = new Error(msg)
    error.status = 403
    throw error
  }

  const message =
    parsed?.message ||
    parsed?.title ||
    (typeof parsed === 'string' && parsed.trim() ? parsed : null) ||
    'Ocorreu um erro ao processar o pedido.'

  const error = new Error(message)
  error.status = response.status
  throw error
}

export const userApi = {
  async login(email, password) {
    const authData = await fetchApi('/api/auth/login', {
      method: 'POST',
      skipUnauthorizedHandler: true,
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
    } catch (err) {
      if (err?.isConnectionError || err?.status === 401) {
        throw err
      }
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
        typeOfContract: payload.typeOfContract,
        endDate: isPermanent ? null : payload.endDate || null,
      }),
    })
  },

  async deactivateUser(id) {
    return fetchApi(`/api/users/${id}/deactivate`, {
      method: 'PUT',
    })
  },

  async activateUser(id) {
    return fetchApi(`/api/users/${id}/activate`, {
      method: 'PUT',
    })
  },

  async setActiveStatus(id, isActive) {
    return isActive ? userApi.activateUser(id) : userApi.deactivateUser(id)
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
          effectiveDeliveryDate: order.effectiveDeliveryDate,
          expectedPickupDate: order.expectedPickupDate,
          effectivePickupDate: order.effectivePickupDate,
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

  async createOrder({ items, expectedDeliveryDate, expectedPickupDate }) {
    const body = {
      items: items.map((item) => ({
        equipmentId: Number(item.equipmentId),
        quantity: Number(item.quantity),
      })),
    }

    if (expectedDeliveryDate) {
      body.expectedDeliveryDate = new Date(expectedDeliveryDate).toISOString()
    }

    if (expectedPickupDate) {
      body.expectedPickupDate = new Date(expectedPickupDate).toISOString()
    }

    return fetchApi('/api/order', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  async updateOrderStatus(orderId, { status, comments, expectedPickupDate }) {
    const body = {
      status,
      comments: comments || null,
    }

    if (expectedPickupDate) {
      body.expectedPickupDate = new Date(expectedPickupDate).toISOString()
    }

    return fetchApi(`/api/order/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  },

  async updateExpectedDeliveryDate(
    orderId,
    { expectedDeliveryDate, comments }
  ) {
    return fetchApi(`/api/order/${orderId}/expected-delivery-date`, {
      method: 'PUT',
      body: JSON.stringify({
        expectedDeliveryDate: new Date(expectedDeliveryDate).toISOString(),
        comments: comments || null,
      }),
    })
  },

  async updateExpectedPickupDate(orderId, { expectedPickupDate, comments }) {
    return fetchApi(`/api/order/${orderId}/expected-pickup-date`, {
      method: 'PUT',
      body: JSON.stringify({
        expectedPickupDate: new Date(expectedPickupDate).toISOString(),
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
