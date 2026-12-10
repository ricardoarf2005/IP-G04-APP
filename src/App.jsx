import './App.css'
import CartDrawer from './components/CartDrawer'
import Layout from './components/Layout'
import OrderDetailModal from './components/OrderDetailModal'
import ToastContainer from './components/ToastContainer'
import { AppProvider, useApp } from './context/AppContext'
import CatalogPage from './pages/CatalogPage'
import EmployeeDashboard from './pages/EmployeeDashboard'
import LoginPage from './pages/LoginPage'
import ManagerDashboard from './pages/ManagerDashboard'
import NotificationsTrackingPage from './pages/NotificationsTrackingPage'
import OrdersPage from './pages/OrdersPage'
import UsersPage from './pages/UsersPage'

function MainRouter() {
  const {
    currentUser,
    isManager,
    activeTab,
    selectedOrderId,
    setSelectedOrderId,
  } = useApp()

  if (!currentUser) {
    return <LoginPage />
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'manager-dashboard':
        return isManager ? <ManagerDashboard /> : <EmployeeDashboard />
      case 'catalog':
        return <CatalogPage />
      case 'orders':
        return <OrdersPage />
      case 'notifications':
        return <NotificationsTrackingPage />
      case 'users':
        return isManager ? <UsersPage /> : <EmployeeDashboard />
      case 'dashboard':
      default:
        return <EmployeeDashboard />
    }
  }

  return (
    <Layout>
      {renderPage()}
      <CartDrawer />
      <OrderDetailModal
        key={selectedOrderId}
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
      />
    </Layout>
  )
}

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
      <ToastContainer />
    </AppProvider>
  )
}
