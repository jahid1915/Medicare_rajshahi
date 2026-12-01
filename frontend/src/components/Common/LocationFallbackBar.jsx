import React from 'react';
import { AlertCircle, MapPin, Navigation, RefreshCw, X } from 'lucide-react';
import { RAJSHAHI_AREA_PRESETS } from '../../utils/geolocation';

/**
 * Shared geolocation notice + instant Rajshahi landmark selector so users can
 * still sort by nearest facility and get accurate Google Maps origin routing
 * whenever browser GPS is blocked, timed out, or unavailable on desktop.
 */
export default function LocationFallbackBar({
  errorMessage,
  isBangla = false,
  locating = false,
  onRetryGps,
  onSelectPreset,
  onDismiss,
  activePresetId = null,
  tone = 'error'
}) {
  if (!errorMessage) return null;

  const isWarn = tone === 'warning';
  const borderColor = isWarn ? 'rgba(245, 158, 11, 0.35)' : 'rgba(239, 68, 68, 0.28)';
  const bgColor = isWarn ? 'rgba(255, 251, 235, 0.96)' : 'rgba(254, 242, 242, 0.94)';
  const textColor = isWarn ? '#92400e' : '#b91c1c';

  return (
    <div
      role="alert"
      style={{
        marginTop: '14px',
        padding: '12px 16px',
        borderRadius: '14px',
        border: `1px solid ${borderColor}`,
        background: bgColor,
        color: textColor,
        fontSize: '0.84rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', lineHeight: 1.45 }}>
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{errorMessage}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          {onRetryGps && (
            <button
              type="button"
              onClick={onRetryGps}
              disabled={locating}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '8px',
                border: '1px solid rgba(15, 118, 110, 0.3)',
                background: '#ffffff',
                color: '#0f766e',
                fontWeight: 700,
                fontSize: '0.76rem',
                cursor: locating ? 'wait' : 'pointer'
              }}
            >
              <RefreshCw size={12} />
              <span>{locating ? (isBangla ? 'খোঁজা হচ্ছে...' : 'Locating...') : (isBangla ? 'আবার চেষ্টা করুন' : 'Retry GPS')}</span>
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={isBangla ? 'বন্ধ করুন' : 'Dismiss'}
              style={{
                background: 'none',
                border: 'none',
                color: textColor,
                cursor: 'pointer',
                padding: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.75
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {onSelectPreset && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', paddingTop: '2px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.76rem',
              fontWeight: 700,
              color: '#334155',
              marginRight: '4px'
            }}
          >
            <Navigation size={12} color="#0f766e" />
            {isBangla ? 'অথবা দ্রুত এলাকা বেছে নিন:' : 'Quick pick your Rajshahi area:'}
          </span>
          {RAJSHAHI_AREA_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  border: active ? '1px solid #0f766e' : '1px solid rgba(15, 23, 42, 0.14)',
                  background: active ? '#0f766e' : '#ffffff',
                  color: active ? '#ffffff' : '#0f172a',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <MapPin size={11} />
                <span>{isBangla ? preset.labelBn : preset.labelEn}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
