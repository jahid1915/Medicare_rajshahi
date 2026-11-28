import { BASE_URL } from './api';
import sessionManager from '../utils/sessionManager';

function getAdminHeaders() {
  const token = sessionManager.getTabAdminToken() || sessionManager.getTabToken();
  const sessionId = sessionManager.getTabAdminSessionId() || sessionManager.getTabSessionId();
  return {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(sessionId ? { 'X-Session-Id': sessionId } : {})
  };
}

export async function adminRequest(method, path, body = null) {
  const options = {
    method,
    headers: getAdminHeaders(),
    credentials: 'include'
  };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(`${BASE_URL}/admin${path}`, options);
  const data = await res.json();

  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') {
      adminAuthAPI.clearSession();
      window.dispatchEvent(new Event('admin-session-expired'));
    }
    const err = new Error(data.message || 'Admin API Error');
    err.code = data.code;
    err.statusCode = res.status;
    throw err;
  }
  return data;
}

export async function downloadAdminReport(collection, query) {
  const response = await fetch(`${BASE_URL}/admin/exports/${collection}?${new URLSearchParams(query)}`, { headers: getAdminHeaders() });
  if (!response.ok) throw new Error((await response.json()).message || 'Export failed');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a'); link.href = url; link.download = `niramoy-${collection}.csv`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function downloadAdminFile(path, name) {
  const response = await fetch(`${BASE_URL}/admin${path}`, { headers: getAdminHeaders() });
  if (!response.ok) throw new Error((await response.json()).message || 'Download failed');
  const url = URL.createObjectURL(await response.blob()), link = document.createElement('a');
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
}

// ── Auth ────────────────────────────────────────────────────────────────────
export const adminAuthAPI = {
  login: async (body) => {
    const res = await adminRequest('POST', '/auth/login', body);
    if (res.data?.token) {
      sessionManager.setTabAdminSession({
        sessionId: res.data.sessionId,
        token: res.data.token,
        refreshToken: res.data.refreshToken,
        user: res.data.user
      });
    }
    return res;
  },
  getMe: () => adminRequest('GET', '/auth/me'),
  logout: async () => {
    const sessionId = sessionManager.getTabAdminSessionId() || sessionManager.getTabSessionId();
    try {
      await adminRequest('POST', '/auth/logout', { sessionId });
    } catch (_) {}
    adminAuthAPI.clearSession();
  },
  changePassword: (body) => adminRequest('PUT', '/auth/change-password', body),

  // Session helpers (strictly tab-scoped via sessionStorage)
  saveSession: (user, token, refreshToken, sessionId) => {
    sessionManager.setTabAdminSession({
      sessionId,
      token,
      refreshToken,
      user
    });
  },
  clearSession: () => {
    sessionManager.clearTabAdminSession();
  },
  getToken: () => sessionManager.getTabAdminToken() || sessionManager.getTabToken(),
  getUser: () => sessionManager.getTabAdminUser() || sessionManager.getTabUser(),
  getSessionId: () => sessionManager.getTabAdminSessionId() || sessionManager.getTabSessionId(),
  isAuthenticated: () => !!(sessionManager.getTabAdminToken() || (sessionManager.getTabUser()?.role === 'super_admin' && sessionManager.getTabToken()))
};

// ── Dashboard ───────────────────────────────────────────────────────────────
export const adminDashboardAPI = {
  getStats: () => adminRequest('GET', '/dashboard/stats')
};

// ── Users ────────────────────────────────────────────────────────────────────
export const adminUsersAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/users${qs ? '?' + qs : ''}`);
  },
  getById: (id) => adminRequest('GET', `/users/${id}`),
  update: (id, body) => adminRequest('PUT', `/users/${id}`, body),
  toggleStatus: (id) => adminRequest('PATCH', `/users/${id}/toggle-status`)
};

// ── Doctors ──────────────────────────────────────────────────────────────────
export const adminDoctorsAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/doctors${qs ? '?' + qs : ''}`);
  },
  getById: (id) => adminRequest('GET', `/doctors/${id}`),
  create: (body) => adminRequest('POST', '/doctors', body),
  update: (id, body) => adminRequest('PUT', `/doctors/${id}`, body),
  toggleStatus: (id) => adminRequest('PATCH', `/doctors/${id}/toggle-status`)
};

// ── Hospitals ────────────────────────────────────────────────────────────────
export const adminHospitalsAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/hospitals${qs ? '?' + qs : ''}`);
  },
  getById: (id) => adminRequest('GET', `/hospitals/${id}`),
  create: (body) => adminRequest('POST', '/hospitals', body),
  update: (id, body) => adminRequest('PUT', `/hospitals/${id}`, body)
};

// ── Pharmacies ───────────────────────────────────────────────────────────────
export const adminPharmaciesAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/pharmacies${qs ? '?' + qs : ''}`);
  },
  getById: (id) => adminRequest('GET', `/pharmacies/${id}`),
  create: (body) => adminRequest('POST', '/pharmacies', body),
  update: (id, body) => adminRequest('PUT', `/pharmacies/${id}`, body)
};

// ── Medicines ────────────────────────────────────────────────────────────────
export const adminMedicinesAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/medicines${qs ? '?' + qs : ''}`);
  },
  create: (body) => adminRequest('POST', '/medicines', body),
  update: (id, body) => adminRequest('PUT', `/medicines/${id}`, body)
};

// ── Appointments ─────────────────────────────────────────────────────────────
export const adminAppointmentsAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/appointments${qs ? '?' + qs : ''}`);
  },
  getById: (id) => adminRequest('GET', `/appointments/${id}`)
};

// ── Payments ─────────────────────────────────────────────────────────────────
export const adminPaymentsAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/payments${qs ? '?' + qs : ''}`);
  },
  getById: (id) => adminRequest('GET', `/payments/${id}`),
  getStats: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/payments/stats${qs ? '?' + qs : ''}`);
  }
};

// ── Audit Logs ───────────────────────────────────────────────────────────────
export const adminAuditAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/audit-logs${qs ? '?' + qs : ''}`);
  }
};

// ── Notifications & OTP ──────────────────────────────────────────────────────
export const adminNotificationsAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/notifications${qs ? '?' + qs : ''}`);
  },
  getOtpLogs: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return adminRequest('GET', `/otp-logs${qs ? '?' + qs : ''}`);
  }
};
