import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { BASE_URL } from '../services/api';

const API_BASE = BASE_URL;
const TOKEN_KEY = 'niramoy_token';
const USER_KEY = 'niramoy_user';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on mount
  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY) || localStorage.getItem('medicare_token');
    const savedUser = localStorage.getItem(USER_KEY) || localStorage.getItem('medicare_user');
    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem('medicare_token');
        localStorage.removeItem('medicare_user');
      }
    }
    setLoading(false);
  }, []);

  const saveSession = useCallback((userData, tokenStr) => {
    setUser(userData);
    setToken(tokenStr);
    localStorage.setItem(TOKEN_KEY, tokenStr);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem('medicare_token');
    localStorage.removeItem('medicare_user');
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
    saveSession(data.data.user, data.data.token);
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
    saveSession(data.data.user, data.data.token);
    return data.data;
  }, [saveSession]);

  const sendOtp = useCallback(async ({ phone, email, purpose, channel }) => {
    const res = await fetch(`${API_BASE}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, email, purpose, channel })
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
    saveSession(data.data.user, data.data.token);
    return data.data;
  }, [saveSession]);

  const requestPatientOtp = sendOtp;
  const resendPatientOtp = sendOtp;
  const verifyPatientOtp = verifyOtp;
  const verifyPatientCheckout = verifyOtp;

  // ── Password Reset Flow ────────────────────────────────────────────────────

  /** Step 1: Request a password reset OTP sent to email or WhatsApp */
  const forgotPassword = useCallback(async (target) => {
    const payload = typeof target === 'string' 
      ? (target.includes('@') ? { email: target } : { identifier: target, phone: target })
      : target;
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

  /** Step 2: Verify the 6-digit OTP — returns { reset_token } */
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

  /** Step 3: Reset password using the JWT reset token */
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

  /** Authenticated: change password (requires current password) */
  const changePassword = useCallback(async ({ current_password, new_password, confirm_password }) => {
    const currentToken = token || localStorage.getItem(TOKEN_KEY) || localStorage.getItem('medicare_token');
    const res = await fetch(`${API_BASE}/auth/change-password`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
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
  }, [token]);

  // ── Profile ────────────────────────────────────────────────────────────────

  const updateProfile = useCallback(async (profileData) => {
    const currentToken = token || localStorage.getItem(TOKEN_KEY) || localStorage.getItem('medicare_token');
    const res = await fetch(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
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
      localStorage.setItem(USER_KEY, JSON.stringify(data.data.user));
    }
    return data.data;
  }, [token]);

  const fetchProfile = useCallback(async () => {
    const currentToken = token || localStorage.getItem(TOKEN_KEY) || localStorage.getItem('medicare_token');
    if (!currentToken) return null;
    try {
      const res = await fetch(`${API_BASE}/auth/profile`, {
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });
      const data = await res.json();
      if (res.ok && data.data?.user) {
        setUser(data.data.user);
        localStorage.setItem(USER_KEY, JSON.stringify(data.data.user));
        return data.data;
      }
    } catch {
      // Keep cached session
    }
    return user;
  }, [token, user]);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const fetchMe = fetchProfile;

  const value = {
    user,
    token,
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

