import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Stethoscope, Building2, Pill, Activity, ShieldCheck, Ambulance,
  ArrowRight, ChevronDown, CheckCircle2, Sparkles, HeartHandshake,
  Star, Quote
} from 'lucide-react';
import { useLanguage } from '../../i18n';
import { SPECIALTIES } from '../../data/specialties';
import { BASE_URL } from '../../services/api';
import './PublicLandingPage.css';

const API = BASE_URL;

/* ─── Curated High-Resolution Healthcare Photographs (Silky-Smooth Cinematic Crossfade) ─── */
const CINEMATIC_IMAGES = [
  {
    src: '/assets/healthcare/landing-hospital-network-1.jpg',
    alt: 'Modern tertiary medical hospital network in Rajshahi',
    label: 'Rajshahi Healthcare Network'
  },
  {
    src: '/assets/healthcare/landing-smart-telemedicine-1.jpg',
    alt: 'Digital healthcare consultations and clinical care',
    label: 'Specialist Clinical Care'
  },
  {
    src: '/assets/healthcare/landing-pharmacy-dispensary-1.jpg',
    alt: 'Verified licensed dispensary with authentic medicine supply',
    label: 'Genuine Pharmacy & Cold-Chain'
  },
  {
    src: '/assets/healthcare/landing-ambulance-service-1.jpg',
    alt: '24/7 Rapid emergency response ambulance in Rajshahi',
    label: 'Emergency Response & Life Support'
  },
  {
    src: '/assets/healthcare/landing-patient-care-1.jpg',
    alt: 'Compassionate hospital patient care and vital health monitoring',
    label: 'Compassionate Patient Care'
  }
];

/* ─── Authentic Patient Reviews & Testimonials (Bilingual) ─── */
const PATIENT_REVIEWS = [
  {
    name: 'Tanzila Begum',
    nameBn: 'তানজিলা বেগম',
    role: 'Patient Family Member',
    roleBn: 'রোগীর অভিভাবক',
    location: 'Laxmipur, Rajshahi',
    locationBn: 'লক্ষ্মীপুর, রাজশাহী',
    doctor: 'Prof. Dr. Farhana Rahman (Cardiology)',
    doctorBn: 'অধ্যাপক ডাঃ ফারহানা রহমান (কার্ডিওলজি)',
    initials: 'TB',
    rating: 5,
    date: '2 days ago',
    dateBn: '২ দিন আগে',
    reviewEn: 'Booked a cardiology serial overnight for my father’s heart checkup. We saw the professor on time without waiting in crowded queues. Niramoy is truly a blessing for Rajshahi families.',
    reviewBn: 'আমার বাবার হার্টের সমস্যার জন্য রাতারাতি চেম্বার সিরিয়াল পেয়েছি। কোনো বাড়তি ঝামেলা ছাড়াই সময়মতো ডাক্তার দেখাতে পেরেছি। Niramoy সত্যিই রাজশাহীর মানুষের জন্য একটি আশীর্বাদ।'
  },
  {
    name: 'Engr. Asif Mahmud',
    nameBn: 'ইঞ্জিঃ আসিফ মাহমুদ',
    role: 'Verified Patient',
    roleBn: 'যাচাইকৃত রোগী',
    location: 'Kazihata, Rajshahi',
    locationBn: 'কাজীহাটা, রাজশাহী',
    doctor: 'Rajshahi Medical College Hospital (RMCH)',
    doctorBn: 'রাজশাহী মেডিকেল কলেজ হাসপাতাল (আইসিইউ)',
    initials: 'AM',
    rating: 5,
    date: '1 week ago',
    dateBn: '১ সপ্তাহ আগে',
    reviewEn: 'During a sudden medical emergency, the real-time ICU and bed visibility across RMCH helped us make rapid decisions. Accurate live data truly saves lives.',
    reviewBn: 'জরুরি অবস্থায় রাজশাহী মেডিকেল কলেজ ও স্থানীয় ক্লিনিকের আইসিইউ বেডের সঠিক আপডেট পেয়ে দ্রুত সিদ্ধান্ত নিতে পেরেছিলাম। সঠিক রিয়েল-টাইম তথ্য জীবন বাঁচায়।'
  },
  {
    name: 'Dr. Shahnaz Parveen',
    nameBn: 'ডাঃ শাহনাজ পারভীন',
    role: 'Doctor & Patient Guardian',
    roleBn: 'চিকিৎসক ও রোগীর অভিভাবক',
    location: 'Medical Mor, Rajshahi',
    locationBn: 'মেডিকেল মোড়, রাজশাহী',
    doctor: 'Laxmipur Pharmacy Network',
    doctorBn: 'লক্ষ্মীপুর ফার্মেসি নেটওয়ার্ক',
    initials: 'SP',
    rating: 5,
    date: '3 days ago',
    dateBn: '৩ দিন আগে',
    reviewEn: 'Uploaded prescription and verified genuine medicine stock from registered pharmacies near Medical Mor. Never seen such transparent and reliable digital health service in Rajshahi.',
    reviewBn: 'প্রেসক্রিপশন আপলোড করতেই নিকটস্থ নিবন্ধিত ফার্মেসি থেকে আসল ওষুধ যাচাই করে অর্ডার করতে পেরেছি। রাজশাহীতে এরকম ডিজিটাল ও স্বচ্ছ স্বাস্থ্যসেবা আগে দেখিনি।'
  },
  {
    name: 'Md. Rafiqul Islam',
    nameBn: 'মোঃ রফিকুল ইসলাম',
    role: 'Emergency Caller',
    roleBn: 'জরুরি সেবা গ্রহণকারী',
    location: 'Shaheb Bazar, Rajshahi',
    locationBn: 'সাহেব বাজার, রাজশাহী',
    doctor: '24/7 ICU Ambulance Dispatch',
    doctorBn: '২৪/৭ আইসিইউ অ্যাম্বুলেন্স সেবা',
    initials: 'RI',
    rating: 5,
    date: '5 days ago',
    dateBn: '৫ দিন আগে',
    reviewEn: 'Needed an emergency oxygen-equipped ambulance at 2 AM. The dispatch driver arrived at our doorstep within 10 minutes. Exceptional response time and human care.',
    reviewBn: 'রাত ২টায় জরুরি অক্সিজেনযুক্ত অ্যাম্বুলেন্স দরকার ছিল। হটলাইনে কল করার ১০ মিনিটের মধ্যে অ্যাম্বুলেন্স আমাদের বাড়িতে পৌঁছে যায়। দ্রুততম রেসপন্স ও মানবিক সেবার জন্য ধন্যবাদ।'
  }
];

function getSpecialtyMeta(name) {
  if (!name) return SPECIALTIES[12] || { name: 'Medicine', image: '/specialties/medicine-general-physician.webp' };
  const clean = name.trim().toLowerCase();
  const found = SPECIALTIES.find(s =>
    s.name.toLowerCase() === clean ||
    s.id === clean ||
    s.slug === clean ||
    s.name.toLowerCase().includes(clean) ||
    clean.includes(s.name.toLowerCase())
  );
  return found || SPECIALTIES[12] || { name: 'Medicine', image: '/specialties/medicine-general-physician.webp' };
}

export default function PublicLandingPage() {
  const { t, isBangla, formatNumber, translateSpecialty } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(CINEMATIC_IMAGES.length - 1);
  const [specialties, setSpecialties] = useState([]);

  // Preload all 10 images into browser memory immediately
  useEffect(() => {
    CINEMATIC_IMAGES.forEach((item) => {
      const img = new Image();
      img.src = item.src;
    });
  }, []);

  // Silky-Smooth Cinematic Crossfade Rotation (3600ms interval with 1400ms crossfade)
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((curr) => {
        setPrevIndex(curr);
        return (curr + 1) % CINEMATIC_IMAGES.length;
      });
    }, 3600);

    return () => clearInterval(timer);
  }, []);

  // Fetch live specialty doctor counts (all 31 medical disciplines)
  useEffect(() => {
    fetch(`${API}/doctors/meta/specialties`)
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data?.length > 0) {
          const countMap = {};
          res.data.forEach(item => {
            const specName = item.specialty;
            countMap[specName] = item.count;
            countMap[specName.toLowerCase()] = item.count;
            countMap[specName.toLowerCase().replace(/[^a-z0-9]/g, '')] = item.count;
          });
          const combined = SPECIALTIES.map(s => {
            const clean = s.name.toLowerCase().replace(/[^a-z0-9]/g, '');
            const translated = translateSpecialty(s.name);
            const cleanTranslated = (translated || '').toLowerCase().replace(/[^a-z0-9]/g, '');

            let count = countMap[s.name] ?? countMap[s.name.toLowerCase()] ?? countMap[clean] ??
                        countMap[translated] ?? countMap[cleanTranslated];

            if (count === undefined) {
              if (s.name === 'ENT') count = countMap['ENT (Ear, Nose, Throat)'] ?? countMap['entearnosethroat'];
              else if (s.name === 'Medicine') count = countMap['Medicine Specialist'] ?? countMap['medicinespecialist'];
              else if (s.name === 'Ophthalmology') count = countMap['Ophthalmology (Eye)'] ?? countMap['ophthalmologyeye'];
              else if (s.name.includes('Cardiothoracic')) count = countMap['Cardiothoracic Surgery'] ?? countMap['cardiothoracicsurgery'];
            }

            return {
              specialty: s.name,
              name: s.name,
              count: count || 0,
              image: s.image,
              slug: s.slug
            };
          });
          setSpecialties(combined);
        } else {
          setSpecialties(SPECIALTIES.map(s => ({
            specialty: s.name,
            name: s.name,
            count: 0,
            image: s.image,
            slug: s.slug
          })));
        }
      })
      .catch((err) => {
        console.error("Failed to fetch MongoDB specialties metadata:", err);
        setSpecialties(SPECIALTIES.map(s => ({
          specialty: s.name,
          name: s.name,
          count: 0,
          image: s.image,
          slug: s.slug
        })));
      });
  }, [translateSpecialty]);

  /* ─── 6 Core Services (Compact Grid Navigation) ─── */
  const SERVICES = [
    {
      icon: Stethoscope,
      title: isBangla ? 'বিশেষজ্ঞ ডাক্তার' : 'Specialist Doctors',
      desc: isBangla
        ? '৩৫০+ যাচাইকৃত চিকিৎসক ও স্বচ্ছ চেম্বার সিডিউল।'
        : '350+ verified physicians with transparent chamber visiting schedules.',
      image: '/assets/healthcare/doctor-specialist-user-uploaded.avif',
      link: '/doctors',
      cta: isBangla ? 'ডাক্তার খুঁজুন' : 'Find Doctors'
    },
    {
      icon: Building2,
      title: isBangla ? 'হাসপাতাল ও বেড' : 'Hospitals & Beds',
      desc: isBangla
        ? 'জেনারেল বেড, কেবিন ও আইসিইউ-র রিয়েল-টাইম তথ্য।'
        : 'Real-time general, ICU, and CCU bed availability across Rajshahi.',
      image: '/assets/healthcare/landing-hospital-network-1.jpg',
      link: '/hospitals',
      cta: isBangla ? 'হাসপাতাল দেখুন' : 'Explore Hospitals'
    },
    {
      icon: Activity,
      title: isBangla ? 'ডায়াগনস্টিক টেস্ট' : 'Diagnostic Tests',
      desc: isBangla
        ? 'স্বীকৃত প্যাথলজি ল্যাব ও নির্ভুল টেস্ট ফি তালিকা।'
        : 'Accredited pathology labs, imaging, and transparent test pricing.',
      image: '/assets/healthcare/diagnostic-laboratory-1.jpg',
      link: '/diagnostics',
      cta: isBangla ? 'টেস্ট তালিকা' : 'View Diagnostics'
    },
    {
      icon: Pill,
      title: isBangla ? 'নিবন্ধিত ফার্মেসি' : 'Licensed Pharmacies',
      desc: isBangla
        ? 'নিকটস্থ ফার্মেসি ডিরেক্টরি ও আসল ওষুধের স্টক।'
        : 'Nearby licensed dispensaries with verified genuine medicine stock.',
      image: '/assets/healthcare/pharmacy-pharmacist-user-uploaded.jpg',
      link: '/pharmacies',
      cta: isBangla ? 'ফার্মেসি খুঁজুন' : 'Find Pharmacies'
    },
    {
      icon: ShieldCheck,
      title: isBangla ? 'ওষুধ ডিরেক্টরি' : 'Medicines & MRP',
      desc: isBangla
        ? '১৫,০০০+ ওষুধের সঠিক মূল্য ও বিকল্প জেনেরিক।'
        : '15,000+ verified medicines, generic substitutes, and official MRP.',
      image: '/assets/healthcare/landing-medicine-tablets-1.jpg',
      link: '/medicines',
      cta: isBangla ? 'ওষুধ খুঁজুন' : 'Search Medicines'
    },
    {
      icon: Ambulance,
      title: isBangla ? '২৪/৭ অ্যাম্বুলেন্স' : 'Emergency Ambulance',
      desc: isBangla
        ? 'জরুরি আইসিইউ ও সাধারণ অ্যাম্বুলেন্স হটলাইন।'
        : 'Direct 24/7 emergency dispatch for ICU and standard ambulances.',
      image: '/assets/healthcare/landing-ambulance-service-1.jpg',
      link: '/ambulance',
      cta: isBangla ? 'কল করুন' : 'Dispatch Hotline'
    }
  ];

  return (
    <div className="cinematic-landing-page">

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 1: LUMINOUS CINEMATIC FULL-SCREEN 1-SECOND HERO
          ══════════════════════════════════════════════════════════════════ */}
      <section className="cinematic-hero" aria-label="Hero Showcase">

        {/* Luminous Rotating Background Stack */}
        <div className="cinematic-bg-container" aria-hidden="true">
          {CINEMATIC_IMAGES.map((item, idx) => {
            const isActive = idx === currentIndex;
            const isPrev = idx === prevIndex;
            let stateClass = '';
            if (isActive) stateClass = 'is-active';
            else if (isPrev) stateClass = 'is-prev';

            return (
              <div
                key={idx}
                className={`cinematic-bg-slide ${stateClass}`}
                style={{ backgroundImage: `url(${item.src})` }}
                title={item.label}
              />
            );
          })}
          {/* Luminous crystalline overlay for bright, airy, clean aesthetic */}
          <div className="cinematic-bg-overlay" />
          <div className="cinematic-bg-vignette" />
        </div>

        {/* Minimal Hero Foreground Content */}
        <div className="cinematic-hero__content">
          <div className="cinematic-hero__pill">
            <span className="cinematic-hero__pill-dot" />
            <span>
              {isBangla ? 'রাজশাহীর ৩৮,৬০০+ পরিবারের আস্থার প্রতীক' : 'Trusted by 38,600+ Families in Bangladesh'}
            </span>
          </div>

          <h1 className="cinematic-hero__title">
            {isBangla ? (
              <>বাংলাদেশ-এর আধুনিক <br /><span className="text-gradient-teal">স্মার্ট স্বাস্থ্যসেবা</span></>
            ) : (
              <>Bangladesh’s Smart <br /><span className="text-gradient-teal">Healthcare Platform</span></>
            )}
          </h1>

          <p className="cinematic-hero__subtitle">
            {isBangla
              ? 'একই প্ল্যাটফর্মে বিশেষজ্ঞ ডাক্তার, লাইভ হাসপাতাল বেড, আসল ওষুধ ও ২৪/৭ জরুরি সেবা পান সহজে।'
              : 'Find verified specialist doctors, monitor real-time hospital beds, order medicine, and access 24/7 emergency care.'}
          </p>

          <div className="cinematic-hero__actions">
            <Link to="/doctors" className="cinematic-btn-primary">
              <Stethoscope size={18} />
              <span>{isBangla ? 'ডাক্তার খুঁজুন' : 'Find a Doctor'}</span>
              <ArrowRight size={16} />
            </Link>

            <a href="#services" className="cinematic-btn-secondary">
              <span>{isBangla ? 'সেবাসমূহ দেখুন' : 'Explore Services'}</span>
              <ChevronDown size={16} />
            </a>
          </div>

          {/* Minimal Trust Indicator (Luminous White Glass Pill) */}
          <div className="cinematic-hero__trust">
            <span className="cinematic-trust-item">
              <ShieldCheck size={16} className="text-teal" />
              <span>350+ {isBangla ? 'যাচাইকৃত ডাক্তার' : 'Verified Doctors'}</span>
            </span>
            <span className="cinematic-trust-divider">•</span>
            <span className="cinematic-trust-item">
              <Building2 size={16} className="text-teal" />
              <span>80+ {isBangla ? 'হাসপাতাল ও ক্লিনিক' : 'Hospitals'}</span>
            </span>
            <span className="cinematic-trust-divider">•</span>
            <span className="cinematic-trust-item">
              <Ambulance size={16} className="text-teal" />
              <span>24/7 {isBangla ? 'জরুরি সেবা' : 'Emergency Care'}</span>
            </span>
          </div>

          {/* 1-Second Image Rotation Indicator Track */}
          <div className="cinematic-hero__progress-track" aria-label="Slideshow sequence">
            {CINEMATIC_IMAGES.map((_, idx) => (
              <span
                key={idx}
                className={`cinematic-hero__progress-pill ${idx === currentIndex ? 'active' : ''}`}
              />
            ))}
          </div>
        </div>

        {/* Luminous Scene Badge (Right-aligned indicator showing live scene) */}
        <div className="cinematic-hero__scene-badge" aria-live="polite">
          <span className="scene-badge-dot" />
          <span className="scene-badge-index">{String(currentIndex + 1).padStart(2, '0')}/{String(CINEMATIC_IMAGES.length).padStart(2, '0')}</span>
          <span className="scene-badge-label">{CINEMATIC_IMAGES[currentIndex]?.label}</span>
        </div>

      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 2: HEALTHCARE SERVICE NAVIGATION (6 COMPACT CARDS)
          ══════════════════════════════════════════════════════════════════ */}
      <section id="services" className="services-nav-section" aria-labelledby="services-heading">
        <div className="services-nav-header">
          <div className="services-nav-badge">
            <Sparkles size={14} />
            <span>{isBangla ? 'স্বাস্থ্যসেবা বিভাগ' : 'Healthcare Services'}</span>
          </div>
          <h2 id="services-heading" className="services-nav-title">
            {isBangla ? 'এক প্ল্যাটফর্মে সমন্বিত চিকিৎসা সেবা' : 'Comprehensive Healthcare at Your Fingertips'}
          </h2>
          <p className="services-nav-subtitle">
            {isBangla
              ? 'আপনার প্রয়োজনের সঠিক স্বাস্থ্যসেবা নির্বাচন করুন—যাচাইকৃত ও দ্রুততম সময়ে।'
              : 'Choose the verified healthcare service you need across Rajshahi.'}
          </p>
        </div>

        <div className="services-nav-grid">
          {SERVICES.map((srv, idx) => {
            const Icon = srv.icon;
            return (
              <Link key={idx} to={srv.link} className="service-card-compact">
                <div className="service-card-compact__media">
                  <img src={srv.image} alt={srv.title} className="service-card-compact__img" loading="lazy" />
                  <div className="service-card-compact__icon-badge">
                    <Icon size={22} />
                  </div>
                </div>
                <div className="service-card-compact__body">
                  <h3 className="service-card-compact__title">{srv.title}</h3>
                  <p className="service-card-compact__desc">{srv.desc}</p>
                  <div className="service-card-compact__action">
                    <span>{srv.cta}</span>
                    <ArrowRight size={15} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 3: POPULAR SPECIALTIES (RESTORED ALL 31 SPECIALTIES)
          ══════════════════════════════════════════════════════════════════ */}
      <section className="specialties-showcase-section" aria-labelledby="specialties-heading">
        <div className="specialties-showcase-header">
          <div>
            <div className="services-nav-badge">
              <Stethoscope size={14} />
              <span>{isBangla ? 'চিকিৎসা বিভাগ' : 'Specialized Care'}</span>
            </div>
            <h2 id="specialties-heading" className="services-nav-title" style={{ margin: 0 }}>
              {t('specialties.heading', 'Popular Specialties')}
            </h2>
            <p className="services-nav-subtitle" style={{ marginTop: 8 }}>
              {t('specialties.subtitle', 'Browse doctors by the most searched medical specialties across Rajshahi.')}
            </p>
          </div>
          <Link
            to="/doctors"
            className="cinematic-btn-secondary"
            style={{
              padding: '10px 22px',
              fontSize: '0.92rem',
              height: 'fit-content'
            }}
          >
            <span>{isBangla ? 'সকল বিশেষত্ব দেখুন' : 'Explore All Specialties'}</span>
            <ArrowRight size={16} />
          </Link>
        </div>

        {/* 31 Specialty Cards Grid */}
        <div className="specialties-grid">
          {specialties.map((spec, i) => {
            const specName = spec.specialty || spec.name || 'Specialty';
            const meta = getSpecialtyMeta(specName);
            const count = spec.count || 0;
            const imgSrc = spec.image || meta.image || `/specialties/${meta.slug}.webp`;

            return (
              <Link
                key={i}
                to={`/doctors?specialty=${encodeURIComponent(specName)}`}
                className="specialty-card-item"
              >
                <div className="specialty-card-thumb">
                  <img
                    src={imgSrc}
                    alt={specName}
                    className="specialty-card-img"
                    loading="lazy"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.style.display = 'none';
                      e.target.parentNode.innerHTML = `<span style="font-size:2.2rem">🩺</span>`;
                    }}
                  />
                </div>
                <div className="specialty-card-title">
                  {translateSpecialty(specName)}
                </div>
                <div className="specialty-card-count">
                  {formatNumber(count)} {isBangla ? 'জন যাচাইকৃত ডাক্তার' : `Verified Doctor${count !== 1 ? 's' : ''}`}
                </div>
              </Link>
            );
          })}
        </div>

        <div style={{ textAlign: 'center', marginTop: '48px' }}>
          <Link
            to="/doctors"
            className="cinematic-btn-secondary"
            style={{ display: 'inline-flex', padding: '12px 30px' }}
          >
            <span>{t('specialties.viewAll', 'Explore All 31 Specialties')}</span>
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 4: PATIENT REVIEWS & TESTIMONIALS (BILINGUAL)
          ══════════════════════════════════════════════════════════════════ */}
      <section className="reviews-section" aria-labelledby="reviews-heading">
        <div className="reviews-header">
          <div className="services-nav-badge">
            <HeartHandshake size={14} />
            <span>{isBangla ? 'রোগীদের অভিজ্ঞতা' : 'Patient Stories'}</span>
          </div>
          <h2 id="reviews-heading" className="services-nav-title">
            {isBangla ? 'রোগীদের মুখে Niramoy-এর সেবা' : 'Trusted by Patients Across Rajshahi'}
          </h2>
          <p className="services-nav-subtitle">
            {isBangla
              ? 'বাস্তব সেবাগ্রহীতাদের অভিজ্ঞতা, সরাসরি পরামর্শ ও স্বচ্ছ স্বাস্থ্যসেবার গল্প।'
              : 'Read verified testimonials from patients and families who experienced seamless care.'}
          </p>
        </div>

        <div className="reviews-grid">
          {PATIENT_REVIEWS.map((item, idx) => (
            <div key={idx} className="review-card">
              <div>
                <div className="review-card__header">
                  <div className="review-card__stars">
                    {[...Array(item.rating)].map((_, sIdx) => (
                      <Star key={sIdx} size={16} fill="#F59E0B" color="#F59E0B" />
                    ))}
                  </div>
                  <span className="review-card__date">
                    {isBangla ? item.dateBn : item.date}
                  </span>
                </div>

                <div style={{ margin: '14px 0 16px 0' }}>
                  <span className="review-card__doctor-tag">
                    🏥 {isBangla ? item.doctorBn : item.doctor}
                  </span>
                </div>

                <p className="review-card__quote">
                  "{isBangla ? item.reviewBn : item.reviewEn}"
                </p>
              </div>

              <div className="review-card__author">
                <div className="review-card__author-info">
                  <div className="review-card__avatar">
                    {item.initials}
                  </div>
                  <div>
                    <h4 className="review-card__name">
                      {isBangla ? item.nameBn : item.name}
                    </h4>
                    <p className="review-card__meta">
                      📍 {isBangla ? item.locationBn : item.location}
                    </p>
                  </div>
                </div>

                <span className="review-card__verified-pill">
                  <CheckCircle2 size={13} />
                  <span>{isBangla ? 'যাচাইকৃত রোগী' : 'Verified Care'}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 5: MINIMAL TRUST SECTION (CLEAN & LIGHT)
          ══════════════════════════════════════════════════════════════════ */}
      <section className="minimal-trust-section" aria-labelledby="trust-heading">
        <div className="minimal-trust-inner">
          <div className="minimal-trust-visual">
            <img
              src="/assets/healthcare/landing-patient-care-1.jpg"
              alt="Patient Care and Compassion"
              className="minimal-trust-img"
              loading="lazy"
            />
            <div className="minimal-trust-floating-pill">
              <div style={{ width: 44, height: 44, borderRadius: 12, background: '#20B486', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <ShieldCheck size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.94rem', fontWeight: 800, color: '#0F2A42', margin: 0 }}>
                  {isBangla ? 'বিএমডিসি ও অফিশিয়াল সনদপ্রাপ্ত' : 'Verified by Official Registries'}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#486581', margin: '2px 0 0 0' }}>
                  {isBangla ? 'শতভাগ নির্ভুল তথ্য ও স্বচ্ছতা' : 'Accredited doctors, chambers & hospital feeds'}
                </div>
              </div>
            </div>
          </div>

          <div className="minimal-trust-content">
            <div className="services-nav-badge">
              <Sparkles size={14} />
              <span>{isBangla ? 'আমাদের অঙ্গীকার' : 'Our Commitment'}</span>
            </div>
            <h2 id="trust-heading" className="services-nav-title" style={{ textAlign: 'left', margin: 0 }}>
              {isBangla ? <>স্বাস্থ্যসেবা হোক<br />আরও সহজ ও স্বচ্ছ।</> : <>Healthcare Built on<br />Truth & Compassion.</>}
            </h2>
            <p className="services-nav-subtitle" style={{ textAlign: 'left' }}>
              {isBangla
                ? 'Niramoy প্ল্যাটফর্ম রোগীর সুরক্ষাকে অগ্রাধিকার দেয়। প্রতিটি চিকিৎসকের ডিগ্রি, চেম্বার শিডিউল এবং হাসপাতালের বেড সরাসরি যাচাই করে তুলে ধরা হয়।'
                : 'Niramoy brings transparency to regional healthcare across Rajshahi—connecting patients directly with verified physicians, genuine pharmacies, and hospital resources.'}
            </p>

            <div className="trust-pillar-list">
              <div className="trust-pillar-item">
                <CheckCircle2 size={18} className="trust-pillar-item__icon" />
                <span>{isBangla ? '১০০% বিএমডিসি নিবন্ধিত বিশেষজ্ঞ ডাক্তার' : '100% BMDC verified specialist physicians'}</span>
              </div>
              <div className="trust-pillar-item">
                <CheckCircle2 size={18} className="trust-pillar-item__icon" />
                <span>{isBangla ? 'রিয়েল-টাইম হাসপাতাল বেড ও আইসিইউ মনিটরিং' : 'Real-time hospital bed and ICU capacity visibility'}</span>
              </div>
              <div className="trust-pillar-item">
                <CheckCircle2 size={18} className="trust-pillar-item__icon" />
                <span>{isBangla ? 'রোগীদের জন্য উন্মুক্ত ও সম্পূর্ণ বিনামূল্যে তথ্য সেবা' : 'Zero cost for healthcare discovery and chamber schedules'}</span>
              </div>
            </div>

            <div style={{ marginTop: 8 }}>
              <Link to="/doctors" className="cinematic-btn-primary" style={{ display: 'inline-flex' }}>
                <span>{isBangla ? 'যাচাইকৃত সেবা দেখুন' : 'Explore Verified Healthcare'}</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
