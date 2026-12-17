import React from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import OffCanvasCart from './components/OffCanvasCart';
import LuxuryPolish from './components/LuxuryPolish';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import About from './pages/About';
import Contact from './pages/Contact';
import ReviewsAndQA from './pages/ReviewsAndQA';
import Checkout from './pages/Checkout';
import OrderTracking from './pages/OrderTracking';
import AuthCallback from './pages/AuthCallback';

// Admin imports
import { AdminAuthProvider } from './admin/context/AdminAuthContext';
import AdminProtectedRoute from './admin/components/AdminProtectedRoute';
import AdminLogin from './admin/pages/AdminLogin';
import AdminDashboard from './admin/pages/AdminDashboard';
import AdminProducts from './admin/pages/AdminProducts';
import AdminCategories from './admin/pages/AdminCategories';
import AdminOrders from './admin/pages/AdminOrders';
import AdminCustomers from './admin/pages/AdminCustomers';
import AdminSettings from './admin/pages/AdminSettings';

function App() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  const isCheckout = location.pathname === '/checkout';

  return (
    <AdminAuthProvider>
      <div className="app-container">
        {!isAdmin && <LuxuryPolish />}
        {/* Customer Navbar is not shown on admin routes or checkout page */}
        {!isAdmin && !isCheckout && <Navbar />}

        <Routes>
          {/* Customer Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/about" element={<About />} />
          <Route path="/reviews" element={<ReviewsAndQA />} />
          <Route path="/qa" element={<ReviewsAndQA />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/track-order" element={<OrderTracking />} />
          <Route path="/my-orders" element={<OrderTracking />} />
          <Route path="/auth-callback" element={<AuthCallback />} />

          {/* Admin Routes */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <AdminProtectedRoute>
                <AdminDashboard />
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/products"
            element={
              <AdminProtectedRoute>
                <AdminProducts />
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/categories"
            element={
              <AdminProtectedRoute>
                <AdminCategories />
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/orders"
            element={
              <AdminProtectedRoute>
                <AdminOrders />
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/customers"
            element={
              <AdminProtectedRoute>
                <AdminCustomers />
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <AdminProtectedRoute>
                <AdminSettings />
              </AdminProtectedRoute>
            }
          />
        </Routes>

        {/* Customer Cart is only visible on customer-facing routes */}
        {!isAdmin && <OffCanvasCart />}

        {/* Customer Footer is visible on customer-facing routes */}
        {!isAdmin && <Footer />}
      </div>
    </AdminAuthProvider>
  );
}

export default App;
