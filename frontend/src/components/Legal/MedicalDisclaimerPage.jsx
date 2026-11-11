import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, Stethoscope, ShieldCheck, HeartPulse,
  ChevronDown, HelpCircle, PhoneCall, Building2, Pill, Sparkles
} from 'lucide-react';
import { useLanguage } from '../../i18n';

const DISCLAIMER_SECTION_KEYS = [
  {
    id: 'platform-nature',
    num: 1,
    icon: Building2,
    key: 'platformNature'
  },
  {
    id: 'educational-content',
    num: 2,
    icon: HelpCircle,
    key: 'educationalContent'
  },
  {
    id: 'ai-tools',
    num: 3,
    icon: Sparkles,
    key: 'aiTools'
  },
  {
    id: 'physician-credentials',
    num: 4,
    icon: Stethoscope,
    key: 'physicianCredentials'
  },
  {
    id: 'hospital-beds',
    num: 5,
    icon: Building2,
    key: 'hospitalResources'
  },
  {
    id: 'medicines',
    num: 6,
    icon: Pill,
    key: 'pharmacyOrders'
  },
  {
    id: 'emergency-protocols',
    num: 7,
    icon: HeartPulse,
    key: 'emergencyProtocols'
  },
  {
    id: 'liability-limitation',
    num: 8,
    icon: ShieldCheck,
    key: 'liabilityLimitation'
  }
];

export default function MedicalDisclaimerPage() {
  const [expandedId, setExpandedId] = useState('platform-nature');
  const { t, isBangla, formatNumber } = useLanguage();

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '40px 20px 80px 20px', color: 'var(--color-text, #142422)' }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', color: 'var(--color-text-muted, #47615f)' }}>
        <Link to="/" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <ArrowLeft size={14} /> {t('common.home', 'Home')}
        </Link>
        <span>/</span>
        <span>{t('legal.disclaimerTitle', 'Medical Disclaimer')}</span>
      </div>

      {/* Header */}
      <div style={{ borderBottom: '1px solid var(--color-border, #e2eceb)', paddingBottom: '24px', marginBottom: '28px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', borderRadius: '99px', background: 'var(--color-primary-50, #f0faf9)', color: 'var(--color-primary, #0d7c6e)', fontSize: '0.78rem', fontWeight: 700, marginBottom: '12px' }}>
          <ShieldCheck size={14} /> {t('legal.clinicalGovernance', 'Clinical Governance & Patient Safety')}
        </div>
        <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.4rem)', fontWeight: 900, margin: '0 0 10px 0', letterSpacing: '-0.02em', color: 'var(--color-text, #142422)' }}>
          {t('legal.disclaimerTitle', 'Medical Disclaimer')}
        </h1>
        <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-text-secondary, #2f4847)' }}>
          {t('legal.disclaimerSubtitle', 'Click any disclaimer clause below to view contextual safety guidelines, clinical boundaries, and emergency protocols.')}
        </p>
      </div>

      {/* Emergency Red Banner */}
      <div style={{
        background: '#fef2f2', border: '1.5px solid #fecaca', borderRadius: '14px',
        padding: '20px 24px', marginBottom: '28px', display: 'flex', gap: '16px', alignItems: 'flex-start'
      }}>
        <AlertTriangle size={26} style={{ color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
        <div>
          <h2 style={{ margin: '0 0 6px 0', fontSize: '1.05rem', fontWeight: 900, color: '#991b1b' }}>
            {t('legal.emergencyNoticeTitle', 'EMERGENCY MEDICAL NOTICE — CALL 999 IMMEDIATELY')}
          </h2>
          <p style={{ margin: 0, fontSize: '0.88rem', color: '#b91c1c', lineHeight: 1.6 }}>
            {t('legal.emergencyNoticeText')}
          </p>
        </div>
      </div>

      {/* Quick Jump Buttons */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: '8px' }}>
          {t('legal.quickJumpLabel', 'QUICK JUMP BY SAFETY CONTEXT:')}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {DISCLAIMER_SECTION_KEYS.map(s => {
            const isSelected = expandedId === s.id;
            const title = t(`legal.sections.${s.key}.title`);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setExpandedId(s.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '99px',
                  border: isSelected ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
                  background: isSelected ? 'var(--color-primary-50)' : '#ffffff',
                  color: isSelected ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  transition: 'all 0.15s ease'
                }}
              >
                <s.icon size={12} />
                {title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Clauses List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {DISCLAIMER_SECTION_KEYS.map(s => {
          const isOpen = expandedId === s.id;
          const title = t(`legal.sections.${s.key}.title`);
          const badge = t(`legal.sections.${s.key}.badge`);
          const summary = t(`legal.sections.${s.key}.summary`);
          const fullText = t(`legal.sections.${s.key}.fullText`);
          const contextMeaning = t(`legal.sections.${s.key}.contextMeaning`);
          const actions = t(`legal.sections.${s.key}.actions`);
          const actionsList = Array.isArray(actions) ? actions : [];

          return (
            <div
              key={s.id}
              style={{
                borderRadius: '16px',
                border: isOpen ? '2px solid var(--color-primary, #0d7c6e)' : '1.5px solid var(--color-border, #e2eceb)',
                background: '#ffffff',
                boxShadow: isOpen ? '0 10px 30px rgba(13, 124, 110, 0.08)' : '0 2px 8px rgba(0,0,0,0.02)',
                transition: 'all 0.2s ease',
                overflow: 'hidden'
              }}
            >
              {/* Header Button */}
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? '' : s.id)}
                style={{
                  width: '100%',
                  padding: '18px 22px',
                  background: isOpen ? 'linear-gradient(135deg, rgba(13,124,110,0.04), #ffffff)' : 'none',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  gap: '12px'
                }}
                aria-expanded={isOpen}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                  <div style={{
                    width: 36,
                    height: 36,
                    borderRadius: '10px',
                    background: isOpen ? 'var(--color-primary, #0d7c6e)' : 'var(--color-primary-50, #f0faf9)',
                    color: isOpen ? '#ffffff' : 'var(--color-primary, #0d7c6e)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    fontWeight: 900,
                    fontSize: '0.9rem'
                  }}>
                    {formatNumber(s.num)}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h2 style={{
                        margin: 0,
                        fontSize: '1.05rem',
                        fontWeight: 800,
                        color: 'var(--color-text, #142422)'
                      }}>
                        {title}
                      </h2>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '99px',
                        background: 'var(--color-primary-50, #f0faf9)',
                        color: 'var(--color-primary, #0d7c6e)'
                      }}>
                        {badge}
                      </span>
                    </div>
                    <p style={{
                      margin: '4px 0 0 0',
                      fontSize: '0.8rem',
                      color: 'var(--color-text-secondary, #2f4847)',
                      lineHeight: 1.4
                    }}>
                      {summary}
                    </p>
                  </div>
                </div>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: 'var(--color-primary, #0d7c6e)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  flexShrink: 0
                }}>
                  <span style={{ display: window.innerWidth <= 480 ? 'none' : 'inline' }}>
                    {isOpen ? t('common.hideDetails', 'Hide Details') : t('common.viewDetails', 'View Safety Context')}
                  </span>
                  <ChevronDown
                    size={18}
                    style={{
                      transform: isOpen ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease'
                    }}
                  />
                </div>
              </button>

              {/* Context Details */}
              {isOpen && (
                <div style={{
                  padding: '0 22px 22px 22px',
                  borderTop: '1px solid #f1f5f9',
                  background: '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                  animation: 'fadeIn 0.2s ease-out'
                }}>
                  {/* Context Note */}
                  <div style={{
                    marginTop: '16px',
                    padding: '14px 16px',
                    borderRadius: '12px',
                    background: 'var(--color-primary-50, #f0faf9)',
                    border: '1px solid rgba(13,124,110,0.15)'
                  }}>
                    <div style={{
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      color: 'var(--color-primary, #0d7c6e)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      marginBottom: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}>
                      <HelpCircle size={14} /> {t('legal.meaningAndContext', 'What This Means for You')}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.88rem', color: '#134e4a', lineHeight: 1.6 }}>
                      {contextMeaning}
                    </p>
                  </div>

                  {/* Policy Clause */}
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--color-text-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>
                      {isBangla ? 'ক্লিনিক্যাল নির্দেশিকার মূল বিবরণ:' : 'Clinical Notice Text:'}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-secondary)', lineHeight: 1.7 }}>
                      {fullText}
                    </p>
                  </div>

                  {/* Safety Guidance */}
                  {actionsList.length > 0 && (
                    <div style={{
                      background: '#f8fafc',
                      padding: '12px 16px',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0'
                    }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '8px' }}>
                        {t('legal.safetyProtocols', 'Active Safety Guardrails & Protocols')}:
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.82rem', color: '#475569', lineHeight: 1.6 }}>
                        {actionsList.map((act, i) => (
                          <li key={i}>{act}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Navigation */}
      <div style={{ marginTop: '48px', paddingTop: '24px', borderTop: '1px solid var(--color-border, #e2eceb)', display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '0.85rem' }}>
        <Link to="/terms" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600 }}>{t('nav.terms', 'Terms of Service')}</Link>
        <Link to="/privacy" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600 }}>{t('nav.privacy', 'Privacy Policy')}</Link>
        <Link to="/cookie-policy" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600 }}>{t('footer.cookies', 'Cookie Policy')}</Link>
        <Link to="/contact" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600 }}>{t('common.contactSupport', 'Contact Support')}</Link>
      </div>
    </div>
  );
}
