import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { BASE_URL } from '../services/api';
import sessionManager from '../utils/sessionManager';

const API_BASE = BASE_URL;

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore tab-isolated session on mount from sessionStorage
  useEffect(() => {
    sessionManager.purgeLegacyLocalStorage();
    const savedToken = sessionManager.getTabToken();
    const savedUser = sessionManager.getTabUser();
    const savedSessionId = sessionManager.getTabSessionId();

    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(savedUser);
      setSessionId(savedSessionId);
    }
    setLoading(false);
  }, []);

  const saveSession = useCallback((userData, tokenStr, refreshTokenStr, sessionIdStr) => {
    const finalSessionId = sessionIdStr || sessionId || sessionManager.getTabSessionId();
    setUser(userData);
    setToken(tokenStr);
    if (finalSessionId) setSessionId(finalSessionId);

    sessionManager.setTabSession({
      sessionId: finalSessionId,
      token: tokenStr,
      refreshToken: refreshTokenStr || sessionManager.getTabRefreshToken(),
      user: userData
    });
  }, [sessionId]);

  const clearSession = useCallback(() => {
    setUser(null);
    setToken(null);
    setSessionId(null);
    sessionManager.clearTabSession();
  }, []);

  const register = useCallback(async (formData) => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || 'Registration failed');
      err.code = data.code;
      err.errors = data.errors;
      throw err;
    }
    saveSession(data.data.user, data.data.token, data.data.refreshToken, data.data.sessionId);
    return data.data;
  }, [saveSession]);

  const login = useCallback(async ({ email, phone, identifier, password }) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, phone, identifier, password })
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || 'Login failed');
      err.code = data.code;
      throw err;
    }
    saveSession(data.data.user, data.data.token, data.data.refreshToken, data.data.sessionId);
    return data.data;
  }, [saveSession]);

  const sendOtp = useCallback(async ({ phone, email, identifier, purpose, channel }) => {
    const res = await fetch(`${API_BASE}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, email, identifier, purpose, channel })
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || 'Failed to send verification code');
      err.code = data.code;
      throw err;
    }
    return data.data;
  }, []);

  const verifyOtp = useCallback(async (payload) => {
    const res = await fetch(`${API_BASE}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || 'Verification code check failed');
      err.code = data.code;
      throw err;
    }
    saveSession(data.data.user, data.data.token, data.data.refreshToken, data.data.sessionId);
    return data.data;
  }, [saveSession]);

  const requestPatientOtp = sendOtp;
  const resendPatientOtp = sendOtp;
  const verifyPatientOtp = verifyOtp;
  const verifyPatientCheckout = verifyOtp;

  // ── Single-Flight Token Refresh Mutex ──────────────────────────────────────
  let refreshInFlight = null;

  const refreshSession = useCallback(async () => {
    if (refreshInFlight) return refreshInFlight;

    const currentSessionId = sessionId || sessionManager.getTabSessionId();
    const currentRefreshToken = sessionManager.getTabRefreshToken();

    if (!currentSessionId || !currentRefreshToken) {
      clearSession();
      return null;
    }

    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Session-Id': currentSessionId
          },
          body: JSON.stringify({
            sessionId: currentSessionId,
            refreshToken: currentRefreshToken
          })
        });
        const data = await res.json();
        if (!res.ok) {
          clearSession();
          return null;
        }
        const currentUser = user || sessionManager.getTabUser();
        saveSession(currentUser, data.data.token, data.data.refreshToken, data.data.sessionId);
        return data.data;
      } catch (_) {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();

    return refreshInFlight;
  }, [sessionId, user, saveSession, clearSession]);

  // ── Password Reset Flow ────────────────────────────────────────────────────

  const forgotPassword = useCallback(async (target, channel) => {
    const payload = typeof target === 'string'
      ? {
          ...(target.includes('@') ? { email: target } : { identifier: target, phone: target }),
          ...(channel ? { channel } : {})
        }
      : { ...target, ...(channel && !target.channel ? { channel } : {}) };
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || 'Failed to send reset code');
      err.code = data.code;
      throw err;
    }
    return data.data;
  }, []);

  const verifyForgotOtp = useCallback(async (target, otp) => {
    const payload = typeof target === 'string'
      ? (target.includes('@') ? { email: target, otp } : { identifier: target, phone: target, otp })
      : { ...target, otp };
    const res = await fetch(`${API_BASE}/auth/verify-forgot-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || 'Invalid verification code');
      err.code = data.code;
      throw err;
    }
    return data.data;
  }, []);

  const resetPassword = useCallback(async (reset_token, new_password, confirm_password) => {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reset_token, new_password, confirm_password })
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || 'Failed to reset password');
      err.code = data.code;
      throw err;
    }
    return data.data;
  }, []);

  const changePassword = useCallback(async ({ current_password, new_password, confirm_password }) => {
    const currentToken = token || sessionManager.getTabToken();
    const currentSessionId = sessionId || sessionManager.getTabSessionId();

    const res = await fetch(`${API_BASE}/auth/change-password`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`,
        ...(currentSessionId ? { 'X-Session-Id': currentSessionId } : {})
      },
      body: JSON.stringify({ current_password, new_password, confirm_password })
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || 'Failed to change password');
      err.code = data.code;
      throw err;
    }
    return data.data;
  }, [token, sessionId]);

  // ── Profile ────────────────────────────────────────────────────────────────

  const updateProfile = useCallback(async (profileData) => {
    const currentToken = token || sessionManager.getTabToken();
    const currentSessionId = sessionId || sessionManager.getTabSessionId();

    const res = await fetch(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`,
        ...(currentSessionId ? { 'X-Session-Id': currentSessionId } : {})
      },
      body: JSON.stringify(profileData)
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || 'Failed to update profile');
      err.code = data.code;
      throw err;
    }
    if (data.data?.user) {
      setUser(data.data.user);
      sessionManager.setTabSession({
        sessionId: currentSessionId,
        token: currentToken,
        user: data.data.user
      });
    }
    return data.data;
  }, [token, sessionId]);

  const fetchProfile = useCallback(async () => {
    const currentToken = token || sessionManager.getTabToken();
    const currentSessionId = sessionId || sessionManager.getTabSessionId();
    if (!currentToken) return null;

    try {
      const res = await fetch(`${API_BASE}/auth/profile`, {
        headers: {
          'Authorization': `Bearer ${currentToken}`,
          ...(currentSessionId ? { 'X-Session-Id': currentSessionId } : {})
        }
      });
      const data = await res.json();
      if (res.ok && data.data?.user) {
        setUser(data.data.user);
        sessionManager.setTabSession({
          sessionId: currentSessionId,
          token: currentToken,
          user: data.data.user
        });
        return data.data;
      }
      if (res.status === 401) {
        // Attempt refresh
        const refreshed = await refreshSession();
        if (refreshed) {
          return fetchProfile();
        }
      }
    } catch {
      // Keep cached session
    }
    return user;
  }, [token, sessionId, user, refreshSession]);

  const logout = useCallback(async () => {
    const currentSessionId = sessionId || sessionManager.getTabSessionId();
    const currentToken = token || sessionManager.getTabToken();

    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(currentToken ? { 'Authorization': `Bearer ${currentToken}` } : {}),
          ...(currentSessionId ? { 'X-Session-Id': currentSessionId } : {})
        },
        body: JSON.stringify({ sessionId: currentSessionId })
      });
    } catch (_) {}

    clearSession();
  }, [sessionId, token, clearSession]);

  const fetchMe = fetchProfile;

  const value = {
    user,
    token,
    sessionId,
    loading,
    isAuthenticated: !!user && !!token,
    register,
    login,
    sendOtp,
    verifyOtp,
    requestPatientOtp,
    verifyPatientOtp,
    resendPatientOtp,
    verifyPatientCheckout,
    forgotPassword,
    verifyForgotOtp,
    resetPassword,
    changePassword,
    updateProfile,
    fetchProfile,
    refreshSession,
    logout,
    fetchMe
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

export default AuthContext;
