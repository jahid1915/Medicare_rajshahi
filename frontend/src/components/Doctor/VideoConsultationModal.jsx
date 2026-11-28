import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Calendar, Clock, ShieldCheck, CheckCircle2,
  Video, Sparkles, AlertCircle, X, ChevronRight,
  ArrowRight, Loader2, CreditCard, Lock, User, Phone, Mail
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n';
import { videoConsultationsAPI } from '../../services/api';

function DoctorThumb({ src, name }) {
  const [failed, setFailed] = useState(false);
  const initials = (name || 'Dr')
    .replace(/^(Prof\.|Dr\.)\s*/i, '')
    .split(' ')
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();

  if (!src || failed) {
    return (
      <div style={{
        width: 52, height: 52, borderRadius: '14px',
        background: 'linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontSize: '1.1rem', fontWeight: 800, flexShrink: 0,
        boxShadow: '0 4px 12px rgba(13, 124, 110, 0.25)', border: '2px solid #fff'
      }}>
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      onError={() => setFailed(true)}
      style={{
        width: 52, height: 52, borderRadius: '14px',
        objectFit: 'cover', flexShrink: 0,
        border: '2px solid #0d7c6e',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}
    />
  );
}

export default function VideoConsultationModal({ doctor, onClose, onBookingSuccess }) {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { lang, language, formatCurrency, formatNumber, translateSpecialty } = useLanguage();
  const isBangla = (lang || language) === 'bn';

  const doctorId = doctor?._id || doctor?.id;
  const doctorName = doctor?.name || (isBangla ? 'বিশেষজ্ঞ চিকিৎসক' : 'Specialist Physician');
  const doctorSpecialty = doctor?.specialty || (isBangla ? 'টেলিমেডিসিন বিশেষজ্ঞ' : 'Telemedicine Specialist');
  const doctorImg = doctor?.imageUrl || doctor?.avatar;

  // Booking states
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [doctorConfig, setDoctorConfig] = useState(null);
  const [benefitStatus, setBenefitStatus] = useState({ eligible: true, loading: true });
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return d.toISOString().split('T')[0];
  });
  const [selectedSlot, setSelectedSlot] = useState('');
  const [consultationReason, setConsultationReason] = useState('');
  const [patientName, setPatientName] = useState(user?.name || '');
  const [patientPhone, setPatientPhone] = useState(user?.phone || '');
  const [patientEmail, setPatientEmail] = useState(user?.email || '');

  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // Available dates (Next 7 days)
  const availableDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return {
      iso: `${yyyy}-${mm}-${dd}`,
      dayName: d.toLocaleDateString(isBangla ? 'bn-BD' : 'en-US', { weekday: 'short' }),
      dateNumber: d.getDate(),
      monthName: d.toLocaleDateString(isBangla ? 'bn-BD' : 'en-US', { month: 'short' })
    };
  });

  // Load doctor config and benefit status
  useEffect(() => {
    let active = true;

    async function fetchData() {
      try {
        setLoadingConfig(true);
        if (doctorId) {
          const cfgRes = await videoConsultationsAPI.getDoctorConfig(doctorId);
          if (active && cfgRes?.success) {
            setDoctorConfig(cfgRes.doctor);
            if (cfgRes.doctor?.availableSlots?.length > 0) {
              setSelectedSlot(cfgRes.doctor.availableSlots[0]);
            }
          }
        }

        if (isAuthenticated) {
          const benRes = await videoConsultationsAPI.getBenefitStatus();
          if (active && benRes?.success) {
            setBenefitStatus({ eligible: !!benRes.eligible, status: benRes.status, loading: false });
          }
        } else {
          // If not logged in, benefit is assumed available pending login
          setBenefitStatus({ eligible: true, status: 'AVAILABLE', loading: false });
        }
      } catch (err) {
        console.error('Error loading video consultation config:', err);
      } finally {
        if (active) setLoadingConfig(false);
      }
    }

    fetchData();
    return () => { active = false; };
  }, [doctorId, isAuthenticated]);

  const rawFee = doctorConfig?.consultationFee || doctor?.video_consultation_fee || doctor?.consultation_fee || 500;
  const duration = doctorConfig?.durationMinutes || doctor?.video_consultation_duration || 15;
  const isFreeEligible = isAuthenticated ? benefitStatus.eligible : true;
  const payableAmount = isFreeEligible ? 0 : rawFee;
  const discountAmount = isFreeEligible ? rawFee : 0;

  const handleBook = async () => {
    if (!isAuthenticated) {
      // Save intent and redirect to signin
      const returnUrl = `/doctors/${doctor?.slug || doctorId}?action=video_booking`;
      navigate(`/signin?returnUrl=${encodeURIComponent(returnUrl)}`);
      return;
    }

    if (!selectedDate || !selectedSlot) {
      setBookingError(isBangla ? 'দয়া করে তারিখ ও সময় স্লট নির্বাচন করুন' : 'Please select date and time slot');
      return;
    }

    try {
      setBookingLoading(true);
      setBookingError('');

      const payload = {
        doctorId,
        scheduledAt: `${selectedDate}T12:00:00.000Z`,
        timeSlot: selectedSlot,
        patientSnapshot: {
          name: patientName.trim() || user?.name || 'Registered Patient',
          email: patientEmail.trim() || user?.email,
          phone: patientPhone.trim() || user?.phone,
          consultationReason: consultationReason.trim() || 'General Clinical Video Consultation'
        },
        forcePaid: !isFreeEligible
      };

      const res = await videoConsultationsAPI.book(payload);

      if (res?.success) {
        if (res.isFree) {
          // Instant confirmation for free first consultation!
          setConfirmedBooking(res.consultation);
          if (onBookingSuccess) onBookingSuccess(res.consultation);

          try {
            confetti({
              particleCount: 80,
              spread: 60,
              origin: { y: 0.6 }
            });
          } catch (_) {}
        } else if (res.gatewayUrl) {
          // Redirect to SSLCommerz payment
          window.location.href = res.gatewayUrl;
        } else {
          setConfirmedBooking(res.consultation || res.appointment);
          if (onBookingSuccess) onBookingSuccess(res.consultation || res.appointment);
        }
      } else {
        setBookingError(res?.message || (isBangla ? 'বুকিং সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Failed to complete booking. Please try again.'));
      }
    } catch (err) {
      console.error('Video consultation booking error:', err);
      setBookingError(err.message || (isBangla ? 'সার্ভার যোগাযোগে সমস্যা হয়েছে।' : 'Server communication error.'));
    } finally {
      setBookingLoading(false);
    }
  };

  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '16px'
    }}>
      <div style={{
        background: '#fff', borderRadius: '24px', width: '100%', maxWidth: '640px',
        maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        display: 'flex', flexDirection: 'column', border: '1px solid #e2e8f0'
      }}>
        {/* Modal Header */}
        <div style={{
          padding: '20px 24px', borderBottom: '1px solid #f1f5f9',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #f0fdfa 0%, #ffffff 100%)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <DoctorThumb src={doctorImg} name={doctorName} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                <span style={{
                  fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase',
                  letterSpacing: '0.05em', color: '#0d7c6e', background: 'rgba(13, 124, 110, 0.1)',
                  padding: '3px 8px', borderRadius: '99px', display: 'inline-flex', alignItems: 'center', gap: '4px'
                }}>
                  <Video style={{ width: 12, height: 12 }} />
                  {isBangla ? 'টেলিমেডিসিন' : 'Video Consultation'}
                </span>
                <span style={{
                  fontSize: '0.65rem', fontWeight: 700, color: '#15803d',
                  background: '#dcfce7', padding: '3px 8px', borderRadius: '99px',
                  display: 'inline-flex', alignItems: 'center', gap: '4px'
                }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e' }} />
                  {isBangla ? 'অনলাইন চেম্বার' : 'Available'}
                </span>
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                {doctorName}
              </h3>
              <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '2px 0 0 0' }}>
                {translateSpecialty(doctorSpecialty)} • {duration} {isBangla ? 'মিনিট' : 'Mins'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              background: '#f1f5f9', border: 'none', borderRadius: '50%',
              width: 36, height: 36, display: 'flex', alignItems: 'center',
              justifyContent: 'center', cursor: 'pointer', color: '#64748b'
            }}
          >
            <X style={{ width: 18, height: 18 }} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {confirmedBooking ? (
            /* Confirmation Screen */
            <div style={{ textAlign: 'center', padding: '16px 8px' }}>
              <div style={{
                width: 68, height: 68, borderRadius: '50%', background: '#dcfce7',
                color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 16px auto', border: '3px solid #bbf7d0'
              }}>
                <CheckCircle2 style={{ width: 36, height: 36 }} />
              </div>

              <h4 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                {isBangla ? 'ভিডিও কনসাল্টেশন বুকিং সফল!' : 'Video Consultation Confirmed!'}
              </h4>
              <p style={{ fontSize: '0.85rem', color: '#64748b', maxWidth: 420, margin: '0 auto 20px auto' }}>
                {isBangla
                  ? 'আপনার অ্যাপয়েন্টমেন্ট সফলভাবে নথিভুক্ত হয়েছে। নির্ধারিত সময়ে ভিডিও কনসাল্টেশনে যুক্ত হোন।'
                  : 'Your video consultation slot has been reserved. Join the secure HD video room at your scheduled time.'}
              </p>

              <div style={{
                background: '#f8fafc', borderRadius: '16px', border: '1px solid #e2e8f0',
                padding: '16px', maxWidth: 460, margin: '0 auto 24px auto', textAlign: 'left',
                display: 'flex', flexDirection: 'column', gap: '10px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                  <span style={{ color: '#64748b' }}>{isBangla ? 'পরামর্শ আইডি:' : 'Consultation ID:'}</span>
                  <span style={{ fontWeight: 800, color: '#0f172a', fontFamily: 'monospace' }}>
                    {confirmedBooking.consultationId || confirmedBooking._id}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                  <span style={{ color: '#64748b' }}>{isBangla ? 'তারিখ ও সময়:' : 'Schedule:'}</span>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>
                    {selectedDate} • {selectedSlot}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                  <span style={{ color: '#64748b' }}>{isBangla ? 'পরামর্শ ফি:' : 'Consultation Fee:'}</span>
                  <span style={{ fontWeight: 800, color: '#15803d' }}>
                    {isFreeEligible ? (isBangla ? '৳০ (১ম ফ্রি কনসাল্টেশন)' : '৳0 (1st Free Call)') : formatCurrency(rawFee)}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                <button
                  onClick={() => {
                    onClose();
                    navigate(`/video-consultation/${confirmedBooking.consultationId || confirmedBooking._id}`);
                  }}
                  style={{
                    background: 'linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)',
                    color: '#fff', border: 'none', borderRadius: '12px', padding: '12px 24px',
                    fontSize: '0.9rem', fontWeight: 800, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 14px rgba(13, 124, 110, 0.3)'
                  }}
                >
                  <Video style={{ width: 16, height: 16 }} />
                  {isBangla ? 'ভিডিও রুমে প্রবেশ করুন' : 'Join Video Room Now'}
                </button>
                <button
                  onClick={() => {
                    onClose();
                    navigate('/dashboard/telemedicine');
                  }}
                  style={{
                    background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1',
                    borderRadius: '12px', padding: '12px 20px', fontSize: '0.9rem',
                    fontWeight: 700, cursor: 'pointer'
                  }}
                >
                  {isBangla ? 'ড্যাশবোর্ডে দেখুন' : 'View in Dashboard'}
                </button>
              </div>
            </div>
          ) : (
            /* Booking Flow */
            <>
              {/* 1. Free Consultation Benefit Banner */}
              {isFreeEligible ? (
                <div style={{
                  background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                  border: '1.5px solid #86efac', borderRadius: '16px', padding: '14px 18px',
                  display: 'flex', alignItems: 'center', gap: '14px'
                }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: '12px', background: '#22c55e',
                    color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0, boxShadow: '0 2px 8px rgba(34, 197, 94, 0.3)'
                  }}>
                    <Sparkles style={{ width: 22, height: 22 }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#14532d' }}>
                        {isBangla ? '১ম ফ্রি ভিডিও কনসাল্টেশন সক্রিয়!' : '1st Video Consultation is FREE!'}
                      </span>
                      <span style={{
                        fontSize: '0.65rem', fontWeight: 800, background: '#15803d',
                        color: '#fff', padding: '2px 8px', borderRadius: '99px', textTransform: 'uppercase'
                      }}>
                        100% Free
                      </span>
                    </div>
                    <p style={{ fontSize: '0.78rem', color: '#166534', margin: '3px 0 0 0' }}>
                      {isBangla
                        ? 'নিরাময় পরিবারের সদস্য হিসেবে প্রথম ভিডিও পরামর্শ সম্পূর্ণ বিনামূল্যে উপভোগ করুন (৳০)।'
                        : 'As a Niramoy patient, your first video consultation is completely free of charge (৳0).'}
                    </p>
                  </div>
                </div>
              ) : (
                <div style={{
                  background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '16px',
                  padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>
                    {isBangla ? 'পরামর্শ ফি (টেলিমেডিসিন)' : 'Telemedicine Consultation Fee'}
                  </span>
                  <span style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0d7c6e' }}>
                    {formatCurrency(rawFee)}
                  </span>
                </div>
              )}

              {/* 2. Select Date */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  {isBangla ? 'পরামর্শের তারিখ নির্বাচন করুন:' : 'Select Consultation Date:'}
                </label>
                <div style={{
                  display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
                  gap: '8px'
                }}>
                  {availableDates.map(d => {
                    const isSel = selectedDate === d.iso;
                    return (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => setSelectedDate(d.iso)}
                        style={{
                          background: isSel ? '#0d7c6e' : '#f8fafc',
                          color: isSel ? '#fff' : '#334155',
                          border: isSel ? '2px solid #0d7c6e' : '1px solid #e2e8f0',
                          borderRadius: '12px', padding: '10px 4px', textAlign: 'center',
                          cursor: 'pointer', transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ fontSize: '0.68rem', fontWeight: 600, textTransform: 'uppercase', opacity: isSel ? 0.9 : 0.7 }}>
                          {d.dayName}
                        </div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 800, margin: '2px 0' }}>
                          {formatNumber(d.dateNumber)}
                        </div>
                        <div style={{ fontSize: '0.68rem', opacity: isSel ? 0.9 : 0.7 }}>
                          {d.monthName}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Select Time Slot */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  {isBangla ? 'সময় স্লট নির্বাচন করুন (১৫ মিনিট সেশন):' : 'Select Time Slot (15 min session):'}
                </label>
                <div style={{
                  display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(105px, 1fr))',
                  gap: '8px', maxHeight: '140px', overflowY: 'auto', paddingRight: '4px'
                }}>
                  {(doctorConfig?.availableSlots || [
                    "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM",
                    "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM", "06:00 PM",
                    "07:00 PM", "07:30 PM", "08:00 PM", "08:30 PM"
                  ]).map(slot => {
                    const isSel = selectedSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        style={{
                          background: isSel ? 'rgba(13, 124, 110, 0.1)' : '#f8fafc',
                          color: isSel ? '#0d7c6e' : '#334155',
                          border: isSel ? '2px solid #0d7c6e' : '1px solid #e2e8f0',
                          borderRadius: '10px', padding: '8px 10px', fontSize: '0.78rem',
                          fontWeight: 700, cursor: 'pointer', textAlign: 'center'
                        }}
                      >
                        <Clock style={{ width: 12, height: 12, display: 'inline', marginRight: 4, verticalAlign: '-1px' }} />
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Consultation Reason / Health Concern */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  {isBangla ? 'সমস্যা বা স্বাস্থ্য সম্পর্কিত বিবরণ (ঐচ্ছিক):' : 'Primary Health Concern / Symptoms (Optional):'}
                </label>
                <input
                  type="text"
                  placeholder={isBangla ? 'উদাঃ জ্বর ও মাথাব্যথা, প্রেসক্রিপশন ফলো-আপ...' : 'e.g. Fever, persistent cough, prescription follow-up...'}
                  value={consultationReason}
                  onChange={e => setConsultationReason(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 14px', borderRadius: '10px',
                    border: '1.5px solid #cbd5e1', fontSize: '0.85rem', color: '#1e293b',
                    outline: 'none', boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* 5. Patient Information Snapshot (if authenticated) */}
              {isAuthenticated && (
                <div style={{
                  background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0',
                  padding: '12px 16px', display: 'flex', flexWrap: 'wrap', gap: '16px', fontSize: '0.8rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#475569' }}>
                    <User style={{ width: 14, height: 14, color: '#0d7c6e' }} />
                    <span>{user?.name}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#475569' }}>
                    <Phone style={{ width: 14, height: 14, color: '#0d7c6e' }} />
                    <span>{user?.phone || 'Verified'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#475569' }}>
                    <ShieldCheck style={{ width: 14, height: 14, color: '#22c55e' }} />
                    <span>{isBangla ? 'যাচাইকৃত রোগী' : 'Verified Patient ID'}</span>
                  </div>
                </div>
              )}

              {/* Error Message */}
              {bookingError && (
                <div style={{
                  padding: '10px 14px', borderRadius: '10px', background: '#fef2f2',
                  border: '1px solid #fecaca', color: '#b91c1c', fontSize: '0.8rem',
                  display: 'flex', alignItems: 'center', gap: '8px'
                }}>
                  <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                  <span>{bookingError}</span>
                </div>
              )}

              {/* 6. Pricing Summary Card */}
              <div style={{
                background: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0',
                padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '8px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: '#64748b' }}>
                  <span>{isBangla ? 'ডাক্তার কনসাল্টেশন ফি:' : 'Consultation Fee:'}</span>
                  <span>{formatCurrency(rawFee)}</span>
                </div>
                {isFreeEligible && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: '#16a34a', fontWeight: 700 }}>
                    <span>{isBangla ? '১ম ফ্রি কনসাল্টেশন রিবেট:' : '1st Free Consultation Benefit:'}</span>
                    <span>-{formatCurrency(discountAmount)}</span>
                  </div>
                )}
                <div style={{
                  borderTop: '1px dashed #cbd5e1', paddingTop: '8px',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>
                    {isBangla ? 'সর্বমোট প্রদেয়:' : 'Total Payable:'}
                  </span>
                  <span style={{
                    fontSize: '1.25rem', fontWeight: 900,
                    color: isFreeEligible ? '#15803d' : '#0d7c6e'
                  }}>
                    {isFreeEligible ? (isBangla ? '৳০ (সম্পূর্ণ ফ্রি)' : '৳0 (Free)') : formatCurrency(payableAmount)}
                  </span>
                </div>
              </div>

              {/* 7. Action Button */}
              <div>
                {!isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => {
                      const returnUrl = `/doctors/${doctor?.slug || doctorId}?action=video_booking`;
                      navigate(`/signin?returnUrl=${encodeURIComponent(returnUrl)}`);
                    }}
                    style={{
                      width: '100%', background: 'linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)',
                      color: '#fff', border: 'none', borderRadius: '14px', padding: '14px 20px',
                      fontSize: '0.95rem', fontWeight: 800, cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                      boxShadow: '0 4px 14px rgba(13, 124, 110, 0.3)'
                    }}
                  >
                    <Lock style={{ width: 16, height: 16 }} />
                    {isBangla ? 'লগইন করে ১টি ফ্রি ভিডিও কনসাল্টেশন নিন' : 'Sign in to Claim 1st Free Consultation'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={bookingLoading}
                    onClick={handleBook}
                    style={{
                      width: '100%',
                      background: isFreeEligible
                        ? 'linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)'
                        : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                      color: '#fff', border: 'none', borderRadius: '14px', padding: '14px 20px',
                      fontSize: '0.95rem', fontWeight: 800, cursor: bookingLoading ? 'not-allowed' : 'pointer',
                      opacity: bookingLoading ? 0.7 : 1, display: 'flex', alignItems: 'center',
                      justifyContent: 'center', gap: '8px', boxShadow: '0 4px 14px rgba(13, 124, 110, 0.3)'
                    }}
                  >
                    {bookingLoading ? (
                      <>
                        <Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} />
                        <span>{isBangla ? 'বুকিং প্রক্রিয়াধীন...' : 'Processing Reservation...'}</span>
                      </>
                    ) : isFreeEligible ? (
                      <>
                        <Sparkles style={{ width: 18, height: 18 }} />
                        <span>{isBangla ? 'ফ্রি ভিডিও কনসাল্টেশন নিশ্চিত করুন (৳০)' : 'Confirm Free Video Consultation (৳0)'}</span>
                      </>
                    ) : (
                      <>
                        <CreditCard style={{ width: 18, height: 18 }} />
                        <span>{isBangla ? `পেমেন্ট সম্পন্ন করুন (${formatCurrency(payableAmount)})` : `Pay with SSLCommerz (${formatCurrency(payableAmount)})`}</span>
                      </>
                    )}
                  </button>
                )}
                <p style={{
                  fontSize: '0.72rem', color: '#94a3b8', textAlign: 'center',
                  margin: '8px 0 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px'
                }}>
                  <ShieldCheck style={{ width: 12, height: 12, color: '#22c55e' }} />
                  {isBangla
                    ? 'এন্ড-টু-এন্ড এনক্রিপ্টেড এইচডি ভিডিও ও সুরক্ষিত স্বাস্থ্য ডাটা'
                    : 'End-to-End Encrypted WebRTC HD Stream & HIPAA compliant'}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
