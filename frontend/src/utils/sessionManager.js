/**
 * Niramoy Tab-Isolated Session Manager
 *
 * Guarantees that every browser tab maintains its own independent
 * authenticated session, user state, and lifecycle without cross-tab leakage.
 *
 * Key principles:
 * 1. Uses HTML5 sessionStorage (strictly scoped to the active browser tab/window).
 * 2. Purges legacy localStorage auth keys so stale cross-tab data cannot bleed.
 * 3. Binds each tab to a unique sessionId and passes X-Session-Id with Bearer tokens.
 * 4. Preserves sessions across page refreshes in the same tab.
 */

const KEY_SESSION_ID = 'niramoy_tab_session_id';
const KEY_TOKEN = 'niramoy_tab_token';
const KEY_REFRESH_TOKEN = 'niramoy_tab_refresh_token';
const KEY_USER = 'niramoy_tab_user';

// Admin-specific tab keys
const KEY_ADMIN_TOKEN = 'niramoy_tab_admin_token';
const KEY_ADMIN_USER = 'niramoy_tab_admin_user';
const KEY_ADMIN_SESSION_ID = 'niramoy_tab_admin_session_id';
const KEY_ADMIN_REFRESH_TOKEN = 'niramoy_tab_admin_refresh_token';

// Legacy keys that must never be used as cross-tab source of truth
const LEGACY_STORAGE_KEYS = [
  'niramoy_token',
  'niramoy_user',
  'medicare_token',
  'medicare_user',
  'niramoy_admin_token',
  'niramoy_admin_user'
];

/**
 * Remove any legacy shared localStorage keys on initialization
 * to prevent cross-tab contamination
 */
export function purgeLegacyLocalStorage() {
  if (typeof window === 'undefined') return;
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      if (localStorage.getItem(key)) {
        localStorage.removeItem(key);
      }
    }
  } catch (_) {}
}

/**
 * Get or initialize the unique ID for this tab session
 */
export function getTabSessionId() {
  if (typeof window === 'undefined') return null;
  try {
    let sid = sessionStorage.getItem(KEY_SESSION_ID);
    if (!sid) {
      // Also check admin session id if in admin portal
      sid = sessionStorage.getItem(KEY_ADMIN_SESSION_ID);
    }
    return sid || null;
  } catch (_) {
    return null;
  }
}

/**
 * Get the active access token for this tab
 */
export function getTabToken() {
  if (typeof window === 'undefined') return null;
  try {
    // Check general user token first
    const token = sessionStorage.getItem(KEY_TOKEN);
    if (token) return token;

    // Check admin tab token as fallback if this tab is an admin session
    return sessionStorage.getItem(KEY_ADMIN_TOKEN) || null;
  } catch (_) {
    return null;
  }
}

/**
 * Get the active refresh token for this tab
 */
export function getTabRefreshToken() {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(KEY_REFRESH_TOKEN) || sessionStorage.getItem(KEY_ADMIN_REFRESH_TOKEN) || null;
  } catch (_) {
    return null;
  }
}

/**
 * Get the active user object for this tab
 */
export function getTabUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(KEY_USER) || sessionStorage.getItem(KEY_ADMIN_USER);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

/**
 * Store the tab session credentials
 */
export function setTabSession({ sessionId, token, accessToken, refreshToken, user, isAdmin = false }) {
  if (typeof window === 'undefined') return;
  const effectiveToken = accessToken || token;
  try {
    if (isAdmin) {
      if (sessionId) sessionStorage.setItem(KEY_ADMIN_SESSION_ID, sessionId);
      if (effectiveToken) sessionStorage.setItem(KEY_ADMIN_TOKEN, effectiveToken);
      if (refreshToken) sessionStorage.setItem(KEY_ADMIN_REFRESH_TOKEN, refreshToken);
      if (user) sessionStorage.setItem(KEY_ADMIN_USER, JSON.stringify(user));
    } else {
      if (sessionId) sessionStorage.setItem(KEY_SESSION_ID, sessionId);
      if (effectiveToken) sessionStorage.setItem(KEY_TOKEN, effectiveToken);
      if (refreshToken) sessionStorage.setItem(KEY_REFRESH_TOKEN, refreshToken);
      if (user) sessionStorage.setItem(KEY_USER, JSON.stringify(user));
    }

    // Safety: ensure legacy localStorage never holds this session
    purgeLegacyLocalStorage();
  } catch (err) {
    console.warn('Failed to save tab session:', err);
  }
}

/**
 * Clear the current tab's session
 */
export function clearTabSession(isAdmin = false) {
  if (typeof window === 'undefined') return;
  try {
    if (isAdmin) {
      sessionStorage.removeItem(KEY_ADMIN_SESSION_ID);
      sessionStorage.removeItem(KEY_ADMIN_TOKEN);
      sessionStorage.removeItem(KEY_ADMIN_REFRESH_TOKEN);
      sessionStorage.removeItem(KEY_ADMIN_USER);
    } else {
      sessionStorage.removeItem(KEY_SESSION_ID);
      sessionStorage.removeItem(KEY_TOKEN);
      sessionStorage.removeItem(KEY_REFRESH_TOKEN);
      sessionStorage.removeItem(KEY_USER);
    }
    purgeLegacyLocalStorage();
  } catch (_) {}
}

/**
 * Admin-specific tab getters and setters
 */
export function getTabAdminToken() {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(KEY_ADMIN_TOKEN) || null;
  } catch (_) {
    return null;
  }
}

export function getTabAdminUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(KEY_ADMIN_USER);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function getTabAdminSessionId() {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(KEY_ADMIN_SESSION_ID) || null;
  } catch (_) {
    return null;
  }
}

export function setTabAdminSession({ sessionId, token, accessToken, refreshToken, user }) {
  setTabSession({ sessionId, token, accessToken, refreshToken, user, isAdmin: true });
}

export function clearTabAdminSession() {
  clearTabSession(true);
}

/**
 * Build standard headers with tab token & session ID
 */
export function getTabAuthHeaders(baseHeaders = {}) {
  const token = getTabToken();
  const sessionId = getTabSessionId();
  const headers = { ...baseHeaders };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (sessionId) {
    headers['X-Session-Id'] = sessionId;
  }
  return headers;
}

// Automatically purge legacy localStorage on script load
purgeLegacyLocalStorage();

export default {
  getTabSessionId,
  getTabToken,
  getTabRefreshToken,
  getTabUser,
  setTabSession,
  clearTabSession,
  getTabAdminToken,
  getTabAdminUser,
  getTabAdminSessionId,
  setTabAdminSession,
  clearTabAdminSession,
  getTabAuthHeaders,
  purgeLegacyLocalStorage
};

