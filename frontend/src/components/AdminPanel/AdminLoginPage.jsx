import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { adminAuthAPI } from '../../services/adminApi';
import './admin.css';
import { Shield, Eye, EyeOff, AlertTriangle, Loader2 } from 'lucide-react';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Email and password are required');
      return;
    }
    setLoading(true);
    try {
      const res = await adminAuthAPI.login({ email, password });
      adminAuthAPI.saveSession(res.data.user, res.data.token, res.data.refreshToken, res.data.sessionId);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-bg" />
      <div className="admin-login-card">
        <div className="admin-login-header">
          <div className="admin-login-icon">
            <Shield size={32} />
          </div>
          <h1>Niramoy Admin</h1>
          <p>Central Healthcare Administration</p>
        </div>

        <form onSubmit={handleSubmit} className="admin-login-form">
          {error && (
            <div className="admin-login-error">
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="admin-field">
            <label htmlFor="admin-email">Username or email</label>
            <input
              id="admin-email"
              type="text"
              placeholder="Your admin username"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="username"
              autoFocus
              required
            />
          </div>

          <div className="admin-field">
            <label htmlFor="admin-password">Password</label>
            <div className="admin-password-wrap">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="admin-password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="admin-login-btn"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="spin" />
                Authenticating...
              </>
            ) : (
              <>
                <Shield size={18} />
                Sign In to Admin Panel
              </>
            )}
          </button>
        </form>

        <div className="admin-login-footer">
          <p>This portal is restricted to authorized administrators only.</p>
          <p>All access attempts are logged and monitored.</p>
        </div>
      </div>
    </div>
  );
}
