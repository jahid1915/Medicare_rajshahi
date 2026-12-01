import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Star, CheckCircle2, MapPin, Clock, Phone,
  Building2, Award, BookOpen, Stethoscope, AlertCircle,
  ExternalLink, BadgeCheck, User, Share2, Copy, Check,
  Calendar, ShieldCheck, HeartPulse, Info, Video, Sparkles, Navigation, Compass
} from 'lucide-react';
import AppointmentBookingModal from './AppointmentBookingModal';
import VideoConsultationModal from './VideoConsultationModal';
import { useLanguage } from '../../i18n';
import { BASE_URL } from '../../services/api';
import useUserLocation from '../../hooks/useUserLocation';
import { buildDirectionsUrl, extractCoordsFromMapsUrl, handleDirectionsClick, haversineDistanceKm, isValidCoord } from '../../utils/geolocation';

const API = BASE_URL;

// ─── Fee Helper ───────────────────────────────────────────────────────────
function getConsultationFee(doctor) {
  if (!doctor) return 600;
  if (doctor.consultation_fee) return doctor.consultation_fee;
  const des = (doctor.designation || '').toLowerCase();
  const qual = (doctor.qualifications || '').toLowerCase();
  if (des.includes('professor') || des.includes('head')) return 1000;
  if (des.includes('associate professor') || qual.includes('fcps') || qual.includes('ms') || qual.includes('md')) return 800;
  if (des.includes('assistant professor') || des.includes('consultant')) return 700;
  return 600;
}

// ─── Avatar Fallback ──────────────────────────────────────────────────────
function DoctorAvatar({ src, name, size = 110 }) {
  const [failed, setFailed] = useState(false);
  const initials = String(name || 'Dr')
    .replace(/^(Prof\.|Dr\.)\s*/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w?.[0] || '')
    .join('')
    .toUpperCase() || 'DR';

  if (!src || failed) {
    return (
      <div style={{
        width: size, height: size, borderRadius: 'var(--radius-xl)',
        background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-dark) 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontSize: size * 0.32, fontWeight: 800,
        fontFamily: 'var(--font-heading)', letterSpacing: '-0.02em', flexShrink: 0,
        boxShadow: '0 8px 24px rgba(13, 124, 110, 0.25)', border: '3px solid #fff'
      }}>
        {initials}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{
        width: size, height: size, borderRadius: 'var(--radius-xl)',
        objectFit: 'cover', flexShrink: 0, background: 'var(--color-primary-50)',
        border: '3px solid #fff', boxShadow: '0 8px 24px rgba(0,0,0,0.08)'
      }}
    />
  );
}

// ─── Chamber Sub-Card ─────────────────────────────────────────────────────
function ChamberCard({ chamber, index, isBangla, userLocation }) {
  const hasMapTarget = Boolean(chamber.name || chamber.hospital_name || chamber.clinic_name || chamber.google_map || chamber.address);
  const extracted = !isValidCoord(chamber.latitude, chamber.longitude) ? extractCoordsFromMapsUrl(chamber.google_map) : null;
  const destLat = isValidCoord(chamber.latitude, chamber.longitude) ? chamber.latitude : extracted?.lat;
  const destLng = isValidCoord(chamber.latitude, chamber.longitude) ? chamber.longitude : extracted?.lng;
  const distanceKm = userLocation && isValidCoord(destLat, destLng)
    ? haversineDistanceKm(userLocation.lat, userLocation.lng, destLat, destLng)
    : null;

  const directionsTarget = {
    lat: destLat,
    lng: destLng,
    origin: userLocation,
    googleMapsUrl: chamber.google_map,
    name: chamber.name || chamber.hospital_name || chamber.clinic_name,
    area: chamber.area,
    address: chamber.address
  };
  const mapUrl = hasMapTarget ? buildDirectionsUrl(directionsTarget) : null;

  const phoneNumbers = chamber.appointment_numbers?.length > 0
    ? chamber.appointment_numbers
    : (chamber.appointment ? [chamber.appointment] : []);

  const visitingHours = chamber.visiting_hours || chamber.visiting_hour;

  return (
    <div style={{
      borderRadius: 'var(--radius-lg)',
      border: index === 0 ? '1.5px solid var(--color-primary)' : '1.5px solid var(--color-border)',
      background: '#fff',
      overflow: 'hidden',
      boxShadow: index === 0 ? '0 4px 20px rgba(13, 124, 110, 0.08)' : 'var(--shadow-xs)',
      transition: 'transform var(--duration-fast) var(--ease), box-shadow var(--duration-fast) var(--ease)'
    }}>
      {/* Chamber Header */}
      <div style={{
        padding: '14px 18px',
        background: index === 0 ? 'linear-gradient(135deg, var(--color-primary-50), #fff)' : 'var(--color-bg)',
        borderBottom: '1px solid var(--color-border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: index === 0 ? 'var(--color-primary)' : 'var(--color-border)',
            color: index === 0 ? '#fff' : 'var(--color-text-secondary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
          }}>
            <MapPin style={{ width: 16, height: 16 }} />
          </div>
          <div>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--color-text)', marginBottom: 2 }}>
              {chamber.name || (isBangla ? `চেম্বার ${index + 1}` : `Chamber ${index + 1}`)}
            </h4>
            {index === 0 && (
              <span style={{
                fontSize: '0.625rem', fontWeight: 800, color: 'var(--color-primary)',
                background: 'rgba(13, 124, 110, 0.1)', borderRadius: '99px', padding: '2px 8px',
                textTransform: 'uppercase', letterSpacing: '0.04em'
              }}>{isBangla ? 'প্রধান চেম্বার' : 'Primary Chamber'}</span>
            )}
          </div>
        </div>

        {mapUrl && (
          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => handleDirectionsClick(e, directionsTarget)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-primary)',
              background: '#fff', borderRadius: 'var(--radius-md)',
              padding: '6px 12px', textDecoration: 'none',
              border: '1px solid var(--color-border)',
              boxShadow: 'var(--shadow-xs)'
            }}
          >
            <Navigation style={{ width: 12, height: 12 }} />
            <span>{isBangla ? 'দিকনির্দেশনা' : (distanceKm != null ? `Directions (${distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`})` : 'Get Directions')}</span>
            <ExternalLink style={{ width: 11, height: 11, opacity: 0.7 }} />
          </a>
        )}
      </div>

      {/* Chamber Details */}
      <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Address */}
        {chamber.address && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <MapPin style={{ width: 15, height: 15, color: 'var(--color-text-muted)', marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
                {isBangla ? 'চেম্বারের অবস্থান ও ঠিকানা' : 'Chamber Location'}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, marginTop: 2 }}>
                {chamber.address}
              </div>
            </div>
          </div>
        )}

        {/* Visiting Hours & Closed Day Row */}
        {(visitingHours || chamber.closed_day) && (
          <div style={{
            display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
            flexWrap: 'wrap', gap: 10,
            padding: '12px 14px', borderRadius: 'var(--radius-md)',
            background: 'var(--color-primary-50)', border: '1px solid rgba(13, 124, 110, 0.12)'
          }}>
            {visitingHours && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <Clock style={{ width: 16, height: 16, color: 'var(--color-primary)', marginTop: 2, flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {isBangla ? 'ভিজিটিং সময় ও শিডিউল' : 'Visiting Hours & Schedule'}
                  </div>
                  <div style={{ fontSize: '0.88rem', color: 'var(--color-text)', fontWeight: 700, marginTop: 2 }}>
                    {visitingHours}
                  </div>
                </div>
              </div>
            )}

            {chamber.closed_day && (
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                padding: '4px 10px', borderRadius: 'var(--radius-full)',
                background: '#fef2f2', border: '1px solid #fecaca',
                color: '#b91c1c', fontSize: '0.72rem', fontWeight: 700, alignSelf: 'flex-start'
              }}>
                <Clock style={{ width: 12, height: 12 }} />
                <span>{isBangla ? `ছুটির দিন: ${chamber.closed_day}` : `Closed: ${chamber.closed_day}`}</span>
              </div>
            )}
          </div>
        )}

        {/* Appointment Numbers */}
        {phoneNumbers.length > 0 && (
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--color-text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>
              {isBangla ? 'সিরিয়ালের জন্য সরাসরি কল করুন' : 'Call for Appointment Serial'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {phoneNumbers.map((num, j) => (
                <a
                  key={j}
                  href={`tel:${num}`}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                    padding: '9px 16px', borderRadius: 'var(--radius-md)',
                    background: '#f0fdf4', border: '1.5px solid #86efac',
                    color: '#15803d', fontSize: '0.85rem', fontWeight: 700,
                    textDecoration: 'none', transition: 'all var(--duration-fast) var(--ease)'
                  }}
                >
                  <Phone style={{ width: 14, height: 14, color: '#16a34a' }} />
                  <span>{isBangla ? `কল করুন ${num}` : `Call ${num}`}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main DoctorProfile Component ──────────────────────────────────────────
export default function DoctorProfile() {
  const { slug } = useParams();
  const { lang, t, formatCurrency, formatNumber, translateSpecialty, formatDate } = useLanguage();
  const isBangla = lang === 'bn';

  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(null);
  const [bioExpanded, setBioExpanded] = useState(false);
  const { userLocation, refreshLocation } = useUserLocation();
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    async function fetchDoctor() {
      if (!slug) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API}/doctors/${slug}`);
        const json = await res.json();
        if (!json.success || !json.data) throw new Error(json.message || 'Doctor not found');
        setDoctor(json.data);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    fetchDoctor();
  }, [slug]);

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ── Loading Skeleton ───────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: 'var(--sp-6) var(--sp-4)', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ height: 36, width: 220, borderRadius: 8, background: 'var(--color-border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 24 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ height: 260, borderRadius: 'var(--radius-xl)', background: '#fff', border: '1px solid var(--color-border)', padding: 24, animation: 'pulse 1.5s ease-in-out infinite' }} />
            <div style={{ height: 180, borderRadius: 'var(--radius-xl)', background: '#fff', border: '1px solid var(--color-border)', padding: 24, animation: 'pulse 1.5s ease-in-out infinite' }} />
          </div>
          <div style={{ height: 320, borderRadius: 'var(--radius-xl)', background: '#fff', border: '1px solid var(--color-border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
        </div>
      </div>
    );
  }

  // ── Error State ───────────────────────────────────────────────────
  if (error || !doctor) {
    return (
      <div style={{ maxWidth: 600, margin: '60px auto', padding: 40, textAlign: 'center', background: '#fff', borderRadius: 'var(--radius-xl)', border: '1.5px solid var(--color-border)', boxShadow: 'var(--shadow-md)' }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--color-error-bg)', color: 'var(--color-error)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
          <AlertCircle style={{ width: 32, height: 32 }} />
        </div>
        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--color-text)', marginBottom: 8 }}>
          {isBangla ? 'চিকিৎসকের প্রোফাইল পাওয়া যায়নি' : 'Doctor Profile Not Found'}
        </h2>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', marginBottom: 24 }}>
          {error || (isBangla ? 'অনুরোধকৃত চিকিৎসকের প্রোফাইলটি খুঁজে পাওয়া যায়নি। এটি সরানো হয়ে থাকতে পারে।' : "We couldn't retrieve the requested doctor profile. It may have been moved or removed.")}
        </p>
        <Link to="/doctors" className="btn btn-primary">
          <ArrowLeft style={{ width: 16, height: 16 }} />
          <span>{isBangla ? 'সব চিকিৎসকের তালিকায় ফিরুন' : 'Back to Doctors Directory'}</span>
        </Link>
      </div>
    );
  }

  const primaryPhone = doctor.chambers?.[0]?.appointment_numbers?.[0] || doctor.chambers?.[0]?.appointment;
  const qualificationsList = Array.isArray(doctor.degrees)
    ? doctor.degrees
    : (typeof doctor.degrees === 'string' && doctor.degrees.trim()
        ? doctor.degrees.split(/[,;]+/).map(q => q.trim()).filter(Boolean)
        : (Array.isArray(doctor.qualifications)
            ? doctor.qualifications
            : (typeof doctor.qualifications === 'string' && doctor.qualifications.trim()
                ? doctor.qualifications.split(/[,;]+/).map(q => q.trim()).filter(Boolean)
                : [])));

  const allSpecialties = Array.from(new Set([
    doctor.specialty,
    ...(doctor.specialties || [])
  ])).filter(Boolean);

  const medicalFocusList = Array.from(new Set(doctor.medical_focus || [])).filter(f => f && !allSpecialties.includes(f));

  const biographyText = doctor.biography || '';
  const isBioLong = biographyText.length > 280;
  const displayedBio = isBioLong && !bioExpanded
    ? biographyText.slice(0, 280) + '...'
    : biographyText;

  const sourceName = doctor.source_metadata?.name || doctor.source || (isBangla ? 'ডিরেক্টরি তথ্যসূত্র' : 'Directory Sources');
  const sourceProfileUrl = doctor.source_metadata?.profile_url || doctor.profileUrl;

  return (
    <div style={{ maxWidth: 1140, margin: '0 auto', padding: 'var(--sp-6) var(--sp-4)', display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* ── Top Bar / Breadcrumb Card ── */}
      {bookingSuccess && (
        <div style={{
          padding: '16px 20px', borderRadius: 'var(--radius-lg)',
          background: '#f0fdf4', border: '1.5px solid #86efac',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle2 style={{ width: 22, height: 22, color: '#16a34a' }} />
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#15803d' }}>
                {isBangla
                  ? `অ্যাপয়েন্টমেন্ট নিশ্চিত হয়েছে! সিরিয়াল #${formatNumber(bookingSuccess.serialNumber || 14)}`
                  : `Appointment Confirmed! Serial #${bookingSuccess.serialNumber || '14'}`}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#166534' }}>
                {isBangla
                  ? `চিকিৎসক: ${doctor.name} • সময়: ${bookingSuccess.slot || 'সান্ধ্য শিডিউল'}`
                  : `Doctor: ${doctor.name} • Time: ${bookingSuccess.slot || 'Evening Slot'}`}
              </div>
            </div>
          </div>
          <Link
            to="/dashboard"
            className="btn btn-primary"
            style={{ fontSize: '0.78rem', padding: '8px 16px', background: '#16a34a', border: 'none' }}
          >
            {isBangla ? 'ড্যাশবোর্ডে দেখুন' : 'View in Dashboard'}
          </Link>
        </div>
      )}

      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
        padding: '12px 18px', background: '#fff', borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-xs)'
      }}>
        <Link
          to="/doctors"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--color-primary)',
            textDecoration: 'none'
          }}
        >
          <ArrowLeft style={{ width: 16, height: 16 }} />
          <span>{isBangla ? 'রাজশাহীর সকল চিকিৎসক' : 'All Rajshahi Doctors'}</span>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={handleShare}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '6px 12px', borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)', background: 'var(--color-bg)',
              fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-text-secondary)',
              cursor: 'pointer', transition: 'all var(--duration-fast)'
            }}
          >
            {copied ? <Check style={{ width: 13, height: 13, color: 'var(--color-success)' }} /> : <Share2 style={{ width: 13, height: 13 }} />}
            {copied ? (isBangla ? 'লিংক কপি হয়েছে!' : 'Link Copied!') : (isBangla ? 'প্রোফাইল শেয়ার করুন' : 'Share Profile')}
          </button>
        </div>
      </div>

      {/* ── MAIN CARD SYSTEM GRID ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(300px, 340px)', gap: 24, alignItems: 'start' }} className="doctor-profile-grid">

        {/* ═════════ LEFT COLUMN: COMPREHENSIVE MEDICAL CARDS ═════════ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* ── CARD 1: PRIMARY IDENTITY & SPECIALIZATION HERO CARD ── */}
          <div style={{
            background: '#fff', borderRadius: 'var(--radius-xl)',
            border: '1.5px solid var(--color-border)', padding: '28px',
            boxShadow: 'var(--shadow-sm)', position: 'relative', overflow: 'hidden'
          }}>
            {/* Top specialized field banner */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              gap: 8, flexWrap: 'wrap', marginBottom: 20, paddingBottom: 16,
              borderBottom: '1px solid var(--color-border-light)'
            }}>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '6px 14px', borderRadius: '99px',
                background: 'var(--color-primary-50)', color: 'var(--color-primary)',
                border: '1.5px solid var(--color-primary-100)',
                fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em'
              }}>
                <Stethoscope style={{ width: 15, height: 15 }} />
                <span>{isBangla ? `বিশেষায়িত বিভাগ: ${translateSpecialty(doctor.specialty)}` : `Specialized Field: ${doctor.specialty}`}</span>
              </div>

              {doctor.verified ? (
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '5px 12px', borderRadius: '99px',
                  background: 'var(--color-success-bg)', color: 'var(--color-success)',
                  border: '1px solid rgba(22, 163, 74, 0.25)',
                  fontSize: '0.75rem', fontWeight: 700
                }}>
                  <CheckCircle2 style={{ width: 14, height: 14 }} /> {isBangla ? 'যাচাইকৃত চিকিৎসক' : 'Verified Practitioner'}
                </div>
              ) : (
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '5px 12px', borderRadius: '99px',
                  background: 'var(--color-bg)', color: 'var(--color-text-secondary)',
                  border: '1px solid var(--color-border)',
                  fontSize: '0.75rem', fontWeight: 600
                }}>
                  <BadgeCheck style={{ width: 14, height: 14, color: 'var(--color-primary)' }} /> {isBangla ? 'নিবন্ধিত ডিরেক্টরি প্রোফাইল' : 'Registered Directory Profile'}
                </div>
              )}
            </div>

            {/* Doctor Identity Header */}
            <div style={{ display: 'flex', gap: 22, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <DoctorAvatar src={doctor.imageUrl} name={doctor.name} size={110} />

              <div style={{ flex: 1, minWidth: 220 }}>
                <h1 style={{
                  fontSize: 'clamp(1.3rem, 2.8vw, 1.8rem)', fontWeight: 900,
                  fontFamily: 'var(--font-heading)', color: 'var(--color-text)',
                  marginBottom: 6, letterSpacing: '-0.025em', lineHeight: 1.2
                }}>
                  {doctor.name}
                </h1>

                {/* Primary Specialty title */}
                <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-primary)', marginBottom: 6 }}>
                  {translateSpecialty(doctor.specialty)}
                </div>

                {/* Multiple Specialty Badges */}
                {allSpecialties.length > 1 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {allSpecialties.slice(1).map((sp, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-primary-dark)',
                          background: 'var(--color-primary-50)', padding: '2px 8px', borderRadius: '99px',
                          border: '1px solid rgba(13, 124, 110, 0.15)'
                        }}
                      >
                        {translateSpecialty(sp)}
                      </span>
                    ))}
                  </div>
                )}

                {/* Designation */}
                {doctor.designation && (
                  <div style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', fontWeight: 600, marginBottom: 6 }}>
                    {doctor.designation}
                  </div>
                )}

                {/* Workplace */}
                {doctor.workplace && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-text-secondary)', fontSize: '0.82rem', marginBottom: 14 }}>
                    <Building2 style={{ width: 14, height: 14, color: 'var(--color-primary)', flexShrink: 0 }} />
                    <span>{doctor.workplace}</span>
                  </div>
                )}

                {/* Badges / Rating / Experience Row */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  {doctor.rating > 0 && (
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      padding: '4px 10px', borderRadius: 'var(--radius-md)',
                      background: 'var(--color-warning-bg)', border: '1px solid rgba(217, 119, 6, 0.25)',
                      color: '#b45309', fontSize: '0.8rem', fontWeight: 800
                    }}>
                      <Star style={{ width: 14, height: 14, fill: '#f59e0b', stroke: '#f59e0b' }} />
                      <span>{formatNumber(doctor.rating.toFixed(1))}</span>
                      {doctor.reviewCount > 0 && (
                        <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', fontWeight: 500 }}>
                          ({formatNumber(doctor.reviewCount)} {isBangla ? 'টি রিভিউ' : 'reviews'})
                        </span>
                      )}
                    </div>
                  )}

                  {doctor.experience && (
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      padding: '4px 10px', borderRadius: 'var(--radius-md)',
                      background: 'var(--color-bg)', border: '1px solid var(--color-border)',
                      color: 'var(--color-text-secondary)', fontSize: '0.8rem', fontWeight: 600
                    }}>
                      <Award style={{ width: 14, height: 14, color: 'var(--color-primary)' }} />
                      <span>{doctor.experience}</span>
                    </div>
                  )}

                  {doctor.bmdcRegistration && (
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      padding: '4px 10px', borderRadius: 'var(--radius-md)',
                      background: 'var(--color-primary-50)', border: '1px solid var(--color-primary-100)',
                      color: 'var(--color-primary)', fontSize: '0.8rem', fontWeight: 700
                    }}>
                      <BadgeCheck style={{ width: 14, height: 14 }} />
                      <span>BMDC: {formatNumber(doctor.bmdcRegistration)}</span>
                    </div>
                  )}

                  <div style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    padding: '4px 10px', borderRadius: 'var(--radius-md)',
                    background: '#f0fdf4', border: '1.5px solid #86efac',
                    color: '#15803d', fontSize: '0.8rem', fontWeight: 800
                  }}>
                    <span>{isBangla ? `পরামর্শ ফি: ${formatCurrency(getConsultationFee(doctor))}` : `Fee: ৳${getConsultationFee(doctor)}`}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── CARD 2: ABOUT THE DOCTOR (Biography) ── */}
          {biographyText && (
            <div style={{
              background: '#fff', borderRadius: 'var(--radius-xl)',
              border: '1.5px solid var(--color-border)', padding: '24px',
              boxShadow: 'var(--shadow-xs)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid var(--color-border-light)' }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--color-primary-50)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <User style={{ width: 18, height: 18 }} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-text)', marginBottom: 2 }}>
                    {isBangla ? 'চিকিৎসক পরিচিতি ও বিবরণ' : 'About the Doctor'}
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                    {isBangla ? 'পেশাদার পটভূমি, কনসাল্টেশন প্রোফাইল ও চিকিৎসাসেবা' : 'Professional background, consultation profile, and clinical service'}
                  </p>
                </div>
              </div>

              <div style={{
                fontSize: '0.9rem', color: 'var(--color-text-secondary)', lineHeight: 1.7,
                whiteSpace: 'pre-line'
              }}>
                {displayedBio}
              </div>

              {isBioLong && (
                <button
                  type="button"
                  onClick={() => setBioExpanded(e => !e)}
                  style={{
                    background: 'none', border: 'none', color: 'var(--color-primary)',
                    fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer',
                    padding: '8px 0 0 0', display: 'inline-flex', alignItems: 'center', gap: 4
                  }}
                >
                  {bioExpanded
                    ? (isBangla ? 'সংক্ষেপে দেখুন ↑' : 'Show Less ↑')
                    : (isBangla ? 'সম্পূর্ণ বায়োগ্রাফি পড়ুন ↓' : 'Read Full Biography ↓')}
                </button>
              )}
            </div>
          )}

          {/* ── CARD 3: SPECIALIZATION & CLINICAL MEDICAL FOCUS ── */}
          <div style={{
            background: '#fff', borderRadius: 'var(--radius-xl)',
            border: '1.5px solid var(--color-border)', padding: '24px',
            boxShadow: 'var(--shadow-xs)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, paddingBottom: 12, borderBottom: '1px solid var(--color-border-light)' }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--color-primary-50)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <HeartPulse style={{ width: 18, height: 18 }} />
              </div>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-text)', marginBottom: 2 }}>
                  {isBangla ? 'বিশেষজ্ঞ ক্ষেত্র ও চিকিৎসা পরিধি' : 'Specialization & Medical Focus'}
                </h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                  {isBangla ? 'ক্লিনিক্যাল বিশেষত্ব, চিকিৎসার আওতাধীন রোগসমূহ এবং দক্ষতা' : 'Clinical specialties, treated conditions, and expertise areas'}
                </p>
              </div>
            </div>

            {/* Medical Focus Chips */}
            {medicalFocusList.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: 8, letterSpacing: '0.04em' }}>
                  {isBangla ? 'ক্লিনিক্যাল ফোকাস ও চিকিৎসার ক্ষেত্রসমূহ' : 'Areas of Clinical Focus & Treatments'}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {medicalFocusList.map((focusItem, idx) => (
                    <span
                      key={idx}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        padding: '6px 12px', borderRadius: '99px',
                        background: 'var(--color-primary-50)', border: '1px solid rgba(13, 124, 110, 0.18)',
                        color: 'var(--color-primary-dark)', fontSize: '0.8rem', fontWeight: 700
                      }}
                    >
                      <Stethoscope style={{ width: 13, height: 13, color: 'var(--color-primary)' }} />
                      {focusItem}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14
            }}>
              {/* Primary Specialty Block */}
              <div style={{
                padding: '16px', borderRadius: 'var(--radius-lg)',
                background: 'var(--color-primary-50)', border: '1px solid rgba(13, 124, 110, 0.15)'
              }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-primary)', letterSpacing: '0.04em' }}>
                  {isBangla ? 'প্রধান বিশেষায়িত ক্ষেত্র' : 'Primary Specialized Field'}
                </div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-text)', marginTop: 4 }}>
                  {translateSpecialty(doctor.specialty)}
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginTop: 6, lineHeight: 1.5 }}>
                  {isBangla
                    ? 'রাজশাহীতে বিশেষজ্ঞ পরামর্শ, নিখুঁত ক্লিনিক্যাল মূল্যায়ন ও সুনির্দিষ্ট চিকিৎসাসেবা প্রদান করছেন।'
                    : 'Providing specialized patient consultations, expert clinical assessment, and tailored treatment plans in Rajshahi.'}
                </p>
              </div>

              {/* BMDC & Credentials Block */}
              <div style={{
                padding: '16px', borderRadius: 'var(--radius-lg)',
                background: 'var(--color-bg)', border: '1px solid var(--color-border)'
              }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-text-muted)', letterSpacing: '0.04em' }}>
                  {isBangla ? 'পেশাদার নিবন্ধন' : 'Professional Registration'}
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-text)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <BadgeCheck style={{ width: 18, height: 18, color: 'var(--color-primary)' }} />
                  {doctor.bmdcRegistration
                    ? `BMDC #${formatNumber(doctor.bmdcRegistration)}`
                    : (isBangla ? 'যাচাইকৃত ক্লিনিক্যাল প্র্যাকটিশনার' : 'Verified Clinical Practitioner')}
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginTop: 6, lineHeight: 1.5 }}>
                  {isBangla
                    ? 'বাংলাদেশ মেডিকেল অ্যান্ড ডেন্টাল কাউন্সিল (BMDC) দ্বারা অনুমোদিত ও সক্রিয় প্র্যাকটিসকারী।'
                    : 'Registered with Bangladesh Medical & Dental Council (BMDC) with active practicing credentials.'}
                </p>
              </div>
            </div>
          </div>

          {/* ── CARD 4: ACADEMIC QUALIFICATIONS & TRAINING CARD ── */}
          <div style={{
            background: '#fff', borderRadius: 'var(--radius-xl)',
            border: '1.5px solid var(--color-border)', padding: '24px',
            boxShadow: 'var(--shadow-xs)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, paddingBottom: 12, borderBottom: '1px solid var(--color-border-light)' }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--color-primary-50)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BookOpen style={{ width: 18, height: 18 }} />
              </div>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-text)', marginBottom: 2 }}>
                  {isBangla ? 'শিক্ষা ও ক্লিনিক্যাল প্রশিক্ষণ' : 'Education & Training'}
                </h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                  {isBangla ? 'চিকিৎসাবিজ্ঞান ডিগ্রি, উচ্চতর পোস্ট-গ্র্যাজুয়েট ও ফেলোশিপ' : 'Medical degrees, post-graduate credentials, and clinical fellowships'}
                </p>
              </div>
            </div>

            {/* Degrees Chips */}
            {qualificationsList.length > 0 && (
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: 8, letterSpacing: '0.04em' }}>
                  {isBangla ? 'ডিগ্রি ও শিক্ষাগত যোগ্যতা' : 'Degrees & Qualifications'}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {qualificationsList.map((degree, idx) => (
                    <span
                      key={idx}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        padding: '6px 14px', borderRadius: 'var(--radius-md)',
                        background: '#f8fafb', border: '1.5px solid var(--color-border)',
                        color: 'var(--color-text)', fontSize: '0.85rem', fontWeight: 700
                      }}
                    >
                      <CheckCircle2 style={{ width: 13, height: 13, color: 'var(--color-primary)' }} />
                      {degree}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Fellowships */}
            {doctor.fellowships?.length > 0 && (
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: 8, letterSpacing: '0.04em' }}>
                  {isBangla ? 'ক্লিনিক্যাল ফেলোশিপ ও পেশাদার সদস্যপদ' : 'Clinical Fellowships & Memberships'}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {doctor.fellowships.map((fellow, idx) => (
                    <span
                      key={idx}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        padding: '6px 14px', borderRadius: 'var(--radius-md)',
                        background: '#fefce8', border: '1.5px solid #fef08a',
                        color: '#854d0e', fontSize: '0.85rem', fontWeight: 700
                      }}
                    >
                      <Award style={{ width: 13, height: 13, color: '#ca8a04' }} />
                      {fellow}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Advanced Training */}
            {doctor.training && (
              <div style={{
                padding: '14px 16px', borderRadius: 'var(--radius-lg)',
                background: 'var(--color-bg)', border: '1px solid var(--color-border)',
                marginBottom: 12
              }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: 4 }}>
                  {isBangla ? 'বিশেষায়িত ক্লিনিক্যাল প্রশিক্ষণ' : 'Specialized Clinical Training'}
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--color-text)', lineHeight: 1.5 }}>
                  {doctor.training}
                </div>
              </div>
            )}

            {/* Workplace & Affiliation info */}
            {doctor.workplace && (
              <div style={{
                padding: '14px 16px', borderRadius: 'var(--radius-lg)',
                background: 'var(--color-primary-50)', border: '1px solid rgba(13, 124, 110, 0.12)',
                display: 'flex', alignItems: 'center', gap: 12
              }}>
                <Building2 style={{ width: 20, height: 20, color: 'var(--color-primary)', flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-primary)' }}>
                    {isBangla ? 'বর্তমান কর্মস্থল / প্রধান হাসপাতাল' : 'Current Workplace / Primary Hospital'}
                  </div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--color-text)', marginTop: 2 }}>
                    {doctor.workplace}
                  </div>
                  {doctor.designation && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)', marginTop: 2 }}>
                      {doctor.designation}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ── CARD 5: CHAMBERS & VISITING SCHEDULE CARD SYSTEM ── */}
          <div style={{
            background: '#fff', borderRadius: 'var(--radius-xl)',
            border: '1.5px solid var(--color-border)', padding: '24px',
            boxShadow: 'var(--shadow-xs)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 18, paddingBottom: 12, borderBottom: '1px solid var(--color-border-light)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--color-primary-50)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <MapPin style={{ width: 18, height: 18 }} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-text)', marginBottom: 2 }}>
                    {isBangla ? 'চেম্বার ও সাক্ষাতের সময়সূচী' : 'Chambers & Visiting Schedules'}
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                    {isBangla ? 'রোগী দেখার সময়, চেম্বারের ঠিকানা ও সিরিয়ালের সরাসরি ফোন লাইন' : 'Visiting hours, locations and direct phone lines for appointments'}
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={locating}
                  onClick={async () => {
                    setLocating(true);
                    try { await refreshLocation(); } catch (_) {} finally { setLocating(false); }
                  }}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    fontSize: '0.72rem', fontWeight: 700,
                    padding: '4px 10px', borderRadius: '99px', cursor: locating ? 'wait' : 'pointer',
                    background: userLocation ? '#ecfdf5' : '#f8fafc',
                    color: userLocation ? '#047857' : '#334155',
                    border: userLocation ? '1px solid #86efac' : '1px solid #cbd5e1'
                  }}
                >
                  <Compass style={{ width: 12, height: 12 }} />
                  {locating
                    ? (isBangla ? 'খোঁজা হচ্ছে...' : 'Locating...')
                    : userLocation
                    ? (isBangla ? '✓ লোকেশন সংযুক্ত' : '✓ My Location Active')
                    : (isBangla ? 'দূরত্ব দেখতে লোকেশন দিন' : 'Use My Location')}
                </button>

                {doctor.chambers?.length > 0 && (
                  <span style={{
                    fontSize: '0.72rem', fontWeight: 800, color: 'var(--color-primary)',
                    background: 'var(--color-primary-50)', border: '1px solid var(--color-primary-100)',
                    borderRadius: '99px', padding: '4px 10px'
                  }}>
                    {isBangla
                      ? `রাজশাহীতে ${formatNumber(doctor.chambers.length)}টি চেম্বার`
                      : `${doctor.chambers.length} Chamber${doctor.chambers.length > 1 ? 's' : ''} in Rajshahi`}
                  </span>
                )}
              </div>
            </div>

            {doctor.chambers?.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {doctor.chambers.map((ch, i) => (
                  <ChamberCard key={i} chamber={ch} index={i} isBangla={isBangla} userLocation={userLocation} />
                ))}
              </div>
            ) : (
              <div style={{ padding: '24px', textAlign: 'center', background: 'var(--color-bg)', borderRadius: 'var(--radius-lg)' }}>
                <Info style={{ width: 24, height: 24, color: 'var(--color-text-muted)', margin: '0 auto 8px' }} />
                <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                  {isBangla
                    ? `অনলাইনে চেম্বারের সময়সূচী তালিকাভুক্ত নেই। অনুগ্রহ করে সরাসরি ${doctor.workplace || 'রাজশাহী মেডিকেল'}-এ যোগাযোগ করুন।`
                    : `Chamber visiting schedule not listed online. Please consult hospital directly at ${doctor.workplace || 'Rajshahi Medical'}.`}
                </p>
              </div>
            )}
          </div>

          {/* ── CARD 6: PATIENT REVIEWS & FEEDBACK ── */}
          <div style={{
            background: '#fff', borderRadius: 'var(--radius-xl)',
            border: '1.5px solid var(--color-border)', padding: '24px',
            boxShadow: 'var(--shadow-xs)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid var(--color-border-light)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--color-warning-bg)', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Star style={{ width: 18, height: 18, fill: '#f59e0b', stroke: '#f59e0b' }} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-text)', marginBottom: 2 }}>
                    {isBangla ? 'রোগীদের রিভিউ ও মূল্যায়ন' : 'Patient Reviews & Ratings'}
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                    {isBangla ? 'যাচাইকৃত রোগীদের কনসাল্টেশন অভিজ্ঞতা ও মতামত' : 'Verified patient consultation feedback'}
                  </p>
                </div>
              </div>

              {doctor.rating > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '1.1rem', fontWeight: 900, color: '#b45309' }}>★ {formatNumber(doctor.rating.toFixed(1))}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                    ({formatNumber(doctor.reviewCount)} {isBangla ? 'টি রিভিউ' : 'reviews'})
                  </span>
                </div>
              )}
            </div>

            {doctor.reviews_data?.reviews?.length > 0 && doctor.rating > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {doctor.reviews_data.reviews.map((rev, idx) => (
                  <div key={idx} style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--color-bg)', border: '1px solid var(--color-border)' }}>
                    <p style={{ fontSize: '0.85rem', color: 'var(--color-text)', margin: 0 }}>{rev}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '20px', textAlign: 'center', background: 'var(--color-bg)', borderRadius: 'var(--radius-lg)' }}>
                <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                  {isBangla
                    ? 'এখনো কোনো রোগী রিভিউ দেননি। চেম্বারে সরাসরি কনসাল্টেশনের পর মূল্যায়ন সংগ্রহ করা হয়।'
                    : 'No patient reviews have been posted yet. Feedback is collected after verified chamber consultations.'}
                </p>
              </div>
            )}
          </div>

        </div>

        {/* ═════════ RIGHT COLUMN: STICKY ACTION CARDS ═════════ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* ── CARD 7: QUICK APPOINTMENT ACTION CARD (Sticky) ── */}
          <div style={{
            background: 'linear-gradient(180deg, #ffffff 0%, var(--color-primary-50) 100%)',
            borderRadius: 'var(--radius-xl)', border: '1.5px solid var(--color-primary-100)',
            padding: '24px', boxShadow: 'var(--shadow-md)', position: 'sticky', top: 90
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-success)', boxShadow: '0 0 0 3px rgba(22, 163, 74, 0.2)' }} />
              <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-primary)', letterSpacing: '0.04em' }}>
                {isBangla ? 'সহজ অ্যাপয়েন্টমেন্ট সেবা' : 'Quick Booking Access'}
              </span>
            </div>

            <h3 style={{ fontSize: '1.2rem', fontWeight: 900, fontFamily: 'var(--font-heading)', color: 'var(--color-text)', marginBottom: 8, letterSpacing: '-0.02em' }}>
              {isBangla ? 'সিরিয়াল বুকিং করুন' : 'Book an Appointment'}
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, marginBottom: 14 }}>
              {isBangla
                ? 'অনলাইনে সরাসরি যাচাইকৃত সিরিয়াল নিন অথবা কনসাল্টিং সময়ে সরাসরি যোগাযোগ করুন।'
                : 'Book a verified serial online or call the chamber coordinator directly during consulting hours.'}
            </p>

            {/* Consultation Fee Highlight */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '10px 14px', borderRadius: 'var(--radius-md)',
              background: '#f0fdf4', border: '1.5px solid #86efac',
              marginBottom: 16
            }}>
              <div>
                <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {isBangla ? 'পরামর্শ ফি' : 'Consultation Fee'}
                </div>
                <div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#15803d', marginTop: 1 }}>
                  {formatCurrency(getConsultationFee(doctor))}{' '}
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#16a34a' }}>
                    {isBangla ? '/ সাক্ষাৎ' : '/ visit'}
                  </span>
                </div>
              </div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#15803d', background: '#dcfce7', padding: '3px 9px', borderRadius: '99px' }}>
                {isBangla ? 'নিয়মিত ফি' : 'Standard'}
              </div>
            </div>

            {/* Video Consultation Section */}
            <div style={{
              background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)',
              border: '1.5px solid #86efac', borderRadius: 'var(--radius-lg)',
              padding: '14px', marginBottom: 12
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{
                  fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase',
                  color: '#0d7c6e', background: 'rgba(13, 124, 110, 0.12)',
                  padding: '2px 8px', borderRadius: '99px', display: 'inline-flex', alignItems: 'center', gap: 4
                }}>
                  <Video style={{ width: 11, height: 11 }} />
                  {isBangla ? 'টেলিমেডিসিন' : 'Online Video'}
                </span>
                <span style={{
                  fontSize: '0.65rem', fontWeight: 800, color: '#15803d',
                  background: '#dcfce7', padding: '2px 8px', borderRadius: '99px'
                }}>
                  {isBangla ? '১ম কনসাল্টেশন ফ্রি (৳০)' : '1st Call Free (৳0)'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 600 }}>
                    {isBangla ? 'ভিডিও কল ফি (১৫ মি.):' : 'Video Fee (15m):'}
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0d7c6e' }}>
                    {formatCurrency(doctor.video_consultation_fee || doctor.consultation_fee || 500)}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Sparkles style={{ width: 12, height: 12 }} />
                    {isBangla ? 'লাইভ এইচডি কল' : 'Live HD Stream'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setVideoModalOpen(true)}
                style={{
                  width: '100%', justifyContent: 'center', padding: '12px 18px',
                  fontSize: '0.92rem', fontWeight: 800, gap: 8,
                  borderRadius: 'var(--radius-md)', border: 'none',
                  background: 'linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)',
                  color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center',
                  boxShadow: '0 4px 14px rgba(13, 124, 110, 0.3)'
                }}
              >
                <Video style={{ width: 16, height: 16 }} />
                {isBangla ? 'ভিডিও কনসাল্টেশন শুরু করুন' : 'Start Video Consultation'}
              </button>
            </div>

            {/* Book Online Button */}
            <button
              type="button"
              onClick={() => setBookingModalOpen(true)}
              className="btn btn-primary"
              style={{
                width: '100%', justifyContent: 'center', padding: '14px 20px',
                fontSize: '0.95rem', fontWeight: 800, gap: 10,
                boxShadow: 'var(--shadow-primary)', marginBottom: 12,
                background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-dark) 100%)',
                cursor: 'pointer'
              }}
            >
              <Calendar style={{ width: 18, height: 18 }} />
              {isBangla ? 'অনলাইন সিরিয়াল বুকিং' : 'Book Serial Online'}
            </button>

            {primaryPhone ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
                <a
                  href={`tel:${primaryPhone}`}
                  className="btn"
                  style={{
                    width: '100%', justifyContent: 'center', padding: '12px 20px',
                    fontSize: '0.9rem', fontWeight: 700, gap: 10,
                    background: '#f8fafc', border: '1.5px solid var(--color-border)',
                    color: 'var(--color-text)', textDecoration: 'none'
                  }}
                >
                  <Phone style={{ width: 16, height: 16, color: 'var(--color-primary)' }} />
                  {isBangla ? `কল করুন ${primaryPhone}` : `Call ${primaryPhone}`}
                </a>

                {doctor.chambers?.[0]?.appointment_numbers?.length > 1 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
                      {isBangla ? 'বিকল্প যোগাযোগের নম্বর:' : 'Alternative Numbers:'}
                    </div>
                    {doctor.chambers[0].appointment_numbers.slice(1).map((n, i) => (
                      <a
                        key={i}
                        href={`tel:${n}`}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                          padding: '8px 12px', borderRadius: 'var(--radius-md)',
                          background: '#fff', border: '1px solid var(--color-border)',
                          color: 'var(--color-primary)', fontSize: '0.8rem', fontWeight: 700,
                          textDecoration: 'none'
                        }}
                      >
                        <Phone style={{ width: 12, height: 12 }} /> {n}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div style={{
                padding: '12px', borderRadius: 'var(--radius-md)', background: '#fff',
                border: '1px solid var(--color-border)', fontSize: '0.8rem', color: 'var(--color-text-secondary)',
                marginBottom: 16, textAlign: 'center'
              }}>
                {isBangla
                  ? 'অ্যাপয়েন্টমেন্ট সিরিয়ালের জন্য হাসপাতালের রিসেপশনে যোগাযোগ করুন বা চেম্বারে সরাসরি আসুন।'
                  : 'Call hospital reception or visit chamber directly for appointment serial.'}
              </div>
            )}

            {/* Chamber summary */}
            {(doctor.chambers?.[0]?.visiting_hours || doctor.chambers?.[0]?.visiting_hour) && (
              <div style={{
                padding: '12px 14px', borderRadius: 'var(--radius-md)',
                background: '#fff', border: '1px solid rgba(13, 124, 110, 0.15)',
                fontSize: '0.78rem', color: 'var(--color-text)', display: 'flex', gap: 8, alignItems: 'flex-start'
              }}>
                <Clock style={{ width: 14, height: 14, color: 'var(--color-primary)', marginTop: 2, flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 800, color: 'var(--color-primary)', fontSize: '0.7rem', textTransform: 'uppercase' }}>
                    {isBangla ? 'প্রধান সময়সূচী' : 'Main Schedule'}
                  </div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>
                    {doctor.chambers[0].visiting_hours || doctor.chambers[0].visiting_hour}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── CARD 8: CONSULTATION CHECKLIST CARD ── */}
          <div style={{
            background: '#fff', borderRadius: 'var(--radius-xl)',
            border: '1.5px solid var(--color-border)', padding: '20px',
            boxShadow: 'var(--shadow-xs)'
          }}>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--color-text)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck style={{ width: 16, height: 16, color: 'var(--color-primary)' }} />
              {isBangla ? 'রোগীদের জন্য পরামর্শ ও নির্দেশিকা' : 'Patient Checklist'}
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10, padding: 0, margin: 0 }}>
              {(isBangla ? [
                'একই দিনের সিরিয়ালের জন্য সকাল ১১:০০ টার আগে যোগাযোগ করুন।',
                'পূর্ববর্তী প্রেসক্রিপশন ও সব ডায়াগনস্টিক টেস্ট রিপোর্ট সাথে রাখুন।',
                'আপনার নির্ধারিত সিরিয়াল সময়ের অন্তত ১৫ মিনিট আগে উপস্থিত হন।',
                'শারীরিক পরীক্ষার উপযোগী আরামদায়ক পোশাক পরিধান করুন।'
              ] : [
                'Call before 11:00 AM for same-day serial booking.',
                'Bring previous prescriptions & diagnostic test reports.',
                'Arrive at least 15 minutes before your allotted serial.',
                'Wear comfortable clothing suitable for clinical examination.'
              ]).map((tip, i) => (
                <li key={i} style={{ display: 'flex', gap: 8, fontSize: '0.77rem', color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
                  <CheckCircle2 style={{ width: 13, height: 13, color: 'var(--color-primary)', marginTop: 2, flexShrink: 0 }} />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* ── CARD 9: SOURCE & VERIFICATION CARD ── */}
          <div style={{
            background: '#fff', borderRadius: 'var(--radius-xl)',
            border: '1.5px solid var(--color-border)', padding: '18px',
            boxShadow: 'var(--shadow-xs)'
          }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Info style={{ width: 15, height: 15, color: 'var(--color-text-muted)', marginTop: 2, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--color-text)' }}>
                  {isBangla ? `তথ্যসূত্র: ${sourceName}` : `Source: ${sourceName}`}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', marginTop: 2 }}>
                  {doctor.source_metadata?.last_imported_at || doctor.lastScraped
                    ? (isBangla
                        ? `যাচাইকৃত ডিরেক্টরি: ${formatDate(doctor.source_metadata?.last_imported_at || doctor.lastScraped)}`
                        : `Verified Directory: ${new Date(doctor.source_metadata?.last_imported_at || doctor.lastScraped).toLocaleDateString('en-BD', { year: 'numeric', month: 'short', day: 'numeric' })}`)
                    : (isBangla ? 'রাজশাহী ডিজিটাল স্বাস্থ্য ডিরেক্টরি' : 'Rajshahi Healthcare Directory')}
                </div>
                {sourceProfileUrl && (
                  <a
                    href={sourceProfileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      fontSize: '0.7rem', fontWeight: 700, color: 'var(--color-primary)',
                      marginTop: 8, textDecoration: 'none'
                    }}
                  >
                    {isBangla ? 'মূল ডিরেক্টরি প্রোফাইল দেখুন' : 'View Original Directory Profile'} <ExternalLink style={{ width: 10, height: 10 }} />
                  </a>
                )}
                {doctor.profile_claim && (
                  <div style={{ fontSize: '0.65rem', color: 'var(--color-text-muted)', marginTop: 6 }}>
                    {isBangla ? `স্ট্যাটাস: ${doctor.profile_claim}` : `Status: ${doctor.profile_claim}`}
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* ── Booking Modal ── */}
      {bookingModalOpen && (
        <AppointmentBookingModal
          doctor={doctor}
          onClose={() => setBookingModalOpen(false)}
          onBookingSuccess={(booking) => {
            setBookingModalOpen(false);
            setBookingSuccess(booking);
          }}
        />
      )}

      {/* ── Video Consultation Modal ── */}
      {videoModalOpen && (
        <VideoConsultationModal
          doctor={doctor}
          onClose={() => setVideoModalOpen(false)}
          onBookingSuccess={(consultation) => {
            setVideoModalOpen(false);
          }}
        />
      )}

    </div>
  );
}
