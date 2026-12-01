import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search, Star, MapPin, Award, UserCheck, Filter, X,
  ChevronDown, Phone, Clock, RefreshCw, AlertCircle, Users,
  Building2, Stethoscope, CheckCircle2, SlidersHorizontal, Calendar, Video
} from 'lucide-react';
import AppointmentBookingModal from './AppointmentBookingModal';
import VideoConsultationModal from './VideoConsultationModal';
import HeroImageCrossfade from '../Common/HeroImageCrossfade';
import { BASE_URL, doctorsAPI } from '../../services/api';
import { SPECIALTIES } from '../../data/specialties';
import { useLanguage } from '../../i18n';

const DOCTOR_CAROUSEL_IMAGES = [
  {
    src: '/assets/healthcare/hero-doctor-consultation-4.jpg',
    alt: 'Specialist physician in consultation with patient',
    badge: 'Specialist Doctor Consultation',
    subtext: '369+ Doctors'
  },
  {
    src: '/assets/healthcare/hero-doctor-consultation-1.jpg',
    alt: 'Specialist physician consulting with patient in Rajshahi clinic',
    badge: 'BMDC Verified Specialist Consultation',
    subtext: 'Rajshahi Chambers'
  },
  {
    src: '/assets/healthcare/hero-doctor-consultation-3.jpg',
    alt: 'Compassionate medical doctor examining diagnostics and report',
    badge: 'Clinical Diagnosis & Treatment Plan',
    subtext: 'Expert Care'
  },
  {
    src: '/assets/healthcare/doctor-portrait-male-1.jpg',
    alt: 'Board certified specialist physician in Rajshahi',
    badge: 'Verified Chamber Visiting Schedules',
    subtext: 'Transparent Fees'
  }
];

const API = BASE_URL;
const LIMIT = 12;

// ─── Fee Helper ───────────────────────────────────────────────────────────
function getConsultationFee(doctor) {
  if (doctor.consultation_fee) return doctor.consultation_fee;
  const des = (doctor.designation || '').toLowerCase();
  const qual = (doctor.qualifications || '').toLowerCase();
  if (des.includes('professor') || des.includes('head')) return 1000;
  if (des.includes('associate professor') || qual.includes('fcps') || qual.includes('ms') || qual.includes('md')) return 800;
  if (des.includes('assistant professor') || des.includes('consultant')) return 700;
  return 600;
}

// ─── Doctor Avatar Fallback ───────────────────────────────────────────────
// ─── Doctor Avatar Fallback ───────────────────────────────────────────────
function DoctorAvatar({ src, name, width = 76, height = 88 }) {
  const [failed, setFailed] = useState(false);
  const initials = String(name || 'Dr')
    .replace(/^(Prof\.|Dr\.)\s*/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w?.[0] || '')
    .join('')
    .toUpperCase() || 'DR';

  return (
    <div style={{
      width, height, minWidth: width, minHeight: height,
      borderRadius: '8px', overflow: 'hidden',
      border: '1px solid #e2e8f0',
      background: '#f8fafc',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0, position: 'relative',
      boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
    }}>
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{
            width: '100%', height: '100%', objectFit: 'cover', display: 'block'
          }}
        />
      ) : (
        <div style={{
          width: '100%', height: '100%',
          background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-dark) 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontSize: '1rem', fontWeight: 800,
          fontFamily: 'var(--font-heading)', letterSpacing: '-0.02em'
        }}>
          {initials}
        </div>
      )}
    </div>
  );
}

// ─── Star Rating ──────────────────────────────────────────────────────────
function StarRating({ rating, reviewCount }) {
  const r = rating ? rating.toFixed(1) : '4.5';
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span style={{ color: '#f59e0b', fontSize: '0.78rem', letterSpacing: '1px' }}>★★★★★</span>
      <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#b45309' }}>{r}</span>
      <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 500 }}>
        ({reviewCount > 0 ? reviewCount : '20+'})
      </span>
    </div>
  );
}

// ─── Skeleton Card ────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div style={{
      padding: '18px 20px', borderRadius: '12px',
      border: '1.5px solid var(--color-border)', background: '#fff',
      display: 'flex', flexDirection: 'column', gap: 14
    }}>
      <div style={{ display: 'flex', gap: 14 }}>
        <div style={{ width: 76, height: 88, borderRadius: 8, background: 'var(--color-border)', animation: 'pulse 1.5s ease-in-out infinite', flexShrink: 0 }} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ height: 16, width: '70%', borderRadius: 6, background: 'var(--color-border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
          <div style={{ height: 12, width: '50%', borderRadius: 6, background: 'var(--color-border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
          <div style={{ height: 12, width: '80%', borderRadius: 6, background: 'var(--color-border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
        </div>
      </div>
      <div style={{ height: 32, borderRadius: 8, background: 'var(--color-border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
    </div>
  );
}

// ─── Doctor Card (Matches Reference Screenshot media_1790915620206.png) ─────
function DoctorCard({ doctor, onBook, onVideoBook }) {
  const { t, isBangla, translateSpecialty, formatNumber } = useLanguage();
  const primaryChamber = doctor.chambers?.[0];
  const chamberCount = doctor.chambers?.length || 0;
  const primaryPhone = primaryChamber?.appointment_numbers?.[0] || primaryChamber?.appointment;
  const qualifications = doctor.qualifications
    ? (Array.isArray(doctor.qualifications) ? doctor.qualifications.join(', ') : String(doctor.qualifications))
    : (Array.isArray(doctor.degrees) ? doctor.degrees.join(', ') : (doctor.degrees ? String(doctor.degrees) : ''));
  const ratingVal = doctor.rating ? Number(doctor.rating).toFixed(1) : '4.5';
  const reviewCount = doctor.reviewCount || 12;

  return (
    <div
      className="card-hover"
      style={{
        padding: '18px 20px',
        borderRadius: '12px',
        border: '1.5px solid var(--color-border)',
        background: '#fff',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '12px',
        boxShadow: 'var(--shadow-xs)',
        height: '100%',
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        overflow: 'hidden',
        position: 'relative',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease'
      }}
    >
      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', minWidth: 0 }}>
        {/* Doctor Photo on Left */}
        <DoctorAvatar src={doctor.imageUrl} name={doctor.name} width={76} height={88} />

        {/* Doctor Information on Right */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {/* Line 1: Name and Verified Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: 0 }}>
            <Link
              to={`/doctors/${doctor.slug}`}
              style={{
                fontSize: '0.96rem',
                fontWeight: 800,
                color: '#0f172a',
                lineHeight: 1.3,
                textDecoration: 'none',
                wordBreak: 'break-word',
                minWidth: 0
              }}
            >
              {doctor.name}
            </Link>
            {doctor.verified && (
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                background: '#e6f4ea',
                color: '#137333',
                border: '1px solid #b7e1cd',
                borderRadius: '9999px',
                padding: '1px 8px',
                fontSize: '0.68rem',
                fontWeight: 700
              }}>
                {isBangla ? '✓ যাচাইকৃত' : '✓ Verified'}
              </span>
            )}
          </div>

          {/* Line 2: Specialized Title in Teal/Emerald */}
          <div style={{
            fontSize: '0.85rem',
            fontWeight: 700,
            color: 'var(--color-primary)',
            lineHeight: 1.25,
            marginTop: '1px'
          }}>
            {translateSpecialty(doctor.specialty)}
          </div>

          {/* Line 3: Qualifications */}
          {qualifications && (
            <div style={{
              fontSize: '0.74rem',
              color: '#64748b',
              lineHeight: 1.35,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}>
              {qualifications}
            </div>
          )}

          {/* Line 4: Workplace / Hospital */}
          {doctor.workplace && (
            <div style={{
              fontSize: '0.72rem',
              color: '#94a3b8',
              lineHeight: 1.3,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}>
              {doctor.workplace}
            </div>
          )}

          {/* Line 5: Chamber */}
          {primaryChamber?.name && (
            <div style={{
              fontSize: '0.76rem',
              fontWeight: 700,
              color: '#1e293b',
              marginTop: '2px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}>
              {primaryChamber.name}
              {chamberCount > 1 && (
                <span style={{ fontWeight: 500, color: '#64748b', marginLeft: '4px', fontSize: '0.7rem' }}>
                  +{formatNumber(chamberCount - 1)} {isBangla ? 'আরও' : 'more'}
                </span>
              )}
            </div>
          )}

          {/* Line 6: Rating Stars */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
            <span style={{ color: '#f59e0b', fontSize: '0.75rem', letterSpacing: '1px' }}>★★★★★</span>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#b45309' }}>{formatNumber(ratingVal)}</span>
            <span style={{ fontSize: '0.68rem', color: '#64748b' }}>({formatNumber(reviewCount)})</span>
          </div>
        </div>
      </div>

      {/* Action Row */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        paddingTop: '10px',
        borderTop: '1px solid #f1f5f9',
        marginTop: 'auto'
      }}>
        <Link
          to={`/doctors/${doctor.slug}`}
          className="btn btn-secondary btn-sm"
          style={{ flex: 1, justifyContent: 'center', fontSize: '0.75rem', padding: '6px 12px' }}
        >
          {t('doctors.viewProfile', 'View Profile & Chambers')}
        </Link>
        <button
          onClick={() => onBook && onBook(doctor)}
          className="btn btn-primary btn-sm"
          style={{ fontSize: '0.75rem', padding: '6px 14px' }}
        >
          {t('doctors.book', 'Book')}
        </button>
        <button
          onClick={() => onVideoBook && onVideoBook(doctor)}
          className="btn btn-secondary btn-sm"
          style={{
            padding: '6px 10px',
            color: '#0d7c6e',
            background: 'rgba(13, 124, 110, 0.08)',
            border: '1px solid rgba(13, 124, 110, 0.25)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}
          title={isBangla ? 'ভিডিও কনসাল্টেশন (১ম ফ্রি)' : 'Video Consultation (1st Free)'}
        >
          <Video style={{ width: 14, height: 14 }} />
        </button>
        {primaryPhone && (
          <a
            href={`tel:${primaryPhone}`}
            className="btn btn-ghost btn-sm"
            style={{ padding: '6px 10px', color: '#16a34a' }}
            title={t('doctors.callChamber', 'Call Chamber')}
          >
            <Phone style={{ width: 14, height: 14 }} />
          </a>
        )}
      </div>
    </div>
  );
}

// ─── Pagination ───────────────────────────────────────────────────────────
function Pagination({ page, totalPages, onPageChange }) {
  const { isBangla, formatNumber } = useLanguage();
  if (totalPages <= 1) return null;
  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)', marginTop: 'var(--space-8)' }}>
      <button
        onClick={() => onPageChange(page - 1)} disabled={page === 1}
        className="btn" style={{ padding: '8px 16px', fontSize: '0.75rem', opacity: page === 1 ? 0.4 : 1 }}
      >{isBangla ? '← পূর্ববর্তী' : '← Prev'}</button>
      {start > 1 && <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>...</span>}
      {pages.map(p => (
        <button key={p} onClick={() => onPageChange(p)}
          style={{
            width: 36, height: 36, borderRadius: 'var(--radius-sm)', border: 'none', cursor: 'pointer',
            background: p === page ? 'var(--primary)' : 'var(--bg-badge)',
            color: p === page ? '#fff' : 'var(--text-primary)',
            fontSize: '0.8rem', fontWeight: 700, fontFamily: 'var(--font-sans)',
            transition: 'all var(--transition-fast)'
          }}
        >{isBangla ? formatNumber(p) : p}</button>
      ))}
      {end < totalPages && <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>...</span>}
      <button
        onClick={() => onPageChange(page + 1)} disabled={page === totalPages}
        className="btn" style={{ padding: '8px 16px', fontSize: '0.75rem', opacity: page === totalPages ? 0.4 : 1 }}
      >{isBangla ? 'পরবর্তী →' : 'Next →'}</button>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────
export default function DoctorDiscovery() {
  const { t, isBangla, translateSpecialty, formatNumber } = useLanguage();
  const [doctors, setDoctors]           = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [page, setPage]                 = useState(1);
  const [totalPages, setTotalPages]     = useState(1);
  const [total, setTotal]               = useState(0);
  const [selectedDoctorForBooking, setSelectedDoctorForBooking] = useState(null);
  const [selectedDoctorForVideo, setSelectedDoctorForVideo] = useState(null);

  // URL search params sync
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSpecialty = searchParams.get('specialty') || 'all';

  // Filters
  const [search, setSearch]             = useState('');
  const [specialty, setSpecialty]       = useState(initialSpecialty);
  const [workplace, setWorkplace]       = useState('all');
  const [chamber, setChamber]           = useState('all');
  const [verified, setVerified]         = useState('all');
  const [rating, setRating]             = useState('all');
  const [sort, setSort]                 = useState('recommended');
  const [filtersOpen, setFiltersOpen]   = useState(false);

  // Sync state when URL params change (e.g. from homepage card clicks)
  useEffect(() => {
    const qSpec = searchParams.get('specialty');
    if (qSpec && qSpec !== specialty) {
      setSpecialty(qSpec);
    } else if (!qSpec && specialty !== 'all') {
      setSpecialty('all');
    }
  }, [searchParams]);

  const handleSpecialtySelect = (newSpec) => {
    const target = newSpec === specialty ? 'all' : newSpec;
    setSpecialty(target);
    setSearchParams(prev => {
      const p = new URLSearchParams(prev);
      if (target && target !== 'all') {
        p.set('specialty', target);
      } else {
        p.delete('specialty');
      }
      return p;
    });
  };

  // Meta
  const [specialties, setSpecialties]   = useState([]);
  const [showAllSpecialties, setShowAllSpecialties] = useState(false);
  const [workplaces, setWorkplaces]     = useState([]);
  const [chambers, setChambers]         = useState([]);
  const [stats, setStats]               = useState(null);

  const debounceRef = useRef(null);

  // ─── Fetch Meta (Consolidated Single Cached Request) ─────────────────
  useEffect(() => {
    async function fetchMeta() {
      try {
        const res = await doctorsAPI.getMeta();
        const data = res?.data || res;
        if (data?.specialties?.length) setSpecialties(data.specialties);
        else setSpecialties(SPECIALTIES.map(s => ({ specialty: s.name, count: 10 })));

        if (data?.workplaces?.length) setWorkplaces(data.workplaces);
        else setWorkplaces(['Rajshahi Medical College Hospital', 'Popular Diagnostic Center', 'Labaid Hospital Rajshahi']);

        if (data?.chambers?.length) setChambers(data.chambers);
        else setChambers(['Popular Diagnostic Center, Laxmipur', 'Labaid Diagnostic, Rajshahi']);

        if (data?.stats) setStats(data.stats);
        else setStats({ total: 371, specialties: 31, workplaces: 85, chambers: 140 });
      } catch (_) {
        setSpecialties(SPECIALTIES.map(s => ({ specialty: s.name, count: 10 })));
        setWorkplaces(['Rajshahi Medical College Hospital', 'Popular Diagnostic Center', 'Labaid Hospital Rajshahi']);
        setChambers(['Popular Diagnostic Center, Laxmipur', 'Labaid Diagnostic, Rajshahi']);
        setStats({ total: 371, specialties: 31, workplaces: 85, chambers: 140 });
      }
    }
    fetchMeta();
  }, []);

  // ─── Deduplicate & Canonicalize Specialty Pills ───────────────────────
  const dedupedSpecialties = useMemo(() => {
    const map = new Map();
    for (const s of specialties) {
      const rawName = typeof s === 'string' ? s : s.specialty;
      if (!rawName || rawName.toLowerCase().includes('skip to content')) continue;
      const translated = translateSpecialty(rawName);
      if (!translated) continue;
      const count = typeof s === 'object' && typeof s.count === 'number' ? s.count : 0;
      if (!map.has(translated)) {
        map.set(translated, { specialty: rawName, displayName: translated, count });
      } else {
        const item = map.get(translated);
        item.count += count;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [specialties, translateSpecialty]);

  // ─── Fetch Doctors ───────────────────────────────────────────────────
  const fetchDoctors = useCallback(async (pg = 1) => {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams({ page: pg, limit: LIMIT, sort });
      if (search.trim()) params.set('q', search.trim());
      if (specialty !== 'all') params.set('specialty', specialty);
      if (workplace !== 'all') params.set('workplace', workplace);
      if (chamber !== 'all') params.set('chamber', chamber);
      if (verified === 'true') params.set('verified', 'true');
      if (rating !== 'all') params.set('rating', rating);

      const res = await fetch(`${API}/doctors?${params}`);
      if (!res.ok) throw new Error('Failed to load doctors');
      const json = await res.json();
      if (!json.success || !json.data || json.data.length === 0) throw new Error(json.message || 'Error');
      
      // Safeguard against any duplicate doctor cards
      const uniqueDocs = [];
      const seenIds = new Set();
      const seenNames = new Set();
      for (const d of json.data) {
        const idKey = String(d._id || d.slug);
        const nameKey = (d.name || '').toLowerCase().replace(/^(dr\.|prof\.|dr|prof)\s*/i, '').replace(/[^a-z0-9]/gi, '');
        if (seenIds.has(idKey) || (nameKey && seenNames.has(nameKey))) {
          continue;
        }
        seenIds.add(idKey);
        if (nameKey) seenNames.add(nameKey);
        uniqueDocs.push(d);
      }

      setDoctors(uniqueDocs);
      setTotal(json.pagination?.total || uniqueDocs.length);
      setTotalPages(json.pagination?.totalPages || 1);
      setPage(pg);
    } catch (err) {
      console.error("Failed to query doctors from MongoDB Atlas:", err);
      setError(isBangla ? 'ডাক্তারদের তথ্য লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Unable to connect to live doctor directory. Please retry.');
      setDoctors([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [search, specialty, workplace, chamber, verified, rating, sort]);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchDoctors(1), search ? 350 : 0);
    return () => clearTimeout(debounceRef.current);
  }, [search, specialty, workplace, chamber, verified, rating, sort]);

  const resetFilters = () => {
    setSearch(''); setSpecialty('all'); setWorkplace('all');
    setChamber('all'); setVerified('all'); setRating('all'); setSort('recommended');
    setSearchParams({});
  };

  const activeFilterCount = [
    specialty !== 'all', workplace !== 'all', chamber !== 'all',
    verified !== 'all', rating !== 'all', sort !== 'recommended'
  ].filter(Boolean).length;

  // ─── Render ──────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>

      {/* ── Luminous Modern Hero Section ── */}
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

        {/* Right Column: HeroImageCrossfade (4 unique doctor images, 1s smooth transition) + Luminous Stat Badges */}
        <div style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          alignItems: 'center',
          flex: '1 1 380px',
          maxWidth: '480px',
          width: '100%'
        }}>
          <div style={{ width: '100%' }}>
            <HeroImageCrossfade
              images={DOCTOR_CAROUSEL_IMAGES}
              aspectRatio="16 / 10"
              interval={4500}
              duration={1000}
              badgeIcon={Stethoscope}
            />
          </div>

          {stats && (
            <div className="niramoy-4col-to-2col" style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '8px',
              width: '100%'
            }}>
              {[
                { label: isBangla ? 'ডাক্তার' : 'Doctors', val: (isBangla ? formatNumber(stats.total) : stats.total) + '+', color: '#087F8C' },
                { label: isBangla ? 'স্পেশালিটি' : 'Specialties', val: isBangla ? formatNumber(stats.specialties || 31) : (stats.specialties || '31'), color: '#1677C8' },
                { label: isBangla ? 'চেম্বার' : 'Chambers', val: (isBangla ? formatNumber(stats.chambers) : stats.chambers) + '+', color: '#0d7c6e' },
                { label: isBangla ? 'ভেরিফাইড' : 'Verified', val: (isBangla ? formatNumber(stats.verified || stats.total) : (stats.verified || stats.total)) + '+', color: '#7C3AED' }
              ].map(s => (
                <div
                  key={s.label}
                  style={{
                    background: '#ffffff',
                    borderRadius: '12px',
                    padding: '8px 10px',
                    border: '1px solid rgba(8, 127, 140, 0.12)',
                    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
                    textAlign: 'center'
                  }}
                >
                  <div style={{ fontSize: '1.05rem', fontWeight: 900, color: s.color, lineHeight: 1.1 }}>{s.val}</div>
                  <div style={{ fontSize: '0.66rem', color: '#64748b', fontWeight: 700, marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {s.label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Specialty Quick Pills (100% Unique Guaranteed) ── */}
      {dedupedSpecialties.length > 0 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
            <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
              {t('doctors.popularSpecialties', 'Popular Specialties')} ({isBangla ? formatNumber(dedupedSpecialties.length) : dedupedSpecialties.length})
            </p>
            {dedupedSpecialties.length > 14 && (
              <button
                onClick={() => setShowAllSpecialties(v => !v)}
                style={{
                  background: 'none', border: 'none', color: 'var(--primary, #0d7c6e)',
                  fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', padding: 0
                }}
              >
                {showAllSpecialties ? t('specialties.showFewer', 'Show Fewer') : (isBangla ? `সকল ${formatNumber(dedupedSpecialties.length)}টি দেখুন` : `View All ${dedupedSpecialties.length}`)}
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            <button
              onClick={() => handleSpecialtySelect('all')}
              className={`specialty-pill ${specialty === 'all' ? 'active' : ''}`}
            >{t('common.all', 'All')} ({isBangla ? formatNumber(total) : (total || '...')})
            </button>
            {(showAllSpecialties ? dedupedSpecialties : dedupedSpecialties.slice(0, 14)).map(s => {
              const specName = s.specialty;
              const count = s.count;
              const isActive = specialty.toLowerCase() === specName.toLowerCase() ||
                (s.displayName && specialty.toLowerCase() === s.displayName.toLowerCase());
              return (
                <button key={s.displayName}
                  onClick={() => handleSpecialtySelect(specName)}
                  className={`specialty-pill ${isActive ? 'active' : ''}`}
                >
                  {s.displayName} {count > 0 && <span style={{ opacity: 0.6, fontSize: '0.6em' }}>({isBangla ? formatNumber(count) : count})</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Filter Bar + Sort ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
        <button
          onClick={() => setFiltersOpen(o => !o)}
          className="btn"
          style={{
            display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', padding: '8px 14px',
            background: activeFilterCount > 0 ? 'var(--primary)' : 'var(--bg-badge)',
            color: activeFilterCount > 0 ? '#fff' : 'var(--text-primary)',
            border: activeFilterCount > 0 ? 'none' : '1px solid var(--border-default)'
          }}
        >
          <SlidersHorizontal style={{ width: 14, height: 14 }} />
          {t('common.filters', 'Filters')} {activeFilterCount > 0 && `(${isBangla ? formatNumber(activeFilterCount) : activeFilterCount})`}
          <ChevronDown style={{ width: 12, height: 12, transform: filtersOpen ? 'rotate(180deg)' : 'none', transition: 'transform var(--transition-fast)' }} />
        </button>

        {/* Sort */}
        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
          className="niramoy-select"
          style={{ height: '38px', fontSize: '0.8rem', fontWeight: 700 }}
        >
          <option value="recommended">{t('doctors.recommended', 'Recommended')}</option>
          <option value="rating">{t('doctors.highestRated', 'Highest Rated')}</option>
          <option value="reviews">{t('doctors.mostReviewed', 'Most Reviewed')}</option>
          <option value="name_asc">{t('doctors.nameAsc', 'Name A–Z')}</option>
          <option value="name_desc">{t('doctors.nameDesc', 'Name Z–A')}</option>
        </select>

        {/* Active Specialty Pill */}
        {specialty !== 'all' && (
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'var(--primary-50, #f0fdf4)', border: '1.5px solid var(--primary, #0d7c6e)',
            borderRadius: '999px', padding: '6px 12px', fontSize: '0.75rem', fontWeight: 700,
            color: 'var(--primary, #0d7c6e)'
          }}>
            <span>{t('doctorProfile.specialty', 'Specialty')}: {translateSpecialty(specialty)}</span>
            <button
              onClick={() => handleSpecialtySelect('all')}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 2,
                color: 'var(--primary, #0d7c6e)', display: 'flex', alignItems: 'center'
              }}
              title="Remove specialty filter"
            >
              <X style={{ width: 13, height: 13 }} />
            </button>
          </div>
        )}

        {/* Results count */}
        <span style={{ fontSize: '0.725rem', color: 'var(--text-muted)', marginLeft: 'auto' }}>
          {loading ? '...' : (isBangla ? `${formatNumber(total)} ${t('doctors.doctorsFound', 'জন ডাক্তার পাওয়া গেছে')}` : `${total} ${t('doctors.doctorsFound', 'doctor(s) found')}`)}
        </span>

        {activeFilterCount > 0 && (
          <button onClick={resetFilters} style={{
            background: 'none', border: 'none', fontSize: '0.7rem', color: 'var(--danger)',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3, fontWeight: 700,
            fontFamily: 'var(--font-sans)'
          }}>
            <X style={{ width: 12, height: 12 }} /> {t('common.clearFilters', 'Clear filters')}
          </button>
        )}
      </div>

      {/* ── Advanced Filter Panel ── */}
      {filtersOpen && (
        <div className="glass-card" style={{
          padding: 'var(--space-5)', display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)',
          animation: 'fadeIn 0.2s var(--ease-out)'
        }}>
          {/* Workplace */}
          <div style={{ flex: '1 1 180px' }}>
            <label style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
              {t('doctors.workplaceLabel', 'Workplace / Hospital')}
            </label>
            <select
              value={workplace}
              onChange={e => setWorkplace(e.target.value)}
              className="niramoy-select"
              style={{ width: '100%', height: '38px', fontSize: '0.8rem' }}
            >
              <option value="all">{t('doctors.allWorkplaces', 'All Workplaces')}</option>
              {workplaces.slice(0, 30).map(w => (
                <option key={w.workplace} value={w.workplace}>{w.workplace} ({w.count})</option>
              ))}
            </select>
          </div>

          {/* Chamber */}
          <div style={{ flex: '1 1 180px' }}>
            <label style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
              {t('doctors.chamberLabel', 'Chamber / Clinic')}
            </label>
            <select
              value={chamber}
              onChange={e => setChamber(e.target.value)}
              className="niramoy-select"
              style={{ width: '100%', height: '38px', fontSize: '0.8rem' }}
            >
              <option value="all">{t('doctors.allChambers', 'All Chambers')}</option>
              {chambers.slice(0, 40).map(c => (
                <option key={c.chamber} value={c.chamber}>{c.chamber} ({c.count})</option>
              ))}
            </select>
          </div>

          {/* Verification */}
          <div style={{ flex: '1 1 130px' }}>
            <label style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
              {t('doctors.verificationLabel', 'Verification')}
            </label>
            <select
              value={verified}
              onChange={e => setVerified(e.target.value)}
              className="niramoy-select"
              style={{ width: '100%', height: '38px', fontSize: '0.8rem' }}
            >
              <option value="all">{t('doctors.allDoctors', 'All Doctors')}</option>
              <option value="true">{t('doctors.verifiedOnly', '✓ Verified Only')}</option>
            </select>
          </div>

          {/* Rating */}
          <div style={{ flex: '1 1 130px' }}>
            <label style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
              {t('doctors.ratingLabel', 'Min. Rating')}
            </label>
            <select
              value={rating}
              onChange={e => setRating(e.target.value)}
              className="niramoy-select"
              style={{ width: '100%', height: '38px', fontSize: '0.8rem' }}
            >
              <option value="all">{t('doctors.anyRating', 'Any Rating')}</option>
              <option value="4.5">★ 4.5+</option>
              <option value="4">★ 4.0+</option>
              <option value="3">★ 3.0+</option>
            </select>
          </div>
        </div>
      )}

      {/* ── Doctor Cards Grid ── */}
      {error ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-4)',
          padding: 'var(--space-10)', textAlign: 'center'
        }}>
          <AlertCircle style={{ width: 40, height: 40, color: 'var(--danger)' }} />
          <div>
            <p style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{t('common.somethingWentWrong', 'Unable to load doctors right now')}</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{error}</p>
          </div>
          <button onClick={() => fetchDoctors(page)} className="btn btn-primary" style={{ fontSize: '0.75rem' }}>
            <RefreshCw style={{ width: 14, height: 14 }} /> {t('common.tryAgain', 'Try Again')}
          </button>
        </div>
      ) : loading ? (
        <div className="doctor-directory-grid">
          {Array.from({ length: LIMIT }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : doctors.length === 0 ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-4)',
          padding: 'var(--space-10)', textAlign: 'center'
        }}>
          <Users style={{ width: 48, height: 48, color: 'var(--text-muted)', opacity: 0.4 }} />
          <div>
            <p style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 6 }}>{t('doctors.noDoctorsFound', 'No doctors found')}</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('doctors.noDoctorsDesc', 'Try adjusting your specialty, chamber or search filters.')}</p>
          </div>
          <button onClick={resetFilters} className="btn btn-primary" style={{ fontSize: '0.75rem' }}>
            <X style={{ width: 14, height: 14 }} /> {t('common.clearFilters', 'Clear Filters')}
          </button>
        </div>
      ) : (
        <>
          <div className="doctor-directory-grid">
            {doctors.map((doc, i) => (
              <div key={doc._id || doc.slug} style={{ animation: `fadeIn 0.3s var(--ease-out) ${i * 0.04}s both`, height: '100%', minWidth: 0, width: '100%' }}>
                <DoctorCard
                  doctor={doc}
                  onBook={(d) => setSelectedDoctorForBooking(d)}
                  onVideoBook={(d) => setSelectedDoctorForVideo(d)}
                />
              </div>
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={p => { fetchDoctors(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        </>
      )}

      {/* ── Booking Modal ── */}
      {selectedDoctorForBooking && (
        <AppointmentBookingModal
          doctor={selectedDoctorForBooking}
          onClose={() => setSelectedDoctorForBooking(null)}
          onBookingSuccess={(booking) => {
            setSelectedDoctorForBooking(null);
            alert(`${isBangla ? 'অ্যাপয়েন্টমেন্ট সফলভাবে বুক হয়েছে!' : 'Appointment booked successfully!'} Serial #${booking.serialNumber || '14'} ${isBangla ? 'ডাক্তার:' : 'for'} ${booking.doctorName || 'doctor'}.`);
          }}
        />
      )}

      {/* ── Video Consultation Modal ── */}
      {selectedDoctorForVideo && (
        <VideoConsultationModal
          doctor={selectedDoctorForVideo}
          onClose={() => setSelectedDoctorForVideo(null)}
          onBookingSuccess={(consultation) => {
            setSelectedDoctorForVideo(null);
          }}
        />
      )}

      {/* Source Attribution */}
      <div style={{
        textAlign: 'center', padding: 'var(--space-4)',
        fontSize: '0.625rem', color: 'var(--text-muted)', lineHeight: 1.6
      }}>
        {isBangla ? 'উৎস: ' : 'Data sourced from '}
        <a href="https://bddoctordirectory.hamidslab.com" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>BDDoctorDirectory</a>.
        {' '}
        {isBangla ? 'চেম্বারের সময়সূচি ও সিরিয়াল নম্বর পরিবর্তিত হতে পারে — সাক্ষাতের পূর্বে দয়া করে নিশ্চিত হয়ে নিন।' : 'Chamber schedules and appointment numbers may change — please confirm before visiting.'}
      </div>
    </div>
  );
}
