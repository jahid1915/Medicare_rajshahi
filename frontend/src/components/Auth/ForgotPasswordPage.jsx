import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import NiramoyLogo from '../Common/NiramoyLogo';
import {
  Mail, Lock, Eye, EyeOff, AlertCircle, Loader2,
  CheckCircle2, ArrowRight, ShieldCheck, KeyRound, RotateCcw
} from 'lucide-react';

const maskEmail = (email) => {
  if (!email) return '';
  return email.replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => a + '***' + c);
};

export default function ForgotPasswordPage() {
  const { forgotPassword, verifyForgotOtp, resetPassword } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [deliveryChannel, setDeliveryChannel] = useState('auto'); // 'auto' | 'whatsapp' | 'email'
  const [maskedTarget, setMaskedTarget] = useState('');
  const [sentChannel, setSentChannel] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const otpRefs = [useRef(null), useRef(null), useRef(null), useRef(null), useRef(null), useRef(null)];

  useEffect(() => {
    if (otpCountdown > 0) {
      const t = setTimeout(() => setOtpCountdown(c => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [otpCountdown]);

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    const cleanInput = email.trim();
    const isEmailInput = cleanInput.includes('@');
    if (!cleanInput) {
      setError('Please enter your registered email address or WhatsApp mobile number.');
      return;
    }
    if (isEmailInput && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanInput)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await forgotPassword(
        isEmailInput ? cleanInput.toLowerCase() : cleanInput,
        deliveryChannel === 'auto' ? undefined : deliveryChannel
      );
      setMaskedTarget(res?.identifier || (isEmailInput ? maskEmail(cleanInput.toLowerCase()) : cleanInput));
      setSentChannel(res?.channel || (isEmailInput ? 'email' : 'whatsapp'));
      setStep('otp');
      setOtpDigits(['', '', '', '', '', '']);
      setOtpCountdown(60);
      setTimeout(() => otpRefs[0].current?.focus(), 150);
    } catch (err) {
      setError(err.message || 'Failed to send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = digit;
    setOtpDigits(newDigits);
    if (digit && index < 5) otpRefs[index + 1].current?.focus();
  };

  const handleDigitKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs[index - 1].current?.focus();
    }
  };

  const handleDigitPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const newDigits = Array(6).fill('');
    for (let i = 0; i < pasted.length; i++) newDigits[i] = pasted[i];
    setOtpDigits(newDigits);
    otpRefs[Math.min(pasted.length, 5)].current?.focus();
  };

  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    const fullOtp = otpDigits.join('');
    if (fullOtp.length !== 6) {
      setError('Please enter all 6 digits of the code.');
      return;
    }
    setLoading(true);
    try {
      const target = email.trim().includes('@') ? email.trim().toLowerCase() : email.trim();
      const data = await verifyForgotOtp(target, fullOtp);
      setResetToken(data.reset_token);
      setStep('new_password');
    } catch (err) {
      setError(err.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    if (e) e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(resetToken, newPassword, confirmPassword);
      setStep('done');
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const accentColor = '#7c3aed';
  const accentLight = 'rgba(124,58,237,0.08)';

  return (
    <div className="auth-layout" style={{ minHeight: '100vh', background: 'var(--color-surface)' }}>
      <div className="auth-visual" style={{ background: 'linear-gradient(145deg, #2d1766 0%, #7c3aed 100%)' }}>
        <div className="auth-visual__grid" />
        <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 420 }}>
          <Link to="/" style={{ display: 'inline-block', marginBottom: 'var(--sp-8)', textDecoration: 'none' }}>
            <NiramoyLogo size="lg" variant="light" tagline="Healthcare Network" />
          </Link>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 99, background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.25)', color: 'white', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 16 }}>
            <KeyRound style={{ width: 14, height: 14 }} /> Password Recovery
          </div>
          <div className="auth-visual__title" style={{ fontSize: '1.9rem', lineHeight: 1.25, marginBottom: 12 }}>
            Secure Account Recovery
          </div>
          <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 'var(--text-base)', lineHeight: 1.6, marginBottom: 'var(--sp-8)' }}>
            Forgot your password? Enter your registered email and we will send a one-time code to reset it securely.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[
              { icon: '📧', text: 'Enter your registered email address' },
              { icon: '🔑', text: 'Receive a 6-digit OTP in your inbox' },
              { icon: '🔐', text: 'Set your new secure password instantly' },
            ].map((s, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 18 }}>{s.icon}</div>
                <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: 'var(--text-sm)', lineHeight: 1.5 }}>{s.text}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 40, paddingTop: 24, borderTop: '1px solid rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.75)', fontSize: '12px' }}>
            Secured with SHA-256 hashed OTPs and JWT-based reset tokens.
          </div>
        </div>
      </div>

      <div className="auth-form-side" style={{ padding: 'var(--sp-8) var(--sp-4)' }}>
        <div className="auth-form-card" style={{ maxWidth: 480, padding: '36px 32px' }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 28 }}>
            {['email', 'otp', 'new_password'].map((s) => {
              const steps = ['email', 'otp', 'new_password', 'done'];
              const isActive = steps.indexOf(s) <= steps.indexOf(step);
              return (
                <div key={s} style={{ flex: 1, height: 4, borderRadius: 99, background: isActive ? accentColor : 'var(--color-border)', transition: 'background 0.3s ease' }} />
              );
            })}
          </div>

          {error && (
            <div className="auth-error" style={{ marginBottom: 20 }}>
              <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
              {error}
            </div>
          )}

          {step === 'email' && (
            <form onSubmit={handleSendOtp} className="auth-form" noValidate>
              <h1 className="auth-form-card__title" style={{ fontSize: '1.55rem', marginBottom: 4 }}>Forgot Password</h1>
              <p className="auth-form-card__subtitle" style={{ marginBottom: 24 }}>
                Remember it? <Link to="/signin" style={{ color: accentColor, fontWeight: 700 }}>Log In</Link>
              </p>
              <div className="auth-field">
                <label htmlFor="fp-email">Registered Email or WhatsApp Number *</label>
                <div className="auth-input-wrap">
                  <Mail style={{ width: 16, height: 16 }} />
                  <input id="fp-email" type="text" placeholder="e.g. your@email.com or 017XXXXXXXX" value={email} onChange={e => { setEmail(e.target.value); setError(''); }} autoComplete="username" required disabled={loading} autoFocus />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                {[
                  { id: 'auto', label: 'Auto Detect' },
                  { id: 'whatsapp', label: '💬 WhatsApp' },
                  { id: 'email', label: '📧 Email' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDeliveryChannel(opt.id)}
                    style={{
                      flex: 1, padding: '8px 10px', borderRadius: 8, cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700,
                      border: deliveryChannel === opt.id ? `1.5px solid ${accentColor}` : '1px solid var(--color-border)',
                      background: deliveryChannel === opt.id ? accentLight : 'white',
                      color: deliveryChannel === opt.id ? accentColor : 'var(--color-text-muted)'
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginBottom: 20, lineHeight: 1.5 }}>
                A 6-digit verification code will be sent via WhatsApp or Email across all Niramoy roles. Valid for 10 minutes.
              </p>
              <button id="btn-fp-send" type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8, background: `linear-gradient(135deg, ${accentColor}, #4c1d95)` }}>
                {loading ? <><Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} /> Sending Code…</> : <><ArrowRight style={{ width: 16, height: 16 }} /> Send Reset Code</>}
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="auth-form" noValidate>
              <h1 className="auth-form-card__title" style={{ fontSize: '1.55rem', marginBottom: 4 }}>Enter Reset Code</h1>
              <p className="auth-form-card__subtitle" style={{ marginBottom: 20 }}>
                We sent a 6-digit code via <strong>{sentChannel === 'whatsapp' ? 'WhatsApp' : 'Email'}</strong> to <strong>{maskedTarget || maskEmail(email)}</strong>
              </p>
              <div className="auth-field" style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 12, textAlign: 'center' }}>Verification Code</label>
                <div onPaste={handleDigitPaste} style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '8px', maxWidth: '340px', margin: '0 auto' }}>
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={otpRefs[idx]}
                      type="text" inputMode="numeric" pattern="[0-9]*" maxLength={1}
                      value={digit}
                      onChange={e => { setError(''); handleDigitChange(idx, e.target.value); }}
                      onKeyDown={e => handleDigitKeyDown(idx, e)}
                      disabled={loading}
                      aria-label={`Digit ${idx + 1}`}
                      style={{ width: '100%', height: '52px', fontSize: '1.5rem', fontWeight: 800, textAlign: 'center', borderRadius: '10px', border: digit ? `2px solid ${accentColor}` : '1.5px solid var(--color-border)', background: digit ? accentLight : 'white', color: 'var(--color-text-primary)', outline: 'none', transition: 'all var(--trans-fast)', boxSizing: 'border-box' }}
                    />
                  ))}
                </div>
              </div>

              <button id="btn-fp-verify" type="submit" className="btn btn-primary" disabled={loading || otpDigits.join('').length !== 6} style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8, background: `linear-gradient(135deg, ${accentColor}, #4c1d95)` }}>
                {loading ? <><Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} /> Verifying…</> : <><ShieldCheck style={{ width: 16, height: 16 }} /> Verify Code</>}
              </button>
              <div style={{ marginTop: 16, textAlign: 'center' }}>
                {otpCountdown > 0 ? (
                  <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Resend in <strong>{otpCountdown}s</strong></span>
                ) : (
                  <button type="button" onClick={handleSendOtp} disabled={loading} style={{ background: 'none', border: 'none', color: accentColor, fontSize: '0.82rem', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}>
                    Resend Code
                  </button>
                )}
              </div>
              <div style={{ marginTop: 12, textAlign: 'center' }}>
                <button type="button" onClick={() => { setStep('email'); setOtpDigits(['', '', '', '', '', '']); setError(''); }} style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', fontSize: '0.78rem', cursor: 'pointer', textDecoration: 'underline' }}>
                  Change email address
                </button>
              </div>
            </form>
          )}

          {step === 'new_password' && (
            <form onSubmit={handleResetPassword} className="auth-form" noValidate>
              <h1 className="auth-form-card__title" style={{ fontSize: '1.55rem', marginBottom: 4 }}>Set New Password</h1>
              <p className="auth-form-card__subtitle" style={{ marginBottom: 24 }}>Choose a strong password for your account</p>
              <div className="auth-field">
                <label htmlFor="fp-newpass">New Password *</label>
                <div className="auth-input-wrap">
                  <Lock style={{ width: 16, height: 16 }} />
                  <input id="fp-newpass" type={showPass ? 'text' : 'password'} placeholder="Min 6 characters" value={newPassword} onChange={e => { setNewPassword(e.target.value); setError(''); }} autoComplete="new-password" required disabled={loading} autoFocus />
                  <button type="button" className="auth-pw-toggle" onClick={() => setShowPass(!showPass)} aria-label={showPass ? 'Hide password' : 'Show password'}>
                    {showPass ? <EyeOff style={{ width: 16, height: 16 }} /> : <Eye style={{ width: 16, height: 16 }} />}
                  </button>
                </div>
              </div>
              <div className="auth-field">
                <label htmlFor="fp-confirmpass">Confirm New Password *</label>
                <div className="auth-input-wrap">
                  <Lock style={{ width: 16, height: 16 }} />
                  <input id="fp-confirmpass" type={showPass ? 'text' : 'password'} placeholder="Repeat password" value={confirmPassword} onChange={e => { setConfirmPassword(e.target.value); setError(''); }} autoComplete="new-password" required disabled={loading} />
                </div>
              </div>
              <button id="btn-fp-reset" type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: 'var(--text-base)', gap: 8, background: `linear-gradient(135deg, ${accentColor}, #4c1d95)`, marginTop: 8 }}>
                {loading ? <><Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} /> Resetting…</> : <><KeyRound style={{ width: 16, height: 16 }} /> Reset Password</>}
              </button>
            </form>
          )}

          {step === 'done' && (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(22,163,74,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px auto' }}>
                <CheckCircle2 style={{ width: 36, height: 36, color: '#16a34a' }} />
              </div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: '0 0 8px 0', color: 'var(--color-text-primary)' }}>Password Reset Successful!</h2>
              <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', marginBottom: 28, lineHeight: 1.6 }}>
                Your password has been updated. You can now sign in to Niramoy with your new password.
              </p>
              <Link to="/signin" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 32px', fontSize: 'var(--text-base)', background: `linear-gradient(135deg, ${accentColor}, #4c1d95)`, textDecoration: 'none', borderRadius: 'var(--radius-lg)' }}>
                Sign In Now <ArrowRight style={{ width: 16, height: 16 }} />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
