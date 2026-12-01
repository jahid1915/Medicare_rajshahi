/**
 * Niramoy API Client
 * Central fetch wrapper for all backend API calls
 */
import sessionManager from '../utils/sessionManager';

const DEFAULT_RENDER_URL = "https://medicare-rajshahi.onrender.com";

const isLocalEnvUrl = (u = "") => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(String(u).trim());

const isLocalBrowser = () =>
  typeof window !== "undefined" &&
  /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/i.test(window.location.hostname);

export const getApiBaseUrl = () => {
  if (typeof window !== "undefined" && window.location.hostname.endsWith(".netlify.app")) {
    const envUrl = import.meta.env.VITE_API_BASE_URL?.trim();
    if (envUrl && !isLocalEnvUrl(envUrl)) {
      return envUrl.replace(/^http:\/\//i, "https://").replace(/\/+$/, "");
    }
    return `${DEFAULT_RENDER_URL}/api`;
  }
  if (import.meta.env.VITE_API_BASE_URL) {
    let url = import.meta.env.VITE_API_BASE_URL.trim();
    if (typeof window !== "undefined" && isLocalEnvUrl(url) && !isLocalBrowser()) {
      return `${DEFAULT_RENDER_URL}/api`;
    }
    // Enforce HTTPS in production browser to eliminate Mixed Content security blocks
    if (typeof window !== "undefined" && window.location.protocol === "https:" && url.startsWith("http://") && !isLocalEnvUrl(url)) {
      url = url.replace(/^http:\/\//i, "https://");
    }
    return url.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    return "/api";
  }
  return "http://localhost:5000/api";
};

export const BASE_URL = getApiBaseUrl();

export const getSocketBaseUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) {
    const sockUrl = import.meta.env.VITE_SOCKET_URL.trim().replace(/\/+$/, "");
    if (!isLocalEnvUrl(sockUrl) || isLocalBrowser()) {
      return sockUrl;
    }
  }
  if (typeof window !== "undefined" && window.location.hostname.endsWith(".netlify.app")) {
    return DEFAULT_RENDER_URL;
  }
  if (import.meta.env.VITE_API_BASE_URL) {
    try {
      return new URL(BASE_URL, typeof window !== "undefined" ? window.location.origin : "http://localhost:5000").origin;
    } catch {
      // Fall through to host-based origin resolution
    }
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "http://localhost:5000";
};

// ── In-Memory Fast Cache for Static / Meta Data ─────────────────────────────
const cacheStore = new Map();
const inFlightRequests = new Map();

// URLs eligible for client-side caching (e.g. metadata, specialties, public directory info)
const CACHEABLE_PATTERNS = [
  /\/public\/homepage/,
  /\/meta/,
  /\/specialties/,
  /\/categories/,
  /\/hospitals(\?|$)/,
  /\/pharmacies(\?|$)/,
  /\/doctors\/meta/
];

function isCacheable(method, path) {
  if (method !== "GET") return false;
  return CACHEABLE_PATTERNS.some(pattern => pattern.test(path));
}

async function request(method, path, body = null, requireAuth = false, customTtlMs = 180000) {
  const cacheKey = `${method}:${path}`;

  // 1. Check in-memory cache for GET requests
  if (isCacheable(method, path)) {
    const cached = cacheStore.get(cacheKey);
    if (cached && Date.now() < cached.expires) {
      return cached.data;
    }
  }

  // 2. In-flight request deduplication (prevent firing identical simultaneous calls)
  if (method === "GET" && inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const fetchPromise = (async () => {
    const headers = {
      "X-Requested-With": "XMLHttpRequest"
    };
    if (!(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }

    const token = sessionManager.getTabToken();
    const sessionId = sessionManager.getTabSessionId();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    if (sessionId) {
      headers["X-Session-Id"] = sessionId;
    }

    const isAiRoute = path.startsWith("/ai");
    const timeoutDuration = isAiRoute ? 75000 : 15000;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutDuration);

    try {
      const options = { method, headers, credentials: "include", signal: controller.signal };
      if (body) {
        options.body = (body instanceof FormData) ? body : JSON.stringify(body);
      }

      const response = await fetch(`${BASE_URL}${path}`, options);
      clearTimeout(timeoutId);

      const contentType = response.headers.get("content-type") || "";
      let data;
      if (contentType.includes("application/json")) {
        data = await response.json();
      } else {
        const rawText = await response.text();
        data = {
          success: response.ok,
          message: response.ok ? rawText : `Server returned HTTP ${response.status}: ${response.statusText || "Service Unavailable"}`
        };
      }

      if (!response.ok) {
        const err = new Error(data.message || "API Error");
        err.code = data.code;
        err.statusCode = response.status;
        err.errors = data.errors || [];
        throw err;
      }

      // Store in memory cache
      if (isCacheable(method, path)) {
        cacheStore.set(cacheKey, { data, expires: Date.now() + customTtlMs });
      }

      return data;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        const timeoutErr = new Error("Network request timed out. Please check your connection and retry.");
        timeoutErr.code = "TIMEOUT";
        throw timeoutErr;
      }
      throw err;
    } finally {
      if (method === "GET") {
        inFlightRequests.delete(cacheKey);
      }
    }
  })();

  if (method === "GET") {
    inFlightRequests.set(cacheKey, fetchPromise);
  }

  return fetchPromise;
}

// Auth API
export const authAPI = {
  register: (body) => request("POST", "/auth/register", body),
  login:    (body) => request("POST", "/auth/login", body),
  logout:   ()     => request("POST", "/auth/logout", {}, true),
  getMe:    ()     => request("GET",  "/auth/me", null, true),
  sendOtp:  (body) => request("POST", "/auth/send-otp", body),
  verifyOtp:(body) => request("POST", "/auth/verify-otp", body),
  getProfile: ()   => request("GET",  "/auth/profile", null, true),
  updateProfile: (body) => request("PUT", "/auth/profile", body, true),
  // Legacy aliases
  requestPatientOtp: (body) => request("POST", "/auth/send-otp", body),
  verifyPatientOtp:  (body) => request("POST", "/auth/verify-otp", body),
  resendPatientOtp:  (body) => request("POST", "/auth/send-otp", body)
};


// Hospitals API
export const hospitalsAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/hospitals${qs ? "?" + qs : ""}`);
  },
  getById:       (id) => request("GET", `/hospitals/${id}`),
  getResources:  (id) => request("GET", `/hospitals/${id}/resources`),
  updateResource:(hospitalId, resourceId, body) =>
    request("PATCH", `/hospitals/${hospitalId}/resources/${resourceId}`, body, true)
};

// Diagnostics API
export const diagnosticsAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/diagnostics${qs ? "?" + qs : ""}`);
  },
  getById: (id) => request("GET", `/diagnostics/${id}`),
  getTestsCatalog: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/diagnostics/tests/catalog${qs ? "?" + qs : ""}`);
  },
  getCategories: () => request("GET", "/diagnostics/categories")
};

// Public Aggregated API
export const publicAPI = {
  getHomepage: () => request("GET", "/public/homepage", null, false, 120000)
};

// Doctors API
export const doctorsAPI = {
  getMeta: () => request("GET", "/doctors/meta", null, false, 300000),
  getMetaStats: () => request("GET", "/doctors/meta/stats", null, false, 300000),
  getSpecialties: () => request("GET", "/doctors/meta/specialties", null, false, 300000),
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/doctors${qs ? "?" + qs : ""}`);
  },
  getById: (id) => request("GET", `/doctors/${id}`),
  getBranches: (id) => request("GET", `/doctors/${id}/branches`),
  getBranchSchedules: (id, branchId) => request("GET", `/doctors/${id}/branches/${branchId}/schedules`),
  getAvailableSlots: (id, branchId, date) => request("GET", `/doctors/${id}/branches/${branchId}/slots?date=${date}`),
  getMe: () => request("GET", "/doctors/me", null, true),
  updateMe: (body) => request("PUT", "/doctors/me", body, true),
  getMyPatients: () => request("GET", "/doctors/me/patients", null, true),
  getMySchedule: () => request("GET", "/doctors/me/schedule", null, true),
  toggleSlotAvailability: (body) => request("POST", "/doctors/me/schedule/slot-toggle", body, true),
  getMyStats: () => request("GET", "/doctors/me/stats", null, true)
};

// Appointments API
export const appointmentsAPI = {
  create:              (body) => request("POST", "/appointments", body, true),
  requestOtp:          (body) => request("POST", "/appointments/request-otp", body),
  confirmWithOtp:      (body) => request("POST", "/appointments/confirm-with-otp", body),
  requestEmailOtp:     (body) => request("POST", "/appointments/request-email-otp", body),
  confirmWithEmailOtp: (body) => request("POST", "/appointments/confirm-with-email-otp", body),
  getById:             (id)   => request("GET",  `/appointments/${id}`, null, true),
  getMine:             (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/appointments/my${qs ? "?" + qs : ""}`, null, true);
  },
  getPdfUrl:   (id)   => `${BASE_URL}/appointments/${id}/pdf`,
  resendEmail: (id)   => request("POST", `/appointments/${id}/resend-email`, {}, true),
  cancel:      (id, body = {}) => request("POST", `/appointments/${id}/cancel`, body, true),
  updateStatus:(id, body = {}) => request("PATCH", `/appointments/${id}/status`, body, true)
};

// Payments API (SSLCOMMERZ)
export const paymentsAPI = {
  initiateSslCommerz: (body) => request("POST", "/payments/sslcommerz/initiate", body, true),
  initiateDiagnosticSslCommerz: (body) => request("POST", "/payments/sslcommerz/diagnostic-initiate", body, false),
  initiateServiceBooking: (body) => request("POST", "/payments/sslcommerz/service-initiate", body, false),
  create:             (body) => request("POST", "/payments/create", body, true),
  getById:            (id)   => request("GET",  `/payments/${id}`, null, true),
  getAll:             (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/payments${qs ? "?" + qs : ""}`, null, true);
  },
  transitionStatus:   (id, body) => request("PATCH", `/payments/${id}/transition`, body, true),
  handleWebhook:      (body) => request("POST", "/payments/webhook", body)
};

// Pharmacies API
export const pharmaciesAPI = {
  getAreas:       () => request("GET", "/pharmacies/areas"),
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/pharmacies${qs ? "?" + qs : ""}`);
  },
  getById:        (id) => request("GET", `/pharmacies/${id}`),
  getMyPharmacy:  () => request("GET", "/pharmacies/my-pharmacy", null, true),
  getInventory:   (id, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/pharmacies/${id}/inventory${qs ? "?" + qs : ""}`);
  },
  create:         (body) => request("POST", "/pharmacies", body, true),
  update:         (id, body) => request("PATCH", `/pharmacies/${id}`, body, true),
  addInventory:   (id, body) => request("POST", `/pharmacies/${id}/inventory`, body, true),
  deleteInventory:(id, itemId) => request("DELETE", `/pharmacies/${id}/inventory/${itemId}`, null, true),

  // Pharmacy Analytics & Excel Management
  getAnalytics:   () => request("GET", "/pharmacies/analytics", null, true),
  importExcelPreview: (formData) => request("POST", "/pharmacies/import/preview", formData, true),
  confirmExcelImport: (body) => request("POST", "/pharmacies/import/confirm", body, true),
  getExportUrl:   (filter = "all", category = "") => {
    const token = localStorage.getItem("token");
    const params = new URLSearchParams({ filter });
    if (category) params.append("category", category);
    if (token) params.append("token", token);
    return `${BASE_URL}/pharmacies/export?${params.toString()}`;
  },
  bulkUpdateStock: (body) => request("POST", "/pharmacies/inventory/bulk-update", body, true),
  checkPrescriptionAvailability: (prescriptionId) => request("GET", `/pharmacies/availability/by-prescription/${prescriptionId}`)
};

// Medicines API
export const medicinesAPI = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/medicines${qs ? "?" + qs : ""}`);
  },
  getById:                 (id) => request("GET", `/medicines/${id}`),
  getCategories:           () => request("GET", "/medicines/meta/categories"),
  create:                  (body) => request("POST", "/medicines", body, true),
  uploadPrescription:      (formData) => request("POST", "/medicines/prescription/upload-scan", formData),
  rematchPrescription:     (medicines) => request("POST", "/medicines/prescription/rematch", { medicines }),
  getClinicalAlternatives: (id) => request("GET", `/medicines/${id}/clinical-alternatives`)
};

// Pharmacy Orders API
export const pharmacyOrdersAPI = {
  create:         (body) => request("POST", "/pharmacy-orders", body, true),
  getMyOrders:    (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/pharmacy-orders/my-orders${qs ? "?" + qs : ""}`, null, true);
  },
  getPharmacyOrders: (pharmacyId, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/pharmacy-orders/pharmacy/${pharmacyId}${qs ? "?" + qs : ""}`, null, true);
  },
  getById:        (id) => request("GET", `/pharmacy-orders/${id}`, null, true),
  updateStatus:   (id, body) => request("PATCH", `/pharmacy-orders/${id}/status`, body, true),
  verifyRx:       (id) => request("PATCH", `/pharmacy-orders/${id}/verify-prescription`, {}, true),
  cancel:         (id, body) => request("PATCH", `/pharmacy-orders/${id}/cancel`, body, true)
};

// Prescriptions API
export const prescriptionsAPI = {
  create:         (body) => request("POST", "/prescriptions", body, true),
  getMyPrescriptions: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/prescriptions/my-prescriptions${qs ? "?" + qs : ""}`, null, true);
  },
  getById:        (id) => request("GET", `/prescriptions/${id}`, null, true),
  getPdfUrl:      (id) => `${BASE_URL}/prescriptions/${id}/pdf`
};

// Notifications API
export const notificationsAPI = {
  getMyNotifications: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/notifications${qs ? "?" + qs : ""}`, null, true);
  },
  markAsRead:    (id) => request("PATCH", `/notifications/${id}/read`, {}, true),
  markAllAsRead: () => request("PATCH", "/notifications/read-all", {}, true)
};

// AI Healthcare & Navigation API
export const aiAPI = {
  chat: (payload) => {
    const body = typeof payload === "string" ? { message: payload } : payload;
    return request("POST", "/ai/chat", body);
  },
  analyzeMedicineImage: (formDataOrBody) => {
    return request("POST", "/ai/analyze-medicine-image", formDataOrBody);
  },
  getClinicalSummary: (appointmentId) => {
    return request("GET", `/ai/clinical-summary/${appointmentId}`, null, true);
  },
  suggestPrescription: (diagnosis, symptoms) => {
    return request("POST", "/ai/suggest-prescription", { diagnosis, symptoms }, true);
  }
};

// Video Consultation (Telemedicine) API
export const videoConsultationsAPI = {
  getBenefitStatus: () => request("GET", "/video-consultations/benefit", null, true),
  getDoctorConfig: (doctorId) => request("GET", `/video-consultations/doctor/${doctorId}`),
  book: (body) => request("POST", "/video-consultations/book", body, true),
  getMyConsultations: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/video-consultations/my${qs ? "?" + qs : ""}`, null, true);
  },
  getDoctorSchedule: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/video-consultations/doctor-schedule${qs ? "?" + qs : ""}`, null, true);
  },
  getById: (id) => request("GET", `/video-consultations/${id}`, null, true),
  getRoomToken: (id) => request("POST", `/video-consultations/${id}/room-token`, {}, true),
  complete: (id, body = {}) => request("POST", `/video-consultations/${id}/complete`, body, true),
  cancel: (id, body = {}) => request("POST", `/video-consultations/${id}/cancel`, body, true),
  updateDoctorSettings: (body) => request("PATCH", "/video-consultations/doctor/settings", body, true),
  getAdminAnalytics: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request("GET", `/video-consultations/admin/analytics${qs ? "?" + qs : ""}`, null, true);
  }
};



