import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { en } from './en';
import { bn } from './bn';
import { PROTECTED_ENTITIES, protectValue } from './protected';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'niramoy_language';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/**
 * Replace Arabic numerals 0-9 with Bengali numerals ০-৯
 */
export function toBengaliDigits(input) {
  if (input === null || input === undefined) return '';
  return String(input).replace(/[0-9]/g, (digit) => BN_DIGITS[parseInt(digit, 10)] || digit);
}

/**
 * Interpolate {{var}} tokens inside a template string
 */
function interpolate(template, params) {
  if (!template || typeof template !== 'string' || !params || typeof params !== 'object') {
    return template;
  }
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    return params[key] !== undefined ? params[key] : `{{${key}}}`;
  });
}

/**
 * Nested key retriever: resolves 'nav.doctors' from dictionary object
 */
function getNestedValue(obj, keyPath) {
  if (!obj || !keyPath) return undefined;
  const parts = keyPath.split('.');
  let current = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function LanguageProvider({ children }) {
  // Read saved preference or default to 'en'
  const [language, setLanguageState] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'bn' || stored === 'en') return stored;
    } catch {
      // localStorage may be disabled in restricted environments
    }
    return 'en';
  });

  // Sync to localStorage and HTML attribute
  const setLanguage = useCallback((newLang) => {
    if (newLang !== 'en' && newLang !== 'bn') return;
    setLanguageState(newLang);
    try {
      localStorage.setItem(STORAGE_KEY, newLang);
    } catch (e) {
      console.warn('[i18n] Failed to persist language to localStorage:', e);
    }
  }, []);

  // Update HTML tag lang attribute and body class for typography
  useEffect(() => {
    document.documentElement.lang = language;
    if (language === 'bn') {
      document.body.classList.add('lang-bn');
      document.body.classList.remove('lang-en');
    } else {
      document.body.classList.add('lang-en');
      document.body.classList.remove('lang-bn');
    }
  }, [language]);

  /**
   * Safe Translation Function:
   * Supports:
   * - t('common.save')
   * - t('common.save', 'Default Save')
   * - t('welcome', { name: 'Rahim' })
   * - t('welcome', { name: 'Rahim' }, 'Welcome {{name}}')
   */
  const t = useCallback((key, paramsOrFallback, fallback) => {
    if (!key) return '';

    let params = null;
    let defaultFallback = undefined;

    if (typeof paramsOrFallback === 'object' && paramsOrFallback !== null) {
      params = paramsOrFallback;
      defaultFallback = fallback;
    } else if (typeof paramsOrFallback === 'string') {
      defaultFallback = paramsOrFallback;
    }

    const activeDict = language === 'bn' ? bn : en;
    let val = getNestedValue(activeDict, key);

    // Fallback to English dictionary if key is missing in Bengali
    if (val === undefined && language !== 'en') {
      val = getNestedValue(en, key);
    }

    // Fallback to provided default or key's last segment
    if (val === undefined) {
      if (defaultFallback !== undefined) {
        val = defaultFallback;
      } else {
        const lastPart = key.split('.').pop();
        val = lastPart;
      }
    }

    let result = protectValue(val);

    if (params && typeof result === 'string') {
      // If language is bn and param values contain numbers, format them if appropriate
      result = interpolate(result, params);
    }

    return result;
  }, [language]);

  /**
   * Protected entity wrapper: guarantees value remains untouched.
   */
  const protectedEntity = useCallback((val) => {
    return protectValue(val);
  }, []);

  /**
   * Localized number formatting:
   * Converts 370 -> ৩৭০ in Bengali
   */
  const formatNumber = useCallback((num) => {
    if (num === null || num === undefined) return '';
    if (language === 'bn') {
      return toBengaliDigits(num);
    }
    return String(num);
  }, [language]);

  /**
   * Localized currency formatting:
   * e.g. ৳৮০০ or ৳800
   */
  const formatCurrency = useCallback((amount, showSymbol = true) => {
    if (amount === null || amount === undefined) return '';
    const formattedNum = language === 'bn' ? toBengaliDigits(amount) : String(amount);
    return showSymbol ? `৳${formattedNum}` : formattedNum;
  }, [language]);

  /**
   * Localized date formatting:
   * Uses bn-BD or en-BD Intl.DateTimeFormat
   */
  const formatDate = useCallback((dateInput, options = {}) => {
    if (!dateInput) return '';
    try {
      const d = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
      if (isNaN(d.getTime())) return String(dateInput);

      const locale = language === 'bn' ? 'bn-BD' : 'en-BD';
      const defaultOptions = { year: 'numeric', month: 'long', day: 'numeric', ...options };
      return new Intl.DateTimeFormat(locale, defaultOptions).format(d);
    } catch {
      return String(dateInput);
    }
  }, [language]);

  /**
   * Dynamic Status Translation:
   * Maps backend statuses (CONFIRMED, PENDING, CANCELLED, etc.) to localized strings
   */
  const translateStatus = useCallback((status) => {
    if (!status) return '';
    const norm = String(status).toUpperCase().trim();
    const key = `statuses.${norm}`;
    const dict = language === 'bn' ? bn : en;
    const direct = getNestedValue(dict, key) || (language !== 'en' ? getNestedValue(en, key) : undefined);
    if (direct) return direct;

    // Standard fallback mapping
    const statusMap = {
      CONFIRMED: language === 'bn' ? 'নিশ্চিত' : 'Confirmed',
      PENDING: language === 'bn' ? 'অপেক্ষমাণ' : 'Pending',
      PENDING_PAYMENT: language === 'bn' ? 'পেমেন্ট বাকি' : 'Payment Pending',
      AWAITING_PAYMENT: language === 'bn' ? 'পেমেন্ট বাকি' : 'Awaiting Payment',
      PAID: language === 'bn' ? 'পরিশোধিত' : 'Paid',
      UNPAID: language === 'bn' ? 'অপরিশোধিত' : 'Unpaid',
      CANCELLED: language === 'bn' ? 'বাতিলকৃত' : 'Cancelled',
      COMPLETED: language === 'bn' ? 'সম্পন্ন' : 'Completed',
      ACTIVE: language === 'bn' ? 'সক্রিয়' : 'Active',
      INACTIVE: language === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive',
      AVAILABLE: language === 'bn' ? 'উপলব্ধ' : 'Available',
      UNAVAILABLE: language === 'bn' ? 'অনুপলব্ধ' : 'Unavailable',
      PROCESSING: language === 'bn' ? 'প্রক্রিয়াধীন' : 'Processing',
      DELIVERED: language === 'bn' ? 'ডেলিভারকৃত' : 'Delivered',
      SHIPPED: language === 'bn' ? 'পাঠানো হয়েছে' : 'Shipped',
      IN_PERSON: language === 'bn' ? 'সরাসরি চেম্বার' : 'In-Person Chamber',
      ONLINE: language === 'bn' ? 'অনলাইন ভিডিও' : 'Online Video',
      CHAMBER: language === 'bn' ? 'চেম্বার' : 'Chamber',
      IN_STOCK: language === 'bn' ? 'মজুদ আছে' : 'In Stock',
      OUT_OF_STOCK: language === 'bn' ? 'মজুদ নেই' : 'Out of Stock'
    };

    return statusMap[norm] || status;
  }, [language]);

  /**
   * Dynamic Specialty Translation:
   * Maps 30+ medical specialties to approved Bengali terminology
   */
  const translateSpecialty = useCallback((specialty) => {
    if (!specialty) return '';
    const key = `specialtyNames.${specialty.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    const dict = language === 'bn' ? bn : en;
    const direct = getNestedValue(dict, key);
    if (direct) return direct;

    const norm = String(specialty).toLowerCase().trim();
    if (!norm || norm === 'skip to content' || norm.includes('skip to content')) {
      return '';
    }

    const specialtyMap = {
      'cardiothoracic': language === 'bn' ? 'কার্ডিওথোরাসিক সার্জারি' : 'Cardiothoracic Surgery',
      'cardiac': language === 'bn' ? 'কার্ডিয়াক ও হার্ট কেয়ার' : 'Cardiac Care',
      'cardiology': language === 'bn' ? 'কার্ডিওলজি (হৃদরোগ)' : 'Cardiology',
      'gynecology': language === 'bn' ? 'গাইনিকোলজি ও প্রসূতিরোগ' : 'Gynecology & Obstetrics',
      'gynecology & obstetrics': language === 'bn' ? 'গাইনিকোলজি ও প্রসূতিরোগ' : 'Gynecology & Obstetrics',
      'pediatrics': language === 'bn' ? 'শিশুরোগ ও শিশুস্বাস্থ্য' : 'Pediatrics',
      'medicine': language === 'bn' ? 'মেডিসিন বিশেষজ্ঞ' : 'Medicine Specialist',
      'medicine specialist': language === 'bn' ? 'মেডিসিন বিশেষজ্ঞ' : 'Medicine Specialist',
      'orthopedics': language === 'bn' ? 'অর্থোপেডিক্স (হাড় ও জোড়া)' : 'Orthopedics',
      'neurosurgery': language === 'bn' ? 'নিউরো সার্জারি' : 'Neurosurgery',
      'neuro surgery': language === 'bn' ? 'নিউরো সার্জারি' : 'Neurosurgery',
      'neurology': language === 'bn' ? 'নিউরোলজি (স্নায়ুরোগ)' : 'Neurology',
      'dermatology': language === 'bn' ? 'চর্ম ও যৌনরোগ' : 'Dermatology & Venereology',
      'dermatology & venereology': language === 'bn' ? 'চর্ম ও যৌনরোগ' : 'Dermatology & Venereology',
      'ent': language === 'bn' ? 'ইএনটি (নাক-কান-গলা)' : 'ENT (Ear, Nose, Throat)',
      'ent (ear, nose, throat)': language === 'bn' ? 'ইএনটি (নাক-কান-গলা)' : 'ENT (Ear, Nose, Throat)',
      'ophthalmology': language === 'bn' ? 'চক্ষুরোগ বিশেষজ্ঞ' : 'Ophthalmology (Eye)',
      'ophthalmology (eye)': language === 'bn' ? 'চক্ষুরোগ বিশেষজ্ঞ' : 'Ophthalmology (Eye)',
      'urology': language === 'bn' ? 'ইউরোলজি ও মূত্ররোগ' : 'Urology',
      'nephrology': language === 'bn' ? 'নেফ্রোলজি (কিডনিরোগ)' : 'Nephrology',
      'gastroenterology': language === 'bn' ? 'গ্যাস্ট্রোএন্টারোলজি (পরিপাকতন্ত্র ও লিভার)' : 'Gastroenterology & Hepatology',
      'gastroenterology & hepatology': language === 'bn' ? 'গ্যাস্ট্রোএন্টারোলজি (পরিপাকতন্ত্র ও লিভার)' : 'Gastroenterology & Hepatology',
      'hepatology': language === 'bn' ? 'হেপাটোলজি (লিভার বিশেষজ্ঞ)' : 'Hepatology',
      'pulmonology': language === 'bn' ? 'বক্ষব্যাধি ও ফুসফুসরোগ' : 'Pulmonology (Respiratory)',
      'pulmonology & respiratory medicine': language === 'bn' ? 'বক্ষব্যাধি ও ফুসফুসরোগ' : 'Pulmonology & Respiratory Medicine',
      'psychiatry': language === 'bn' ? 'মনোরোগ ও মানসিক স্বাস্থ্য' : 'Psychiatry & Mental Health',
      'psychiatry & mental health': language === 'bn' ? 'মনোরোগ ও মানসিক স্বাস্থ্য' : 'Psychiatry & Mental Health',
      'general surgery': language === 'bn' ? 'জেনারেল ও ল্যাপারোস্কোপিক সার্জারি' : 'General Surgery',
      'dentistry': language === 'bn' ? 'দাঁতের যত্ন ও ডেন্টিস্ট্রি' : 'Dentistry',
      'dental': language === 'bn' ? 'দাঁতের যত্ন ও ডেন্টিস্ট্রি' : 'Dentistry',
      'oncology': language === 'bn' ? 'অনকোলজি (ক্যান্সার চিকিৎসা)' : 'Oncology',
      'endocrinology': language === 'bn' ? 'ডায়াবেটিস ও হরমোন রোগ' : 'Endocrinology & Diabetes',
      'endocrinology & diabetes': language === 'bn' ? 'ডায়াবেটিস ও হরমোন রোগ' : 'Endocrinology & Diabetes',
      'diabetes': language === 'bn' ? 'ডায়াবেটিস ও হরমোন রোগ' : 'Diabetes Specialist',
      'physical medicine': language === 'bn' ? 'ফিজিক্যাল মেডিসিন ও রিহ্যাবিলিটেশন' : 'Physical Medicine & Rehab',
      'physical medicine & rehabilitation': language === 'bn' ? 'ফিজিক্যাল মেডিসিন ও রিহ্যাবিলিটেশন' : 'Physical Medicine & Rehab',
      'physiotherapy': language === 'bn' ? 'ফিজিওথেরাপি ও পুনর্বাসন' : 'Physiotherapy & Rehab',
      'rheumatology': language === 'bn' ? 'বাত ও রিউমাটোলজি' : 'Rheumatology',
      'hematology': language === 'bn' ? 'হেমাটোলজি (রক্তরোগ)' : 'Hematology',
      'vascular surgery': language === 'bn' ? 'ভাস্কুলার সার্জারি' : 'Vascular Surgery',
      'plastic surgery': language === 'bn' ? 'প্লাস্টিক ও রিকনস্ট্রাকটিভ সার্জারি' : 'Plastic Surgery',
      'burn': language === 'bn' ? 'বার্ন ও প্লাস্টিক সার্জারি' : 'Burn & Plastic Surgery',
      'nutrition': language === 'bn' ? 'পুষ্টি ও ডায়েট বিশেষজ্ঞ' : 'Nutrition & Dietetics',
      'dietetics': language === 'bn' ? 'পুষ্টি ও ডায়েট বিশেষজ্ঞ' : 'Nutrition & Dietetics',
      'alternative medicine': language === 'bn' ? 'অল্টারনেটিভ মেডিসিন' : 'Alternative Medicine',
      'anaesthesiology': language === 'bn' ? 'অ্যানেস্থেসিওলজি ও পেইন ম্যানেজমেন্ট' : 'Anaesthesiology & Pain',
      'anesthesiology': language === 'bn' ? 'অ্যানেস্থেসিওলজি ও পেইন ম্যানেজমেন্ট' : 'Anaesthesiology & Pain',
      'radiology': language === 'bn' ? 'রেডিওলজি ও ইমেজিং' : 'Radiology & Imaging',
      'radiology & imaging': language === 'bn' ? 'রেডিওলজি ও ইমেজিং' : 'Radiology & Imaging',
      'pathology': language === 'bn' ? 'প্যাথলজি ও ল্যাব ডায়াগনস্টিকস' : 'Pathology & Diagnostics'
    };

    if (specialtyMap[norm]) return specialtyMap[norm];

    for (const [k, v] of Object.entries(specialtyMap)) {
      if (new RegExp(`(^|\\W)${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|\\W)`, 'i').test(norm)) {
        return v;
      }
    }

    return specialty;
  }, [language]);

  /**
   * Dynamic Role Translation
   */
  const translateRole = useCallback((role) => {
    if (!role) return '';
    const norm = String(role).toLowerCase().trim();
    const roleMap = {
      patient: language === 'bn' ? 'রোগী' : 'Patient',
      doctor: language === 'bn' ? 'চিকিৎসক' : 'Doctor',
      pharmacy: language === 'bn' ? 'ফার্মেসি' : 'Pharmacy',
      pharmacy_owner: language === 'bn' ? 'ফার্মেসি স্বত্বাধিকারী' : 'Pharmacy Owner',
      hospital: language === 'bn' ? 'হাসপাতাল' : 'Hospital',
      admin: language === 'bn' ? 'অ্যাডমিন' : 'Admin'
    };
    return roleMap[norm] || role;
  }, [language]);

  /**
   * Dynamic Gender Translation
   */
  const translateGender = useCallback((gender) => {
    if (!gender) return '';
    const norm = String(gender).toLowerCase().trim();
    if (norm === 'male') return language === 'bn' ? 'পুরুষ' : 'Male';
    if (norm === 'female') return language === 'bn' ? 'নারী' : 'Female';
    if (norm === 'other') return language === 'bn' ? 'অন্যান্য' : 'Other';
    return gender;
  }, [language]);

  const value = useMemo(() => ({
    language,
    lang: language,
    setLanguage,
    t,
    isBangla: language === 'bn',
    isEnglish: language === 'en',
    toBengaliDigits,
    formatNumber,
    formatCurrency,
    formatDate,
    translateStatus,
    translateSpecialty,
    translateRole,
    translateGender,
    protectedEntity,
    brandName: PROTECTED_ENTITIES.BRAND_NAME
  }), [
    language,
    setLanguage,
    t,
    formatNumber,
    formatCurrency,
    formatDate,
    translateStatus,
    translateSpecialty,
    translateRole,
    translateGender,
    protectedEntity
  ]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      language: 'en',
      lang: 'en',
      setLanguage: () => {},
      t: (key, p, f) => (typeof p === 'string' ? p : f || key),
      isBangla: false,
      isEnglish: true,
      toBengaliDigits: (v) => String(v || ''),
      formatNumber: (n) => String(n || ''),
      formatCurrency: (a) => `৳${a || 0}`,
      formatDate: (d) => String(d || ''),
      translateStatus: (s) => s,
      translateSpecialty: (sp) => sp,
      translateRole: (r) => r,
      translateGender: (g) => g,
      protectedEntity: (v) => v,
      brandName: PROTECTED_ENTITIES.BRAND_NAME
    };
  }
  return ctx;
}
