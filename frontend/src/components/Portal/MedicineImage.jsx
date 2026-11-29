import React, { useState, useEffect } from 'react';
import { Pill, Syringe, Droplets, Package, Wind } from 'lucide-react';
import { useCopy } from './PortalUI';
import { BASE_URL } from '../../services/api';

const resolveBackendAssetUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (/^https?:\/\//i.test(url)) return url;
  const isLocalDevHost = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
  if (!isLocalDevHost && url.startsWith('/api/') && /^https?:\/\//i.test(BASE_URL)) {
    const backendOrigin = BASE_URL.replace(/\/api\/?$/, '');
    return `${backendOrigin}${url}`;
  }
  return url;
};

export default function MedicineImage({ medicine = {}, className = '', priority = false, size = 'auto' }) {
  const c = useCopy();
  const [attemptIndex, setAttemptIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const p = medicine.product_info || {};
  const name = p.name || medicine.brand_name || 'Medicine';
  const form = p.form || medicine.dosage_form || '';
  const strength = p.strength || medicine.strength;

  const images = p.images || medicine.images || {};
  // Prefer detailUrl (600x600) for crystal clarity on retina/high-DPI screens
  const primarySrc = images.detailUrl || images.thumbnailUrl || images.primary?.url || p.image || medicine.image_url;
  const thumbSrc = images.thumbnailUrl || primarySrc;

  const resolvedPrimary = resolveBackendAssetUrl(primarySrc);
  const resolvedThumb = resolveBackendAssetUrl(thumbSrc);
  const relativeDetail = typeof primarySrc === 'string' && primarySrc.startsWith('/api/') ? primarySrc : '';
  const relativeThumb = typeof thumbSrc === 'string' && thumbSrc.startsWith('/api/') ? thumbSrc : '';

  const candidates = Array.from(new Set([resolvedPrimary, resolvedThumb, relativeDetail, relativeThumb].filter(Boolean)));

  useEffect(() => {
    setAttemptIndex(0);
    setLoaded(false);
  }, [primarySrc, thumbSrc]);

  const failed = attemptIndex >= candidates.length;
  const currentSrc = !failed ? candidates[attemptIndex] : '';

  const safe = typeof currentSrc === 'string' && currentSrc.length > 0 && (/^https?:\/\//i.test(currentSrc) || /^\/(?!\/)/.test(currentSrc));
  const key = String(p.id || medicine._id || name);
  const hue = [...key].reduce((n, v) => (n * 31 + v.charCodeAt(0)) % 360, 0);
  const Icon = /injection/i.test(form) ? Syringe : /inhaler/i.test(form) ? Wind : /syrup|solution|drop|lotion|suspension/i.test(form) ? Droplets : /tablet|capsule/i.test(form) ? Pill : Package;

  const handleError = () => {
    setAttemptIndex((idx) => idx + 1);
  };

  return (
    <div className={`medicine-image ${className} ${loaded ? 'img-loaded' : 'img-loading'}`}>
      {safe && !failed ? (
        <img
          src={currentSrc}
          srcSet={attemptIndex === 0 && resolvedThumb && resolvedThumb !== resolvedPrimary ? `${resolvedThumb} 300w, ${resolvedPrimary} 600w` : undefined}
          sizes="(max-width: 600px) 160px, (max-width: 1200px) 240px, 400px"
          alt={name}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={handleError}
        />
      ) : (
        <div className="medicine-placeholder" style={{ '--medicine-hue': hue }} role="img" aria-label={c(`Product photo unavailable: ${name}`, `পণ্যের ছবি নেই: ${name}`)}>
          <div className="medicine-placeholder-top">
            <span>{form || c('Medicine', 'ওষুধ')}</span>
            <Icon size={28} aria-hidden="true" />
          </div>
          <strong>{name}</strong>
          <span>{strength || c('Catalog entry', 'ক্যাটালগের তথ্য')}</span>
          <small>{c('Product photo unavailable', 'পণ্যের ছবি পাওয়া যায়নি')}</small>
        </div>
      )}
    </div>
  );
}
