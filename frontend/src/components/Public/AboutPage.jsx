import React from 'react';
import { Link } from 'react-router-dom';
import {
  HeartPulse, ShieldCheck, Stethoscope, Building2, Pill,
  Truck, Cpu, Users, Award, MapPin, ArrowRight, CheckCircle2,
  Activity, PhoneCall, Sparkles, Network, Clock
} from 'lucide-react';
import { useLanguage } from '../../i18n';

export default function AboutPage() {
  const { isBangla, formatNumber } = useLanguage();

  const pillars = [
    {
      icon: Stethoscope,
      title: isBangla ? 'ভেরিফায়েড বিশেষজ্ঞ চিকিৎসক' : 'Verified Doctors & Specialists',
      desc: isBangla
        ? 'মেডিসিন, সার্জারি, শিশু, প্রসূতি ও হৃদরোগসহ ৩১টিরও বেশি বিভাগে বিএমডিসি নিবন্ধিত চিকিৎসকদের নির্ভরযোগ্য তালিকা ও চেম্বার সময়সূচি।'
        : 'Connecting patients with BMDC-verified physicians across general medicine, surgery, pediatrics, gynecology, and cardiology with transparent chamber schedules.'
    },
    {
      icon: Building2,
      title: isBangla ? 'হাসপাতাল রিসোর্স ও লাইভ বেড ট্র্যাকিং' : 'Smart Hospital & Resource Visibility',
      desc: isBangla
        ? 'রাজশাহীর সরকারি ও বেসরকারি হাসপাতালের সাধারণ বেড, কেবিন, সিসিইউ এবং আইসিইউ সুবিধার রিয়েল-টাইম তথ্য পর্যবেক্ষণ।'
        : 'Real-time telemetry for hospital beds, ICU units, CCU facilities, and emergency departments across public and private healthcare centers in Rajshahi.'
    },
    {
      icon: Pill,
      title: isBangla ? 'অনুমোদিত ফার্মেসি ও ওষুধের প্রাপ্যতা' : 'Connected Local Pharmacies',
      desc: isBangla
        ? 'অনুমোদিত কমিউনিটি ফার্মেসি থেকে ওষুধের তাৎক্ষণিক স্টক যাচাই, আসল ওষুধের নিশ্চয়তা এবং দ্রুত হোম ডেলিভারি সুবিধা।'
        : 'Instant medicine availability checks and doorstep delivery from licensed community pharmacies, avoiding counterfeit drugs and stockouts.'
    },
    {
      icon: Activity,
      title: isBangla ? 'ডায়াগনস্টিক সেন্টার ও ডিজিটাল রিপোর্ট' : 'Diagnostic Centers & Digital Reports',
      desc: isBangla
        ? 'ল্যাব টেস্ট ও ইমেজিং টেস্ট বুকিং এবং সরাসরি ডিজিটাল রিপোর্ট আপনার ব্যক্তিগত স্বাস্থ্য প্রোফাইলে সংরক্ষণের সুবিধা।'
        : 'Booking diagnostic imaging and pathology tests with standardized digital lab report delivery directly into your secure patient health timeline.'
    },
    {
      icon: Truck,
      title: isBangla ? 'জরুরি অ্যাম্বুলেন্স ডিসপ্যাচ' : 'Rapid Ambulance & Emergency Dispatch',
      desc: isBangla
        ? 'বেসিক, এসি ও আইসিইউ অ্যাম্বুলেন্স চালকদের সাথে এক ক্লিকে সরাসরি যোগাযোগ ও দ্রুত রাজশাহী মেডিকেল কলেজ হাসপাতালে রোগী স্থানান্তর।'
        : 'Fast, verified ambulance dispatch (BLS, AC, ICU) coordinated with local emergency medical operators for rapid transfer to Rajshahi Medical College Hospital.'
    },
    {
      icon: Cpu,
      title: isBangla ? 'স্মার্ট এআই স্বাস্থ্য সহকারী' : 'Intelligent Healthcare Assistant',
      desc: isBangla
        ? 'উপসর্গভিত্তিক সঠিক ডাক্তার নির্বাচন, জরুরি সতর্কতা বার্তা এবং বাংলা ও ইংরেজিতে স্বাস্থ্য সংক্রান্ত দিকনির্দেশনা।'
        : 'Assisting patients and clinicians with clinical decision support, symptom triage warnings, medicine reminders, and health memory timelines.'
    }
  ];

  const values = [
    {
      title: isBangla ? 'চিকিৎসা নিরাপত্তাই প্রথম' : 'Clinical Trust First',
      desc: isBangla
        ? 'আমরা কখনোই চিকিৎসকের যোগ্যতা কিংবা রোগীর নিরাপত্তার ক্ষেত্রে আপস করি না। প্রতিটি প্রোফাইল বিএমডিসি রেকর্ড দ্বারা যাচাইকৃত।'
        : 'We never compromise on physician credential verification or clinical safety. Every doctor profile is anchored to legitimate BMDC records.'
    },
    {
      title: isBangla ? 'সবার জন্য সহজলভ্যতা' : 'Regional Accessibility',
      desc: isBangla
        ? 'রাজশাহী অঞ্চল ও সমগ্র বাংলাদেশের শহর ও প্রান্তিক জনগোষ্ঠীর জন্য দ্বিভাষিক (বাংলা ও ইংরেজি) সহজবোধ্য ডিজিটাল প্ল্যাটফর্ম।'
        : 'Designed ground-up for Rajshahi Division with high responsiveness, offline resilience, and bilingual accessibility for patients from urban and rural areas.'
    },
    {
      title: isBangla ? 'আসল ওষুধের শতভাগ নিশ্চয়তা' : 'Zero Counterfeit & Real Stock',
      desc: isBangla
        ? 'কেবল নিবন্ধিত ফার্মেসি ও সরবরাহকারীদের সাথে অংশীদারিত্বের মাধ্যমে নকল ওষুধের ঝুঁকি সম্পূর্ণ দূর করা।'
        : 'We partner directly with registered pharmacies and licensed distributors to ensure genuine medicines and transparent retail pricing.'
    },
    {
      title: isBangla ? 'রোগীর তথ্যের সর্বোচ্চ গোপনীয়তা' : 'Patient Privacy by Default',
      desc: isBangla
        ? 'প্রেসক্রিপশন ও মেডিকেল হিস্ট্রি সম্পূর্ণ সুরক্ষিত ও এনক্রিপ্ট করা, যা কেবল রোগী ও অনুমোদিত চিকিৎসকই দেখতে পারেন।'
        : 'Prescriptions, diagnostic imaging, and medical history are strictly isolated to authenticated patients and authorized consulting clinicians.'
    }
  ];

  return (
    <div className="about-page" style={{ color: 'var(--color-text, #142422)', paddingBottom: '80px' }}>
      {/* Hero Section */}
      <section style={{
        background: 'linear-gradient(135deg, #0d7c6e 0%, #085249 100%)',
        color: '#ffffff',
        padding: '72px 20px',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{ maxWidth: '840px', margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '8px',
            padding: '6px 16px', borderRadius: '99px',
            background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)',
            fontSize: '0.85rem', fontWeight: 700, marginBottom: '20px',
            letterSpacing: '0.04em'
          }}>
            <Sparkles size={16} /> {isBangla ? 'নিরাময় ডিজিটাল স্বাস্থ্য প্ল্যাটফর্ম' : 'NIRAMOY HEALTHCARE ECOSYSTEM'}
          </div>
          <h1 style={{
            fontSize: 'clamp(2.2rem, 5vw, 3.4rem)',
            fontWeight: 900,
            lineHeight: 1.15,
            letterSpacing: '-0.03em',
            margin: '0 0 16px 0',
            color: '#ffffff'
          }}>
            {isBangla ? 'নিরাময় সম্পর্কে জানুন' : 'About Niramoy'}
          </h1>
          <p style={{
            fontSize: 'clamp(1.05rem, 2vw, 1.35rem)',
            color: 'rgba(255,255,255,0.92)',
            maxWidth: '680px',
            margin: '0 auto 28px auto',
            lineHeight: 1.5,
            fontWeight: 400
          }}>
            {isBangla
              ? 'বাংলাদেশের স্বাস্থ্যসেবাকে আরও সহজ, দ্রুত ও নির্ভরযোগ্য করার প্রত্যয়ে নিরাময়।'
              : 'Building a smarter, connected healthcare ecosystem for Bangladesh.'}
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/doctors" className="btn btn-primary" style={{ background: '#ffffff', color: '#0d7c6e', fontWeight: 700 }}>
              {isBangla ? 'ডাক্তার খুঁজুন' : 'Find Doctors'}
            </Link>
            <Link to="/hospitals" className="btn btn-secondary" style={{ background: 'transparent', borderColor: 'rgba(255,255,255,0.5)', color: '#ffffff' }}>
              {isBangla ? 'হাসপাতাল ও বেড অনুসন্ধান' : 'Explore Hospitals & Beds'}
            </Link>
          </div>
        </div>
      </section>

      {/* Mission & Purpose */}
      <section style={{ maxWidth: '1100px', margin: '0 auto', padding: '64px 20px 32px 20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '48px', alignItems: 'center' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: 'var(--color-primary, #0d7c6e)', fontWeight: 700, fontSize: '0.85rem', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <Network size={16} /> {isBangla ? 'আমাদের লক্ষ্য' : 'Our Foundation'}
            </div>
            <h2 style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '-0.02em', margin: '0 0 16px 0', lineHeight: 1.25 }}>
              {isBangla ? 'স্বাস্থ্যসেবার সকল ধাপ একটি সমন্বিত নেটওয়ার্কে' : 'Connecting the Entire Healthcare Chain'}
            </h2>
            <p style={{ fontSize: '1rem', lineHeight: 1.7, color: 'var(--color-text-secondary, #2f4847)', marginBottom: '16px' }}>
              {isBangla
                ? 'দীর্ঘদিন ধরে বাংলাদেশের রোগীরা সঠিক বিশেষজ্ঞ চিকিৎসকের সন্ধান, জরুরি মুহূর্তে আইসিইউ বেড এবং আসল ওষুধ দ্রুত প্রাপ্তিতে নানা ভোগান্তির মুখোমুখি হয়েছেন।'
                : 'Healthcare in Bangladesh has long suffered from fragmented records, uncertain bed availability during critical hours, and difficulty locating genuine medicines and chamber schedules.'}
            </p>
            <p style={{ fontSize: '1rem', lineHeight: 1.7, color: 'var(--color-text-secondary, #2f4847)', marginBottom: '24px' }}>
              {isBangla
                ? 'নিরাময় একটি আধুনিক ডিজিটাল সেতুবন্ধন হিসেবে রোগী, চিকিৎসক, হাসপাতাল, ডায়াগনস্টিক সেন্টার, কমিউনিটি ফার্মেসি এবং অ্যাম্বুলেন্সকে একটি সমন্বিত ছাতার নিচে যুক্ত করেছে।'
                : 'Niramoy serves as an integrated digital bridge uniting patients, physicians, hospitals, diagnostic centers, community pharmacies, and ambulance operators into one synchronized network, starting with Rajshahi Division.'}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
              <div style={{ padding: '16px', background: 'var(--color-surface, #ffffff)', border: '1px solid var(--color-border, #e2eceb)', borderRadius: '12px' }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--color-primary, #0d7c6e)' }}>{isBangla ? '৩৫০+' : '350+'}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted, #47615f)', fontWeight: 600 }}>
                  {isBangla ? 'বিএমডিসি নিবন্ধিত ডাক্তার' : 'BMDC Doctors Listed'}
                </div>
              </div>
              <div style={{ padding: '16px', background: 'var(--color-surface, #ffffff)', border: '1px solid var(--color-border, #e2eceb)', borderRadius: '12px' }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--color-primary, #0d7c6e)' }}>{isBangla ? '২৪/৭' : '24/7'}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted, #47615f)', fontWeight: 600 }}>
                  {isBangla ? 'জরুরি সেবা সাপোর্ট' : 'Emergency Telemetry'}
                </div>
              </div>
            </div>
          </div>

          <div style={{ background: 'var(--color-bg-muted, #f8fafc)', padding: '32px', borderRadius: '20px', border: '1px solid var(--color-border, #e2eceb)' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 20px 0' }}>
              {isBangla ? 'নিরাময়ের বিশেষ সেবাসমূহ' : 'What Niramoy Delivers'}
            </h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {(isBangla ? [
                'রোগীর প্রেসক্রিপশন ও স্বাস্থ্য ইতিহাস সংরক্ষণের জন্য একটি কেন্দ্রীয় নিরাপদ প্রোফাইল',
                'ডাক্তারের চেম্বার ফি, রোগী দেখার সময় এবং তাৎক্ষণিক সিরিয়াল বুকিং সুবিধা',
                'রাজশাহীর হাসপাতালসমূহে আইসিইউ এবং কেবিন বেডের সরাসরি তথ্য',
                'লাইসেন্সপ্রাপ্ত ফার্মেসি থেকে ঘরে বসে আসল ওষুধ পাওয়ার সুযোগ',
                'এক ক্লিকে জরুরি অ্যাম্বুলেন্স কল করার আধুনিক ব্যবস্থা',
                'বাংলা ও ইংরেজিতে লক্ষণভিত্তিক নিরাপদ এআই দিকনির্দেশনা'
              ] : [
                'Single digital profile for patient medical memory, history, and prescriptions',
                'Transparent doctor chamber fees, visiting hours, and instant booking slots',
                'Live bed and ICU availability telemetry across Rajshahi hospitals',
                'Doorstep medicine fulfillment via licensed local pharmacies',
                'One-tap verified ambulance dispatch for medical emergencies',
                'Safe AI-guided symptom navigation with clinical escalation protocols'
              ]).map((item, idx) => (
                <li key={idx} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', fontSize: '0.92rem', lineHeight: 1.5 }}>
                  <CheckCircle2 size={18} style={{ color: 'var(--color-primary, #0d7c6e)', flexShrink: 0, marginTop: '2px' }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 6 Connected Pillars */}
      <section style={{ maxWidth: '1100px', margin: '0 auto', padding: '48px 20px' }}>
        <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 40px auto' }}>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 900, letterSpacing: '-0.02em', margin: '0 0 10px 0' }}>
            {isBangla ? 'নিরাময় প্ল্যাটফর্মের ৬টি মূল স্তম্ভ' : 'The 6 Pillars of the Niramoy Platform'}
          </h2>
          <p style={{ fontSize: '0.95rem', color: 'var(--color-text-muted, #47615f)' }}>
            {isBangla
              ? 'আপনার চিকিৎসার প্রতিটি পদক্ষেপকে নির্ভরযোগ্য, স্বচ্ছ এবং দ্রুত করার জন্য পরিকল্পিত।'
              : 'Engineered to make every touchpoint of your medical journey reliable, traceable, and rapid.'}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
          {pillars.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <div key={idx} style={{
                background: 'var(--color-surface, #ffffff)',
                border: '1px solid var(--color-border, #e2eceb)',
                borderRadius: '16px',
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                boxShadow: 'var(--shadow-sm, 0 1px 3px rgba(0,0,0,0.05))',
                transition: 'transform 0.2s, box-shadow 0.2s'
              }}>
                <div style={{
                  width: '44px', height: '44px', borderRadius: '12px',
                  background: 'var(--color-primary-50, #f0faf9)', color: 'var(--color-primary, #0d7c6e)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <Icon size={22} />
                </div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--color-text, #142422)' }}>
                  {pillar.title}
                </h3>
                <p style={{ fontSize: '0.88rem', color: 'var(--color-text-secondary, #2f4847)', lineHeight: 1.6, margin: 0 }}>
                  {pillar.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Core Principles */}
      <section style={{ maxWidth: '1100px', margin: '0 auto', padding: '48px 20px' }}>
        <div style={{
          background: 'var(--color-surface, #ffffff)', border: '1px solid var(--color-border, #e2eceb)',
          borderRadius: '20px', padding: '40px 32px'
        }}>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 900, marginBottom: '24px', textAlign: 'center' }}>
            {isBangla ? 'আমাদের প্রাতিষ্ঠানিক মানদণ্ড' : 'Our Guiding Standards'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '28px' }}>
            {values.map((v, i) => (
              <div key={i}>
                <h4 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-primary, #0d7c6e)', margin: '0 0 8px 0' }}>
                  {v.title}
                </h4>
                <p style={{ fontSize: '0.88rem', color: 'var(--color-text-secondary, #2f4847)', lineHeight: 1.6, margin: 0 }}>
                  {v.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section style={{ maxWidth: '960px', margin: '48px auto 0 auto', padding: '0 20px', textAlign: 'center' }}>
        <div style={{
          background: 'var(--color-primary-50, #f0faf9)', border: '1px solid var(--color-primary-100, #ccebe8)',
          borderRadius: '20px', padding: '40px 24px'
        }}>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 900, margin: '0 0 10px 0', color: 'var(--color-text, #142422)' }}>
            {isBangla ? 'যুক্ত হোন আধুনিক ডিজিটাল স্বাস্থ্যসেবা নেটওয়ার্কে' : 'Join the Connected Healthcare Network'}
          </h2>
          <p style={{ fontSize: '0.95rem', color: 'var(--color-text-secondary, #2f4847)', maxWidth: '540px', margin: '0 auto 24px auto', lineHeight: 1.6 }}>
            {isBangla
              ? 'আপনি একজন রোগী হিসেবে বিশেষজ্ঞ চিকিৎসা পরামর্শ নিন কিংবা চিকিৎসক হিসেবে চেম্বার পরিচালনা করুন—নিরাময় আপনার পাশে।'
              : 'Whether you are a patient seeking specialized care or a healthcare professional managing clinical chambers, Niramoy is ready to empower you.'}
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/register" className="btn btn-primary">
              {isBangla ? 'বিনামূল্যে রোগী অ্যাকাউন্ট তৈরি করুন' : 'Create Free Patient Account'}
            </Link>
            <Link to="/register/doctor" className="btn btn-secondary" style={{ background: '#ffffff' }}>
              {isBangla ? 'ডাক্তার নিবন্ধন' : 'Doctor Registration'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
