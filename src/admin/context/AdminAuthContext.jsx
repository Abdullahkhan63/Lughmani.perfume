import React, { createContext, useContext, useState, useEffect } from 'react';

const AdminAuthContext = createContext();

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [adminToken, setAdminToken] = useState(localStorage.getItem('adminToken'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (adminToken) {
      verifyToken(adminToken);
    } else {
      setLoading(false);
    }
  }, [adminToken]);

  const verifyToken = async (token) => {
    try {
      const res = await fetch('/api/admin/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAdmin(data);
      } else {
        adminLogout();
      }
    } catch (err) {
      adminLogout();
    } finally {
      setLoading(false);
    }
  };

  const adminLogin = (adminData, token) => {
    localStorage.setItem('adminToken', token);
    setAdminToken(token);
    setAdmin(adminData);
  };

  const adminLogout = () => {
    localStorage.removeItem('adminToken');
    setAdminToken(null);
    setAdmin(null);
  };

  return (
    <AdminAuthContext.Provider value={{ admin, adminToken, loading, adminLogin, adminLogout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export const useAdminAuth = () => useContext(AdminAuthContext);
