import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield, FileText, CheckCircle2, AlertTriangle, ArrowLeft,
  ChevronDown, HelpCircle, Lock, Calendar, CreditCard, Sparkles, Building2
} from 'lucide-react';
import { useLanguage } from '../../i18n';
import { TERMS_SECTIONS_DATA } from '../../data/legalContent';

export default function TermsPage() {
  const [expandedId, setExpandedId] = useState('acceptance');
  const [searchQuery, setSearchQuery] = useState('');
  const { t, isBangla, formatNumber } = useLanguage();

  const sections = isBangla ? TERMS_SECTIONS_DATA.bn : TERMS_SECTIONS_DATA.en;

  const filteredSections = sections.filter(s =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.fullText.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '40px 20px 80px 20px', color: 'var(--color-text, #142422)' }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', color: 'var(--color-text-muted, #47615f)' }}>
        <Link to="/" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <ArrowLeft size={14} /> {t('common.home', 'Home')}
        </Link>
        <span>/</span>
        <span>{t('legal.termsTitle', 'Terms of Service')}</span>
      </div>

      {/* Header */}
      <div style={{ borderBottom: '1px solid var(--color-border, #e2eceb)', paddingBottom: '24px', marginBottom: '28px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', borderRadius: '99px', background: 'var(--color-primary-50, #f0faf9)', color: 'var(--color-primary, #0d7c6e)', fontSize: '0.78rem', fontWeight: 700, marginBottom: '12px' }}>
          <Shield size={14} /> {isBangla ? 'আইনি ও কমপ্লায়েন্স নীতিমালা' : 'Interactive Legal & Compliance'}
        </div>
        <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.4rem)', fontWeight: 900, margin: '0 0 10px 0', letterSpacing: '-0.02em', color: 'var(--color-text, #142422)' }}>
          {t('legal.termsTitle', 'Terms of Service')}
        </h1>
        <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-text-secondary, #2f4847)' }}>
          {t('legal.termsSubtitle', 'Terms, obligations, and clinical boundaries governing use of the Niramoy Healthcare platform.')}
        </p>
      </div>

      {/* Critical Medical Notice */}
      <div style={{
        background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '12px',
        padding: '16px 20px', marginBottom: '28px', display: 'flex', gap: '14px', alignItems: 'flex-start'
      }}>
        <AlertTriangle size={22} style={{ color: '#d97706', flexShrink: 0, marginTop: '2px' }} />
        <div style={{ fontSize: '0.88rem', color: '#92400e', lineHeight: 1.6 }}>
          <strong>{isBangla ? 'জরুরি স্বাস্থ্য সতর্কবার্তা:' : 'Critical Healthcare Notice:'}</strong>{' '}
          {isBangla
            ? 'Niramoy একটি ডিজিটাল স্বাস্থ্য সমন্বয় প্ল্যাটফর্ম। Niramoy নিজে কোনো সরাসরি চিকিৎসা প্রদান করে না। যেকোনো জীবন-হুমকিস্বরূপ জরুরি মুহূর্তে অবিলম্বে ৯৯৯ নম্বরে কল করুন বা নিকটস্থ হাসপাতাল জরুরি বিভাগে যান।'
            : 'Niramoy is a digital healthcare coordination platform. Niramoy does not practice medicine or directly provide clinical diagnosis. In any life-threatening emergency, call 999 immediately or visit the nearest hospital emergency room.'
          }
        </div>
      </div>

      {/* Quick Context Filter Pills */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: '8px' }}>
          {isBangla ? 'বিষয়ভিত্তিক দ্রুত বাছাই:' : 'Quick Jump by Topic:'}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {sections.map(s => {
            const isSelected = expandedId === s.id;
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
                {s.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Sections List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {filteredSections.map(s => {
          const isOpen = expandedId === s.id;
          return (
            <div
              key={s.id}
              id={`term-${s.id}`}
              style={{
                borderRadius: '16px',
                border: isOpen ? '2px solid var(--color-primary, #0d7c6e)' : '1.5px solid var(--color-border, #e2eceb)',
                background: '#ffffff',
                boxShadow: isOpen ? '0 10px 30px rgba(13, 124, 110, 0.08)' : '0 2px 8px rgba(0,0,0,0.02)',
                transition: 'all 0.2s ease',
                overflow: 'hidden'
              }}
            >
              {/* Clickable Header Button */}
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
                        {s.title}
                      </h2>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '99px',
                        background: 'var(--color-primary-50, #f0faf9)',
                        color: 'var(--color-primary, #0d7c6e)'
                      }}>
                        {s.badge}
                      </span>
                    </div>
                    <p style={{
                      margin: '4px 0 0 0',
                      fontSize: '0.8rem',
                      color: 'var(--color-text-secondary, #2f4847)',
                      lineHeight: 1.4
                    }}>
                      {s.summary}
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
                    {isOpen ? t('common.hideDetails', 'Hide Details') : t('common.viewDetails', 'View Context')}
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

              {/* Expandable Contextual Details */}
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
                  {/* Context Explanation */}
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
                      <HelpCircle size={14} /> {isBangla ? 'ব্যবহারকারীর জন্য এর ব্যবহারিক অর্থ' : 'What this means for you'}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.88rem', color: '#134e4a', lineHeight: 1.6 }}>
                      {s.contextMeaning}
                    </p>
                  </div>

                  {/* Official Legal Clause */}
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--color-text-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>
                      {isBangla ? 'অফিসিয়াল নীতিমালা ধারা:' : 'Official Policy Clause:'}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-secondary)', lineHeight: 1.7 }}>
                      {s.fullText}
                    </p>
                  </div>

                  {/* Patient Protections */}
                  <div style={{
                    background: '#f8fafc',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0'
                  }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '8px' }}>
                      {isBangla ? 'রোগীর সুরক্ষা ও অধিকারসমূহ:' : 'Key Patient Rights & Protections:'}
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.82rem', color: '#475569', lineHeight: 1.6 }}>
                      {s.protections.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Support & Contact Footer */}
      <div style={{
        marginTop: '48px',
        padding: '24px',
        borderRadius: '16px',
        background: '#f8fafc',
        border: '1.5px solid var(--color-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div>
          <h3 style={{ margin: '0 0 4px 0', fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-text)' }}>
            {isBangla ? 'এই শর্তাবলী সম্পর্কে কোনো প্রশ্ন আছে?' : 'Have a question about these terms?'}
          </h3>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            {isBangla
              ? 'আমাদের রাজশাহী সাপোর্ট টিম ব্যবহারকারীদের যেকোনো প্রশ্নের উত্তর দিতে সর্বদা প্রস্তুত।'
              : 'Our compliance desk in Laxmipur, Rajshahi is available for user questions.'}
          </p>
        </div>
        <Link to="/contact" className="btn btn-primary" style={{ textDecoration: 'none' }}>
          {isBangla ? 'সহায়তা কেন্দ্রে যোগাযোগ করুন' : 'Contact Legal Desk'}
        </Link>
      </div>
    </div>
  );
}
