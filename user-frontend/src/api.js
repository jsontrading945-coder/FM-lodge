const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.error || `Request failed: ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export const api = {
  getRooms: () => request('/rooms'),
  getRoom: (id) => request(`/rooms/${id}`),
  likeRoom: (id, token) => request(`/rooms/${id}/like`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }),

  getServices: (category) => request(`/services${category ? `?category=${category}` : ''}`),
  likeService: (id) => request(`/services/${id}/like`, { method: 'POST' }),
  orderService: (id, payload) => request(`/services/${id}/order`, { method: 'POST', body: JSON.stringify(payload) }),

  identifyCustomer: (payload) => request('/customers/identify', { method: 'POST', body: JSON.stringify(payload) }),
  registerCustomer: (payload) => request('/customers/register', { method: 'POST', body: JSON.stringify(payload) }),

  createOrder: (payload) => request('/orders', { method: 'POST', body: JSON.stringify(payload) }),

  getNews: () => request('/news'),
  submitFeedback: (payload) => request('/feedback', { method: 'POST', body: JSON.stringify(payload) }),
  updateMe: (token, payload) => request('/me', { method: 'PATCH', body: JSON.stringify(payload),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } }),
  myMessages: (token) => request('/me/messages', { headers: { Authorization: `Bearer ${token}` } }),
  deleteMe: (token) => request('/me', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }),

  getSettings: () => request('/settings'),
  googleLogin: (credential) => request('/customers/google', { method: 'POST', body: JSON.stringify({ credential }) }),

  initiatePayment: (payload) => request('/payments/initiate', { method: 'POST', body: JSON.stringify(payload) }),
  paymentStatus: (orderId) => request(`/payments/status/${orderId}`),
};
