import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Truck, PhoneCall, ShieldCheck, MapPin, AlertTriangle, Clock,
  Filter, CheckCircle2, ChevronRight, X, HeartPulse, UserPlus, Info,
  Search, Stethoscope, Activity, Zap, Check, ArrowRight
} from 'lucide-react';
import { useLanguage } from '../../i18n';
import { useAuth } from '../../context/AuthContext';
import { paymentsAPI } from '../../services/api';
import HeroImageCrossfade from '../Common/HeroImageCrossfade';

const AMBULANCE_CAROUSEL_IMAGES = [
  {
    src: '/assets/healthcare/emergency-ambulance-1.jpg',
    alt: '24/7 Rapid emergency response ambulance in Rajshahi',
    badge: 'Rapid 24/7 Emergency Dispatch',
    subtext: '15-20 Min ETA'
  },
  {
    src: '/assets/healthcare/emergency-ambulance-paramedic-2.jpg',
    alt: 'Paramedic EMT on board with life support equipment',
    badge: 'Trained Paramedic Onboard',
    subtext: 'ICU Ventilator'
  },
  {
    src: '/assets/healthcare/emergency-ambulance-dispatch-3.jpg',
    alt: 'Emergency ambulance with siren en route in Rajshahi',
    badge: 'Priority Regional Transfer',
    subtext: 'GPS Tracked'
  },
  {
    src: '/assets/healthcare/emergency-ambulance-stretcher-4.jpg',
    alt: 'Modern mobile patient stretcher and medical transfer equipment',
    badge: 'Safe Bedside Patient Transfer',
    subtext: 'Critical Care'
  }
];

const AMBULANCE_TYPES = [
  { id: 'All Types', en: 'All Types', bn: 'সকল ধরন' },
  { id: 'Basic Ambulance (BLS)', en: 'Basic Ambulance (BLS)', bn: 'বেসিক লাইফ সাপোর্ট (BLS)' },
  { id: 'AC Ambulance', en: 'AC Ambulance', bn: 'এসি অ্যাম্বুলেন্স' },
  { id: 'ICU Ambulance', en: 'ICU Ambulance', bn: 'আইসিইউ অ্যাম্বুলেন্স' },
  { id: 'Specialized Ambulance', en: 'Specialized Ambulance', bn: 'স্পেশালাইজড নিওনেটাল' }
];

const RAJSHAHI_AMBULANCE_PROVIDERS = [
  {
    id: 'AMB-RAJ-01',
    name: 'RMCH Emergency Ambulance Dispatch Desk',
    operator: 'Rajshahi Medical College Hospital',
    type: 'ICU Ambulance',
    area: 'Laxmipur',
    phone: '0721-775094',
    altPhone: '16263',
    isVerified: true,
    available247: true,
    equipment: ['In-transit ICU Ventilator', 'Multipara Cardiac Monitor', 'Central Oxygen Supply', 'Defibrillator', 'Paramedic on Board'],
    rateGuide: 'Govt. subsidized regional tariff',
    notes: 'Primary referral dispatch for critical emergencies arriving at or transferring from RMCH.'
  },
  {
    id: 'AMB-RAJ-02',
    name: 'Red Crescent Emergency Fleet Rajshahi',
    operator: 'Bangladesh Red Crescent Society (Rajshahi Unit)',
    type: 'Basic Ambulance (BLS)',
    area: 'Boalia',
    phone: '0721-772412',
    altPhone: '01712-114422',
    isVerified: true,
    available247: true,
    equipment: ['Oxygen Cylinder', 'Foldable Spine Stretcher', 'Basic First Aid Kit', 'Trained EMT Driver'],
    rateGuide: 'Non-profit subsidized rates',
    notes: 'Trusted community service for local patient transfer across Rajshahi city.'
  },
  {
    id: 'AMB-RAJ-03',
    name: 'Al-Madina Critical Care Ambulance Service',
    operator: 'Al-Madina EMS Services',
    type: 'ICU Ambulance',
    area: 'Laxmipur',
    phone: '01711-239988',
    altPhone: '01715-449900',
    isVerified: true,
    available247: true,
    equipment: ['High-flow Oxygen', 'Syringe Pump', 'Suction Machine', 'Emergency Resuscitation Kit', 'Critical Care Nurse'],
    rateGuide: 'Fixed tariff based on distance (Inter-district transfer to Dhaka available)',
    notes: 'Equipped for long-distance critical transfers from Rajshahi to Dhaka/Bogura.'
  },
  {
    id: 'AMB-RAJ-04',
    name: 'Laxmipur Standard AC Ambulance Service',
    operator: 'Rajshahi Medical Zone Transport',
    type: 'AC Ambulance',
    area: 'Laxmipur',
    phone: '01723-556677',
    altPhone: '01819-332211',
    isVerified: true,
    available247: true,
    equipment: ['Air Conditioned Patient Cabin', 'Continuous Oxygen Flow', 'Standard Wheeled Stretcher', 'Attendant Seating'],
    rateGuide: 'Standard regional AC tariff',
    notes: 'Comfortable transfer for post-operative patients and non-critical clinical visits.'
  },
  {
    id: 'AMB-RAJ-05',
    name: 'Padma Shishu & Neonatal Dedicated Transfer',
    operator: 'Padma Specialized Care',
    type: 'Specialized Ambulance',
    area: 'Rajpara',
    phone: '01718-990011',
    altPhone: '01911-882233',
    isVerified: true,
    available247: true,
    equipment: ['Transport Incubator (Baby Warmer)', 'Pediatric Oxygen Delivery', 'Neonatal Pulse Oximeter', 'NICU Trained Nurse'],
    rateGuide: 'Specialized neonatal care tariff',
    notes: 'Engineered specifically for fragile newborns transferring to Rajshahi Shishu Hospital or RMCH NICU.'
  },
  {
    id: 'AMB-RAJ-06',
    name: 'Anjuman Mufidul Islam Ambulance Wing',
    operator: 'Anjuman Mufidul Islam Rajshahi',
    type: 'Basic Ambulance (BLS)',
    area: 'Shah Makhdum',
    phone: '0721-774431',
    altPhone: '01714-667788',
    isVerified: true,
    available247: true,
    equipment: ['Basic Stretcher', 'Oxygen Delivery', 'Emergency Transit'],
    rateGuide: 'Charitable concession available for low-income patients',
    notes: 'Dedicated humanitarian transport serving all areas of Rajshahi.'
  }
];

export default function AmbulancePage() {
  const { t, isBangla, formatNumber } = useLanguage();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedType, setSelectedType] = useState('All Types');
  const [selectedArea, setSelectedArea] = useState('All Areas');
  const [searchQuery, setSearchQuery] = useState('');
  const [bookingModalProvider, setBookingModalProvider] = useState(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [paymentNotice, setPaymentNotice] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    patientName: '',
    contactPhone: '',
    patientEmail: '',
    pickupLocation: '',
    destinationHospital: 'Rajshahi Medical College Hospital (RMCH)',
    ambulanceType: 'Basic Ambulance (BLS)',
    urgencyLevel: 'urgent',
    paymentMethod: 'sslcommerz'
  });

  useEffect(() => {
    const pStatus = searchParams.get('payment');
    const tranId = searchParams.get('tran_id');
    if (!pStatus) return;
    setPaymentNotice({
      status: pStatus,
      tranId: tranId || '',
      reason: searchParams.get('reason') || ''
    });
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('payment');
      next.delete('tran_id');
      next.delete('reason');
      return next;
    }, { replace: true });
  }, [searchParams]);

  const areas = [
    { id: 'All Areas', en: 'All Areas', bn: 'সকল এলাকা' },
    { id: 'Laxmipur', en: 'Laxmipur', bn: 'লক্ষ্মীপুর' },
    { id: 'Boalia', en: 'Boalia', bn: 'বোয়ালিয়া' },
    { id: 'Rajpara', en: 'Rajpara', bn: 'রাজপাড়া' },
    { id: 'Shah Makhdum', en: 'Shah Makhdum', bn: 'শাহ মখদুম' },
    { id: 'Motihar', en: 'Motihar', bn: 'মতিহার' }
  ];

  const filteredProviders = useMemo(() => {
    return RAJSHAHI_AMBULANCE_PROVIDERS.filter(item => {
      const matchType = selectedType === 'All Types' || item.type.toLowerCase().includes(selectedType.toLowerCase().replace(' (bls)', ''));
      const matchArea = selectedArea === 'All Areas' || item.area.toLowerCase() === selectedArea.toLowerCase();
      const matchSearch = searchQuery.trim() === '' ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.operator.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.area.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.type.toLowerCase().includes(searchQuery.toLowerCase());
      return matchType && matchArea && matchSearch;
    });
  }, [selectedType, selectedArea, searchQuery]);

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!bookingForm.patientName || !bookingForm.contactPhone || !bookingForm.pickupLocation) return;
    setBookingError('');
    setBookingLoading(true);
    try {
      const depositFee = bookingForm.ambulanceType.includes('ICU') ? 1000 : 500;
      const res = await paymentsAPI.initiateServiceBooking({
        serviceType: 'ambulance',
        facilityName: bookingModalProvider?.name || 'Niramoy Emergency Ambulance',
        facilityAddress: bookingModalProvider?.area || 'Rajshahi',
        serviceTitle: `${bookingForm.ambulanceType} (${bookingModalProvider?.name || 'Dispatch'})`,
        items: [{ name: `${bookingForm.ambulanceType} Dispatch Deposit`, fee: depositFee }],
        address: `${bookingForm.pickupLocation} -> ${bookingForm.destinationHospital}`,
        preferredDate: new Date().toISOString().split('T')[0],
        preferredTime: bookingForm.urgencyLevel === 'immediate' ? 'Immediate Dispatch' : 'Urgent',
        patientName: bookingForm.patientName.trim(),
        patientPhone: bookingForm.contactPhone.trim(),
        patientEmail: (bookingForm.patientEmail || user?.email || '').trim(),
        amount: depositFee,
        paymentMethod: bookingForm.paymentMethod,
        notes: `Urgency: ${bookingForm.urgencyLevel}. Destination: ${bookingForm.destinationHospital}`
      });
      const gatewayUrl = res?.data?.gatewayPageUrl || res?.data?.paymentUrl;
      if (res?.data?.requiresPayment) {
        if (!gatewayUrl) throw new Error('SSLCommerz gateway URL unavailable');
        window.location.href = gatewayUrl;
        return;
      }
      setBookingSuccess(true);
    } catch (err) {
      setBookingError(err.message || (isBangla ? 'অ্যাম্বুলেন্স বুকিং সম্পন্ন করা যায়নি।' : 'Failed to initiate ambulance booking.'));
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="ambulance-page" style={{ background: '#f8fafc', minHeight: '100vh', color: '#0f172a', paddingBottom: '90px' }}>
      
      {paymentNotice && (
        <div style={{
          maxWidth: '1240px',
          margin: '16px auto 0',
          padding: '14px 20px',
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          background: paymentNotice.status === 'success' ? '#ecfdf5' : '#fef2f2',
          border: `1.5px solid ${paymentNotice.status === 'success' ? '#34d399' : '#fca5a5'}`,
          color: paymentNotice.status === 'success' ? '#065f46' : '#991b1b',
          fontWeight: 700,
          fontSize: '0.88rem'
        }}>
          <div>
            {paymentNotice.status === 'success'
              ? (isBangla
                  ? `অ্যাম্বুলেন্স বুকিং পেমেন্ট সফল হয়েছে! (${paymentNotice.tranId}) কনফার্মেশন মেসেজ ও PDF ইমেইল/হোয়াটসঅ্যাপে পাঠানো হয়েছে।`
                  : `Ambulance dispatch payment confirmed! (${paymentNotice.tranId}) PDF receipt sent via Email & WhatsApp.`)
              : (isBangla
                  ? `পেমেন্ট সম্পন্ন হয়নি (${paymentNotice.status}${paymentNotice.reason ? `: ${paymentNotice.reason}` : ''})। আবার চেষ্টা করুন।`
                  : `Payment was not completed (${paymentNotice.status}${paymentNotice.reason ? `: ${paymentNotice.reason}` : ''}). Please try again.`)}
          </div>
          <button
            type="button"
            onClick={() => setPaymentNotice(null)}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontWeight: 800, color: 'inherit' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. TOP EMERGENCY DISPATCH STATUS BAR (Polished emergency header) */}
      <div style={{
        background: 'linear-gradient(90deg, #991b1b 0%, #b91c1c 45%, #7f1d1d 100%)',
        color: '#ffffff',
        padding: '10px 20px',
        fontSize: '0.84rem',
        fontWeight: 600,
        boxShadow: '0 2px 8px rgba(185, 28, 28, 0.25)'
      }}>
        <div style={{
          maxWidth: '1240px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              display: 'inline-block',
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: '#4ade80',
              boxShadow: '0 0 10px #4ade80'
            }} />
            <span style={{ fontWeight: 800, letterSpacing: '0.02em' }}>
              {isBangla ? '২৪/৭ জরুরি অ্যাম্বুলেন্স ডিসপ্যাচ হটলাইন (রাজশাহী)' : '24/7 Rajshahi Ambulance & Emergency Dispatch Hotline'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <a
              href="tel:0721775094"
              style={{
                background: 'rgba(255, 255, 255, 0.15)',
                color: '#ffffff',
                padding: '4px 12px',
                borderRadius: '999px',
                textDecoration: 'none',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <PhoneCall size={12} /> RMCH: 0721-775094
            </a>
            <a
              href="tel:01712114422"
              style={{
                background: 'rgba(255, 255, 255, 0.15)',
                color: '#ffffff',
                padding: '4px 12px',
                borderRadius: '999px',
                textDecoration: 'none',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <PhoneCall size={12} /> Red Crescent: 01712-114422
            </a>
            <a
              href="tel:999"
              style={{
                background: '#ffffff',
                color: '#dc2626',
                padding: '4px 14px',
                borderRadius: '999px',
                textDecoration: 'none',
                fontWeight: 900,
                fontSize: '0.8rem',
                boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
              }}
            >
              {isBangla ? 'জাতীয় জরুরি: ৯৯৯' : 'National: 999'}
            </a>
            <a
              href="tel:16263"
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                color: '#ffffff',
                padding: '4px 12px',
                borderRadius: '999px',
                textDecoration: 'none',
                fontWeight: 800,
                fontSize: '0.78rem'
              }}
            >
              {isBangla ? 'স্বাস্থ্য বাতায়ন: ১৬২৬৩' : 'Health: 16263'}
            </a>
          </div>
        </div>
      </div>

      {/* 2. MAIN HERO SECTION (Luminous, airy medical card matching Doctor & Blood Bank) */}
      <div style={{ maxWidth: '1240px', margin: '24px auto 0', padding: '0 14px' }}>
        <section className="niramoy-ambulance-hero" style={{
          background: 'linear-gradient(135deg, #fef2f2 0%, #ffffff 42%, #f0fdfa 100%)',
          borderRadius: '24px',
          border: '1.5px solid rgba(239, 68, 68, 0.15)',
          boxShadow: '0 12px 36px -4px rgba(15, 23, 42, 0.05), 0 4px 12px -2px rgba(220, 38, 38, 0.03)',
          padding: '32px 24px',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
            gap: '28px',
            alignItems: 'center'
          }}>
            {/* Left Content Column */}
            <div>
              {/* Badge */}
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '5px 14px',
                borderRadius: '999px',
                background: 'rgba(239, 68, 68, 0.09)',
                color: '#dc2626',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                fontSize: '0.78rem',
                fontWeight: 800,
                letterSpacing: '0.04em',
                marginBottom: '14px',
                textTransform: 'uppercase'
              }}>
                <Truck size={14} /> {isBangla ? 'নিরাময় জরুরি অ্যাম্বুলেন্স নেটওয়ার্ক • রাজশাহী' : 'NIRAMOY AMBULANCE NETWORK • RAJSHAHI'}
              </div>

              {/* Title */}
              <h1 style={{
                fontSize: 'clamp(2rem, 3.4vw, 2.75rem)',
                fontWeight: 900,
                margin: '0 0 12px 0',
                color: '#0f172a',
                lineHeight: 1.15,
                letterSpacing: '-0.025em'
              }}>
                {isBangla ? (
                  <>জরুরি অ্যাম্বুলেন্স সেবা <span style={{ color: '#dc2626' }}>মিনিটেই সংযোগ।</span></>
                ) : (
                  <>Ambulance & Emergency <span style={{ color: '#dc2626' }}>Connected in Minutes.</span></>
                )}
              </h1>

              {/* Subtitle */}
              <p style={{
                fontSize: '0.98rem',
                color: '#475569',
                margin: '0 0 24px 0',
                lineHeight: 1.6,
                maxWidth: '560px'
              }}>
                {isBangla
                  ? 'রাজশাহী জেলা ও বিভাগীয় অঞ্চলের সরকারি-বেসরকারি ভেরিফায়েড অ্যাম্বুলেন্স সরাসরি কল বা ডিসপ্যাচ রিকোয়েস্ট করুন। বেসিক লাইফ সাপোর্ট, এসি, আইসিইউ এবং নিওনেটাল সাপোর্ট সার্বক্ষণিক প্রস্তুত।'
                  : 'Direct, verified ambulance dispatch across Rajshahi Division. Basic Life Support, AC, ICU, and Neonatal transport coordinated with local medical centers.'}
              </p>

              {/* Search Bar Input */}
              <div style={{
                position: 'relative',
                maxWidth: '520px',
                marginBottom: '20px'
              }}>
                <Search
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '16px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#0d7c6e',
                    pointerEvents: 'none'
                  }}
                />
                <input
                  type="text"
                  placeholder={isBangla ? 'অ্যাম্বুলেন্স সার্ভিস, এলাকা বা ধরন খুঁজুন (যেমন: RMCH, ICU, লক্ষ্মীপুর)...' : 'Search provider by name, area, or type (e.g. RMCH, ICU, Laxmipur)...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 18px 12px 46px',
                    borderRadius: '999px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.9rem',
                    color: '#0f172a',
                    outline: 'none',
                    background: '#ffffff',
                    boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)',
                    transition: 'all 0.2s ease'
                  }}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    style={{
                      position: 'absolute',
                      right: '14px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#94a3b8'
                    }}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Quick Action CTA Buttons */}
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                <a
                  href="tel:999"
                  style={{
                    background: '#dc2626',
                    color: '#ffffff',
                    padding: '10px 20px',
                    borderRadius: '999px',
                    textDecoration: 'none',
                    fontWeight: 800,
                    fontSize: '0.88rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 14px rgba(220, 38, 38, 0.3)',
                    transition: 'transform 0.15s ease'
                  }}
                >
                  <AlertTriangle size={16} /> {isBangla ? 'জাতীয় কল: ৯৯৯' : 'Emergency Call: 999'}
                </a>
                <button
                  onClick={() => {
                    const firstIcu = RAJSHAHI_AMBULANCE_PROVIDERS.find(p => p.type.includes('ICU')) || RAJSHAHI_AMBULANCE_PROVIDERS[0];
                    setBookingModalProvider(firstIcu);
                    setBookingSuccess(false);
                    setBookingForm(prev => ({ ...prev, ambulanceType: firstIcu.type }));
                  }}
                  style={{
                    background: '#0d7c6e',
                    color: '#ffffff',
                    padding: '10px 20px',
                    borderRadius: '999px',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: 800,
                    fontSize: '0.88rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 14px rgba(13, 124, 110, 0.25)'
                  }}
                >
                  <Zap size={16} /> {isBangla ? 'জরুরি ডিসপ্যাচ রিকোয়েস্ট' : 'Request Dispatch'}
                </button>
                <Link
                  to="/register/ambulance"
                  style={{
                    background: '#ffffff',
                    color: '#0d7c6e',
                    border: '1.5px solid #0d7c6e',
                    padding: '9px 18px',
                    borderRadius: '999px',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <UserPlus size={15} /> {isBangla ? 'অপারেটর নিবন্ধন' : 'Operator Register'}
                </Link>
              </div>
            </div>

            {/* Right Column: Crossfade Visual Card (4 unique ambulance images, 1s smooth transition) */}
            <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', width: '100%', maxWidth: '460px', margin: '0 auto' }}>
              <HeroImageCrossfade
                images={AMBULANCE_CAROUSEL_IMAGES}
                aspectRatio="16 / 10"
                interval={4500}
                duration={1000}
                badgeIcon={Truck}
              />
            </div>
          </div>
        </section>
      </div>

      {/* 3. QUICK STATS ROW (Matching Hospitals in Rajshahi in screenshot 2) */}
      <div style={{ maxWidth: '1240px', margin: '24px auto 0', padding: '0 20px' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: '14px'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            padding: '18px 20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0d7c6e' }}>6+</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', marginTop: '2px' }}>
              {isBangla ? 'ভেরিফায়েড অ্যাম্বুলেন্স' : 'Total Fleets'}
            </div>
          </div>

          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            padding: '18px 20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#dc2626' }}>15-25m</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', marginTop: '2px' }}>
              {isBangla ? 'গড় রেসপন্স টাইম' : 'Avg. Response'}
            </div>
          </div>

          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            padding: '18px 20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0284c7' }}>2</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', marginTop: '2px' }}>
              {isBangla ? 'আইসিইউ ও নিওনেটাল' : 'ICU & Neonatal'}
            </div>
          </div>

          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            padding: '18px 20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#16a34a' }}>100%</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', marginTop: '2px' }}>
              {isBangla ? 'অক্সিজেন সজ্জিত' : 'Oxygen Equipped'}
            </div>
          </div>

          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            padding: '18px 20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#7c3aed' }}>24/7</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', marginTop: '2px' }}>
              {isBangla ? 'জরুরি ডিসপ্যাচ' : 'Active Hotline'}
            </div>
          </div>

          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            padding: '18px 20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
          }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0f766e' }}>Rajshahi</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', marginTop: '2px' }}>
              {isBangla ? 'পুরো বিভাগ কভারেজ' : 'Division Coverage'}
            </div>
          </div>
        </div>
      </div>

      {/* 4. MAIN CONTENT AREA */}
      <div style={{ maxWidth: '1240px', margin: '28px auto 0', padding: '0 20px' }}>

        {/* Operational Protocol Note */}
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '14px 18px',
          marginBottom: '24px',
          display: 'flex',
          gap: '12px',
          alignItems: 'center',
          fontSize: '0.86rem',
          color: '#334155',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.02)'
        }}>
          <Info size={20} style={{ color: '#0d7c6e', flexShrink: 0 }} />
          <div>
            <strong style={{ color: '#0f172a' }}>
              {isBangla ? 'ভেরিফায়েড ডিসপ্যাচ প্রোটোকল:' : 'Verified Dispatch Protocol:'}
            </strong>{' '}
            {isBangla
              ? 'নিরাময় আপনাকে সরাসরি প্রত্যয়িত অ্যাম্বুলেন্স অপারেটর এবং হাসপাতাল অ্যাম্বুলেন্সের সাথে সংযুক্ত করে। কোনো মধ্যস্বত্বভোগী নেই; সরাসরি চালকের সাথে কথা বলে তাৎক্ষণিক পৌঁছানোর সময় নিশ্চিত করুন।'
              : 'Niramoy connects you directly with certified ambulance operators and hospital fleets. We do not display simulated GPS animations; contact drivers directly via one-tap call for verified arrival estimates.'}
          </div>
        </div>

        {/* 5. CATEGORY FILTER PILLS (Matching Popular Specialties in Doctor Directory in screenshot 1) */}
        <div style={{ marginBottom: '20px' }}>
          <div style={{
            fontSize: '0.78rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: '#64748b',
            marginBottom: '10px'
          }}>
            {isBangla ? 'অ্যাম্বুলেন্স ধরন অনুযায়ী ফিল্টার (৫)' : 'AMBULANCE CATEGORY (5)'}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {AMBULANCE_TYPES.map(cat => {
              const active = selectedType === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedType(cat.id)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '999px',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    border: active ? 'none' : '1px solid #cbd5e1',
                    background: active ? '#0d7c6e' : '#ffffff',
                    color: active ? '#ffffff' : '#334155',
                    boxShadow: active ? '0 4px 12px rgba(13, 124, 110, 0.28)' : 'none'
                  }}
                >
                  {isBangla ? cat.bn : cat.en}
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. AREA SELECTOR PILLS (Matching Hospitals in Rajshahi in screenshot 2) */}
        <div style={{ marginBottom: '28px' }}>
          <div style={{
            fontSize: '0.78rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: '#64748b',
            marginBottom: '10px'
          }}>
            {isBangla ? 'রাজশাহীর এলাকা (৬)' : 'RAJSHAHI LOCATIONS (6)'}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {areas.map(a => {
              const active = selectedArea === a.id;
              const count = a.id === 'All Areas'
                ? RAJSHAHI_AMBULANCE_PROVIDERS.length
                : RAJSHAHI_AMBULANCE_PROVIDERS.filter(p => p.area.toLowerCase() === a.id.toLowerCase()).length;
              return (
                <button
                  key={a.id}
                  onClick={() => setSelectedArea(a.id)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '999px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    border: active ? 'none' : '1px solid #e2e8f0',
                    background: active ? '#0284c7' : '#ffffff',
                    color: active ? '#ffffff' : '#475569',
                    boxShadow: active ? '0 4px 10px rgba(2, 132, 199, 0.25)' : 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <span>{isBangla ? a.bn : a.en}</span>
                  <span style={{
                    fontSize: '11px',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    background: active ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                    color: active ? '#ffffff' : '#64748b'
                  }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              {isBangla
                ? `উপলব্ধ ভেরিফায়েড অ্যাম্বুলেন্স (${formatNumber(filteredProviders.length)})`
                : `Available Verified Fleets in Rajshahi (${filteredProviders.length})`}
            </h2>
            <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '2px' }}>
              {isBangla ? 'সরাসরি ড্রাইভারের সাথে যোগাযোগ করে তাৎক্ষণিক বুকিং করুন' : 'Direct driver contact with verified equipment checklist'}
            </div>
          </div>
          <Link
            to="/register/ambulance"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.86rem',
              fontWeight: 700,
              color: '#0d7c6e',
              textDecoration: 'none'
            }}
          >
            <UserPlus size={16} /> {isBangla ? 'অ্যাম্বুলেন্স অপারেটর নিবন্ধন' : 'Register Ambulance Operator'}
          </Link>
        </div>

        {/* Provider Cards Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
          gap: '22px',
          marginBottom: '48px'
        }}>
          {filteredProviders.map(provider => {
            const isIcu = provider.type.includes('ICU');
            const isAc = provider.type.includes('AC');
            return (
              <div
                key={provider.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '18px',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.04)',
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease'
                }}
              >
                <div>
                  {/* Category & Verified Header Row */}
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '12px'
                  }}>
                    <span style={{
                      padding: '4px 12px',
                      borderRadius: '999px',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      background: isIcu ? '#fee2e2' : isAc ? '#e0f2fe' : '#f0fdf4',
                      color: isIcu ? '#b91c1c' : isAc ? '#0284c7' : '#16a34a',
                      border: `1px solid ${isIcu ? '#fca5a5' : isAc ? '#bae6fd' : '#bbf7d0'}`
                    }}>
                      {provider.type}
                    </span>
                    {provider.isVerified && (
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: '#16a34a',
                        background: '#f0fdf4',
                        padding: '3px 8px',
                        borderRadius: '6px'
                      }}>
                        <ShieldCheck size={14} /> {isBangla ? 'ভেরিফায়েড' : 'Verified'}
                      </span>
                    )}
                  </div>

                  {/* Provider Name */}
                  <h3 style={{
                    fontSize: '1.18rem',
                    fontWeight: 900,
                    margin: '0 0 6px 0',
                    lineHeight: 1.3,
                    color: '#0f172a'
                  }}>
                    {provider.name}
                  </h3>

                  {/* Location & Operator */}
                  <div style={{
                    fontSize: '0.84rem',
                    color: '#64748b',
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <MapPin size={14} color="#0d7c6e" />
                    <span>{provider.area}, Rajshahi • {provider.operator}</span>
                  </div>

                  {/* Equipment checklist chips */}
                  <div style={{ marginBottom: '16px' }}>
                    <div style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.03em',
                      color: '#64748b',
                      marginBottom: '8px'
                    }}>
                      {isBangla ? 'মেডিকেল সাপোর্ট ও সরঞ্জাম' : 'Medical Equipment & Support'}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {provider.equipment.map((eq, i) => (
                        <span
                          key={i}
                          style={{
                            fontSize: '0.73rem',
                            padding: '3px 9px',
                            borderRadius: '8px',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            color: '#334155',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Check size={12} color="#0d7c6e" />
                          {eq}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Transparent Rate Guide */}
                  <div style={{
                    fontSize: '0.8rem',
                    color: '#334155',
                    marginBottom: '18px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    padding: '9px 12px',
                    borderRadius: '10px'
                  }}>
                    <strong style={{ color: '#0f172a' }}>
                      {isBangla ? 'ভাড়া নির্দেশিকা:' : 'Tariff Guide:'}
                    </strong>{' '}
                    {provider.rateGuide}
                  </div>
                </div>

                {/* Action Buttons Row */}
                <div style={{
                  display: 'flex',
                  gap: '8px',
                  borderTop: '1px solid #f1f5f9',
                  paddingTop: '16px'
                }}>
                  <a
                    href={`tel:${provider.phone.replace(/[^0-9]/g, '')}`}
                    style={{
                      flex: 1,
                      padding: '11px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      fontSize: '0.88rem',
                      fontWeight: 800,
                      textDecoration: 'none',
                      background: '#0d7c6e',
                      color: '#ffffff',
                      borderRadius: '10px',
                      boxShadow: '0 4px 12px rgba(13, 124, 110, 0.25)',
                      transition: 'background 0.15s ease'
                    }}
                  >
                    <PhoneCall size={16} /> {isBangla ? 'চালকে কল দিন' : 'Call Driver'}
                  </a>
                  <button
                    onClick={() => {
                      setBookingModalProvider(provider);
                      setBookingSuccess(false);
                      setBookingForm(prev => ({ ...prev, ambulanceType: provider.type }));
                    }}
                    style={{
                      padding: '11px 16px',
                      fontSize: '0.86rem',
                      fontWeight: 700,
                      background: '#ffffff',
                      border: '1.5px solid #cbd5e1',
                      color: '#334155',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      transition: 'border-color 0.15s ease'
                    }}
                  >
                    {isBangla ? 'অনুরোধ' : 'Request'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* 7. OPERATOR REGISTRATION CALLOUT (Clean modern card) */}
        <div style={{
          background: 'linear-gradient(135deg, #ffffff 0%, #f0fdfa 100%)',
          border: '1.5px solid rgba(13, 124, 110, 0.18)',
          borderRadius: '20px',
          padding: '40px 32px',
          textAlign: 'center',
          boxShadow: '0 8px 24px -4px rgba(13, 124, 110, 0.05)'
        }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '16px',
            background: '#e6f7f5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px auto',
            color: '#0d7c6e'
          }}>
            <Truck size={28} />
          </div>
          <h3 style={{ fontSize: '1.4rem', fontWeight: 900, margin: '0 0 10px 0', color: '#0f172a' }}>
            {isBangla ? 'আপনি কি রাজশাহীর একজন অ্যাম্বুলেন্স চালক বা মালিক?' : 'Are You an Ambulance Operator in Rajshahi?'}
          </h3>
          <p style={{
            fontSize: '0.94rem',
            color: '#475569',
            maxWidth: '580px',
            margin: '0 auto 24px auto',
            lineHeight: 1.6
          }}>
            {isBangla
              ? 'নিরাময় জরুরি নেটওয়ার্কে আপনার অ্যাম্বুলেন্স যুক্ত করুন। যাচাইকৃত ব্যাজ, হাসপাতাল রেফারাল নোটিফিকেশন এবং জরুরি রোগীদের সাথে সরাসরি যুক্ত হওয়ার সুযোগ পান।'
              : 'Join the verified Niramoy Emergency Dispatch Network. Receive real-time hospital referral notifications, verified badge status, and transparent passenger dispatch.'}
          </p>
          <Link
            to="/register/ambulance"
            style={{
              background: '#0d7c6e',
              color: '#ffffff',
              padding: '12px 26px',
              borderRadius: '999px',
              fontWeight: 800,
              fontSize: '0.92rem',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(13, 124, 110, 0.28)'
            }}
          >
            <UserPlus size={16} /> {isBangla ? 'অ্যাম্বুলেন্স অপারেটর নিবন্ধন করুন' : 'Register Ambulance Fleet'}
          </Link>
        </div>
      </div>

      {/* 8. BOOKING / DISPATCH REQUEST MODAL */}
      {bookingModalProvider && typeof document !== 'undefined' && createPortal(
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          boxSizing: 'border-box',
          zIndex: 999999
        }}
        onClick={(e) => { if (e.target === e.currentTarget) setBookingModalProvider(null); }}
        >
          <div style={{
            background: '#ffffff',
            borderRadius: '20px',
            maxWidth: '540px',
            width: '100%',
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
            border: '1px solid #e2e8f0'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '20px 24px',
              borderBottom: '1px solid #f1f5f9',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'linear-gradient(135deg, #f8fafc 0%, #f0fdfa 100%)'
            }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 900, margin: 0, color: '#0f172a' }}>
                  {isBangla ? 'জরুরি অ্যাম্বুলেন্স ডিসপ্যাচ অনুরোধ' : 'Request Ambulance Dispatch'}
                </h3>
                <div style={{ fontSize: '0.82rem', color: '#0d7c6e', fontWeight: 700, marginTop: '2px' }}>
                  {bookingModalProvider.name}
                </div>
              </div>
              <button
                onClick={() => setBookingModalProvider(null)}
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#64748b'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px' }}>
              {bookingSuccess ? (
                <div style={{ textAlign: 'center', padding: '16px 0' }}>
                  <div style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: '#f0fdf4',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px auto',
                    color: '#16a34a'
                  }}>
                    <CheckCircle2 size={36} />
                  </div>
                  <h4 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 8px 0', color: '#0f172a' }}>
                    {isBangla ? 'ডিসপ্যাচ অনুরোধ পাঠানো হয়েছে' : 'Dispatch Request Transmitted'}
                  </h4>
                  <p style={{ fontSize: '0.92rem', color: '#475569', lineHeight: 1.6, marginBottom: '24px' }}>
                    {isBangla ? (
                      <><strong>{bookingModalProvider.name}</strong> এর ডিসপ্যাচ ডেস্কে আপনার রোগীর তথ্য পাঠানো হয়েছে। চালক দ্রুত আপনার সাথে যোগাযোগ করবেন। প্রয়োজনে সরাসরি কল করুন:</>
                    ) : (
                      <>The dispatch operator at <strong>{bookingModalProvider.name}</strong> has received your patient coordinates. Please keep your phone reachable. You can also dial them directly now:</>
                    )}
                  </p>
                  <a
                    href={`tel:${bookingModalProvider.phone.replace(/[^0-9]/g, '')}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '12px 24px',
                      borderRadius: '999px',
                      background: '#0d7c6e',
                      color: '#ffffff',
                      textDecoration: 'none',
                      fontWeight: 800,
                      fontSize: '0.92rem',
                      boxShadow: '0 4px 14px rgba(13, 124, 110, 0.3)'
                    }}
                  >
                    <PhoneCall size={16} /> {isBangla ? 'সরাসরি চালককে কল দিন' : 'Call Driver Directly'} ({bookingModalProvider.phone})
                  </a>
                </div>
              ) : (
                <form onSubmit={handleBookingSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '4px', color: '#0f172a' }}>
                      {isBangla ? 'রোগীর নাম *' : 'Patient Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={isBangla ? 'উদা: রহিমা খাতুন' : 'e.g. Rahima Begum'}
                      value={bookingForm.patientName}
                      onChange={(e) => setBookingForm({ ...bookingForm, patientName: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '4px', color: '#0f172a' }}>
                      {isBangla ? 'যোগাযোগকারী মোবাইল নম্বর *' : 'Attendant Phone Number *'}
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="017XXXXXXXX"
                      value={bookingForm.contactPhone}
                      onChange={(e) => setBookingForm({ ...bookingForm, contactPhone: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '4px', color: '#0f172a' }}>
                      {isBangla ? 'রোগী পিকআপের সঠিক ঠিকানা (রাজশাহী) *' : 'Exact Pickup Location in Rajshahi *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      placeholder={isBangla ? 'বাড়ি/রোড নম্বর, এলাকা (উদা: বাড়ি ১৪, রোড ২, শালবাগান, বোয়ালিয়া)' : 'House/Street, Area (e.g. House 14, Road 2, Shalbagan)'}
                      value={bookingForm.pickupLocation}
                      onChange={(e) => setBookingForm({ ...bookingForm, pickupLocation: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none',
                        resize: 'none'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '4px', color: '#0f172a' }}>
                      {isBangla ? 'গন্তব্য হাসপাতাল' : 'Destination Hospital'}
                    </label>
                    <input
                      type="text"
                      value={bookingForm.destinationHospital}
                      onChange={(e) => setBookingForm({ ...bookingForm, destinationHospital: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '4px', color: '#0f172a' }}>
                      {isBangla ? 'ইমেইল (PDF কনফার্মেশনের জন্য)' : 'Email Address (for PDF Confirmation Receipt)'}
                    </label>
                    <input
                      type="email"
                      placeholder="patient@example.com"
                      value={bookingForm.patientEmail || ''}
                      onChange={(e) => setBookingForm({ ...bookingForm, patientEmail: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '6px', color: '#0f172a' }}>
                      {isBangla ? 'পেমেন্ট পদ্ধতি' : 'Dispatch Payment Method'}
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => setBookingForm({ ...bookingForm, paymentMethod: 'sslcommerz' })}
                        style={{
                          padding: '10px',
                          borderRadius: '10px',
                          border: `1.5px solid ${bookingForm.paymentMethod === 'sslcommerz' ? '#0d7c6e' : '#cbd5e1'}`,
                          background: bookingForm.paymentMethod === 'sslcommerz' ? '#f0fdf4' : '#ffffff',
                          color: bookingForm.paymentMethod === 'sslcommerz' ? '#0d7c6e' : '#475569',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          cursor: 'pointer'
                        }}
                      >
                        SSLCommerz (৳{bookingForm.ambulanceType.includes('ICU') ? 1000 : 500})
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookingForm({ ...bookingForm, paymentMethod: 'cod' })}
                        style={{
                          padding: '10px',
                          borderRadius: '10px',
                          border: `1.5px solid ${bookingForm.paymentMethod === 'cod' ? '#0d7c6e' : '#cbd5e1'}`,
                          background: bookingForm.paymentMethod === 'cod' ? '#f0fdf4' : '#ffffff',
                          color: bookingForm.paymentMethod === 'cod' ? '#0d7c6e' : '#475569',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          cursor: 'pointer'
                        }}
                      >
                        {isBangla ? 'ড্রাইভারকে ক্যাশ' : 'Cash to Driver'}
                      </button>
                    </div>
                  </div>

                  {bookingError && (
                    <div style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      color: '#b91c1c',
                      fontSize: '0.8rem',
                      fontWeight: 600
                    }}>
                      {bookingError}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                    <button
                      type="submit"
                      disabled={bookingLoading}
                      style={{
                        flex: 1,
                        padding: '12px',
                        borderRadius: '10px',
                        background: '#0d7c6e',
                        color: '#ffffff',
                        border: 'none',
                        cursor: bookingLoading ? 'wait' : 'pointer',
                        opacity: bookingLoading ? 0.75 : 1,
                        fontWeight: 800,
                        fontSize: '0.92rem',
                        boxShadow: '0 4px 12px rgba(13, 124, 110, 0.25)'
                      }}
                    >
                      {bookingLoading
                        ? (isBangla ? 'অপেক্ষা করুন...' : 'Processing...')
                        : bookingForm.paymentMethod === 'sslcommerz'
                          ? (isBangla ? 'বুকিং ও পেমেন্ট (SSLCommerz)' : 'Confirm & Pay (SSLCommerz)')
                          : (isBangla ? 'রিকোয়েস্ট নিশ্চিত করুন' : 'Confirm Dispatch Request')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookingModalProvider(null)}
                      style={{
                        padding: '12px 18px',
                        borderRadius: '10px',
                        background: '#f1f5f9',
                        color: '#475569',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '0.88rem'
                      }}
                    >
                      {isBangla ? 'বাতিল' : 'Cancel'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
