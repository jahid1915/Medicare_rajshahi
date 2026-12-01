import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Calendar, Clock, CreditCard, ShieldCheck, CheckCircle2,
  Mail, User, Download, AlertTriangle, Phone, Lock, KeyRound,
  ArrowRight, Loader2, RefreshCw, Smartphone, MapPin, Building2,
  Check, ExternalLink, Sparkles, X, ChevronRight, Video, Stethoscope, MessageCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n';
import { doctorsAPI, appointmentsAPI, paymentsAPI } from '../../services/api';
import LegalContextModal from '../Legal/LegalContextModal';
import NiramoySelect from '../Common/NiramoySelect';

// ─── Avatar Fallback ────────────────────────────────────────────────────────
function DoctorAvatarThumb({ src, name }) {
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
        width: 56, height: 56, borderRadius: '14px',
        background: 'linear-gradient(135deg, var(--color-primary, #0d7c6e) 0%, #064e3b 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontSize: '1.2rem', fontWeight: 800, flexShrink: 0,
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
        width: 56, height: 56, borderRadius: '14px',
        objectFit: 'cover', flexShrink: 0,
        border: '2px solid var(--color-primary, #0d7c6e)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}
    />
  );
}

export default function AppointmentBookingModal({ doctor, onClose, onBookingSuccess }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { lang, language, t, formatCurrency, formatNumber, translateSpecialty } = useLanguage();
  const isBangla = (lang || language) === 'bn';

  // Doctor Details
  const doctorId = doctor?._id || doctor?.id || doctor?.slug;
  const doctorName = doctor?.name || (isBangla ? 'বিশেষজ্ঞ চিকিৎসক' : 'Specialist Physician');
  const doctorSpecialty = doctor?.specialty || doctor?.specialtyName || (isBangla ? 'বিশেষজ্ঞ ডাক্তার' : 'Specialist Doctor');
  const doctorSubtitle = doctor?.designation || doctor?.qualifications || doctor?.workplace || (isBangla ? 'চেম্বার বিশেষজ্ঞ' : 'Chamber Specialist');
  const doctorImg = doctor?.imageUrl || doctor?.avatar;

  // Step state: 'branch_schedule' | 'patient_info' | 'otp_verify' | 'confirmed'
  const [step, setStep] = useState('branch_schedule');
  const [legalModal, setLegalModal] = useState({ open: false, topic: 'cancellation' });

  // Branch states (dynamically loaded from backend)
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [loadingBranches, setLoadingBranches] = useState(true);

  // Date states
  const now = new Date();
  const [selectedDate, setSelectedDate] = useState(now.toISOString().split('T')[0]);

  // Dynamic slot availability states
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [consultationType, setConsultationType] = useState('Online Consultation'); // 'Online Consultation' | 'In-person Consultation'

  // Patient Info Form
  const [patientForm, setPatientForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    gender: user?.gender || 'male',
    age: '',
    address: user?.address || 'Rajshahi, Bangladesh',
    emergencyContact: user?.emergency_contact || '',
    bloodGroup: user?.blood_group || '',
    consultationReason: ''
  });

  // OTP states
  const [otpChannel, setOtpChannel] = useState(() => (user?.phone && !user?.email ? 'whatsapp' : 'email'));
  const [paymentMethod, setPaymentMethod] = useState('sslcommerz'); // 'sslcommerz' | 'pay_at_chamber'
  const [otpDeliveryMeta, setOtpDeliveryMeta] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  // Booking and Payment results
  const [pendingAppointment, setPendingAppointment] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [emailResent, setEmailResent] = useState(false);

  // Fee calculation (derived from branch or doctor)
  const fee = selectedBranch?.consultationFee || doctor?.consultation_fee || 800;

  // 1. Fetch Dynamic Branches on Modal Open
  useEffect(() => {
    let isMounted = true;
    async function fetchBranches() {
      if (!doctorId) return;
      setLoadingBranches(true);
      try {
        const res = await doctorsAPI.getBranches(doctorId);
        if (isMounted) {
          const list = res?.data?.branches || [];
          setBranches(list);
          if (list.length > 0) {
            setSelectedBranch(list[0]);
          }
        }
      } catch (err) {
        console.error('Error fetching branches:', err);
        // Fallback from doctor object if API is loading
        if (isMounted) {
          const fallbackBranch = {
            _id: 'default-branch',
            name: doctor?.workplace || (isBangla ? 'রাজশাহী মেডিকেল চেম্বার' : 'Rajshahi Medical Chamber'),
            address: 'Medical College Road, Laxmipur, Rajshahi',
            phone: '01711223344',
            consultationFee: doctor?.consultation_fee || 800
          };
          setBranches([fallbackBranch]);
          setSelectedBranch(fallbackBranch);
        }
      } finally {
        if (isMounted) setLoadingBranches(false);
      }
    }
    fetchBranches();
    return () => { isMounted = false; };
  }, [doctorId, isBangla]);

  // 2. Fetch Dynamic Slots when Branch or Date changes
  const fetchSlots = useCallback(async () => {
    if (!doctorId || !selectedBranch?._id || !selectedDate) return;
    setLoadingSlots(true);
    try {
      const res = await doctorsAPI.getAvailableSlots(doctorId, selectedBranch._id, selectedDate);
      const slotList = res?.data?.slots || [];
      setSlots(slotList);

      // Preserve currently selected slot only if still available; otherwise auto-select first available
      setSelectedSlot((prev) => {
        const stillAvailable = slotList.find(s => s.time === prev && s.available);
        if (stillAvailable) return prev;
        const firstAvailable = slotList.find(s => s.available);
        return firstAvailable ? firstAvailable.time : '';
      });
    } catch (err) {
      console.warn('Slot query fallback:', err);
      const defaultSlots = [
        { time: '05:00 PM', available: true, status: 'AVAILABLE' },
        { time: '05:20 PM', available: true, status: 'AVAILABLE' },
        { time: '05:40 PM', available: true, status: 'AVAILABLE' },
        { time: '06:00 PM', available: true, status: 'AVAILABLE' },
        { time: '06:20 PM', available: true, status: 'AVAILABLE' },
        { time: '06:40 PM', available: true, status: 'AVAILABLE' },
        { time: '07:00 PM', available: true, status: 'AVAILABLE' },
        { time: '07:20 PM', available: true, status: 'AVAILABLE' }
      ];
      setSlots(defaultSlots);
      setSelectedSlot((prev) => prev || defaultSlots[0].time);
    } finally {
      setLoadingSlots(false);
    }
  }, [doctorId, selectedBranch?._id, selectedDate]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  // Intelligent refresh when window regains focus
  useEffect(() => {
    const handleFocus = () => {
      if (step === 'branch_schedule') {
        fetchSlots();
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [step, fetchSlots]);

  // 3. Countdown timer for OTP
  useEffect(() => {
    let timer;
    if (step === 'otp_verify' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [step, countdown]);

  // Auto-sync user if logged in
  useEffect(() => {
    if (user) {
      setPatientForm(prev => ({
        ...prev,
        name: user.name || prev.name,
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
        address: user.address || prev.address
      }));
    }
  }, [user]);

  // ─── Step 1 Proceed -> Step 2 (Patient Info) ───
  const handleProceedFromSchedule = () => {
    if (!selectedSlot) {
      alert(isBangla ? 'অনুগ্রহ করে একটি সময়সূচি স্লট নির্বাচন করুন।' : 'Please select an available appointment time slot.');
      return;
    }
    const current = slots.find(s => s.time === selectedSlot);
    if (current && !current.available) {
      alert(isBangla ? 'এই স্লটটি ইতিমধ্যে বুক করা হয়েছে। অনুগ্রহ করে অন্য সময় বেছে নিন।' : 'This slot has already been booked. Please select another available time.');
      fetchSlots();
      return;
    }
    setStep('patient_info');
  };

  // ─── Step 2 Proceed -> Step 3 (Request Email or WhatsApp OTP) ───
  const dispatchBookingOtp = async (requestedChannel = otpChannel, allowFallback = true) => {
    setAuthError('');

    if (!patientForm.name.trim()) {
      setAuthError(isBangla ? 'অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।' : 'Please enter your full name.');
      return false;
    }

    const cleanEmail = patientForm.email.trim();
    const cleanPhone = patientForm.phone.replace(/[\s\-()]/g, '').trim();
    const validPhone = /^(\+?880|880)?0?1[3-9]\d{8}$/.test(cleanPhone);

    if (requestedChannel === 'email' && (!cleanEmail || !cleanEmail.includes('@'))) {
      setAuthError(isBangla ? 'ইমেইলে কোড পেতে অনুগ্রহ করে সঠিক ইমেইল ঠিকানা দিন।' : 'Please enter a valid email address to receive your Email OTP.');
      return false;
    }
    if (requestedChannel === 'whatsapp' && !validPhone) {
      setAuthError(isBangla ? 'হোয়াটসঅ্যাপে কোড পেতে অনুগ্রহ করে ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন 017XXXXXXXX)।' : 'Please enter a valid 11-digit Bangladeshi WhatsApp number (e.g. 017XXXXXXXX).');
      return false;
    }
    if (!selectedSlot) {
      setAuthError(isBangla ? 'অনুগ্রহ করে অ্যাপয়েন্টমেন্টের সময় স্লট নির্বাচন করুন।' : 'Please select an appointment time slot.');
      return false;
    }

    setAuthLoading(true);
    try {
      const res = await appointmentsAPI.requestOtp({
        channel: requestedChannel,
        allowFallback,
        email: cleanEmail || undefined,
        phone: cleanPhone || undefined,
        patientPhone: cleanPhone || undefined,
        patientName: patientForm.name.trim(),
        doctorId: doctor._id || doctor.id || doctor.slug,
        branchId: selectedBranch?._id,
        appointmentDate: selectedDate,
        timeSlot: selectedSlot
      });
      const data = res?.data || res || {};
      const actualChannel = data.channel || requestedChannel;
      setOtpChannel(actualChannel);
      setOtpDeliveryMeta({
        channel: actualChannel,
        fallbackUsed: Boolean(data.fallbackUsed),
        fallbackReason: data.fallbackReason || null,
        maskedDestination: data.maskedDestination || (actualChannel === 'whatsapp' ? cleanPhone : cleanEmail)
      });
      setCountdown(data.resend_cooldown_seconds || 60);
      setCanResend(false);
      setOtpCode('');
      setStep('otp_verify');
      return true;
    } catch (err) {
      setAuthError(
        err.message ||
        (requestedChannel === 'whatsapp'
          ? (isBangla ? 'হোয়াটসঅ্যাপে কোড পাঠানো যায়নি। অনুগ্রহ করে নম্বর পরীক্ষা করুন বা ইমেইল ব্যবহার করুন।' : 'Failed to dispatch WhatsApp OTP. Check your number or try Email OTP.')
          : (isBangla ? 'ইমেইল যাচাইকরণ কোড পাঠাতে ব্যর্থ হয়েছে। অনুগ্রহ করে হোয়াটসঅ্যাপ চেষ্টা করুন বা ইমেইল পরীক্ষা করুন।' : 'Failed to dispatch email verification code. Check your email or try WhatsApp OTP.'))
      );
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleProceedFromPatientInfo = async (e) => {
    if (e) e.preventDefault();
    await dispatchBookingOtp(otpChannel);
  };

  // ─── Step 3: Verify OTP & Confirm in Database ───
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    setAuthError('');

    const activeChannel = otpDeliveryMeta?.channel || otpChannel;
    if (!otpCode.trim() || otpCode.trim().length !== 6) {
      setAuthError(
        activeChannel === 'whatsapp'
          ? (isBangla ? 'আপনার হোয়াটসঅ্যাপে প্রেরিত ৬ ডিজিটের কোডটি লিখুন।' : 'Please enter the 6-digit verification code sent to your WhatsApp.')
          : (isBangla ? 'আপনার ইমেইলে প্রেরিত ৬ ডিজিটের যাচাইকরণ কোডটি লিখুন।' : 'Please enter the 6-digit verification code sent to your email.')
      );
      return;
    }

    setAuthLoading(true);
    try {
      const clientReqId = 'req_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);
      const res = await appointmentsAPI.confirmWithOtp({
        channel: activeChannel,
        email: patientForm.email.trim() || undefined,
        phone: patientForm.phone.trim() || undefined,
        otp: otpCode.trim(),
        doctorId: doctor._id || doctor.id || doctor.slug,
        branchId: selectedBranch?._id,
        appointmentDate: selectedDate,
        timeSlot: selectedSlot,
        consultationType,
        paymentMethod,
        patientName: patientForm.name.trim(),
        patientPhone: patientForm.phone ? patientForm.phone.trim() : null,
        gender: patientForm.gender,
        age: patientForm.age,
        address: patientForm.address,
        emergencyContact: patientForm.emergencyContact,
        bloodGroup: patientForm.bloodGroup,
        consultationReason: patientForm.consultationReason,
        booking_request_id: clientReqId
      });

      const gatewayUrl = res.data?.gatewayPageUrl || res.data?.paymentUrl;
      if (res.data?.requiresPayment) {
        if (!gatewayUrl) {
          throw new Error(
            isBangla
              ? 'SSLCommerz পেমেন্ট গেটওয়ে URL পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
              : 'SSLCommerz payment gateway URL unavailable. Please retry.'
          );
        }
        window.location.href = gatewayUrl;
        return;
      }

      const confirmedData = res.data?.appointment || res.data;
      setConfirmedBooking({
        ...confirmedData,
        emailDelivered: res.data?.emailDelivered,
        whatsappDelivered: res.data?.whatsappDelivered,
        serialNumber: res.data?.serialNumber || confirmedData.serial_number,
        pdfDownloadUrl: res.data?.pdfDownloadUrl || appointmentsAPI.getPdfUrl(confirmedData.id || confirmedData._id)
      });

      // Confetti celebration
      try {
        confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 }
        });
      } catch (_) {}

      setStep('confirmed');
      if (onBookingSuccess) onBookingSuccess(confirmedData);
    } catch (err) {
      const isSlotConflict = err.status === 409 ||
                            err.code === 'SLOT_ALREADY_BOOKED' ||
                            err.message?.toLowerCase().includes('already been booked') ||
                            err.message?.toLowerCase().includes('just booked');

      if (isSlotConflict) {
        const conflictMsg = isBangla
          ? 'এই অ্যাপয়েন্টমেন্ট স্লটটি মাত্রই অন্য একজন রোগী বুক করে ফেলেছেন।\n\nঅনুগ্রহ করে অন্য একটি সময় নির্বাচন করুন।'
          : 'This appointment slot was just booked by another patient.\n\nPlease select another available time.';
        setAuthError(conflictMsg);
        fetchSlots();
        setTimeout(() => {
          setStep('branch_schedule');
        }, 2000);
      } else {
        setAuthError(err.message || (isBangla ? 'যাচাইকরণ ব্যর্থ হয়েছে। অনুগ্রহ করে কোডটি পরীক্ষা করে পুনরায় চেষ্টা করুন।' : 'Verification failed. Please check your code and retry.'));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  // ─── Resend OTP (Email or WhatsApp) ───
  const handleResendOtp = async () => {
    if (!canResend) return;
    await dispatchBookingOtp(otpDeliveryMeta?.channel || otpChannel);
  };

  // ─── Initiate SSLCommerz Online Payment for Confirmed Appointment ───
  const handlePayWithSslCommerz = async () => {
    const apptId = confirmedBooking?.id || confirmedBooking?._id;
    if (!apptId) return;
    setPaymentError('');
    setPaymentLoading(true);
    try {
      const res = await paymentsAPI.initiateSslCommerz({ appointmentId: apptId });
      const gatewayUrl = res?.data?.gatewayPageUrl || res?.data?.paymentUrl;
      if (!gatewayUrl) {
        throw new Error(isBangla ? 'পেমেন্ট গেটওয়ে লিংক পাওয়া যায়নি।' : 'Payment gateway URL unavailable.');
      }
      const parsed = new URL(gatewayUrl);
      if (
        parsed.protocol !== 'https:' &&
        !['localhost', '127.0.0.1'].includes(parsed.hostname) &&
        parsed.origin !== window.location.origin
      ) {
        throw new Error('Unrecognized payment gateway origin.');
      }
      window.location.href = parsed.href;
    } catch (err) {
      setPaymentError(err.message || (isBangla ? 'SSLCommerz পেমেন্ট শুরু করা যায়নি।' : 'Unable to start SSLCommerz checkout.'));
    } finally {
      setPaymentLoading(false);
    }
  };

  // ─── Resend Confirmation Email (from Confirmed Screen) ───
  const handleResendEmail = async () => {
    const apptId = confirmedBooking?.id || confirmedBooking?._id;
    if (!apptId) return;
    try {
      await appointmentsAPI.resendEmail(apptId);
      setEmailResent(true);
      setTimeout(() => setEmailResent(false), 4000);
    } catch (err) {
      alert(err.message || (isBangla ? 'নিশ্চিতকরণ ইমেইল পুনরায় পাঠাতে ব্যর্থ হয়েছে।' : 'Failed to resend confirmation email.'));
    }
  };

  // Lock body scroll while modal is mounted
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const modalContent = (
    <div style={{
      position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', zIndex: 999999,
      background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: window.innerWidth <= 640 ? '0' : '16px', boxSizing: 'border-box'
    }}>
      <div className="booking-modal-content" style={{
        background: '#ffffff', borderRadius: window.innerWidth <= 640 ? '0' : '24px',
        width: '100%', maxWidth: window.innerWidth <= 640 ? '100%' : '640px',
        maxHeight: window.innerWidth <= 640 ? '100%' : '92vh',
        height: window.innerWidth <= 640 ? '100%' : 'auto',
        overflowY: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
        border: window.innerWidth <= 640 ? 'none' : '1px solid var(--border-default, #e2eceb)',
        display: 'flex', flexDirection: 'column'
      }}>
        {/* ─── Modal Header ─── */}
        <div style={{
          padding: window.innerWidth <= 480 ? '14px 16px' : '20px 24px', borderBottom: '1px solid #f1f5f9',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'linear-gradient(135deg, rgba(13,124,110,0.06), #ffffff)',
          gap: '8px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <DoctorAvatarThumb src={doctorImg} name={doctorName} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-primary, #0f172a)', margin: 0 }}>
                  {doctorName}
                </h3>
                <span style={{
                  fontSize: '0.68rem', fontWeight: 800, padding: '2px 8px', borderRadius: '99px',
                  background: 'rgba(13,124,110,0.1)', color: 'var(--primary, #0d7c6e)'
                }}>
                  {translateSpecialty(doctorSpecialty)}
                </span>
              </div>
              <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '3px 0 0 0' }}>
                {doctorSubtitle}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: '#f1f5f9', border: 'none', width: 34, height: 34, borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              color: '#64748b', transition: 'all 0.15s ease'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* ─── Step Indicator ─── */}
        <div style={{
          display: 'flex', background: '#f8fafc', padding: '10px 24px',
          borderBottom: '1px solid #f1f5f9', gap: '8px', overflowX: 'auto', fontSize: '0.75rem', fontWeight: 700
        }}>
          {[
            { id: 'branch_schedule', label: isBangla ? '১. চেম্বার ও সময়' : '1. Branch & Slot' },
            { id: 'patient_info', label: isBangla ? '২. রোগীর বিবরণ' : '2. Patient Details' },
            { id: 'otp_verify', label: isBangla ? '৩. ওটিপি যাচাই' : ((otpDeliveryMeta?.channel || otpChannel) === 'whatsapp' ? '3. WhatsApp OTP' : '3. Email OTP') },
            { id: 'confirmed', label: isBangla ? '৪. নিশ্চিতকরণ' : '4. Confirmed' }
          ].map((st, idx) => {
            const isActive = step === st.id;
            return (
              <div
                key={st.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px',
                  color: isActive ? 'var(--primary, #0d7c6e)' : '#94a3b8',
                  fontWeight: isActive ? 800 : 600
                }}
              >
                <span>{st.label}</span>
                {idx < 3 && <ChevronRight size={14} style={{ color: '#cbd5e1' }} />}
              </div>
            );
          })}
        </div>

        {/* ─── Modal Content ─── */}
        <div style={{ padding: '24px' }}>

          {/* ═════ STEP 1: BRANCH, DATE & SCHEDULE SLOTS ═════ */}
          {step === 'branch_schedule' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Branch Selection */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>
                  {isBangla ? '🏥 শাখা / চেম্বার নির্বাচন করুন:' : '🏥 Select Hospital Branch / Chamber:'}
                </label>
                {loadingBranches ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', fontSize: '0.85rem' }}>
                    <Loader2 size={16} className="animate-spin" /> {isBangla ? 'শাখা ও চেম্বারের তালিকা লোড হচ্ছে...' : 'Loading branches from database...'}
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                    {branches.map((b) => {
                      const isSelected = selectedBranch?._id === b._id;
                      return (
                        <div
                          key={b._id}
                          onClick={() => setSelectedBranch(b)}
                          style={{
                            padding: '12px 14px', borderRadius: '12px', cursor: 'pointer',
                            border: isSelected ? '2px solid var(--primary, #0d7c6e)' : '1.5px solid #e2e8f0',
                            background: isSelected ? 'rgba(13,124,110,0.04)' : '#ffffff',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.88rem', fontWeight: 800, color: isSelected ? 'var(--primary, #0d7c6e)' : '#0f172a' }}>
                              {b.name}
                            </span>
                            {isSelected && <Check size={16} style={{ color: 'var(--primary, #0d7c6e)' }} />}
                          </div>
                          <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '4px 0 0 0' }}>
                            📍 {b.address}
                          </p>
                          <div style={{ fontSize: '0.72rem', color: '#0d7c6e', fontWeight: 700, marginTop: '6px' }}>
                            {isBangla ? `ফি: ${formatCurrency(b.consultationFee || fee)}` : `Fee: ৳${b.consultationFee || fee} BDT`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Consultation Type */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>
                  {isBangla ? '🩺 পরামর্শের ধরন:' : '🩺 Consultation Type:'}
                </label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {[
                    {
                      id: 'Online Consultation',
                      label: isBangla ? 'অনলাইন টেলিমেডিসিন' : 'Online Telemedicine',
                      icon: Video,
                      desc: isBangla ? 'ভিডিও কনসাল্টেশন' : 'Video Consultation'
                    },
                    {
                      id: 'In-person Consultation',
                      label: isBangla ? 'চেম্বারে সরাসরি সাক্ষাৎ' : 'In-Person Chamber',
                      icon: Stethoscope,
                      desc: isBangla ? 'হাসপাতাল শাখায় উপস্থিতি' : 'Visit Hospital Branch'
                    }
                  ].map((ct) => {
                    const isSelected = consultationType === ct.id;
                    return (
                      <div
                        key={ct.id}
                        onClick={() => setConsultationType(ct.id)}
                        style={{
                          flex: 1, padding: '12px', borderRadius: '12px', cursor: 'pointer',
                          border: isSelected ? '2px solid var(--primary, #0d7c6e)' : '1.5px solid #e2e8f0',
                          background: isSelected ? 'rgba(13,124,110,0.04)' : '#ffffff'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <ct.icon size={16} style={{ color: isSelected ? 'var(--primary, #0d7c6e)' : '#64748b' }} />
                          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: isSelected ? 'var(--primary, #0d7c6e)' : '#0f172a' }}>
                            {ct.label}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block', marginTop: '2px' }}>
                          {ct.desc}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Date Selection */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>
                  {isBangla ? '📅 অ্যাপয়েন্টমেন্টের তারিখ নির্বাচন করুন:' : '📅 Select Appointment Date:'}
                </label>
                <input
                  type="date"
                  min={now.toISOString().split('T')[0]}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 14px', borderRadius: '10px',
                    border: '1.5px solid #cbd5e1', fontSize: '0.88rem', fontWeight: 700, color: '#0f172a'
                  }}
                />
              </div>

              {/* Dynamic Slot Availability Grid */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 800, color: '#1e293b' }}>
                    {isBangla ? '⏰ উপলব্ধ সময়সূচি (স্লট) বেছে নিন:' : '⏰ Select Available Time Slot:'}
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      {isBangla
                        ? `${formatNumber(slots.filter(s => s.available).length)} / ${formatNumber(slots.length)} টি উপলব্ধ`
                        : `${slots.filter(s => s.available).length} of ${slots.length} available`}
                    </span>
                    <button
                      type="button"
                      onClick={fetchSlots}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        display: 'inline-flex', alignItems: 'center', gap: '4px',
                        color: 'var(--primary, #0d7c6e)', fontSize: '0.74rem', fontWeight: 700, padding: 0
                      }}
                      title={isBangla ? 'স্লটের প্রাপ্যতা রিফ্রেশ করুন' : 'Refresh slot availability from database'}
                    >
                      <RefreshCw size={12} className={loadingSlots ? 'animate-spin' : ''} />
                      {isBangla ? 'রিফ্রেশ' : 'Refresh'}
                    </button>
                  </div>
                </div>

                {/* Slot Status Legend */}
                <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '12px', fontSize: '0.72rem', color: '#475569' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, border: '1.5px solid #cbd5e1', background: '#ffffff' }} />
                    {isBangla ? 'উপলব্ধ' : 'Available'}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--primary, #0d7c6e)' }} />
                    {isBangla ? 'নির্বাচিত' : 'Selected'}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: '#d1fae5', border: '1.5px solid #10b981' }} />
                    <strong style={{ color: '#065f46' }}>{isBangla ? 'বুক করা (লক)' : 'Booked (Locked)'}</strong>
                  </span>
                </div>

                {loadingSlots ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                    <Loader2 size={20} className="animate-spin" style={{ margin: '0 auto 8px', color: 'var(--primary, #0d7c6e)' }} />
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {isBangla ? 'সরাসরি ডেটাবেস থেকে সময়সূচি যাচাই করা হচ্ছে...' : 'Checking real-time slot availability in database...'}
                    </span>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(115px, 1fr))', gap: '10px' }}>
                    {slots.map((s, idx) => {
                      const isSelected = selectedSlot === s.time;
                      const isAvail = s.available;
                      const isBooked = !isAvail && (s.status === 'BOOKED' || s.status === 'confirmed' || s.status === 'CONFIRMED');
                      const isHeld = !isAvail && (s.status === 'HELD' || s.status === 'PENDING_PAYMENT' || s.status === 'awaiting_payment');

                      // Slot state styles
                      let bg = '#ffffff';
                      let border = '1.5px solid #cbd5e1';
                      let color = '#0f172a';
                      let cursor = 'pointer';
                      let tooltip = isBangla ? 'এই স্লটটি নির্বাচন করতে ক্লিক করুন' : 'Click to select this available consultation slot';

                      if (isSelected) {
                        bg = 'linear-gradient(135deg, var(--primary, #0d7c6e) 0%, #064e3b 100%)';
                        border = '2px solid #064e3b';
                        color = '#ffffff';
                        tooltip = isBangla ? 'নির্বাচিত সময় স্লট' : 'Selected appointment time slot';
                      } else if (isBooked) {
                        bg = '#d1fae5';
                        border = '1.5px solid #10b981';
                        color = '#065f46';
                        cursor = 'not-allowed';
                        tooltip = isBangla ? 'এই স্লটটি ইতিমধ্যে বুক করা হয়েছে।' : 'This slot has already been booked. Please select another available time.';
                      } else if (isHeld) {
                        bg = '#fffbeb';
                        border = '1.5px solid #f59e0b';
                        color = '#92400e';
                        cursor = 'not-allowed';
                        tooltip = isBangla ? 'এই স্লটটি বুকিং প্রক্রিয়ায় রয়েছে।' : 'This slot is temporarily held for a checkout. Please choose another slot.';
                      } else if (!isAvail) {
                        bg = '#f1f5f9';
                        border = '1.5px solid #e2e8f0';
                        color = '#94a3b8';
                        cursor = 'not-allowed';
                        tooltip = isBangla ? 'এই স্লটটি অনুপলব্ধ।' : 'This slot is unavailable.';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!isAvail}
                          title={tooltip}
                          aria-label={`${s.time} - ${isBooked ? 'Booked' : (isHeld ? 'Held' : (isAvail ? 'Available' : 'Unavailable'))}`}
                          onClick={() => {
                            if (isAvail) setSelectedSlot(s.time);
                          }}
                          style={{
                            padding: '10px 8px',
                            borderRadius: '12px',
                            textAlign: 'center',
                            border,
                            background: bg,
                            color,
                            cursor,
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            position: 'relative',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '3px',
                            transition: 'all 0.15s ease',
                            boxShadow: isSelected ? '0 4px 12px rgba(13, 124, 110, 0.25)' : 'none',
                            opacity: isBooked ? 0.95 : (isAvail ? 1 : 0.7)
                          }}
                        >
                          <div style={{ fontSize: '0.84rem', letterSpacing: '-0.01em' }}>
                            {s.time}
                          </div>

                          {/* Visual State Badges */}
                          {isBooked && (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '3px',
                              fontSize: '0.66rem', fontWeight: 800, color: '#047857',
                              background: '#ecfdf5', padding: '2px 6px', borderRadius: '6px',
                              border: '1px solid #a7f3d0'
                            }}>
                              <Lock size={10} style={{ color: '#059669' }} /> {isBangla ? 'বুক করা' : 'Booked'}
                            </span>
                          )}

                          {isHeld && (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '3px',
                              fontSize: '0.64rem', fontWeight: 800, color: '#b45309',
                              background: '#fef3c7', padding: '2px 5px', borderRadius: '6px'
                            }}>
                              <Clock size={10} /> {isBangla ? 'অপেক্ষমাণ' : 'Held'}
                            </span>
                          )}

                          {isSelected && (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '3px',
                              fontSize: '0.64rem', fontWeight: 800, color: '#ffffff',
                              background: 'rgba(255,255,255,0.2)', padding: '2px 6px', borderRadius: '6px'
                            }}>
                              <Check size={10} /> {isBangla ? 'নির্বাচিত' : 'Selected'}
                            </span>
                          )}

                          {isAvail && !isSelected && (
                            <span style={{
                              fontSize: '0.64rem', fontWeight: 600, color: '#0d7c6e',
                              opacity: 0.8
                            }}>
                              {isBangla ? 'উপলব্ধ' : 'Available'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Step Action */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid #f1f5f9' }}>
                <div>
                  <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                    {isBangla ? 'পরামর্শ ফি:' : 'Consultation Fee:'}
                  </span>
                  <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--primary, #0d7c6e)' }}>
                    {formatCurrency(fee)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!selectedSlot}
                  onClick={handleProceedFromSchedule}
                  style={{
                    padding: '12px 24px', borderRadius: '12px', border: 'none',
                    background: selectedSlot ? 'var(--primary, #0d7c6e)' : '#cbd5e1',
                    color: '#fff', fontWeight: 800, fontSize: '0.88rem', cursor: selectedSlot ? 'pointer' : 'not-allowed',
                    display: 'flex', alignItems: 'center', gap: '8px'
                  }}
                >
                  {isBangla ? 'পরবর্তী ধাপে যান' : 'Continue to Details'} <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* ═════ STEP 2: PATIENT INFORMATION FORM ═════ */}
          {step === 'patient_info' && (
            <form onSubmit={handleProceedFromPatientInfo} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                  {isBangla ? 'রোগীর বিবরণ ও তথ্য' : 'Patient Details'}
                </h4>
                <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                  {isBangla ? 'নির্বাচিত:' : 'Selected:'} <strong>{selectedDate} ({selectedSlot})</strong>
                </span>
              </div>

              {authError && (
                <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '0.8rem', fontWeight: 600 }}>
                  ⚠️ {authError}
                </div>
              )}

              {/* OTP Verification Channel Choice (Email OR WhatsApp) */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(13,124,110,0.06), #f0fdf4)',
                border: '1.5px solid #bbf7d0', borderRadius: '14px', padding: '14px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a' }}>
                    {isBangla ? 'ওটিপি (OTP) কীভাবে পেতে চান? *' : 'How would you like to receive your OTP? *'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '12px' }}>
                  <button
                    type="button"
                    onClick={() => { setOtpChannel('email'); setAuthError(''); }}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
                      padding: '10px 12px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 800,
                      border: otpChannel === 'email' ? '2px solid #0d7c6e' : '1.5px solid #cbd5e1',
                      background: otpChannel === 'email' ? '#ffffff' : 'rgba(255,255,255,0.65)',
                      color: otpChannel === 'email' ? '#0d7c6e' : '#475569',
                      boxShadow: otpChannel === 'email' ? '0 3px 10px rgba(13,124,110,0.14)' : 'none'
                    }}
                  >
                    <Mail size={16} />
                    <span>{isBangla ? 'ইমেইলে OTP' : 'Email OTP'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setOtpChannel('whatsapp'); setAuthError(''); }}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
                      padding: '10px 12px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 800,
                      border: otpChannel === 'whatsapp' ? '2px solid #16a34a' : '1.5px solid #cbd5e1',
                      background: otpChannel === 'whatsapp' ? '#ffffff' : 'rgba(255,255,255,0.65)',
                      color: otpChannel === 'whatsapp' ? '#15803d' : '#475569',
                      boxShadow: otpChannel === 'whatsapp' ? '0 3px 10px rgba(22,163,74,0.16)' : 'none'
                    }}
                  >
                    <MessageCircle size={16} />
                    <span>{isBangla ? 'WhatsApp-এ OTP' : 'WhatsApp OTP'}</span>
                  </button>
                </div>

                {otpChannel === 'whatsapp' ? (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#166534', fontWeight: 800, fontSize: '0.82rem' }}>
                      <MessageCircle size={15} style={{ color: '#16a34a' }} />
                      {isBangla ? 'রোগীর WhatsApp মোবাইল নম্বর *' : 'Patient WhatsApp Mobile Number *'}
                    </div>
                    <p style={{ margin: '4px 0 8px 0', fontSize: '0.73rem', color: '#15803d', lineHeight: 1.4 }}>
                      {isBangla
                        ? 'আপনার ৬ ডিজিটের যাচাইকরণ কোড এবং অ্যাপয়েন্টমেন্ট নিশ্চিতকরণ বার্তা সরাসরি এই WhatsApp নম্বরে পাঠানো হবে।'
                        : 'Your 6-digit verification code and confirmation summary will be sent directly to this WhatsApp number.'}
                    </p>
                    <input
                      type="tel"
                      required
                      placeholder="e.g. 017XXXXXXXX"
                      value={patientForm.phone}
                      onChange={(e) => setPatientForm({ ...patientForm, phone: e.target.value })}
                      style={{
                        width: '100%', padding: '11px 14px', borderRadius: '8px',
                        border: '1.5px solid #86efac', fontSize: '0.9rem', fontWeight: 700, color: '#0f172a',
                        background: '#ffffff'
                      }}
                    />
                  </div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#166534', fontWeight: 800, fontSize: '0.82rem' }}>
                      <Mail size={15} style={{ color: 'var(--primary, #0d7c6e)' }} />
                      {isBangla ? 'রোগীর ইমেইল ঠিকানা *' : 'Patient Email Address *'}
                    </div>
                    <p style={{ margin: '4px 0 8px 0', fontSize: '0.73rem', color: '#15803d', lineHeight: 1.4 }}>
                      {isBangla
                        ? 'আপনার ৬ ডিজিটের যাচাইকরণ কোড এবং অফিশিয়াল পিডিএফ অ্যাপয়েন্টমেন্ট ভাউচার এই ইমেইলে পাঠানো হবে।'
                        : 'Your 6-digit confirmation code and official PDF appointment voucher will be delivered to this email.'}
                    </p>
                    <input
                      type="email"
                      required
                      placeholder="e.g. patient@gmail.com"
                      value={patientForm.email}
                      onChange={(e) => setPatientForm({ ...patientForm, email: e.target.value })}
                      style={{
                        width: '100%', padding: '11px 14px', borderRadius: '8px',
                        border: '1.5px solid #86efac', fontSize: '0.9rem', fontWeight: 700, color: '#0f172a',
                        background: '#ffffff'
                      }}
                    />
                  </div>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  {isBangla ? 'রোগীর সম্পূর্ণ নাম *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isBangla ? 'উদাঃ মো: জাহিদ হাসান' : 'e.g. Jahid Hasan'}
                  value={patientForm.name}
                  onChange={(e) => setPatientForm({ ...patientForm, name: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                {otpChannel === 'whatsapp' ? (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                      {isBangla ? 'ইমেইল ঠিকানা (পিডিএফ ভাউচারের জন্য ঐচ্ছিক)' : 'Email Address (Optional for PDF)'}
                    </label>
                    <input
                      type="email"
                      placeholder="e.g. patient@gmail.com"
                      value={patientForm.email}
                      onChange={(e) => setPatientForm({ ...patientForm, email: e.target.value })}
                      style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>
                ) : (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                      {isBangla ? 'যোগাযোগ / WhatsApp নম্বর (ঐচ্ছিক)' : 'Phone / WhatsApp (Optional)'}
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. 017XXXXXXXX"
                      value={patientForm.phone}
                      onChange={(e) => setPatientForm({ ...patientForm, phone: e.target.value })}
                      style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>
                )}
                <div>
                  <NiramoySelect
                    label={isBangla ? 'লিঙ্গ' : 'Gender'}
                    required
                    value={patientForm.gender}
                    onChange={(e) => setPatientForm({ ...patientForm, gender: e.target.value })}
                    options={[
                      { value: 'male', label: isBangla ? 'পুরুষ (Male)' : 'Male' },
                      { value: 'female', label: isBangla ? 'মহিলা (Female)' : 'Female' },
                      { value: 'other', label: isBangla ? 'অন্যান্য (Other)' : 'Other' }
                    ]}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    {isBangla ? 'বয়স' : 'Age'}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 28"
                    value={patientForm.age}
                    onChange={(e) => setPatientForm({ ...patientForm, age: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '12px', border: '1.5px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>
                <div>
                  <NiramoySelect
                    label={isBangla ? 'রক্তের গ্রুপ' : 'Blood Group'}
                    placeholder={isBangla ? 'রক্তের গ্রুপ নির্বাচন করুন' : 'Select Blood Group'}
                    value={patientForm.bloodGroup}
                    onChange={(e) => setPatientForm({ ...patientForm, bloodGroup: e.target.value })}
                    options={[
                      { value: 'A+', label: 'A+ (Positive)' },
                      { value: 'A-', label: 'A- (Negative)' },
                      { value: 'B+', label: 'B+ (Positive)' },
                      { value: 'B-', label: 'B- (Negative)' },
                      { value: 'O+', label: 'O+ (Positive)' },
                      { value: 'O-', label: 'O- (Negative)' },
                      { value: 'AB+', label: 'AB+ (Positive)' },
                      { value: 'AB-', label: 'AB- (Negative)' }
                    ]}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    {isBangla ? 'ঠিকানা' : 'Address'}
                  </label>
                  <input
                    type="text"
                    placeholder={isBangla ? 'উদাঃ কাজিহাটা, রাজশাহী' : 'e.g. Kazihata, Rajshahi'}
                    value={patientForm.address}
                    onChange={(e) => setPatientForm({ ...patientForm, address: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    {isBangla ? 'জরুরী নম্বর' : 'Emergency Contact'}
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. 01XXXXXXXXX"
                    value={patientForm.emergencyContact}
                    onChange={(e) => setPatientForm({ ...patientForm, emergencyContact: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  {isBangla ? 'পরামর্শের সংক্ষিপ্ত কারণ (ঐচ্ছিক)' : 'Short Reason for Consultation (Optional)'}
                </label>
                <textarea
                  rows="2"
                  placeholder={isBangla ? 'উদাঃ ফলো-আপ পরামর্শ, জ্বর বা নিয়মিত স্বাস্থ্য পরীক্ষা...' : 'e.g. Follow-up consultation, fever, or health checkup...'}
                  value={patientForm.consultationReason}
                  onChange={(e) => setPatientForm({ ...patientForm, consultationReason: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '0.85rem' }}
                />
              </div>

              {/* Payment Method Selector */}
              <div style={{
                padding: '12px 14px',
                borderRadius: '12px',
                background: '#f8fafc',
                border: '1.5px solid #cbd5e1'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CreditCard size={14} style={{ color: '#0284c7' }} />
                    {isBangla ? 'পেমেন্ট পদ্ধতি নির্বাচন করুন *' : 'Payment Method *'}
                  </span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0d7c6e' }}>
                    {formatCurrency(fee)}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {[
                    {
                      id: 'sslcommerz',
                      title: isBangla ? 'SSLCommerz অনলাইন পেমেন্ট' : 'Pay Online (SSLCommerz)',
                      desc: isBangla ? 'বিকাশ, নগদ, কার্ড ও নেট ব্যাংকিং — OTP পর পেমেন্ট গেটওয়ে' : 'bKash, Nagad, Cards — Redirects after OTP'
                    },
                    {
                      id: 'pay_at_chamber',
                      title: isBangla ? 'চেম্বারে নগদ পেমেন্ট' : 'Pay at Chamber (Cash)',
                      desc: isBangla ? 'সরাসরি সাক্ষাতের সময় ফি প্রদান' : 'Pay fee physically at the chamber'
                    }
                  ].map(opt => {
                    const active = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: active ? '2px solid #0d7c6e' : '1.5px solid #cbd5e1',
                          background: active ? '#f0fdf4' : '#ffffff',
                          cursor: 'pointer'
                        }}
                      >
                        <div style={{ fontSize: '0.8rem', fontWeight: 800, color: active ? '#065f46' : '#0f172a' }}>
                          {opt.title}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px', lineHeight: 1.35 }}>
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setStep('branch_schedule')}
                  style={{ background: 'none', border: 'none', color: '#64748b', fontWeight: 700, cursor: 'pointer' }}
                >
                  {isBangla ? '← সময়সূচিতে ফিরুন' : '← Back to Schedule'}
                </button>
                <button
                  type="submit"
                  disabled={authLoading}
                  style={{
                    padding: '12px 24px', borderRadius: '12px', border: 'none',
                    background: 'var(--primary, #0d7c6e)', color: '#fff', fontWeight: 800,
                    cursor: authLoading ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: '8px'
                  }}
                >
                  {authLoading && <Loader2 size={16} className="animate-spin" />}
                  {otpChannel === 'whatsapp'
                    ? (isBangla ? 'WhatsApp যাচাইকরণ কোড পাঠান' : 'Send WhatsApp OTP Code')
                    : (isBangla ? 'ইমেইল যাচাইকরণ কোড পাঠান' : 'Send Email Verification Code')} <ArrowRight size={16} />
                </button>
              </div>
            </form>
          )}

          {/* ═════ STEP 3: EMAIL OR WHATSAPP OTP VERIFICATION ═════ */}
          {step === 'otp_verify' && (() => {
            const activeChannel = otpDeliveryMeta?.channel || otpChannel;
            const isWa = activeChannel === 'whatsapp';
            const displayTarget = isWa ? (patientForm.phone || otpDeliveryMeta?.maskedDestination) : (patientForm.email || otpDeliveryMeta?.maskedDestination);
            const hasAltEmail = Boolean(patientForm.email?.trim() && patientForm.email.includes('@'));
            const hasAltPhone = /^(\+?880|880)?0?1[3-9]\d{8}$/.test((patientForm.phone || '').replace(/[\s\-()]/g, '').trim());

            return (
            <div style={{ textAlign: 'center', padding: '12px 0' }}>
              <div style={{
                width: 64, height: 64, borderRadius: '50%',
                background: isWa ? 'rgba(22,163,74,0.12)' : 'rgba(13,124,110,0.1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: isWa ? '#16a34a' : 'var(--primary, #0d7c6e)',
                margin: '0 auto 16px'
              }}>
                {isWa ? <MessageCircle size={30} /> : <Mail size={30} />}
              </div>

              <h3 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0f172a', margin: '0 0 6px' }}>
                {isWa
                  ? (isBangla ? 'আপনার WhatsApp নম্বর যাচাই করুন' : 'Verify Your WhatsApp Number')
                  : (isBangla ? 'আপনার ইমেইল যাচাই করুন' : 'Verify Your Email Address')}
              </h3>
              <p style={{ fontSize: '0.84rem', color: '#64748b', maxWidth: 440, margin: '0 auto 14px', lineHeight: 1.5 }}>
                {isWa ? (
                  isBangla
                    ? <>আমরা আপনার WhatsApp নম্বর <strong style={{ color: '#0f172a' }}>{displayTarget}</strong>-এ ৬-সংখ্যার যাচাইকরণ কোড পাঠিয়েছি।<br /><span style={{ fontSize: '0.76rem', color: '#16a34a', fontWeight: 600 }}>কোডটির মেয়াদ ১০ মিনিট।</span></>
                    : <>We have sent a 6-digit verification code to WhatsApp <strong style={{ color: '#0f172a' }}>{displayTarget}</strong>.<br /><span style={{ fontSize: '0.76rem', color: '#16a34a', fontWeight: 600 }}>Code expires in 10 minutes. Please check your WhatsApp messages.</span></>
                ) : (
                  isBangla
                    ? <>আমরা <strong>{displayTarget}</strong> ঠিকানায় একটি ৬-সংখ্যার যাচাইকরণ কোড পাঠিয়েছি।<br /><span style={{ fontSize: '0.76rem', color: '#0d7c6e', fontWeight: 600 }}>কোডটির মেয়াদ ১০ মিনিট। অনুগ্রহ করে ইনবক্স বা স্প্যাম ফোল্ডার চেক করুন।</span></>
                    : <>We have dispatched a 6-digit verification code to <strong style={{ color: '#0f172a' }}>{displayTarget}</strong>.<br /><span style={{ fontSize: '0.76rem', color: '#0d7c6e', fontWeight: 600 }}>Code expires in 10 minutes. Please check your inbox or spam folder.</span></>
                )}
              </p>

              {otpDeliveryMeta?.fallbackUsed && (
                <div style={{ padding: '8px 12px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '0.76rem', fontWeight: 600, maxWidth: 420, margin: '0 auto 14px' }}>
                  {isBangla
                    ? `প্রাথমিক মাধ্যমে বিলম্ব হওয়ায় কোডটি ব্যাকআপ মাধ্যমে (${isWa ? 'WhatsApp' : 'Email'}) পাঠানো হয়েছে।`
                    : `Primary channel was unavailable, so your OTP was automatically delivered via ${isWa ? 'WhatsApp' : 'Email'}.`}
                  {otpDeliveryMeta?.fallbackReason && (
                    <div style={{ marginTop: '4px', fontSize: '0.7rem', color: '#b45309', fontWeight: 500 }}>
                      {otpDeliveryMeta.fallbackReason}
                    </div>
                  )}
                </div>
              )}

              {authError && (
                <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '0.8rem', fontWeight: 600, marginBottom: '16px' }}>
                  ⚠️ {authError}
                </div>
              )}

              <form onSubmit={handleVerifyOtp} style={{ maxWidth: 360, margin: '0 auto' }}>
                <input
                  type="text"
                  maxLength={6}
                  required
                  autoFocus
                  placeholder="• • • • • •"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  style={{
                    width: '100%', padding: '14px', textAlign: 'center', fontSize: '2rem',
                    letterSpacing: '12px', fontWeight: 900, borderRadius: '12px',
                    border: '2px solid var(--primary, #0d7c6e)', color: 'var(--primary, #0d7c6e)',
                    background: '#f0fdf4', marginBottom: '16px'
                  }}
                />

                <button
                  type="submit"
                  disabled={authLoading || otpCode.length !== 6}
                  style={{
                    width: '100%', padding: '14px', borderRadius: '12px', border: 'none',
                    background: otpCode.length === 6 ? 'linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)' : '#cbd5e1',
                    color: '#fff', fontWeight: 800, fontSize: '0.94rem', cursor: otpCode.length === 6 ? 'pointer' : 'not-allowed',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    boxShadow: otpCode.length === 6 ? '0 6px 18px rgba(13,124,110,0.25)' : 'none'
                  }}
                >
                  {authLoading && <Loader2 size={16} className="animate-spin" />}
                  {paymentMethod === 'sslcommerz'
                    ? (isBangla ? `যাচাই করে SSLCommerz-এ পেমেন্ট করুন (${formatCurrency(fee)})` : `Verify OTP & Pay via SSLCommerz (${formatCurrency(fee)})`)
                    : (isBangla ? 'যাচাই ও অ্যাপয়েন্টমেন্ট নিশ্চিত করুন' : 'Verify & Confirm Appointment')}
                </button>

                <div style={{ marginTop: '14px', fontSize: '0.72rem', color: '#64748b', textAlign: 'center', lineHeight: 1.5 }}>
                  {isBangla ? (
                    <>
                      যাচাই করার মাধ্যমে, আপনি নিরাময়ের{' '}
                      <button
                        type="button"
                        onClick={() => setLegalModal({ open: true, topic: 'cancellation' })}
                        style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary, #0d7c6e)', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                      >
                        অ্যাপয়েন্টমেন্ট ও বাতিলকরণ নীতিমালা
                      </button>{' '}
                      এবং{' '}
                      <button
                        type="button"
                        onClick={() => setLegalModal({ open: true, topic: 'disclaimer' })}
                        style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary, #0d7c6e)', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                      >
                        চিকিৎসা পরামর্শ সংক্রান্ত নির্দেশিকা
                      </button>{' '}
                      মেনে নিচ্ছেন।
                    </>
                  ) : (
                    <>
                      By verifying, you agree to Niramoy's{' '}
                      <button
                        type="button"
                        onClick={() => setLegalModal({ open: true, topic: 'cancellation' })}
                        style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary, #0d7c6e)', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                      >
                        Appointment & Cancellation Terms
                      </button>{' '}
                      and{' '}
                      <button
                        type="button"
                        onClick={() => setLegalModal({ open: true, topic: 'disclaimer' })}
                        style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary, #0d7c6e)', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                      >
                        Medical Consultation Notice
                      </button>.
                    </>
                  )}
                </div>
              </form>

              <div style={{ marginTop: '20px', fontSize: '0.8rem', color: '#64748b', display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
                {countdown > 0 ? (
                  <span>
                    {isBangla
                      ? `পুনরায় কোড পাঠান ${formatNumber(countdown)} সেকেন্ডে`
                      : `Resend code in ${countdown}s`}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    style={{ background: 'none', border: 'none', color: 'var(--primary, #0d7c6e)', fontWeight: 800, cursor: 'pointer' }}
                  >
                    {isWa
                      ? (isBangla ? 'WhatsApp-এ পুনরায় কোড পাঠান' : 'Resend WhatsApp Code')
                      : (isBangla ? 'ইমেইলে পুনরায় কোড পাঠান' : 'Resend Email Verification Code')}
                  </button>
                )}

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => {
                    const altChannel = isWa ? 'email' : 'whatsapp';
                    if ((altChannel === 'email' && hasAltEmail) || (altChannel === 'whatsapp' && hasAltPhone)) {
                      dispatchBookingOtp(altChannel, false);
                    } else {
                      setOtpChannel(altChannel);
                      setAuthError('');
                      setStep('patient_info');
                    }
                  }}
                  style={{
                    background: 'none', border: '1px solid #cbd5e1', borderRadius: '999px',
                    padding: '5px 12px', color: '#0f172a', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer'
                  }}
                >
                  {isWa
                    ? (isBangla ? 'ইমেইলে OTP পেতে চান? এখানে ক্লিক করুন' : 'Prefer Email OTP instead? Switch')
                    : (isBangla ? 'WhatsApp-এ OTP পেতে চান? এখানে ক্লিক করুন' : 'Prefer WhatsApp OTP instead? Switch')}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setStep('patient_info')}
                style={{ marginTop: '14px', background: 'none', border: 'none', color: '#94a3b8', fontSize: '0.78rem', cursor: 'pointer' }}
              >
                {isBangla ? '← যোগাযোগের তথ্য বা রোগীর বিবরণ পরিবর্তন করুন' : '← Change Contact or Patient Details'}
              </button>
            </div>
            );
          })()}

          {/* ═════ STEP 4: CONFIRMED STATE WITH PDF VOUCHER DOWNLOAD ═════ */}
          {step === 'confirmed' && confirmedBooking && (
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <div style={{
                width: 72, height: 72, borderRadius: '50%', background: '#dcfce7', color: '#16a34a',
                display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px',
                border: '4px solid #bbf7d0'
              }}>
                <CheckCircle2 size={42} />
              </div>

              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {isBangla ? '✓ অফিশিয়াল অ্যাপয়েন্টমেন্ট নিশ্চিত ও যাচাইকৃত' : '✓ Official Appointment Confirmed & Verified'}
              </span>

              <div style={{
                margin: '16px 0', padding: '16px', borderRadius: '14px',
                background: '#f8fafc', border: '2px dashed #0d7c6e'
              }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>
                  {isBangla ? 'আপনার অফিশিয়াল সিরিয়াল নম্বর' : 'YOUR OFFICIAL SERIAL ID'}
                </div>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--primary, #0d7c6e)', fontFamily: 'monospace' }}>
                  {confirmedBooking.serialNumber || confirmedBooking.serial_number || 'NRM-CONFIRMED'}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: 800, marginTop: '4px' }}>
                  {isBangla ? 'নিরাময় ডিজিটাল হেলথকেয়ার দ্বারা যাচাইকৃত • অফিশিয়াল রেকর্ড' : 'Verified by Niramoy Healthcare • Authoritative Confirmed Record'}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', textAlign: 'left', fontSize: '0.8rem', background: '#f8fafc', padding: '14px', borderRadius: '12px', marginBottom: '16px' }}>
                <div><strong>{isBangla ? 'চিকিৎসক:' : 'Doctor:'}</strong> {doctorName}</div>
                <div><strong>{isBangla ? 'শাখা/চেম্বার:' : 'Branch:'}</strong> {selectedBranch?.name}</div>
                <div><strong>{isBangla ? 'তারিখ:' : 'Date:'}</strong> {selectedDate}</div>
                <div><strong>{isBangla ? 'সময়:' : 'Time:'}</strong> {selectedSlot}</div>
                <div><strong>{isBangla ? 'রোগী:' : 'Patient:'}</strong> {patientForm.name}</div>
                <div><strong>{isBangla ? 'পরামর্শ ফি:' : 'Consultation Fee:'}</strong> {formatCurrency(fee)}</div>
              </div>

              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '12px', fontSize: '0.78rem', color: '#166534', marginBottom: '16px', lineHeight: 1.5 }}>
                {patientForm.email ? (
                  isBangla ? (
                    <>📩 অফিশিয়াল পিডিএফ ভাউচারসহ একটি নিশ্চিতকরণ ইমেইল পাঠানো হয়েছে <strong>{patientForm.email}</strong> ঠিকানায়।{confirmedBooking.whatsappDelivered ? ` পাশাপাশি WhatsApp (${patientForm.phone})-এও কনফার্মেশন পাঠানো হয়েছে।` : ''}</>
                  ) : (
                    <>📩 A confirmation email with the official PDF voucher attachment has been dispatched to <strong>{patientForm.email}</strong>.{confirmedBooking.whatsappDelivered ? ` Confirmation also sent to WhatsApp (${patientForm.phone}).` : ''}</>
                  )
                ) : (
                  isBangla ? (
                    <>💬 আপনার WhatsApp নম্বরে (<strong>{patientForm.phone}</strong>) অ্যাপয়েন্টমেন্ট নিশ্চিতকরণ পাঠানো হয়েছে। নিচ থেকে অফিশিয়াল PDF ভাউচার ডাউনলোড করুন।</>
                  ) : (
                    <>💬 Appointment confirmation sent to your WhatsApp (<strong>{patientForm.phone}</strong>). Download your official PDF voucher below.</>
                  )
                )}
              </div>

              {paymentError && (
                <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '0.78rem', fontWeight: 700, marginBottom: '12px' }}>
                  ⚠️ {paymentError}
                </div>
              )}

              {emailResent && (
                <div style={{ padding: '8px 12px', borderRadius: '8px', background: '#f0fdf4', color: '#166534', fontSize: '0.78rem', fontWeight: 700, marginBottom: '14px' }}>
                  {isBangla ? '✓ পিডিএফ সংযুক্তি সহ নিশ্চিতকরণ ইমেইল পুনরায় পাঠানো হয়েছে!' : '✓ Confirmation email re-sent with PDF attachment!'}
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {user && confirmedBooking.paymentStatus !== 'PAID' && (
                  <button
                    type="button"
                    disabled={paymentLoading}
                    onClick={handlePayWithSslCommerz}
                    style={{
                      padding: '13px', borderRadius: '12px', border: 'none',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                      fontWeight: 900, fontSize: '0.9rem', background: '#0284c7',
                      color: '#ffffff', cursor: paymentLoading ? 'wait' : 'pointer',
                      boxShadow: '0 6px 18px rgba(2,132,199,0.22)'
                    }}
                  >
                    {paymentLoading ? <Loader2 size={17} className="animate-spin" /> : <CreditCard size={17} />}
                    {isBangla ? `এখনই অনলাইনে পেমেন্ট করুন — SSLCommerz (${formatCurrency(fee)})` : `Pay Online Now via SSLCommerz (${formatCurrency(fee)})`}
                  </button>
                )}

                <a
                  href={confirmedBooking.pdfDownloadUrl || appointmentsAPI.getPdfUrl(confirmedBooking.id || confirmedBooking._id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  style={{
                    padding: '14px', borderRadius: '12px', textDecoration: 'none',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    fontWeight: 900, fontSize: '0.92rem', background: 'linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)',
                    color: '#fff', boxShadow: '0 8px 20px rgba(13,124,110,0.25)'
                  }}
                >
                  <Download size={18} /> {isBangla ? 'অফিশিয়াল অ্যাপয়েন্টমেন্ট পিডিএফ ডাউনলোড করুন' : 'Download Official Appointment PDF'}
                </a>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={handleResendEmail}
                    style={{
                      flex: 1, padding: '10px', borderRadius: '10px', border: '1.5px solid #cbd5e1',
                      background: '#fff', color: '#334155', fontWeight: 700, fontSize: '0.82rem',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
                    }}
                  >
                    <Mail size={14} /> {isBangla ? 'ইমেইল পুনরায় পাঠান' : 'Resend Email'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/dashboard?tab=appointments');
                    }}
                    style={{
                      flex: 1, padding: '10px', borderRadius: '10px', border: 'none',
                      background: '#0f172a', color: '#fff', fontWeight: 700, fontSize: '0.82rem',
                      cursor: 'pointer'
                    }}
                  >
                    {isBangla ? 'অ্যাপয়েন্টমেন্ট সমূহ দেখুন →' : 'View Appointments →'}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Interactive Contextual Terms Modal */}
      <LegalContextModal
        isOpen={legalModal.open}
        initialTopic={legalModal.topic}
        onClose={() => setLegalModal({ open: false, topic: 'cancellation' })}
      />
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
}
