import React from 'react';
import { useLanguage } from '../../i18n';

/**
 * Compact high-contrast slider/toggle [ EN | বাংলা ]
 * Designed for Niramoy's modern clean healthcare aesthetic:
 * - Crystal clear visibility on both light and translucent surfaces
 * - Crisp slate-700 text for unselected state (never invisible white-on-white)
 * - Deep teal slider pill for selected state with white text
 * - Zero page reload, instant language toggle
 * - Clean UTF-8 Bengali typography
 */
export default function LanguageToggle({ variant = 'nav', className = '' }) {
  const { language, setLanguage } = useLanguage();
  const isBn = language === 'bn';

  const toggleLanguage = () => {
    setLanguage(isBn ? 'en' : 'bn');
  };

  return (
    <div
      className={`niramoy-lang-toggle ${className}`}
      role="group"
      aria-label="Language selection"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        position: 'relative',
        height: 32,
        padding: '2px',
        borderRadius: '9999px',
        background: '#f1f5f9',
        border: '1.5px solid #cbd5e1',
        boxShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.06)',
        cursor: 'pointer',
        userSelect: 'none',
        flexShrink: 0
      }}
      onClick={toggleLanguage}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleLanguage();
        }
      }}
      tabIndex={0}
      title={isBn ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
    >
      {/* Sliding Pill Indicator */}
      <div
        style={{
          position: 'absolute',
          top: 2,
          bottom: 2,
          left: isBn ? 'calc(50% + 1px)' : 2,
          width: 'calc(50% - 3px)',
          borderRadius: '9999px',
          background: 'linear-gradient(135deg, #0d7c6e 0%, #0f766e 100%)',
          boxShadow: '0 2px 6px rgba(13, 124, 110, 0.35)',
          transition: 'left 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
          pointerEvents: 'none'
        }}
      />

      {/* EN option */}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setLanguage('en'); }}
        aria-pressed={!isBn}
        aria-label="Switch to English"
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: 42,
          width: '50%',
          height: '100%',
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          padding: '0 9px',
          fontSize: '0.76rem',
          fontWeight: !isBn ? 900 : 700,
          letterSpacing: '0.04em',
          color: !isBn ? '#ffffff' : '#334155',
          transition: 'color 0.2s ease',
          whiteSpace: 'nowrap',
          flexShrink: 0,
          lineHeight: 1
        }}
      >
        EN
      </button>

      {/* বাংলা option */}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setLanguage('bn'); }}
        aria-pressed={isBn}
        aria-label="Switch to বাংলা (Bangla)"
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: 54,
          width: '50%',
          height: '100%',
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          padding: '0 10px',
          fontSize: '0.78rem',
          fontWeight: isBn ? 900 : 700,
          fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif",
          color: isBn ? '#ffffff' : '#334155',
          transition: 'color 0.2s ease',
          whiteSpace: 'nowrap',
          flexShrink: 0,
          lineHeight: 1
        }}
      >
        বাংলা
      </button>
    </div>
  );
}
