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
  checkSetupStatus: () => request('/auth/setup-status'),
  bootstrapController: (payload) => request('/auth/bootstrap-controller', json('POST', payload)),

  // Manage admin accounts (controller only)
  getAdmins: () => request('/auth/admins'),
  createAdmin: (payload) => request('/auth/admins', json('POST', payload)),
  removeAdmin: (id) => request(`/auth/admins/${id}`, { method: 'DELETE' }),
  resetAdminPassword: (id, new_password) => request(`/auth/admins/${id}/password`, json('PATCH', { new_password })),

  // Approvals & reports
  getApprovals: (status = 'pending') => request(`/controller/approvals?status=${status}`),
  approve: (id) => request(`/controller/approvals/${id}/approve`, { method: 'PATCH' }),
  reject: (id) => request(`/controller/approvals/${id}/reject`, { method: 'PATCH' }),

  getRoomsOverview: () => request('/controller/rooms-overview'),
  getProfit: () => request('/controller/profit'),
  getTraffic: () => request('/controller/traffic'),
  getFeedback: () => request('/controller/feedback'),
  resetRevenue: () => request('/controller/reset-revenue', { method: 'POST' }),
  getHistory: () => request('/controller/history'),
  deleteHistory: (id) => request(`/controller/history/${id}`, { method: 'DELETE' }),
  deleteRejected: (id) => request(`/controller/rejected/${id}`, { method: 'DELETE' }),
  getActivity: () => request('/controller/activity'),
  deleteActivity: (id) => request(`/controller/activity/${id}`, { method: 'DELETE' }),
};
