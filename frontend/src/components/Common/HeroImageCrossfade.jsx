import React, { useState, useEffect, useRef } from 'react';

/**
 * HeroImageCrossfade
 * Provides a cinematic, hardware-accelerated 1s crossfade transition between unique images.
 * Conforms to user specification: smooth 1s animation between unique images.
 */
export default function HeroImageCrossfade({
  images = [],
  interval = 4500,
  duration = 1000,
  aspectRatio = '16 / 10',
  borderRadius = '20px',
  badgeText = '',
  badgeSubtext = '',
  badgeIcon: BadgeIcon = null,
  showCounter = true
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef(null);

  // Preload all images on mount to eliminate white flashes
  useEffect(() => {
    images.forEach(img => {
      const src = typeof img === 'string' ? img : img.src;
      if (src) {
        const i = new Image();
        i.src = src;
      }
    });
  }, [images]);

  // Automatic interval rotation with 1s smooth transition
  useEffect(() => {
    if (!images || images.length <= 1 || isPaused) return;

    timerRef.current = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % images.length);
    }, interval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [images, interval, isPaused]);

  if (!images || images.length === 0) return null;

  const currentItem = images[currentIndex];
  const currentBadge = typeof currentItem === 'object' && currentItem.badge ? currentItem.badge : badgeText;
  const currentSubtext = typeof currentItem === 'object' && currentItem.subtext ? currentItem.subtext : badgeSubtext;

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio,
        borderRadius,
        overflow: 'hidden',
        boxShadow: '0 16px 36px rgba(15, 23, 42, 0.12), 0 4px 12px rgba(15, 23, 42, 0.05)',
        border: '3px solid #ffffff',
        background: '#0f172a'
      }}
    >
      {/* Stacked Images for Butter-Smooth 1s Crossfade */}
      {images.map((item, index) => {
        const src = typeof item === 'string' ? item : item.src;
        const alt = typeof item === 'object' && item.alt ? item.alt : 'Healthcare Facility';
        const isActive = index === currentIndex;

        return (
          <img
            key={src + index}
            src={src}
            alt={alt}
            loading={index === 0 ? 'eager' : 'lazy'}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: isActive ? 1 : 0,
              transform: isActive ? 'scale(1.0)' : 'scale(1.04)',
              transition: `opacity ${duration}ms cubic-bezier(0.4, 0, 0.2, 1), transform ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`,
              zIndex: isActive ? 2 : 1,
              pointerEvents: 'none',
              willChange: 'opacity, transform'
            }}
          />
        );
      })}

      {/* Subtle Bottom Gradient Vignette for readability */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to top, rgba(15, 23, 42, 0.55) 0%, rgba(15, 23, 42, 0.1) 40%, transparent 70%)',
          zIndex: 3,
          pointerEvents: 'none'
        }}
      />

      {/* Frosted Glass Badge Bar (Bottom) */}
      {(currentBadge || showCounter) && (
        <div
          style={{
            position: 'absolute',
            bottom: '10px',
            left: '10px',
            right: '10px',
            background: 'rgba(255, 255, 255, 0.95)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            borderRadius: '12px',
            padding: '7px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '6px 10px',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.12)',
            zIndex: 4
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flex: '1 1 auto' }}>
            {BadgeIcon && <BadgeIcon size={15} color="#0d7c6e" style={{ flexShrink: 0 }} />}
            <span
              style={{
                fontSize: '0.76rem',
                fontWeight: 800,
                color: '#0f2a42',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {currentBadge || 'Verified Healthcare'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {currentSubtext && (
              <span
                style={{
                  fontSize: '0.70rem',
                  fontWeight: 700,
                  color: '#0284c7',
                  background: '#e0f2fe',
                  padding: '2px 8px',
                  borderRadius: '6px'
                }}
              >
                {currentSubtext}
              </span>
            )}

            {showCounter && images.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {images.map((_, dotIdx) => (
                  <button
                    key={dotIdx}
                    type="button"
                    onClick={() => setCurrentIndex(dotIdx)}
                    title={`Slide ${dotIdx + 1}`}
                    style={{
                      width: dotIdx === currentIndex ? '14px' : '6px',
                      minWidth: dotIdx === currentIndex ? '14px' : '6px',
                      height: '6px',
                      minHeight: '6px',
                      borderRadius: '999px',
                      background: dotIdx === currentIndex ? '#0d7c6e' : '#cbd5e1',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      transition: 'all 0.3s ease',
                      flexShrink: 0
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

