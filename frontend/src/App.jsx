import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { StoreProvider } from './context/StoreContext.jsx';
import Navbar from './components/Navbar.jsx';
import ToastContainer from './components/Toast.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ProductFormModal from './components/ProductFormModal.jsx';

import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import WishlistPage from './pages/WishlistPage.jsx';
import CartPage from './pages/CartPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import SellerDashboardPage from './pages/SellerDashboardPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';

function AppShell() {
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [refreshSignal, setRefreshSignal] = useState(0);

  function bumpCatalogRefresh() {
    setRefreshSignal((n) => n + 1);
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar onOpenAddProduct={() => setAddModalOpen(true)} />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage refreshSignal={refreshSignal} />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/wishlist"
            element={
              <ProtectedRoute>
                <WishlistPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cart"
            element={
              <ProtectedRoute>
                <CartPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller"
            element={
              <ProtectedRoute roles={['sales', 'admin']}>
                <SellerDashboardPage onCatalogChanged={bumpCatalogRefresh} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminDashboardPage onCatalogChanged={bumpCatalogRefresh} />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        LumosMart — Role-Based E-Commerce Platform · Built with React, Express, PostgreSQL,
        Cloudinary &amp; Razorpay
      </footer>

      <ProductFormModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSaved={bumpCatalogRefresh}
      />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <StoreProvider>
          <AppShell />
        </StoreProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
