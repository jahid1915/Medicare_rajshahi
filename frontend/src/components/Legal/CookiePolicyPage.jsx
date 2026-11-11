import React from 'react';
import { Link } from 'react-router-dom';
import { Cookie, Shield, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../../i18n';

export default function CookiePolicyPage() {
  const { t, isBangla } = useLanguage();

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '40px 20px 80px 20px', color: 'var(--color-text, #142422)' }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', color: 'var(--color-text-muted, #47615f)' }}>
        <Link to="/" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <ArrowLeft size={14} /> {t('common.home', 'Home')}
        </Link>
        <span>/</span>
        <span>{t('legal.cookieTitle', 'Cookie Policy')}</span>
      </div>

      {/* Header */}
      <div style={{ borderBottom: '1px solid var(--color-border, #e2eceb)', paddingBottom: '24px', marginBottom: '36px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', borderRadius: '99px', background: 'var(--color-primary-50, #f0faf9)', color: 'var(--color-primary, #0d7c6e)', fontSize: '0.78rem', fontWeight: 700, marginBottom: '12px' }}>
          <Cookie size={14} /> {isBangla ? 'ব্রাউজার কুকি ও স্টোরেজ পলিসি' : 'Browser Storage & Cookies'}
        </div>
        <h1 style={{ fontSize: '2.2rem', fontWeight: 900, margin: '0 0 10px 0', letterSpacing: '-0.02em', color: 'var(--color-text, #142422)' }}>
          {t('legal.cookieTitle', 'Cookie Policy')}
        </h1>
        <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-text-secondary, #2f4847)' }}>
          {isBangla ? 'কার্যকর তারিখ: ১ অক্টোবর, ২০২৬ • Niramoy প্ল্যাটফর্ম' : 'Effective Date: October 1, 2026 • Niramoy Platform'}
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '28px', fontSize: '0.92rem', lineHeight: 1.7, color: 'var(--color-text-secondary, #2f4847)' }}>
        <section>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-text, #142422)', marginBottom: '10px' }}>
            {isBangla ? '১. কুকিজ ও লোকাল স্টোরেজ কী?' : '1. What Are Cookies & Local Storage?'}
          </h2>
          <p>
            {isBangla
              ? 'কুকিজ ও ব্রাউজার স্টোরেজ (যেমন localStorage) হলো আপনার ডিভাইসে সংরক্ষিত ক্ষুদ্র ডেটা ফাইল যা ওয়েবসাইটের স্বাভাবিক কার্যকারিতা নিশ্চিত করতে, নিরাপদ লগইন সেশন ধরে রাখতে এবং ব্যবহারকারীর পছন্দসমূহ (যেমন নির্বাচিত ভাষা এবং মেডিসিন কার্টের তালিকা) অক্ষুণ্ণ রাখতে সহায়তা করে।'
              : 'Cookies and browser storage mechanisms (such as localStorage) are small text files or key-value entries placed on your device to ensure reliable website functionality, maintain authenticated patient sessions, and save interface preferences (such as selected language and medication cart items).'}
          </p>
        </section>

        <section>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-text, #142422)', marginBottom: '10px' }}>
            {isBangla ? '২. আমরা যে ধরনের কুকিজ ব্যবহার করি' : '2. Categories of Cookies We Use'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginTop: '12px' }}>
            <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--color-surface, #fff)', border: '1px solid var(--color-border, #e2eceb)' }}>
              <h3 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 800, color: 'var(--color-text, #142422)' }}>
                🔒 {isBangla ? 'অপরিহার্য ও নিরাপত্তা কুকিজ' : 'Essential & Authentication'}
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--color-text-secondary, #2f4847)' }}>
                {isBangla
                  ? 'প্ল্যাটফর্মের মূল নিরাপত্তার জন্য আবশ্যক। রোগী, ডাক্তার ও ফার্মেসির নিরাপদ লগইন সেশন পরিচালনা করতে অস্থায়ী এনক্রিপ্টেড টোকেন সংরক্ষণ করে। এগুলো বন্ধ করা যায় না।'
                  : 'Required for core security. Stores temporary encrypted JWT tokens to authenticate patient, doctor, and pharmacy sessions. These cannot be disabled.'}
              </p>
            </div>

            <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--color-surface, #fff)', border: '1px solid var(--color-border, #e2eceb)' }}>
              <h3 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 800, color: 'var(--color-text, #142422)' }}>
                🛒 {isBangla ? 'কার্যকরী ও পছন্দসমূহ' : 'Functional & Preferences'}
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--color-text-secondary, #2f4847)' }}>
                {isBangla
                  ? 'আপনার বাংলা/ইংরেজি ভাষার পছন্দ এবং মেডিসিন কার্টের তালিকা ধরে রাখে, যাতে পেজ পরিবর্তনের সময় আপনার নির্বাচিত ওষুধ হারিয়ে না যায়।'
                  : 'Maintains medicine shopping cart state and language preferences (en/bn) so your selections are not lost when navigating between pharmacies.'}
              </p>
            </div>
          </div>
        </section>

        <section>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-text, #142422)', marginBottom: '10px' }}>
            {isBangla ? '৩. তৃতীয় পক্ষের ট্র্যাকিং নীতি' : '3. Zero Third-Party Advertising Trackers'}
          </h2>
          <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--color-primary-50, #f0faf9)', border: '1px solid rgba(13,124,110,0.15)' }}>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#134e4a' }}>
              <strong>{isBangla ? 'বিজ্ঞাপনী ট্র্যাকিং মুক্ত:' : 'Strictly Non-Commercial:'}</strong>{' '}
              {isBangla
                ? 'Niramoy কখনোই ফেসবুক পিক্সেল, গুগল অ্যাডসেন্স বা কোনো বাণিজ্যিক ট্র্যাকার ব্যবহার করে না। আপনার চিকিৎসার খোঁজখবর বা প্রেসক্রিপশন সম্পূর্ণ গোপন থাকে।'
                : 'Niramoy strictly does NOT deploy cross-site advertising trackers, behavioral marketing cookies, or third-party ad pixels. Your health discovery activity is confidential.'}
            </p>
          </div>
        </section>
      </div>

      {/* Footer Navigation */}
      <div style={{ marginTop: '48px', paddingTop: '24px', borderTop: '1px solid var(--color-border, #e2eceb)', display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '0.85rem' }}>
        <Link to="/terms" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600 }}>{t('nav.terms', 'Terms of Service')}</Link>
        <Link to="/privacy" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600 }}>{t('nav.privacy', 'Privacy Policy')}</Link>
        <Link to="/disclaimer" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600 }}>{t('nav.disclaimer', 'Medical Disclaimer')}</Link>
        <Link to="/contact" style={{ color: 'var(--color-primary, #0d7c6e)', textDecoration: 'none', fontWeight: 600 }}>{t('common.contactSupport', 'Contact Support')}</Link>
      </div>
    </div>
  );
}
