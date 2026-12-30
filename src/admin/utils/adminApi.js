const BASE = '/api/admin';

function getAdminToken() {
  return localStorage.getItem('adminToken');
}

function adminHeaders(isFormData = false) {
  const token = getAdminToken();
  const headers = { Authorization: `Bearer ${token}` };
  if (!isFormData) headers['Content-Type'] = 'application/json';
  return headers;
}

async function adminFetch(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, options);
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error('Server is restarting or unavailable. Please wait 2 seconds and try again.');
  }
  if (res.status === 401 && !url.startsWith('/auth/login') && !url.startsWith('/auth/signup')) {
    localStorage.removeItem('adminToken');
    if (typeof window !== 'undefined' && !window.location.pathname.includes('/admin/login')) {
      window.location.href = '/admin/login';
    }
  }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Auth
export const adminApi = {
  login: (identifier, password) =>
    adminFetch('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, email: identifier, password })
    }),

  signup: (identifier, name, password) =>
    adminFetch('/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, name, password })
    }),

  me: () => adminFetch('/auth/me', { headers: adminHeaders() }),

  // Dashboard
  getDashboardStats: () => adminFetch('/dashboard/stats', { headers: adminHeaders() }),

  // Products
  getProducts: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return adminFetch(`/products?${q}`, { headers: adminHeaders() });
  },
  getProduct: (id) => adminFetch(`/products/${id}`, { headers: adminHeaders() }),
  createProduct: (formData) =>
    adminFetch('/products', { method: 'POST', headers: adminHeaders(true), body: formData }),
  updateProduct: (id, formData) =>
    adminFetch(`/products/${id}`, { method: 'PUT', headers: adminHeaders(true), body: formData }),
  deleteProduct: (id) =>
    adminFetch(`/products/${id}`, { method: 'DELETE', headers: adminHeaders() }),

  // Variants
  addVariant: (productId, data) =>
    adminFetch(`/products/${productId}/variants`, { method: 'POST', headers: adminHeaders(), body: JSON.stringify(data) }),
  updateVariant: (productId, variantId, data) =>
    adminFetch(`/products/${productId}/variants/${variantId}`, { method: 'PUT', headers: adminHeaders(), body: JSON.stringify(data) }),
  deleteVariant: (productId, variantId) =>
    adminFetch(`/products/${productId}/variants/${variantId}`, { method: 'DELETE', headers: adminHeaders() }),

  // Categories
  getCategories: () => adminFetch('/categories', { headers: adminHeaders() }),
  createCategory: (data) =>
    adminFetch('/categories', { method: 'POST', headers: adminHeaders(), body: JSON.stringify(data) }),
  updateCategory: (id, data) =>
    adminFetch(`/categories/${id}`, { method: 'PUT', headers: adminHeaders(), body: JSON.stringify(data) }),
  deleteCategory: (id) =>
    adminFetch(`/categories/${id}`, { method: 'DELETE', headers: adminHeaders() }),

  // Orders
  getOrders: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return adminFetch(`/orders?${q}`, { headers: adminHeaders() });
  },
  getOrder: (id) => adminFetch(`/orders/${id}`, { headers: adminHeaders() }),
  updateOrderStatus: (id, data) =>
    adminFetch(`/orders/${id}/status`, { method: 'PATCH', headers: adminHeaders(), body: JSON.stringify(data) }),
  deleteOrder: (id) =>
    adminFetch(`/orders/${id}`, { method: 'DELETE', headers: adminHeaders() }),
  clearDeliveredOrders: () =>
    adminFetch('/orders/delivered/clear', { method: 'DELETE', headers: adminHeaders() }),
  downloadOrderInvoice: async (id, { inline = false, filename = `Invoice-${id}.pdf` } = {}) => {
    const res = await fetch(`${BASE}/orders/${id}/invoice${inline ? '?inline=1' : ''}`, {
      headers: { Authorization: `Bearer ${getAdminToken()}` }
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/pdf')) {
      let errMsg = 'Failed to generate invoice PDF.';
      try {
        const errData = await res.json();
        if (errData?.error) errMsg = errData.error;
      } catch { /* ignore */ }
      throw new Error(errMsg);
    }
    const arrayBuffer = await res.arrayBuffer();
    const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    if (inline) {
      const win = window.open(url, '_blank');
      if (!win) {
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
    }
  },

  // Customers
  getCustomers: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return adminFetch(`/customers?${q}`, { headers: adminHeaders() });
  },
  getCustomer: (id) => adminFetch(`/customers/${id}`, { headers: adminHeaders() }),

  // Real-Time Admin Notifications & Mobile Push
  getNotifications: (limit = 50) =>
    adminFetch(`/notifications?limit=${limit}`, { headers: adminHeaders() }),
  markNotificationRead: (id) =>
    adminFetch(`/notifications/${id}/read`, { method: 'PATCH', headers: adminHeaders() }),
  markAllNotificationsRead: () =>
    adminFetch('/notifications/read-all', { method: 'PATCH', headers: adminHeaders() }),
  deleteNotification: (id) =>
    adminFetch(`/notifications/${id}`, { method: 'DELETE', headers: adminHeaders() }),
  getPushPublicKey: () =>
    adminFetch('/notifications/push-public-key', { headers: adminHeaders() }),
  subscribePush: (subscription) =>
    adminFetch('/notifications/push-subscribe', {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({ subscription })
    }),
  unsubscribePush: (endpoint) =>
    adminFetch('/notifications/push-unsubscribe', {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({ endpoint })
    }),
  sendTestPush: () =>
    adminFetch('/notifications/push-test', { method: 'POST', headers: adminHeaders() }),
};
