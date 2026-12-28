const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

function getToken() {
  try {
    return localStorage.getItem('fm_staff_token');
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_BASE}/api${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });

  if (res.status === 401) {
    const body = await res.json().catch(() => ({}));
    if (token) {
      // A token was sent and rejected: the session really expired.
      try {
        localStorage.removeItem('fm_staff_token');
        localStorage.removeItem('fm_staff_account');
      } catch {
        /* storage unusable */
      }
      if (!window.location.pathname.startsWith('/login')) window.location.href = '/login';
      throw new Error('Session expired, please log in again');
    }
    throw new Error(body.error || 'Invalid username or password');
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

const authApi = {
  login: (username, password) => request('/auth/login', json('POST', { username, password })),
  requestPasswordReset: (email) => request('/auth/request-reset', json('POST', { email })),
  confirmPasswordReset: (email, code, new_password) =>
    request('/auth/confirm-reset', json('POST', { email, code, new_password })),
  changePassword: (current_password, new_password) =>
    request('/auth/change-password', json('PATCH', { current_password, new_password })),
  updateProfile: (payload) => request('/auth/profile', json('PATCH', payload)),
};

export const api = {
  ...authApi,

  // Rooms
  getRooms: () => request('/admin/rooms'),
  addRoom: (payload) => request('/admin/rooms', json('POST', payload)),
  proposeRoomPrice: (id, price) => request(`/admin/rooms/${id}/price`, json('PATCH', { price })),
  updateRoom: (id, payload) => request(`/admin/rooms/${id}`, json('PATCH', payload)),
  removeRoom: (id) => request(`/admin/rooms/${id}`, { method: 'DELETE' }),

  getInHouseCustomers: () => request('/admin/customers'),
  getAllCustomers: () => request('/customers'),
  requestDelete: (type, id) => request('/admin/deletions', json('POST', { type, id })),

  getOrders: () => request('/orders'),
  payOrder: (id) => request(`/orders/${id}/pay`, { method: 'PATCH' }),
  completeOrder: (id) => request(`/orders/${id}/complete`, { method: 'PATCH' }),

  getServices: () => request('/services'),

  getFeedback: () => request('/feedback'),
  respondFeedback: (id, admin_response) => request(`/feedback/${id}/respond`, json('PATCH', { admin_response })),

  getNews: () => request('/news'),
  postNews: (payload) => request('/news', json('POST', payload)),

  getUploadSignature: () => request('/uploads/signature'),
  getMedia: () => request('/media'),
  addMedia: (p) => request('/media', json('POST', p)),
  replaceMedia: (id, p) => request(`/media/${id}`, json('PUT', p)),
  deleteMedia: (id) => request(`/media/${id}`, { method: 'DELETE' }),

  // Site settings (hero photos, footer year, contact details)
  getSettings: () => request('/settings'),
  saveSettings: (payload) => request('/settings', json('PUT', payload)),
};
