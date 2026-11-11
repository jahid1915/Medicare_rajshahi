import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X, Shield, FileText, Lock, AlertTriangle, CheckCircle2,
  Calendar, Clock, ExternalLink, HelpCircle, PhoneCall
} from 'lucide-react';
import { useLanguage } from '../../i18n';

export const LEGAL_TOPICS_EN = {
  terms: {
    id: 'terms',
    title: 'Terms of Service',
    badge: 'Platform Agreement',
    icon: FileText,
    color: '#0d7c6e',
    summary: 'Rules and conditions governing the use of Niramoy digital healthcare services.',
    pageUrl: '/terms',
    sections: [
      {
        heading: '1. Acceptance & Purpose',
        text: 'By using Niramoy, you agree to access verified healthcare coordination tools in Rajshahi. Niramoy acts as a technology intermediary connecting patients with independent, BMDC-registered medical practitioners and licensed health facilities.',
        highlight: 'Niramoy connects you with licensed doctors but does not independently practice medicine.'
      },
      {
        heading: '2. Zero-Trust Account Security',
        text: 'Patient accounts are authenticated using secure 6-digit SMS OTPs sent to your mobile phone. OTPs are never stored in plain text and expire in 5 minutes. Never share verification codes with anyone.',
        highlight: 'Your phone number is your secure credential. Niramoy staff will never ask for your OTP.'
      },
      {
        heading: '3. Appointment Slots & 15-Minute Hold',
        text: 'When selecting an appointment slot, Niramoy locks that slot for 15 minutes to prevent double-booking while you review details or process payment. If unconfirmed within 15 minutes, the slot is released to other patients.',
        highlight: '15-minute slot hold guarantees no double booking while completing your reservation.'
      },
      {
        heading: '4. Independent Professional Responsibility',
        text: 'All participating doctors, hospitals, pharmacies, and ambulance operators are independent professionals. Attending physicians retain sole responsibility for clinical diagnosis, prescriptions, and medical treatment.',
        highlight: 'Clinical decisions are made solely by certified doctors, not algorithmic engines.'
      }
    ]
  },
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy',
    badge: 'Confidentiality & Data Protection',
    icon: Lock,
    color: '#0284c7',
    summary: 'How your health records, consultation histories, and phone numbers are safeguarded.',
    pageUrl: '/privacy',
    sections: [
      {
        heading: '1. Multi-Tenant Role Isolation',
        text: 'Your health records, appointments, and prescriptions are strictly isolated in our database. Other patients or unauthorized staff cannot query, view, or alter your medical timeline.',
        highlight: 'Zero cross-tenant data leakage. Only you and your chosen doctor can view your active records.'
      },
      {
        heading: '2. What Data We Store',
        text: 'We store your verified mobile number, appointment history, doctor consultation notes, issued digital prescriptions, and emergency contact details if voluntarily provided.',
        highlight: 'We never sell or distribute your contact details to third-party commercial advertisers.'
      },
      {
        heading: '3. End-to-End Encryption',
        text: 'All communications between your browser or phone and Niramoy are secured using 256-bit TLS encryption. Sensitive credentials are cryptographic hashes.',
        highlight: 'All session tokens and verification codes are protected with zero-trust encryption.'
      }
    ]
  },
  disclaimer: {
    id: 'disclaimer',
    title: 'Medical Disclaimer',
    badge: 'Clinical Notice',
    icon: AlertTriangle,
    color: '#d97706',
    summary: 'Important guidelines on non-emergency use, emergency hotlines, and medical advice.',
    pageUrl: '/disclaimer',
    sections: [
      {
        heading: '1. Not an Emergency Dispatch Service',
        text: 'Niramoy is not a direct emergency medical dispatch operator. In the event of chest pain, severe bleeding, trauma, or acute breathing difficulty, call 999 or proceed immediately to the nearest hospital emergency room (e.g. Rajshahi Medical College Hospital).',
        highlight: '🚨 In acute life-threatening situations, immediately call 999 or visit the ER.'
      },
      {
        heading: '2. Informational Decision Support Only',
        text: 'Content, health tips, and AI symptom summaries on Niramoy are intended for patient education and clinical navigation. They do not substitute for in-person physician examination.',
        highlight: 'Always consult your attending doctor before starting or changing medications.'
      }
    ]
  },
  cancellation: {
    id: 'cancellation',
    title: 'Appointment & Cancellation Terms',
    badge: 'Booking Guidelines',
    icon: Calendar,
    color: '#7c3aed',
    summary: 'Policies regarding rescheduling, serial cancellations, and chamber check-ins.',
    pageUrl: '/terms',
    sections: [
      {
        heading: '1. Rescheduling Guidelines',
        text: 'Patients may reschedule appointment slots up to 4 hours before the scheduled chamber session from the Patient Dashboard, subject to doctor branch availability.',
        highlight: 'Free online rescheduling up to 4 hours prior to the appointment slot.'
      },
      {
        heading: '2. Chamber Serial Queue Attendance',
        text: 'Please arrive at the chamber 15 minutes before your estimated time window. Chamber queues may experience minor delays depending on emergency patient care.',
        highlight: 'Present your Niramoy Digital PDF voucher or SMS serial number at the reception desk.'
      }
    ]
  },
  prescription: {
    id: 'prescription',
    title: 'Pharmacy & Prescription Terms',
    badge: 'Medicine Dispensing',
    icon: Shield,
    color: '#059669',
    summary: 'Regulations on prescription medicines, license verification, and safe dispensing.',
    pageUrl: '/terms',
    sections: [
      {
        heading: '1. Prescription Verification',
        text: 'Antibiotics, narcotics, and controlled prescription medications require a verified digital prescription issued by a registered medical practitioner.',
        highlight: 'Licensed retail pharmacies will verify doctor credentials prior to fulfillment.'
      },
      {
        heading: '2. Expiry & Authentic Stock',
        text: 'All participating pharmacies in Rajshahi must dispense unexpired, DGDA-registered authentic pharmaceuticals stored under manufacturer-specified conditions.',
        highlight: '100% authentic medicine guarantee with digital batch and expiry tracking.'
      }
    ]
  }
};

export const LEGAL_TOPICS_BN = {
  terms: {
    id: 'terms',
    title: 'ব্যবহারের শর্তাবলী',
    badge: 'প্ল্যাটফর্মের চুক্তি',
    icon: FileText,
    color: '#0d7c6e',
    summary: 'Niramoy ডিজিটাল স্বাস্থ্যসেবা ব্যবহারের আইনি নিয়ম ও শর্তাবলী।',
    pageUrl: '/terms',
    sections: [
      {
        heading: '১. গ্রহণযোগ্যতা ও উদ্দেশ্য',
        text: 'Niramoy ব্যবহারের মাধ্যমে আপনি রাজশাহীতে যাচাইকৃত স্বাস্থ্য সমন্বয় সেবা গ্রহণে সম্মত হচ্ছেন। Niramoy রোগীদের সাথে স্বাধীন, বিএমডিসি-নিবন্ধিত চিকিৎসক ও লাইসেন্সপ্রাপ্ত স্বাস্থ্যকেন্দ্রের প্রযুক্তিগত সেতুবন্ধন হিসেবে কাজ করে।',
        highlight: 'Niramoy আপনাকে চিকিৎসকের সাথে সংযুক্ত করে, কিন্তু নিজে সরাসরি কোনো চিকিৎসা প্রদান করে না।'
      },
      {
        heading: '২. অ্যাকাউন্ট নিরাপত্তা ও ওটিপি',
        text: 'রোগীদের অ্যাকাউন্ট নিরাপদ ৬-সংখ্যার মোবাইল ওটিপির মাধ্যমে সুরক্ষিত। ওটিপি কখনোই সাধারণ টেক্সটে জমা থাকে না এবং ৫ মিনিটে মেয়াদোত্তীর্ণ হয়। ওটিপি কারো সাথে শেয়ার করবেন না।',
        highlight: 'আপনার ফোন নম্বরই আপনার নিরাপদ চাবি। Niramoy টিম কখনোই আপনার ওটিপি চাইবে না।'
      },
      {
        heading: '৩. নিখুঁত বুকিং ও স্লট সংরক্ষণ',
        text: 'অ্যাপয়েন্টমেন্ট স্লট নির্বাচনের পর Niramoy তা অবিলম্বে সংরক্ষণ করে যাতে ডাবল-বুকিং না ঘটে। একবার নিশ্চিত হলে তাৎক্ষণিক ডিজিটাল ভাউচার তৈরি হয়।',
        highlight: 'একই সময়ে দুজন রোগীর ডাবল বুকিংয়ের কোনো সুযোগ নেই।'
      },
      {
        heading: '৪. চিকিৎসকের স্বাধীন দায়িত্ব',
        text: 'সকল চিকিৎসক, হাসপাতাল এবং ফার্মেসি স্বাধীন পেশাজীবী। চিকিৎসা পরামর্শ, ওষুধ নির্ধারণ ও ক্লিনিক্যাল ফলাফলের দায়িত্ব সংশ্লিষ্ট চিকিৎসকের।',
        highlight: 'ক্লিনিক্যাল সিদ্ধান্ত রেজিস্টার্ড ডাক্তার কর্তৃক গৃহীত হয়, কোনো কৃত্রিম বুদ্ধিমত্তা দ্বারা নয়।'
      }
    ]
  },
  privacy: {
    id: 'privacy',
    title: 'গোপনীয়তা নীতি',
    badge: 'তথ্য সুরক্ষা ও গোপনীয়তা',
    icon: Lock,
    color: '#0284c7',
    summary: 'আপনার স্বাস্থ্য রেকর্ড, পরামর্শের ইতিহাস এবং মোবাইল নম্বর যেভাবে সুরক্ষিত থাকে।',
    pageUrl: '/privacy',
    sections: [
      {
        heading: '১. কঠোর ডেটা পৃথকীকরণ',
        text: 'আপনার চিকিৎসা রেকর্ড ও প্রেসক্রিপশন সম্পূর্ণ আলাদা ও গোপন থাকে। অন্য কোনো রোগী বা অননুমোদিত কেউ আপনার তথ্যে প্রবেশ করতে পারে না।',
        highlight: 'সম্পূর্ণ সুরক্ষিত ও বিচ্ছিন্ন ডাটাবেস। কেবল আপনি এবং আপনার নির্বাচিত ডাক্তারই সক্রিয় তথ্য দেখতে পারেন।'
      },
      {
        heading: '২. আমরা যেসব তথ্য রাখি',
        text: 'আমরা আপনার যাচাইকৃত মোবাইল নম্বর, অ্যাপয়েন্টমেন্ট হিস্ট্রি, ডাক্তারের পরামর্শ নোট এবং জরুরি যোগাযোগের তথ্য সংরক্ষণ করি।',
        highlight: 'আমরা কখনোই কোনো বাণিজ্যিক বিজ্ঞাপনদাতার কাছে আপনার তথ্য বিক্রি বা হস্তান্তর করি না।'
      },
      {
        heading: '৩. এনক্রিপশন স্ট্যান্ডার্ড',
        text: 'আপনার ব্রাউজার এবং Niramoy-এর মধ্যকার সকল যোগাযোগ ২৫৬-বিট টিএলএস এনক্রিপশনে সুরক্ষিত থাকে।',
        highlight: 'সকল সেশন টোকেন ও ভেরিফিকেশন কোড কঠোর ক্রিপ্টোগ্রাফিক সুরক্ষায় আবদ্ধ।'
      }
    ]
  },
  disclaimer: {
    id: 'disclaimer',
    title: 'মেডিকেল ডিসক্লেইমার',
    badge: 'চিকিৎসাগত সতর্কবার্তা',
    icon: AlertTriangle,
    color: '#d97706',
    summary: 'জরুরি পরিস্থিতিতে হেল্পলাইন ও সরাসরি হাসপাতালে যাওয়ার আবশ্যকীয় নির্দেশিকা।',
    pageUrl: '/disclaimer',
    sections: [
      {
        heading: '১. সরাসরি জরুরি অ্যাম্বুলেন্স রেসকিউ নয়',
        text: 'Niramoy নিয়মিত স্বাস্থ্য বুকিংয়ের ডিজিটাল মাধ্যম। বুকে তীব্র ব্যথা, অতিরিক্ত রক্তক্ষরণ বা গুরুতর শ্বাসকষ্টের ক্ষেত্রে দেরি না করে অবিলম্বে ৯৯৯ নম্বরে কল করুন বা আরএমসিএইচ জরুরি বিভাগে যান।',
        highlight: '🚨 আশঙ্কাজনক সংকটাপন্ন মুহূর্তে অবিলম্বে ৯৯৯ নম্বরে কল করুন বা সরাসরি হাসপাতালে যান।'
      },
      {
        heading: '২. শুধুমাত্র তথ্যমূলক ট্রায়াজ সহায়তা',
        text: 'Niramoy-তে প্রদর্শিত স্বাস্থ্য টিপস ও এআই সারাংশ সচেতনতা বৃদ্ধির জন্য। এগুলো কোনো অবস্থাতেই সরাসরি ডাক্তার দেখানোর বিকল্প নয়।',
        highlight: 'ওষুধ শুরু বা পরিবর্তনের পূর্বে সবসময় আপনার চিকিৎসকের পরামর্শ নিন।'
      }
    ]
  },
  cancellation: {
    id: 'cancellation',
    title: 'অ্যাপয়েন্টমেন্ট ও বাতিলকরণ নীতিমালা',
    badge: 'বুকিং নির্দেশিকা',
    icon: Calendar,
    color: '#7c3aed',
    summary: 'সময়সূচি পরিবর্তন, সিরিয়াল বাতিল এবং চেম্বারে উপস্থিতির নিয়মাবলী।',
    pageUrl: '/terms',
    sections: [
      {
        heading: '১. সময় পরিবর্তনের সুযোগ',
        text: 'রোগী চাইলে চেম্বার সময়ের ৪ ঘণ্টা পূর্ব পর্যন্ত পেশেন্ট ড্যাশবোর্ড থেকে বিনামূল্যে অ্যাপয়েন্টমেন্ট রিশিডিউল করতে পারেন।',
        highlight: 'চেম্বার শুরুর ৪ ঘণ্টা পূর্ব পর্যন্ত ফ্রিতে সময়সূচি পরিবর্তনের সুযোগ।'
      },
      {
        heading: '২. চেম্বার কিউ ও উপস্থিতি',
        text: 'অনুগ্রহ করে আনুমানিক সময়ের ১৫ মিনিট পূর্বে চেম্বার ডেস্কে উপস্থিত হোন। জরুরি রোগীর ক্ষেত্রে সামান্য সময় হেরফের হতে পারে।',
        highlight: 'চেম্বার রিসেপশনে আপনার Niramoy ডিজিটাল পিডিএফ ভাউচার বা এসএমএস দেখান।'
      }
    ]
  },
  prescription: {
    id: 'prescription',
    title: 'ফার্মেসি ও প্রেসক্রিপশন নীতিমালা',
    badge: 'ওষুধ বিতরণ সুরক্ষা',
    icon: Shield,
    color: '#059669',
    summary: 'প্রেসক্রিপশন ওষুধের যাচাইকরণ, লাইসেন্স নিরীক্ষা এবং খাঁটি ওষুধ সরবরাহ।',
    pageUrl: '/terms',
    sections: [
      {
        heading: '১. প্রেসক্রিপশন যাচাইকরণ',
        text: 'অ্যান্টিবায়োটিক এবং নির্ধারিত ওষুধের জন্য রেজিস্টার্ড চিকিৎসকের প্রেসক্রিপশন বাধ্যতামূলক।',
        highlight: 'লাইসেন্সপ্রাপ্ত ফার্মেসি ওষুধ পাঠানোর পূর্বে ডাক্তারের প্রেসক্রিপশন পরীক্ষা করে।'
      },
      {
        heading: '২. খাঁটি ও মেয়াদযুক্ত ওষুধ',
        text: 'রাজশাহীর যুক্ত সকল ফার্মেসি ডিজিডিএ-অনুমোদিত এবং খাঁটি ওষুধ সরবরাহ করতে বাধ্য।',
        highlight: 'ব্যাচ এবং মেয়াদ ট্র্যাকিং সুবিধাসহ ১০০% খাঁটি ওষুধের নিশ্চয়তা।'
      }
    ]
  }
};

export const LEGAL_TOPICS = LEGAL_TOPICS_EN;

export default function LegalContextModal({
  isOpen,
  onClose,
  initialTopic = 'terms'
}) {
  const [activeTopic, setActiveTopic] = useState(initialTopic);
  const { isBangla, t } = useLanguage();

  const topics = isBangla ? LEGAL_TOPICS_BN : LEGAL_TOPICS_EN;

  useEffect(() => {
    if (initialTopic && topics[initialTopic]) {
      setActiveTopic(initialTopic);
    }
  }, [initialTopic, topics]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const current = topics[activeTopic] || topics.terms;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '20px',
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
          border: '1.5px solid var(--color-border, #e2eceb)',
          animation: 'fadeIn 0.2s ease-out'
        }}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
      >
        {/* Header */}
        <div style={{
          padding: '18px 22px',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, rgba(13,124,110,0.06), #ffffff)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: '10px',
              background: 'var(--color-primary-50, #f0faf9)',
              color: current.color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <current.icon size={20} />
            </div>
            <div>
              <div style={{
                fontSize: '0.68rem',
                fontWeight: 800,
                color: current.color,
                textTransform: 'uppercase',
                letterSpacing: '0.04em'
              }}>
                {current.badge}
              </div>
              <h2 id="legal-modal-title" style={{
                fontSize: '1.15rem',
                fontWeight: 900,
                color: 'var(--color-text, #0f172a)',
                margin: 0
              }}>
                {current.title}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: '#f1f5f9',
              border: 'none',
              width: 32,
              height: 32,
              borderRadius: '50%',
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

        {/* Tabs Bar */}
        <div style={{
          display: 'flex',
          gap: '6px',
          padding: '10px 20px',
          background: '#f8fafc',
          borderBottom: '1px solid #f1f5f9',
          overflowX: 'auto'
        }}>
          {Object.keys(topics).map(key => {
            const item = topics[key];
            const isActive = activeTopic === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTopic(key)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '99px',
                  border: isActive ? `1.5px solid ${item.color}` : '1px solid #e2e8f0',
                  background: isActive ? '#ffffff' : 'transparent',
                  color: isActive ? item.color : '#64748b',
                  fontSize: '0.74rem',
                  fontWeight: isActive ? 800 : 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease'
                }}
              >
                <item.icon size={12} />
                {item.title}
              </button>
            );
          })}
        </div>

        {/* Modal Scrollable Body */}
        <div style={{
          padding: '22px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px'
        }}>
          {/* Summary Banner */}
          <div style={{
            padding: '12px 16px',
            borderRadius: '12px',
            background: 'var(--color-primary-50, #f0faf9)',
            border: '1px solid rgba(13,124,110,0.15)',
            fontSize: '0.85rem',
            color: '#134e4a',
            lineHeight: 1.5,
            fontWeight: 600
          }}>
            {current.summary}
          </div>

          {/* Sections List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {current.sections.map((sec, idx) => (
              <div
                key={idx}
                style={{
                  padding: '14px 16px',
                  borderRadius: '12px',
                  border: '1px solid #e2eceb',
                  background: '#ffffff'
                }}
              >
                <h3 style={{
                  margin: '0 0 6px 0',
                  fontSize: '0.92rem',
                  fontWeight: 800,
                  color: '#0f172a'
                }}>
                  {sec.heading}
                </h3>
                <p style={{
                  margin: '0 0 10px 0',
                  fontSize: '0.82rem',
                  color: '#475569',
                  lineHeight: 1.6
                }}>
                  {sec.text}
                </p>
                {sec.highlight && (
                  <div style={{
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: '#f8fafc',
                    borderLeft: `3px solid ${current.color}`,
                    fontSize: '0.78rem',
                    color: '#0f172a',
                    fontWeight: 600
                  }}>
                    {sec.highlight}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Modal Footer */}
        <div style={{
          padding: '14px 22px',
          borderTop: '1px solid #f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#f8fafc'
        }}>
          <Link
            to={current.pageUrl}
            onClick={onClose}
            style={{
              fontSize: '0.8rem',
              fontWeight: 700,
              color: 'var(--color-primary, #0d7c6e)',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            {isBangla ? 'সম্পূর্ণ আইনি নথি দেখুন' : 'View Full Document'} <ExternalLink size={13} />
          </Link>

          <button
            onClick={onClose}
            className="btn btn-primary"
            style={{ padding: '8px 18px', fontSize: '0.8rem' }}
          >
            {isBangla ? 'বুঝেছি / বন্ধ করুন' : 'I Understand'}
          </button>
        </div>
      </div>
    </div>
  );
}
