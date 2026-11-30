import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n';
import NiramoyLogo from '../Common/NiramoyLogo';
import LegalContextModal from '../Legal/LegalContextModal';
import {
  Mail, Lock, Eye, EyeOff, AlertCircle, Loader2,
  CheckCircle2, Stethoscope, Shield, Users, ArrowRight,
  Phone, Smartphone, ArrowLeft, KeyRound, ShieldCheck,
  HeartPulse, Pill, Building2, Truck
} from 'lucide-react';

const ROLE_SELECTOR_OPTIONS = [
  { id: 'patient', label: 'Patient', labelBn: 'রোগী', icon: HeartPulse },
  { id: 'doctor', label: 'Doctor', labelBn: 'ডাক্তার', icon: Stethoscope },
  { id: 'pharmacy', label: 'Pharmacy', labelBn: 'ফার্মেসি', icon: Pill },
  { id: 'hospital', label: 'Hospital', labelBn: 'হাসপাতাল', icon: Building2 },
  { id: 'ambulance', label: 'Ambulance', labelBn: 'অ্যাম্বুলেন্স', icon: Truck },
];

const FEATURES = [
  { icon: Stethoscope, text: '350+ Verified Healthcare Professionals' },
  { icon: Shield, text: 'Trusted & Verified Medical Network' },
  { icon: Users, text: 'Serving Rajshahi Division with Integrated Care' },
];

function getDashboardForRole(role) {
  if (['hospital_admin', 'hospital_management', 'receptionist'].includes(role)) return '/hospital-portal';
  if (['pharmacy_owner', 'pharmacist'].includes(role)) return '/pharmacy-portal';
  if (['doctor', 'specialist_doctor', 'nurse', 'lab_tech', 'radiology_tech'].includes(role)) return '/doctor-portal';
  if (['ambulance_op', 'ambulance_driver'].includes(role)) return '/ambulance-portal';
  if (['super_admin', 'compliance_auditor', 'researcher'].includes(role)) return '/admin';
  return '/dashboard';
}

const maskContact = (str) => {
  if (!str) return '';
  if (str.includes('@')) {
    return str.replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => a + '***' + c);
  }
  const clean = str.replace(/[\s\-\(\)\+]/g, '');
  if (clean.length >= 7) {
    return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
  }
  return clean;
};

export default function SignInPage() {
  const { isBangla } = useLanguage();
  const { login, sendOtp, verifyOtp, forgotPassword, verifyForgotOtp, resetPassword, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const returnTo = searchParams.get('returnTo');
  const from = location.state?.from || returnTo || null;
  const roleParam = searchParams.get('role');
  const initialRole = ['patient', 'doctor', 'pharmacy', 'hospital', 'ambulance'].includes(roleParam) ? roleParam : 'patient';

  // Role selection state matching account type selector
  const [selectedRole, setSelectedRole] = useState(initialRole);

  // View state: 'signin' | 'patient_otp' | 'forgot_identifier' | 'forgot_otp' | 'forgot_reset' | 'forgot_success'
  const [viewMode, setViewMode] = useState('signin');

  // Unified Sign In Form State
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Passwordless OTP State (WhatsApp or Email across all roles)
  const [patientPhone, setPatientPhone] = useState('');
  const [otpChannel, setOtpChannel] = useState('whatsapp'); // 'whatsapp' | 'email'
  const [patientOtpCode, setPatientOtpCode] = useState('');
  const [patientOtpStep, setPatientOtpStep] = useState('phone'); // 'phone' | 'verify'
  const [patientOtpCountdown, setPatientOtpCountdown] = useState(0);

  // In-window Forgot Password Flow State
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetChannel, setResetChannel] = useState('auto'); // 'auto' | 'whatsapp' | 'email'
  const [maskedDestination, setMaskedDestination] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetOtpDigits, setResetOtpDigits] = useState(['', '', '', '', '', '']);
  const [resetCountdown, setResetCountdown] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const otpInputRefs = [useRef(null), useRef(null), useRef(null), useRef(null), useRef(null), useRef(null)];

  // Legal Modal
  const [legalModal, setLegalModal] = useState({ open: false, topic: 'terms' });

  // Countdown timers
  useEffect(() => {
    if (patientOtpCountdown > 0) {
      const t = setTimeout(() => setPatientOtpCountdown(c => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [patientOtpCountdown]);

  useEffect(() => {
    if (resetCountdown > 0) {
      const t = setTimeout(() => setResetCountdown(c => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [resetCountdown]);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(from || getDashboardForRole(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate, from]);

  if (isAuthenticated && user) {
    return null;
  }

  // ── Unified Sign In (Email or WhatsApp Phone + Password) ───────────────────
  const handlePasswordLogin = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');

    const cleanId = form.identifier.trim();
    if (!cleanId) {
      setError(isBangla ? 'ইমেইল অ্যাড্রেস বা হোয়াটসঅ্যাপ নম্বর লিখুন।' : 'Please enter your email address or WhatsApp number.');
      return;
    }
    if (!form.password) {
      setError(isBangla ? 'আপনার অ্যাকাউন্টের পাসওয়ার্ড লিখুন।' : 'Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const data = await login({
        identifier: cleanId,
        email: cleanId,
        phone: cleanId,
        password: form.password
      });
      navigate(from || getDashboardForRole(data.user.role), { replace: true });
    } catch (err) {
      const rawMsg = err.message || '';
      if (/ETIMEDOUT|27017|Mongo|socket/i.test(rawMsg)) {
        setError(isBangla ? 'সার্ভার সংযোগে সাময়িক বিলম্ব হচ্ছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।' : 'Connection is momentarily slow. Please try again in a few moments.');
      } else {
        setError(rawMsg || (isBangla ? 'লগইন ব্যর্থ হয়েছে। তথ্য যাচাই করুন।' : 'Login failed. Please check your credentials.'));
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Multi-Role WhatsApp or Email OTP Login Flow ────────────────────────────
  const handleSendPatientOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');
    const cleanInput = patientPhone.trim();
    if (!cleanInput) {
      setError(
        otpChannel === 'email'
          ? (isBangla ? 'আপনার নিবন্ধিত ইমেইল ঠিকানা লিখুন।' : 'Please enter your registered email address.')
          : (isBangla ? '১১ সংখ্যার মোবাইল নম্বর বা নিবন্ধিত ইমেইল লিখুন।' : 'Please enter your 11-digit mobile phone number or registered email.')
      );
      return;
    }
    const isEmailInput = cleanInput.includes('@');
    if (otpChannel === 'email' && !isEmailInput && !/^01[3-9]\d{8}$/.test(cleanInput.replace(/[\s\-()+]/g, ''))) {
      setError(isBangla ? 'সঠিক ইমেইল ঠিকানা লিখুন।' : 'Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await sendOtp({
        identifier: cleanInput,
        ...(isEmailInput ? { email: cleanInput.toLowerCase() } : { phone: cleanInput }),
        channel: otpChannel
      });
      if (res?.channel && (res.channel === 'whatsapp' || res.channel === 'email')) {
        setOtpChannel(res.channel);
      }
      setPatientOtpStep('verify');
      setPatientOtpCountdown(60);
    } catch (err) {
      setError(err.message || 'Failed to dispatch verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPatientOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');
    if (!patientOtpCode || patientOtpCode.length !== 6) {
      setError(isBangla ? '৬ সংখ্যার ওটিপি কোড লিখুন।' : 'Please enter the 6-digit verification code.');
      return;
    }
    const cleanInput = patientPhone.trim();
    const isEmailInput = cleanInput.includes('@');
    setLoading(true);
    try {
      const data = await verifyOtp({
        identifier: cleanInput,
        ...(isEmailInput ? { email: cleanInput.toLowerCase() } : { phone: cleanInput }),
        channel: otpChannel,
        otp: patientOtpCode.trim()
      });
      navigate(from || getDashboardForRole(data.user.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  // ── In-window Forgot Password Flow ─────────────────────────────────────────
  const handleRequestPasswordResetOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');
    const cleanTarget = resetIdentifier.trim();
    if (!cleanTarget) {
      setError(isBangla ? 'আপনার নিবন্ধিত ইমেইল বা হোয়াটসঅ্যাপ নম্বর লিখুন।' : 'Please enter your registered email address or WhatsApp number.');
      return;
    }

    setLoading(true);
    try {
      const res = await forgotPassword(cleanTarget, resetChannel === 'auto' ? undefined : resetChannel);
      setMaskedDestination(res?.identifier || maskContact(cleanTarget));
      setResetOtpDigits(['', '', '', '', '', '']);
      setResetCountdown(60);
      setViewMode('forgot_otp');
      setTimeout(() => otpInputRefs[0].current?.focus(), 150);
    } catch (err) {
      setError(err.message || 'Failed to request reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetDigitChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const newDigits = [...resetOtpDigits];
    newDigits[index] = digit;
    setResetOtpDigits(newDigits);
    if (digit && index < 5) {
      otpInputRefs[index + 1].current?.focus();
    }
  };

  const handleResetDigitKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !resetOtpDigits[index] && index > 0) {
      otpInputRefs[index - 1].current?.focus();
    }
  };

  const handleResetDigitPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const newDigits = Array(6).fill('');
    for (let i = 0; i < pasted.length; i++) newDigits[i] = pasted[i];
    setResetOtpDigits(newDigits);
    otpInputRefs[Math.min(pasted.length, 5)].current?.focus();
  };

  const handleVerifyPasswordResetOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');
    const fullOtp = resetOtpDigits.join('');
    if (fullOtp.length !== 6) {
      setError(isBangla ? '৬ সংখ্যার ওটিপি কোড সম্পূর্ণ লিখুন।' : 'Please enter all 6 digits of the verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifyForgotOtp(resetIdentifier.trim(), fullOtp);
      setResetToken(res.reset_token);
      setViewMode('forgot_reset');
    } catch (err) {
      setError(err.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompletePasswordReset = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');

    if (!newPassword || newPassword.length < 8) {
      setError(isBangla ? 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।' : 'New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(isBangla ? 'উভয় পাসওয়ার্ড একই হতে হবে।' : 'Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(resetToken, newPassword, confirmPassword);
      setViewMode('forgot_success');
    } catch (err) {
      setError(err.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      {/* Left Visual Panel */}
      <div className="auth-visual">
        <div className="auth-visual__grid" />
        <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 400 }}>
          <Link to="/" style={{ display: 'inline-block', marginBottom: 'var(--sp-10)', textDecoration: 'none' }}>
            <NiramoyLogo size="lg" variant="light" tagline="Digital Health Network" />
          </Link>

          <div className="auth-visual__title">
            {isBangla ? 'নিরাময়ে স্বাগতম' : 'Welcome to Niramoy'}
          </div>
          <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: '1rem', lineHeight: 1.65, marginBottom: 'var(--sp-8)' }}>
            {isBangla
              ? 'একটি সমন্বিত পোর্টালে আপনার নিবন্ধিত ইমেইল বা হোয়াটসঅ্যাপ নম্বর দিয়ে নিরাপদে লগইন করুন।'
              : 'Log in securely with your registered email address or WhatsApp phone number across all member roles.'}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
            {FEATURES.map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <f.icon style={{ width: 16, height: 16, color: 'rgba(255,255,255,0.95)' }} />
                </div>
                <span style={{ color: 'rgba(255,255,255,0.85)', fontSize: 'var(--text-sm)', fontWeight: 500 }}>{f.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom: Supported Roles card - pinned to bottom via space-between */}
        <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 400, padding: '14px 16px', borderRadius: 12, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', fontSize: '0.82rem', color: 'rgba(255,255,255,0.85)', lineHeight: 1.5 }}>
          🛡️ <strong>Supported Roles:</strong> Patient, Doctor, Pharmacy Owner, Hospital Authority & Ambulance Provider.
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="auth-form-side">
        <div className="auth-form-card">
          <Link to="/" className="auth-card-logo" style={{ textDecoration: 'none', marginBottom: 16, display: 'inline-block' }}>
            <NiramoyLogo size="md" />
          </Link>

          {/* ═══ VIEW 1: UNIFIED LOG IN FORM ═══ */}
          {viewMode === 'signin' && (
            <>
              <h1 className="auth-form-card__title" style={{ marginBottom: 6, fontSize: '1.65rem' }}>
                {isBangla ? 'নিরাময়ে লগইন' : 'Log in to Niramoy'}
              </h1>
              <p className="auth-form-card__subtitle" style={{ marginBottom: 16 }}>
                {isBangla ? 'কোনো অ্যাকাউন্ট নেই? ' : "Don't have an account? "}
                <Link to="/register" style={{ color: 'var(--color-primary)', fontWeight: 700 }}>
                  {isBangla ? 'সদস্য হন (Become a Member)' : 'Become a Member'}
                </Link>
              </p>

              {/* Account Type Selector matching uploaded design */}
              <div className="auth-role-section">
                <span className="auth-role-section__label">
                  {isBangla ? 'অ্যাকাউন্টের ধরন নির্বাচন করুন' : 'SELECT ACCOUNT TYPE'}
                </span>
                <div className="auth-role-grid">
                  {ROLE_SELECTOR_OPTIONS.map((r) => {
                    const isSelected = selectedRole === r.id;
                    const Icon = r.icon;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => { setSelectedRole(r.id); setError(''); }}
                        className={`auth-role-card ${isSelected ? 'auth-role-card--active' : ''}`}
                        aria-pressed={isSelected}
                      >
                        <Icon className="auth-role-card__icon" />
                        <span className="auth-role-card__label">
                          {isBangla ? r.labelBn : r.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {from && (
                <div className="auth-info" style={{ marginBottom: 16 }}>
                  {isBangla ? 'চালিয়ে যেতে অনুগ্রহ করে লগইন করুন।' : 'Please log in to continue.'}
                </div>
              )}

              {error && (
                <div className="auth-error" style={{ marginBottom: 16 }}>
                  <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                  {error}
                </div>
              )}

              <form onSubmit={handlePasswordLogin} className="auth-form" noValidate>
                {/* Identifier: Email or WhatsApp Number */}
                <div className="auth-field">
                  <label htmlFor="identifier">
                    {isBangla ? 'ইমেইল অ্যাড্রেস বা হোয়াটসঅ্যাপ নম্বর *' : 'Email Address or WhatsApp Number *'}
                  </label>
                  <div className="auth-input-wrap">
                    <Smartphone style={{ width: 16, height: 16, color: 'var(--color-text-muted)' }} />
                    <input
                      id="identifier"
                      type="text"
                      placeholder={isBangla ? 'আপনার ইমেইল বা হোয়াটসঅ্যাপ নম্বর লিখুন' : 'Enter your email or WhatsApp number'}
                      value={form.identifier}
                      onChange={e => { setForm({ ...form, identifier: e.target.value }); setError(''); }}
                      autoComplete="username"
                      required
                      disabled={loading}
                      autoFocus
                    />
                  </div>
                </div>

                {/* Password Field with Show/Hide Toggle */}
                <div className="auth-field">
                  <label htmlFor="password">
                    {isBangla ? 'পাসওয়ার্ড *' : 'Password *'}
                  </label>
                  <div className="auth-input-wrap">
                    <Lock style={{ width: 16, height: 16, color: 'var(--color-text-muted)' }} />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder={isBangla ? 'আপনার পাসওয়ার্ড লিখুন' : 'Enter your password'}
                      value={form.password}
                      onChange={e => { setForm({ ...form, password: e.target.value }); setError(''); }}
                      autoComplete="current-password"
                      required
                      disabled={loading}
                    />
                    <button
                      type="button"
                      className="auth-pw-toggle"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff style={{ width: 17, height: 17 }} /> : <Eye style={{ width: 17, height: 17 }} />}
                    </button>
                  </div>
                </div>

                {/* Forgot Password / Change Password Link (Subtle, below password field) */}
                <div style={{ textAlign: 'right', marginTop: -6, marginBottom: 14 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setResetIdentifier(form.identifier.trim());
                      setError('');
                      setViewMode('forgot_identifier');
                    }}
                    style={{
                      background: 'none', border: 'none', padding: 0,
                      fontSize: '0.8rem', color: 'var(--color-primary)',
                      fontWeight: 700, cursor: 'pointer', textDecoration: 'none'
                    }}
                  >
                    {isBangla ? 'পাসওয়ার্ড ভুলে গেছেন? / পরিবর্তন' : 'Forgot Password?'}
                  </button>
                </div>

                {/* Submit Log In Button */}
                <button
                  id="log-in-submit"
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8 }}
                  disabled={loading}
                >
                  {loading ? (
                    <><Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} /> {isBangla ? 'লগইন হচ্ছে...' : 'Logging in…'}</>
                  ) : (
                    <>
                      {isBangla
                        ? (selectedRole === 'patient' ? 'লগইন করুন' : `${ROLE_SELECTOR_OPTIONS.find(r => r.id === selectedRole)?.labelBn || ''} হিসেবে লগইন`)
                        : (selectedRole === 'patient' ? 'Log In' : `Log In as ${ROLE_SELECTOR_OPTIONS.find(r => r.id === selectedRole)?.label || ''}`)}
                      <ArrowRight style={{ width: 16, height: 16 }} />
                    </>
                  )}
                </button>
              </form>

              {/* All-roles OTP toggle: WhatsApp or Email OTP */}
              <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--color-border)', textAlign: 'center' }}>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setPatientOtpStep('phone');
                    setViewMode('patient_otp');
                  }}
                  style={{
                    background: 'none', border: 'none', color: '#128C7E',
                    fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: 6
                  }}
                >
                  <span>💬</span> {isBangla ? 'হোয়াটসঅ্যাপ বা ইমেইল ওটিপি দিয়ে লগইন করুন (সকল রোল)' : 'Log in with WhatsApp or Email OTP instead (All Roles)'}
                </button>
              </div>
            </>
          )}

          {/* ═══ VIEW 2: PASSWORDLESS MULTI-ROLE OTP (WHATSAPP / EMAIL) ═══ */}
          {viewMode === 'patient_otp' && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <button
                  type="button"
                  onClick={() => { setViewMode('signin'); setError(''); }}
                  style={{ background: 'none', border: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer', padding: 4 }}
                >
                  <ArrowLeft style={{ width: 18, height: 18 }} />
                </button>
                <h1 className="auth-form-card__title" style={{ margin: 0, fontSize: '1.45rem' }}>
                  {isBangla ? 'ওটিপি দিয়ে নিরাপদ লগইন' : 'WhatsApp & Email OTP Log-in'}
                </h1>
              </div>
              <p className="auth-form-card__subtitle" style={{ marginBottom: 14 }}>
                {isBangla
                  ? 'রোগী, ডাক্তার, ফার্মেসি, হাসপাতাল বা অ্যাডমিন — আপনার নিবন্ধিত হোয়াটসঅ্যাপ নম্বর বা ইমেইল দিয়ে প্রবেশ করুন।'
                  : 'Works for Patients, Doctors, Pharmacy Owners, Hospitals & Admins. Receive your code via WhatsApp or Email.'}
              </p>

              {/* Channel Selector */}
              {patientOtpStep === 'phone' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16, background: '#f1f5f9', padding: 4, borderRadius: 10 }}>
                  <button
                    type="button"
                    onClick={() => { setOtpChannel('whatsapp'); setError(''); }}
                    style={{
                      padding: '8px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem',
                      background: otpChannel === 'whatsapp' ? '#25D366' : 'transparent',
                      color: otpChannel === 'whatsapp' ? '#fff' : 'var(--color-text-muted)'
                    }}
                  >
                    💬 {isBangla ? 'হোয়াটসঅ্যাপ OTP' : 'WhatsApp OTP'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setOtpChannel('email'); setError(''); }}
                    style={{
                      padding: '8px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem',
                      background: otpChannel === 'email' ? '#0d7c6e' : 'transparent',
                      color: otpChannel === 'email' ? '#fff' : 'var(--color-text-muted)'
                    }}
                  >
                    📧 {isBangla ? 'ইমেইল OTP' : 'Email OTP'}
                  </button>
                </div>
              )}

              {error && (
                <div className="auth-error" style={{ marginBottom: 16 }}>
                  <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                  {error}
                </div>
              )}

              {patientOtpStep === 'phone' ? (
                <form onSubmit={handleSendPatientOtp} className="auth-form" noValidate>
                  <div className="auth-field">
                    <label htmlFor="patient-phone">
                      {otpChannel === 'email'
                        ? (isBangla ? 'নিবন্ধিত ইমেইল ঠিকানা' : 'Registered Email Address')
                        : (isBangla ? 'মোবাইল নম্বর বা নিবন্ধিত ইমেইল' : 'Mobile Phone Number (or Registered Email)')}
                    </label>
                    <div className="auth-input-wrap">
                      {otpChannel === 'email' ? <Mail style={{ width: 16, height: 16 }} /> : <Phone style={{ width: 16, height: 16 }} />}
                      <input
                        id="patient-phone"
                        type={otpChannel === 'email' ? 'email' : 'text'}
                        placeholder={otpChannel === 'email' ? 'e.g. doctor@niramoy.health' : 'e.g. 017XXXXXXXX or account email'}
                        value={patientPhone}
                        onChange={e => { setPatientPhone(e.target.value); setError(''); }}
                        autoComplete={otpChannel === 'email' ? 'email' : 'tel'}
                        required
                        disabled={loading}
                        autoFocus
                      />
                    </div>
                    <span style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ color: otpChannel === 'email' ? '#0d7c6e' : '#25D366' }}>{otpChannel === 'email' ? '📧' : '💬'}</span>
                      {otpChannel === 'email'
                        ? (isBangla ? 'আপনার ইমেইলে ৬ সংখ্যার ওটিপি কোড পাঠানো হবে।' : 'A 6-digit verification code will be sent to your email address.')
                        : (isBangla ? 'আপনার হোয়াটসঅ্যাপে ৬ সংখ্যার ওটিপি কোড পাঠানো হবে।' : 'A 6-digit OTP will be dispatched to your WhatsApp number.')}
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8, marginTop: 8 }}
                    disabled={loading}
                  >
                    {loading ? (
                      <><Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} /> {isBangla ? 'কোড পাঠানো হচ্ছে...' : 'Sending OTP…'}</>
                    ) : (
                      <>
                        {otpChannel === 'email'
                          ? (isBangla ? 'ইমেইলে ওটিপি পাঠান' : 'Send Email OTP')
                          : (isBangla ? 'হোয়াটসঅ্যাপে ওটিপি পাঠান' : 'Send WhatsApp OTP')}
                        <ArrowRight style={{ width: 16, height: 16 }} />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyPatientOtp} className="auth-form" noValidate>
                  <div style={{ background: '#f8fafc', border: '1px solid #e2eceb', borderRadius: '12px', padding: '12px 14px', marginBottom: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', color: '#475569' }}>
                        💬 {isBangla ? 'কোড পাঠানো হয়েছে: ' : 'Dispatched to: '}<strong>{patientPhone}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => { setPatientOtpStep('phone'); setPatientOtpCode(''); setError(''); }}
                        style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                      >
                        {isBangla ? 'পরিবর্তন' : 'Change'}
                      </button>
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="patient-otp">
                      {isBangla ? '৬ সংখ্যার যাচাইকরণ কোড লিখুন' : 'Enter 6-Digit Verification Code'}
                    </label>
                    <div className="auth-input-wrap">
                      <Lock style={{ width: 16, height: 16 }} />
                      <input
                        id="patient-otp"
                        type="text"
                        maxLength={6}
                        placeholder="••••••"
                        value={patientOtpCode}
                        onChange={e => setPatientOtpCode(e.target.value.replace(/\D/g, ''))}
                        autoFocus
                        required
                        disabled={loading}
                        style={{ fontSize: '1.4rem', letterSpacing: '6px', textAlign: 'center', fontWeight: 800, fontFamily: 'monospace' }}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8 }}
                    disabled={loading || patientOtpCode.length !== 6}
                  >
                    {loading ? (
                      <><Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} /> {isBangla ? 'যাচাই করা হচ্ছে...' : 'Verifying…'}</>
                    ) : (
                      <>
                        {isBangla ? 'যাচাই করে প্রবেশ করুন' : 'Verify & Log In'}
                        <CheckCircle2 style={{ width: 16, height: 16 }} />
                      </>
                    )}
                  </button>

                  <div style={{ marginTop: 14, textAlign: 'center' }}>
                    {patientOtpCountdown > 0 ? (
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                        {isBangla ? `পুনরায় পাঠানোর সময়: ` : `Resend code in `}<strong>{patientOtpCountdown}s</strong>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSendPatientOtp}
                        disabled={loading}
                        style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}
                      >
                        {isBangla ? 'পুনরায় কোড পাঠান' : 'Resend Verification Code'}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ═══ VIEW 3: IN-WINDOW FORGOT PASSWORD (STEP 1: IDENTIFIER) ═══ */}
          {viewMode === 'forgot_identifier' && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={() => { setViewMode('signin'); setError(''); }}
                  style={{ background: 'none', border: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer', padding: 4 }}
                >
                  <ArrowLeft style={{ width: 18, height: 18 }} />
                </button>
                <h1 className="auth-form-card__title" style={{ margin: 0, fontSize: '1.45rem' }}>
                  {isBangla ? 'পাসওয়ার্ড পুনরুদ্ধার' : 'Reset Your Password'}
                </h1>
              </div>
              <p className="auth-form-card__subtitle" style={{ marginBottom: 20 }}>
                {isBangla
                  ? 'আপনার অ্যাকাউন্টের নিবন্ধিত ইমেইল বা হোয়াটসঅ্যাপ নম্বর লিখুন।'
                  : 'Enter your registered email address or WhatsApp number to receive a secure recovery code.'}
              </p>

              {error && (
                <div className="auth-error" style={{ marginBottom: 16 }}>
                  <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                  {error}
                </div>
              )}

              <form onSubmit={handleRequestPasswordResetOtp} className="auth-form" noValidate>
                <div className="auth-field">
                  <label htmlFor="reset-id">
                    {isBangla ? 'ইমেইল অ্যাড্রেস বা হোয়াটসঅ্যাপ নম্বর *' : 'Email Address or WhatsApp Number *'}
                  </label>
                  <div className="auth-input-wrap">
                    <Mail style={{ width: 16, height: 16, color: 'var(--color-text-muted)' }} />
                    <input
                      id="reset-id"
                      type="text"
                      placeholder={isBangla ? 'e.g. user@gmail.com বা 017XXXXXXXX' : 'e.g. user@gmail.com or 017XXXXXXXX'}
                      value={resetIdentifier}
                      onChange={e => { setResetIdentifier(e.target.value); setError(''); }}
                      required
                      disabled={loading}
                      autoFocus
                    />
                  </div>
                  <span style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
                    {isBangla ? 'নিবন্ধিত ঠিকানায় ৬ সংখ্যার একটি ওটিপি কোড পাঠানো হবে।' : 'A 6-digit recovery code will be dispatched to your verified contact.'}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 6, marginBottom: 6 }}>
                  {[
                    { id: 'auto', label: isBangla ? 'অটো' : 'Auto' },
                    { id: 'whatsapp', label: '💬 WhatsApp' },
                    { id: 'email', label: '📧 Email' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setResetChannel(opt.id)}
                      style={{
                        flex: 1, padding: '7px 8px', borderRadius: 8, fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer',
                        border: resetChannel === opt.id ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
                        background: resetChannel === opt.id ? 'rgba(13,124,110,0.08)' : '#fff',
                        color: resetChannel === opt.id ? 'var(--color-primary)' : 'var(--color-text-muted)'
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8, marginTop: 8 }}
                  disabled={loading}
                >
                  {loading ? (
                    <><Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} /> Sending Code…</>
                  ) : (
                    <>
                      {isBangla ? 'কোড পাঠান' : 'Send Recovery Code'}
                      <ArrowRight style={{ width: 16, height: 16 }} />
                    </>
                  )}
                </button>

                <div style={{ textAlign: 'center', marginTop: 16 }}>
                  <button
                    type="button"
                    onClick={() => { setViewMode('signin'); setError(''); }}
                    style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', fontSize: '0.8rem', cursor: 'pointer', textDecoration: 'underline' }}
                  >
                    {isBangla ? '← লগইন উইন্ডোতে ফিরুন' : '← Return to Log In'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ═══ VIEW 4: IN-WINDOW FORGOT PASSWORD (STEP 2: OTP VERIFICATION) ═══ */}
          {viewMode === 'forgot_otp' && (
            <div>
              <div style={{ textAlign: 'center', marginBottom: 16 }}>
                <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(13,124,110,0.1)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px auto' }}>
                  <KeyRound style={{ width: 22, height: 22 }} />
                </div>
                <h1 className="auth-form-card__title" style={{ margin: '0 0 6px 0', fontSize: '1.35rem' }}>
                  {isBangla ? 'যাচাইকরণ কোড লিখুন' : 'Enter Verification Code'}
                </h1>
                <p style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                  {isBangla ? 'কোডটি পাঠানো হয়েছে: ' : 'We sent a 6-digit recovery code to: '}
                  <strong>{maskedDestination || resetIdentifier}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => { setViewMode('forgot_identifier'); setError(''); }}
                  style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', marginTop: 6 }}
                >
                  {isBangla ? 'ঠিকানা পরিবর্তন করুন' : 'Change contact details'}
                </button>
              </div>

              {error && (
                <div className="auth-error" style={{ marginBottom: 16 }}>
                  <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                  {error}
                </div>
              )}

              <form onSubmit={handleVerifyPasswordResetOtp} className="auth-form" noValidate>
                <div className="auth-field" style={{ marginBottom: 20 }}>
                  <label style={{ textAlign: 'center', display: 'block', marginBottom: 10, fontWeight: 700, fontSize: '0.85rem' }}>
                    {isBangla ? '৬ সংখ্যার কোড' : '6-Digit Security Code'}
                  </label>
                  <div
                    onPaste={handleResetDigitPaste}
                    style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '8px', maxWidth: '340px', margin: '0 auto' }}
                  >
                    {resetOtpDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={otpInputRefs[idx]}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={1}
                        value={digit}
                        onChange={e => handleResetDigitChange(idx, e.target.value)}
                        onKeyDown={e => handleResetDigitKeyDown(idx, e)}
                        disabled={loading}
                        aria-label={`Digit ${idx + 1}`}
                        style={{
                          width: '100%', height: '50px', fontSize: '1.45rem', fontWeight: '800',
                          textAlign: 'center', borderRadius: '10px',
                          border: digit ? '2px solid var(--color-primary)' : '1.5px solid var(--color-border)',
                          background: digit ? 'rgba(13,124,110,0.04)' : 'white',
                          color: 'var(--color-text-primary)', outline: 'none', boxSizing: 'border-box'
                        }}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8 }}
                  disabled={loading || resetOtpDigits.join('').length !== 6}
                >
                  {loading ? (
                    <><Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} /> Verifying…</>
                  ) : (
                    <>
                      {isBangla ? 'কোড যাচাই করুন' : 'Verify Code'}
                      <ShieldCheck style={{ width: 16, height: 16 }} />
                    </>
                  )}
                </button>

                <div style={{ marginTop: 14, textAlign: 'center' }}>
                  {resetCountdown > 0 ? (
                    <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                      {isBangla ? `পুনরায় পাঠানোর সময়: ` : `Resend in `}<strong>{resetCountdown}s</strong>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRequestPasswordResetOtp}
                      disabled={loading}
                      style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}
                    >
                      {isBangla ? 'পুনরায় কোড পাঠান' : 'Resend Code'}
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          {/* ═══ VIEW 5: IN-WINDOW FORGOT PASSWORD (STEP 3: NEW PASSWORD) ═══ */}
          {viewMode === 'forgot_reset' && (
            <div>
              <h1 className="auth-form-card__title" style={{ marginBottom: 6, fontSize: '1.45rem' }}>
                {isBangla ? 'নতুন পাসওয়ার্ড নির্ধারণ করুন' : 'Set New Password'}
              </h1>
              <p className="auth-form-card__subtitle" style={{ marginBottom: 20 }}>
                {isBangla ? 'আপনার অ্যাকাউন্টের জন্য কমপক্ষে ৮ অক্ষরের একটি শক্তিশালী পাসওয়ার্ড তৈরি করুন।' : 'Create a secure new password of at least 8 characters.'}
              </p>

              {error && (
                <div className="auth-error" style={{ marginBottom: 16 }}>
                  <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                  {error}
                </div>
              )}

              <form onSubmit={handleCompletePasswordReset} className="auth-form" noValidate>
                <div className="auth-field">
                  <label htmlFor="new-pw">
                    {isBangla ? 'নতুন পাসওয়ার্ড *' : 'New Password *'}
                  </label>
                  <div className="auth-input-wrap">
                    <Lock style={{ width: 16, height: 16, color: 'var(--color-text-muted)' }} />
                    <input
                      id="new-pw"
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder={isBangla ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'Enter new password (min 6 characters)'}
                      value={newPassword}
                      onChange={e => { setNewPassword(e.target.value); setError(''); }}
                      required
                      disabled={loading}
                      autoFocus
                    />
                    <button
                      type="button"
                      className="auth-pw-toggle"
                      onClick={() => setShowNewPassword(v => !v)}
                      aria-label="Toggle password visibility"
                      tabIndex={-1}
                    >
                      {showNewPassword ? <EyeOff style={{ width: 15, height: 15 }} /> : <Eye style={{ width: 15, height: 15 }} />}
                    </button>
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="confirm-pw">
                    {isBangla ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন *' : 'Confirm New Password *'}
                  </label>
                  <div className="auth-input-wrap">
                    <Lock style={{ width: 16, height: 16, color: 'var(--color-text-muted)' }} />
                    <input
                      id="confirm-pw"
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder={isBangla ? 'পুনরায় পাসওয়ার্ড লিখুন' : 'Confirm new password'}
                      value={confirmPassword}
                      onChange={e => { setConfirmPassword(e.target.value); setError(''); }}
                      required
                      disabled={loading}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8, marginTop: 8 }}
                  disabled={loading}
                >
                  {loading ? (
                    <><Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} /> Updating Password…</>
                  ) : (
                    <>
                      {isBangla ? 'পাসওয়ার্ড পরিবর্তন সম্পন্ন করুন' : 'Update Password'}
                      <CheckCircle2 style={{ width: 16, height: 16 }} />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* ═══ VIEW 6: IN-WINDOW FORGOT PASSWORD (STEP 4: SUCCESS) ═══ */}
          {viewMode === 'forgot_success' && (
            <div style={{ textAlign: 'center', padding: '12px 0' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px auto' }}>
                <CheckCircle2 style={{ width: 32, height: 32 }} />
              </div>
              <h1 className="auth-form-card__title" style={{ margin: '0 0 8px 0', fontSize: '1.45rem' }}>
                {isBangla ? 'পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে!' : 'Password Reset Successful!'}
              </h1>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: 24 }}>
                {isBangla
                  ? 'আপনার নতুন পাসওয়ার্ড সফলভাবে সংরক্ষিত হয়েছে। এখন আপনি নতুন পাসওয়ার্ড দিয়ে লগইন করতে পারেন।'
                  : 'Your account password has been updated securely. You can now log in with your new password.'}
              </p>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setForm({ identifier: resetIdentifier, password: '' });
                  setViewMode('signin');
                  setError('');
                }}
                style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8 }}
              >
                {isBangla ? 'এখন লগইন করুন' : 'Log In Now'}
                <ArrowRight style={{ width: 16, height: 16 }} />
              </button>
            </div>
          )}

          {/* Footer Terms & Privacy Policy */}
          <p className="auth-footer" style={{ marginTop: 24 }}>
            By continuing, you agree to Niramoy's{' '}
            <button
              type="button"
              onClick={() => setLegalModal({ open: true, topic: 'terms' })}
              style={{ background: 'none', border: 'none', padding: 0, color: 'var(--color-primary)', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
            >
              Terms of Service
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => setLegalModal({ open: true, topic: 'privacy' })}
              style={{ background: 'none', border: 'none', padding: 0, color: 'var(--color-primary)', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
            >
              Privacy Policy
            </button>.
          </p>
        </div>
      </div>

      {/* Interactive Contextual Terms Modal */}
      <LegalContextModal
        isOpen={legalModal.open}
        initialTopic={legalModal.topic}
        onClose={() => setLegalModal({ open: false, topic: 'terms' })}
      />
    </div>
  );
}
