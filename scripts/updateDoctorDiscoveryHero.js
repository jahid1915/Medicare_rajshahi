const fs = require('fs');

const path = 'frontend/src/components/Doctor/DoctorDiscovery.jsx';
let code = fs.readFileSync(path, 'utf8');

const oldHeroRegex = /\{\/\* ── Hero Section ── \*\/\}[\s\S]*?(?=\{\/\* ── Specialty Quick Pills)/;

const newHero = `{/* ── Luminous Modern Hero Section ── */}
      <div style={{
        background: 'linear-gradient(135deg, #FFFFFF 0%, #F5FBFB 60%, #E6F5F7 100%)',
        borderRadius: '24px',
        padding: '36px 36px',
        border: '1.5px solid rgba(8, 127, 140, 0.18)',
        boxShadow: '0 12px 36px -8px rgba(8, 127, 140, 0.10), 0 4px 16px rgba(15, 42, 66, 0.04)',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '32px',
        flexWrap: 'wrap'
      }}>
        {/* Subtle decorative background circles */}
        <div style={{
          position: 'absolute', top: -50, right: -50, width: 220, height: 220,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(8, 127, 140, 0.08) 0%, transparent 70%)',
          pointerEvents: 'none'
        }} />
        <div style={{
          position: 'absolute', bottom: -40, right: 120, width: 160, height: 160,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(22, 119, 200, 0.06) 0%, transparent 70%)',
          pointerEvents: 'none'
        }} />

        {/* Left Column: Heading, Subtitle & Search */}
        <div style={{ flex: '1 1 500px', maxWidth: '620px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 14px',
            borderRadius: '9999px',
            background: '#FFFFFF',
            border: '1px solid rgba(8, 127, 140, 0.22)',
            color: '#087F8C',
            fontSize: '0.74rem',
            fontWeight: 800,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            boxShadow: '0 2px 8px rgba(8, 127, 140, 0.06)',
            marginBottom: 12
          }}>
            <Stethoscope style={{ width: 14, height: 14, color: '#087F8C' }} />
            <span>
              {isBangla ? 'রাজশাহী স্পেশালিস্ট ডক্টরস ডিরেক্টরি' : 'Rajshahi Doctor Directory'}
            </span>
          </div>

          <h1 style={{
            fontSize: 'clamp(1.8rem, 3.2vw, 2.4rem)',
            fontWeight: 900,
            fontFamily: 'var(--font-heading, "Plus Jakarta Sans", sans-serif)',
            color: '#0F2A42',
            lineHeight: 1.2,
            letterSpacing: '-0.03em',
            margin: '0 0 10px'
          }}>
            {t('doctors.directoryTitle', 'Find the Right Doctor')}
            <span style={{
              background: 'linear-gradient(90deg, #087F8C 0%, #1677C8 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginLeft: '8px'
            }}>
              {isBangla ? 'রাজশাহীতে' : 'in Rajshahi'}
            </span>
          </h1>

          <p style={{
            fontSize: '0.92rem',
            color: '#486581',
            lineHeight: 1.6,
            margin: '0 0 20px',
            fontWeight: 500
          }}>
            {t('doctors.directorySubtitle', 'Explore verified doctor profiles, specialties, chambers, visiting hours and appointment information in Rajshahi.')}
          </p>

          {/* High-Contrast Search Bar */}
          <div style={{ position: 'relative', width: '100%' }}>
            <Search style={{ width: 18, height: 18, color: '#087F8C', position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t('doctors.searchPlaceholder', 'Search by doctor name, specialty, hospital, or chamber...')}
              style={{
                width: '100%',
                padding: '14px 44px 14px 46px',
                borderRadius: '14px',
                border: '1.5px solid rgba(8, 127, 140, 0.22)',
                background: '#FFFFFF',
                boxShadow: '0 6px 20px -4px rgba(8, 127, 140, 0.10)',
                color: '#0F2A42',
                fontSize: '0.92rem',
                outline: 'none',
                fontFamily: 'inherit',
                transition: 'border-color 0.2s, box-shadow 0.2s',
                boxSizing: 'border-box'
              }}
              onFocus={e => {
                e.target.style.borderColor = '#087F8C';
                e.target.style.boxShadow = '0 0 0 3px rgba(8, 127, 140, 0.15), 0 8px 24px rgba(8, 127, 140, 0.12)';
              }}
              onBlur={e => {
                e.target.style.borderColor = 'rgba(8, 127, 140, 0.22)';
                e.target.style.boxShadow = '0 6px 20px -4px rgba(8, 127, 140, 0.10)';
              }}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                style={{
                  position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: '#627D98', padding: 4
                }}
              >
                <X style={{ width: 16, height: 16 }} />
              </button>
            )}
          </div>
        </div>

        {/* Right Column: 4 Clean Luminous Stat Cards */}
        {stats && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(130px, 1fr))',
            gap: '12px',
            flex: '0 1 340px'
          }}>
            {[
              { icon: Users, value: (isBangla ? formatNumber(stats.total) : stats.total) + '+', label: t('stats.doctorsCount', 'Doctors'), color: '#087F8C' },
              { icon: Stethoscope, value: isBangla ? formatNumber(stats.specialties || 31) : (stats.specialties || '31'), label: t('stats.specialtiesCount', 'Specialties'), color: '#1677C8' },
              { icon: Building2, value: (isBangla ? formatNumber(stats.chambers) : stats.chambers) + '+', label: t('stats.chambersCount', 'Chambers'), color: '#20B486' },
              { icon: CheckCircle2, value: (isBangla ? formatNumber(stats.verified || stats.total) : (stats.verified || stats.total)) + '+', label: t('common.verified', 'BMDC Verified'), color: '#7C3AED' }
            ].map(s => {
              const SIcon = s.icon;
              return (
                <div key={s.label} style={{
                  background: '#FFFFFF',
                  border: '1px solid rgba(8, 127, 140, 0.14)',
                  borderRadius: '16px',
                  padding: '14px 16px',
                  boxShadow: '0 4px 14px rgba(8, 127, 140, 0.05)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: '11px',
                    background: s.color + '14', display: 'grid', placeItems: 'center',
                    color: s.color, flexShrink: 0
                  }}>
                    <SIcon size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0F2A42', lineHeight: 1.1 }}>{s.value}</div>
                    <div style={{ fontSize: '0.72rem', color: '#627D98', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginTop: 2 }}>{s.label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      `;

if (oldHeroRegex.test(code)) {
  code = code.replace(oldHeroRegex, newHero);
  fs.writeFileSync(path, code, 'utf8');
  console.log('DoctorDiscovery.jsx hero section successfully redesigned!');
} else {
  console.error('Could not match oldHeroRegex in DoctorDiscovery.jsx');
  process.exit(1);
}

