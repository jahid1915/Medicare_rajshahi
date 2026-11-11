import React, { useState } from 'react';
import { Pill, Syringe, Droplets, Package, Wind } from 'lucide-react';
import { useCopy } from './PortalUI';

export default function MedicineImage({ medicine = {}, className = '', priority = false, size = 'auto' }) {
  const c = useCopy();
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [attemptFallback, setAttemptFallback] = useState(false);

  const p = medicine.product_info || {};
  const name = p.name || medicine.brand_name || 'Medicine';
  const form = p.form || medicine.dosage_form || '';
  const strength = p.strength || medicine.strength;

  const images = p.images || medicine.images || {};
  // Prefer detailUrl (600x600) for crystal clarity on retina/high-DPI screens
  let primarySrc = images.detailUrl || images.thumbnailUrl || images.primary?.url || p.image || medicine.image_url;
  let thumbSrc = images.thumbnailUrl || primarySrc;

  // Resolve relative URLs seamlessly
  const resolveUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    return url;
  };

  const resolvedPrimary = resolveUrl(primarySrc);
  const resolvedThumb = resolveUrl(thumbSrc);

  const currentSrc = attemptFallback && resolvedPrimary && !resolvedPrimary.startsWith('http')
    ? `http://localhost:5000${resolvedPrimary}`
    : resolvedPrimary;

  const safe = typeof currentSrc === 'string' && currentSrc.length > 0 && (/^https?:\/\//i.test(currentSrc) || /^\/(?!\/)/.test(currentSrc));
  const key = String(p.id || medicine._id || name);
  const hue = [...key].reduce((n, v) => (n * 31 + v.charCodeAt(0)) % 360, 0);
  const Icon = /injection/i.test(form) ? Syringe : /inhaler/i.test(form) ? Wind : /syrup|solution|drop|lotion|suspension/i.test(form) ? Droplets : /tablet|capsule/i.test(form) ? Pill : Package;

  const handleError = () => {
    if (!attemptFallback && resolvedPrimary && !resolvedPrimary.startsWith('http')) {
      setAttemptFallback(true);
    } else {
      setFailed(true);
    }
  };

  return (
    <div className={`medicine-image ${className} ${loaded ? 'img-loaded' : 'img-loading'}`}>
      {safe && !failed ? (
        <img
          src={currentSrc}
          srcSet={!attemptFallback && resolvedThumb && resolvedThumb !== resolvedPrimary ? `${resolvedThumb} 300w, ${resolvedPrimary} 600w` : undefined}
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
