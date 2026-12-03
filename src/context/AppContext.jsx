import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { RoleEnum, canActAsITApprover } from '../constants/enums'
import {
  equipmentApi,
  orderApi,
  trackingApi,
  userApi,
} from '../services/api'

const JWT_STORAGE_KEY = 'assetlog_jwt'
const USER_STORAGE_KEY = 'assetlog_current_user'

const AppContext = createContext(null)

function readStoredUser() {
  try {
    const token = localStorage.getItem(JWT_STORAGE_KEY)
    const rawUser = localStorage.getItem(USER_STORAGE_KEY)
    if (!token || !rawUser) return null
    const parsed = JSON.parse(rawUser)
    if (!parsed || parsed.id === undefined || parsed.id === null) return null
    return { ...parsed, id: Number(parsed.id) }
  } catch {
    return null
  }
}

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(readStoredUser)
  const [users, setUsers] = useState([])
  const [equipments, setEquipments] = useState([])
  const [userOrders, setUserOrders] = useState([])
  const [allOrders, setAllOrders] = useState([])
  const [trackings, setTrackings] = useState([])
  const [notifications, setNotifications] = useState([])
  const [myPossessionEquipments, setMyPossessionEquipments] = useState([])
  const [loading, setLoading] = useState(false)
  const [cart, setCart] = useState([])
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [toasts, setToasts] = useState([])

  const currentUserRef = useRef(currentUser)
  useEffect(() => {
    currentUserRef.current = currentUser
  }, [currentUser])

  const isManager = currentUser?.role === RoleEnum.MANAGER
  const isITStaff = canActAsITApprover(currentUser)
  const unreadOrderNotifsCount = notifications.filter((n) => !n.isRead).length
  const totalUnreadCount = unreadOrderNotifsCount

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4200)
  }, [])

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const refreshAll = useCallback(async (targetUser = null) => {
    const activeUser = targetUser || currentUserRef.current
    if (!activeUser) return

    const userIsManager = activeUser.role === RoleEnum.MANAGER
    const userIsIT = canActAsITApprover(activeUser)

    setLoading(true)
    try {
      const [
        loadedEquipments,
        loadedUserOrders,
        loadedNotifications,
        loadedPossession,
        loadedUsers,
        loadedTrackings,
        loadedAllOrders,
      ] = await Promise.all([
        equipmentApi.getAll().catch(() => []),
        orderApi.getUserOrders(activeUser.id).catch(() => []),
        orderApi.getUserNotifications(activeUser.id).catch(() => []),
        userApi.getMyEquipmentInPossession().catch(() => []),
        userIsManager
          ? userApi.getUsers().catch(() => [activeUser])
          : Promise.resolve([activeUser]),
        userIsManager
          ? trackingApi.getAllTrackings().catch(() => [])
          : Promise.resolve([]),
        userIsIT || userIsManager
          ? orderApi.getAllOrders().catch(() => null)
          : Promise.resolve(null),
      ])

      const sortedUserOrders = [...loadedUserOrders].sort(
        (a, b) => new Date(b.creationDate) - new Date(a.creationDate)
      )
      const sortedNotifs = [...loadedNotifications].sort(
        (a, b) => new Date(b.date) - new Date(a.date)
      )

      setEquipments(loadedEquipments)
      setUserOrders(sortedUserOrders)
      setNotifications(sortedNotifs)
      setMyPossessionEquipments(loadedPossession)
      setUsers(loadedUsers)
      setTrackings(loadedTrackings)
      setAllOrders(
        loadedAllOrders !== null ? loadedAllOrders : sortedUserOrders
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const token = localStorage.getItem(JWT_STORAGE_KEY)
    if (!token) return

    ;(async () => {
      try {
        const me = await userApi.getMe()
        if (!active) return
        if (me?.isActive === false) {
          localStorage.removeItem(JWT_STORAGE_KEY)
          localStorage.removeItem(USER_STORAGE_KEY)
          setCurrentUser(null)
          return
        }
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(me))
        setCurrentUser(me)
        currentUserRef.current = me
        await refreshAll(me)
      } catch {
        if (!active) return
        localStorage.removeItem(JWT_STORAGE_KEY)
        localStorage.removeItem(USER_STORAGE_KEY)
        setCurrentUser(null)
      }
    })()

    return () => {
      active = false
    }
  }, [refreshAll])

  const login = useCallback(
    async (email, password) => {
      const { user } = await userApi.login(email, password)
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
      setCurrentUser(user)
      currentUserRef.current = user
      if (user.role !== RoleEnum.MANAGER) {
        setActiveTab((prev) =>
          prev === 'manager-dashboard' || prev === 'users' ? 'dashboard' : prev
        )
      }
      addToast(`Bem-vindo(a), ${user.name}!`, 'success')
      await refreshAll(user)
      return user
    },
    [addToast, refreshAll]
  )

  const logout = useCallback(() => {
    localStorage.removeItem(JWT_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
    setCurrentUser(null)
    currentUserRef.current = null
    setUsers([])
    setEquipments([])
    setUserOrders([])
    setAllOrders([])
    setTrackings([])
    setNotifications([])
    setMyPossessionEquipments([])
    setCart([])
    setIsCartOpen(false)
    setSelectedOrderId(null)
    setActiveTab('dashboard')
    addToast('Sessão terminada com sucesso.', 'info')
  }, [addToast])

  const addToCart = useCallback(
    (equipment, quantity = 1) => {
      if (!equipment || !equipment.isActive) {
        addToast(
          'Este equipamento está inativo e não pode ser adicionado ao pedido.',
          'error'
        )
        return
      }
      if (Number(equipment.stock) <= 0) {
        addToast(
          'Indisponível — este produto encontra-se fora de stock.',
          'error'
        )
        return
      }
      setCart((prev) => {
        const existing = prev.find(
          (item) => Number(item.equipment.id) === Number(equipment.id)
        )
        if (existing) {
          return prev.map((item) =>
            Number(item.equipment.id) === Number(equipment.id)
              ? { ...item, equipment, quantity: item.quantity + quantity }
              : item
          )
        }
        return [...prev, { equipment, quantity }]
      })
      addToast(`"${equipment.name}" adicionado ao cesto de pedido.`, 'success')
    },
    [addToast]
  )

  const updateCartQty = useCallback((equipmentId, newQty) => {
    if (newQty <= 0) {
      setCart((prev) =>
        prev.filter((item) => Number(item.equipment.id) !== Number(equipmentId))
      )
      return
    }
    setCart((prev) =>
      prev.map((item) =>
        Number(item.equipment.id) === Number(equipmentId)
          ? { ...item, quantity: newQty }
          : item
      )
    )
  }, [])

  const removeFromCart = useCallback((equipmentId) => {
    setCart((prev) =>
      prev.filter((item) => Number(item.equipment.id) !== Number(equipmentId))
    )
  }, [])

  const clearCart = useCallback(() => {
    setCart([])
  }, [])

  const submitCartOrder = useCallback(
    async (expectedDeliveryDate = null) => {
      const activeUser = currentUserRef.current
      if (!activeUser || cart.length === 0) return null

      const created = await orderApi.createOrder({
        userId: activeUser.id,
        items: cart.map((c) => ({
          equipmentId: c.equipment.id,
          quantity: c.quantity,
        })),
        expectedDeliveryDate: expectedDeliveryDate || undefined,
      })

      setCart([])
      setIsCartOpen(false)
      addToast(`Pedido #${created.id} submetido com sucesso!`, 'success')
      await refreshAll(activeUser)
      if (created?.id) {
        setSelectedOrderId(created.id)
      }
      return created
    },
    [addToast, cart, refreshAll]
  )

  const value = {
    currentUser,
    isManager,
    isITStaff,
    users,
    equipments,
    userOrders,
    allOrders,
    trackings,
    notifications,
    myPossessionEquipments,
    unreadOrderNotifsCount,
    totalUnreadCount,
    loading,
    cart,
    isCartOpen,
    setIsCartOpen,
    activeTab,
    setActiveTab,
    selectedOrderId,
    setSelectedOrderId,
    toasts,
    addToast,
    removeToast,
    login,
    logout,
    refreshAll,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    submitCartOrder,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) {
    throw new Error('useApp deve ser utilizado dentro de um AppProvider.')
  }
  return ctx
}
