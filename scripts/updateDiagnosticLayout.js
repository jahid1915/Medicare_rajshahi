const fs = require('fs');

const path = 'frontend/src/components/Diagnostic/DiagnosticCenterView.jsx';
let code = fs.readFileSync(path, 'utf8');

const targetRegex = /\{\/\* ═══ 1\. MODERN HERO SECTION ═══ \*\/\}[\s\S]*?(?=\{\/\* Visual Category Chips \*\/)/;

const newSection = `{/* ═══ 1. LUMINOUS HERO SECTION ═══ */}
      <div
        style={{
          borderRadius: '24px',
          padding: '36px 36px',
          background: 'linear-gradient(135deg, #FFFFFF 0%, #F5FBFB 60%, #EBF7F8 100%)',
          border: '1.5px solid rgba(8, 127, 140, 0.18)',
          boxShadow: '0 12px 36px -8px rgba(8, 127, 140, 0.10), 0 4px 16px rgba(15, 42, 66, 0.04)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        {/* Subtle decorative background circles */}
        <div style={{
          position: 'absolute', top: -50, right: -50, width: 220, height: 220,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(8, 127, 140, 0.08) 0%, transparent 70%)',
          pointerEvents: 'none'
        }} />

        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '24px', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 500px', maxWidth: '640px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 14px',
                borderRadius: '9999px',
                background: 'rgba(32, 180, 134, 0.10)',
                color: '#087F8C',
                border: '1px solid rgba(32, 180, 134, 0.25)',
                fontSize: '0.75rem',
                fontWeight: 800,
                letterSpacing: '0.04em'
              }}>
                <Sparkles size={14} />
                {isBangla ? '১৬০+ নিবন্ধিত ও যাচাইকৃত ল্যাব' : '170+ Verified Pathology Labs'}
              </span>

              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 14px',
                borderRadius: '9999px',
                background: '#FFFFFF',
                color: '#1677C8',
                border: '1px solid rgba(22, 119, 200, 0.22)',
                fontSize: '0.75rem',
                fontWeight: 800,
                letterSpacing: '0.04em'
              }}>
                <CheckCircle2 size={14} />
                {isBangla ? 'স্বচ্ছ মূল্যতালিকা ও প্রস্তুতি নির্দেশিকা' : 'Transparent Pricing & Preparation'}
              </span>
            </div>

            <h1 style={{
              fontSize: 'clamp(1.8rem, 3.2vw, 2.4rem)',
              fontWeight: 900,
              fontFamily: 'var(--font-heading, "Plus Jakarta Sans", sans-serif)',
              color: '#0F2A42',
              lineHeight: 1.2,
              letterSpacing: '-0.03em',
              margin: '0 0 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <Activity size={28} style={{ color: '#087F8C', flexShrink: 0 }} />
              <span>
                {isBangla ? 'নিরাময় ডায়াগনস্টিক ও প্যাথলজি হাব' : 'Niramoy Diagnostics & Pathology Hub'}
              </span>
            </h1>

            <p style={{
              fontSize: '0.92rem',
              color: '#486581',
              lineHeight: 1.6,
              margin: 0,
              fontWeight: 500
            }}>
              {isBangla
                ? 'রাজশাহীর ১০০+ শীর্ষ ল্যাবের প্যাথলজি টেস্ট অনুসন্ধান করুন, টেস্টের প্রস্তুতি ও ফি তুলনা করুন এবং হোম স্যাম্পল কালেকশন নিশ্চিত করুন।'
                : 'Search certified medical tests across Rajshahi, compare verified laboratory pricing, review sample preparations, and request verified home sample collection.'}
            </p>
          </div>

          {/* Quick GPS Location Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={handleRequestLocation}
              disabled={locating}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 22px',
                borderRadius: '14px',
                fontSize: '0.86rem',
                fontWeight: 800,
                background: userLocation ? 'rgba(32, 180, 134, 0.15)' : 'linear-gradient(135deg, #087F8C 0%, #1677C8 100%)',
                color: userLocation ? '#20B486' : '#FFFFFF',
                border: userLocation ? '1.5px solid #20B486' : 'none',
                cursor: 'pointer',
                boxShadow: userLocation ? 'none' : '0 6px 20px rgba(8, 127, 140, 0.25)',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            >
              <Compass size={18} className={locating ? 'animate-spin' : ''} />
              <span>
                {locating
                  ? (isBangla ? 'অবস্থান খোঁজা হচ্ছে...' : 'Locating GPS...')
                  : userLocation
                  ? (isBangla ? '✓ নিকটবর্তী দূরত্ব সক্রিয়' : '✓ Live GPS Distance')
                  : (isBangla ? 'আমার অবস্থান ব্যবহার করুন' : 'Share My Location')}
              </span>
            </button>

            {userLocation && (
              <button
                onClick={() => { setUserLocation(null); setCenterSortBy('recommended'); }}
                title="Reset location"
                style={{
                  padding: '12px 18px',
                  borderRadius: '14px',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  background: '#FFFFFF',
                  color: '#627D98',
                  border: '1.5px solid #E2E8F0',
                  cursor: 'pointer'
                }}
              >
                {isBangla ? 'রিসেট' : 'Reset'}
              </button>
            )}
          </div>
        </div>

        {/* Location Notice / Error Alert */}
        {locationError && (
          <div style={{
            marginTop: '16px',
            fontSize: '0.82rem',
            color: '#DC2626',
            background: 'rgba(239, 68, 68, 0.08)',
            padding: '10px 16px',
            borderRadius: '12px',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <AlertCircle size={16} />
            <span>{locationError}</span>
          </div>
        )}
      </div>

      {/* ═══ 2. MODERN FLOATING CAPSULE TABS (Eliminates raw button borders) ═══ */}
      <div style={{
        display: 'inline-flex',
        background: '#FFFFFF',
        padding: '6px',
        borderRadius: '16px',
        border: '1.5px solid rgba(8, 127, 140, 0.18)',
        boxShadow: '0 6px 20px -4px rgba(8, 127, 140, 0.08)',
        gap: '8px',
        flexWrap: 'wrap',
        alignSelf: 'flex-start'
      }}>
        <button
          onClick={() => handleTabChange('tests')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 20px',
            borderRadius: '12px',
            fontSize: '0.86rem',
            fontWeight: 800,
            border: 'none',
            outline: 'none',
            cursor: 'pointer',
            background: activeTab === 'tests' ? 'linear-gradient(135deg, #087F8C 0%, #1677C8 100%)' : 'transparent',
            color: activeTab === 'tests' ? '#FFFFFF' : '#334E68',
            boxShadow: activeTab === 'tests' ? '0 4px 14px rgba(8, 127, 140, 0.28)' : 'none',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          <TestTube2 size={16} />
          <span>{isBangla ? 'টেস্ট খুঁজুন ও ফি তুলনা' : 'Find Tests & Compare Prices'}</span>
          <span style={{
            padding: '2px 8px',
            borderRadius: '999px',
            fontSize: '11px',
            fontWeight: 800,
            background: activeTab === 'tests' ? 'rgba(255, 255, 255, 0.25)' : 'rgba(8, 127, 140, 0.10)',
            color: activeTab === 'tests' ? '#FFFFFF' : '#087F8C'
          }}>
            {formatNumber(testsCatalog.length || 8)}
          </span>
        </button>

        <button
          onClick={() => handleTabChange('directory')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 20px',
            borderRadius: '12px',
            fontSize: '0.86rem',
            fontWeight: 800,
            border: 'none',
            outline: 'none',
            cursor: 'pointer',
            background: activeTab === 'directory' ? 'linear-gradient(135deg, #087F8C 0%, #1677C8 100%)' : 'transparent',
            color: activeTab === 'directory' ? '#FFFFFF' : '#334E68',
            boxShadow: activeTab === 'directory' ? '0 4px 14px rgba(8, 127, 140, 0.28)' : 'none',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          <Building2 size={16} />
          <span>{isBangla ? 'ডায়াগনস্টিক সেন্টার ডিরেক্টরি' : 'Browse Diagnostic Centers'}</span>
          <span style={{
            padding: '2px 8px',
            borderRadius: '999px',
            fontSize: '11px',
            fontWeight: 800,
            background: activeTab === 'directory' ? 'rgba(255, 255, 255, 0.25)' : 'rgba(8, 127, 140, 0.10)',
            color: activeTab === 'directory' ? '#FFFFFF' : '#087F8C'
          }}>
            {formatNumber(centers.length)}
          </span>
        </button>

        <button
          onClick={() => handleTabChange('booking')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 20px',
            borderRadius: '12px',
            fontSize: '0.86rem',
            fontWeight: 800,
            border: 'none',
            outline: 'none',
            cursor: 'pointer',
            background: activeTab === 'booking' ? 'linear-gradient(135deg, #087F8C 0%, #1677C8 100%)' : 'transparent',
            color: activeTab === 'booking' ? '#FFFFFF' : '#334E68',
            boxShadow: activeTab === 'booking' ? '0 4px 14px rgba(8, 127, 140, 0.28)' : 'none',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          <Calendar size={16} />
          <span>{isBangla ? 'টেস্ট বুকিং ও হোম কালেকশন' : 'Book Lab & Home Collection'}</span>
        </button>
      </div>

      {/* ═══ TAB 1: FIND TESTS & COMPARE PRICES ═══ */}
      {activeTab === 'tests' && (
        <div className="space-y-6">
          {/* Luminous Search Bar & Filters Header */}
          <div
            style={{
              borderRadius: '20px',
              padding: '22px 26px',
              background: '#FFFFFF',
              border: '1.5px solid rgba(8, 127, 140, 0.18)',
              boxShadow: '0 8px 24px -4px rgba(8, 127, 140, 0.06)'
            }}
            className="space-y-4"
          >
            {/* Search Input */}
            <div style={{ position: 'relative', width: '100%' }}>
              <Search
                size={18}
                style={{
                  position: 'absolute',
                  left: '16px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#087F8C',
                  pointerEvents: 'none'
                }}
              />
              <input
                type="text"
                placeholder={
                  isBangla
                    ? 'টেস্টের নাম দিয়ে খুঁজুন (যেমন CBC, লিপিড প্রোফাইল, HbA1c, ক্রিয়েটিনিন, এক্স-রে, ইউএসজি)...'
                    : 'Search test name or acronym (e.g. CBC, Lipid Profile, HbA1c, Creatinine, X-Ray, USG)...'
                }
                value={testSearchQuery}
                onChange={e => setTestSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '14px 44px 14px 48px',
                  borderRadius: '14px',
                  fontSize: '0.92rem',
                  fontWeight: 600,
                  background: '#F8FCFD',
                  color: '#0F2A42',
                  border: '1.5px solid rgba(8, 127, 140, 0.22)',
                  outline: 'none',
                  boxSizing: 'border-box',
                  transition: 'border-color 0.2s, box-shadow 0.2s'
                }}
                onFocus={e => {
                  e.target.style.borderColor = '#087F8C';
                  e.target.style.background = '#FFFFFF';
                  e.target.style.boxShadow = '0 0 0 3px rgba(8, 127, 140, 0.15), 0 8px 24px rgba(8, 127, 140, 0.10)';
                }}
                onBlur={e => {
                  e.target.style.borderColor = 'rgba(8, 127, 140, 0.22)';
                  e.target.style.background = '#F8FCFD';
                  e.target.style.boxShadow = 'none';
                }}
              />
              {testSearchQuery && (
                <button
                  onClick={() => setTestSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: '16px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: '#627D98',
                    cursor: 'pointer',
                    padding: 4
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            `;

if (targetRegex.test(code)) {
  code = code.replace(targetRegex, newSection);
  fs.writeFileSync(path, code, 'utf8');
  console.log('DiagnosticCenterView.jsx updated successfully with luminous hero and floating pill tabs!');
} else {
  console.error('Could not match targetRegex in DiagnosticCenterView.jsx');
  process.exit(1);
}

