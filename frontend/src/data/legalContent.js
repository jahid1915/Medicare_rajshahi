import {
  CheckCircle2, Building2, Lock, Calendar, CreditCard,
  AlertTriangle, Sparkles, Database, UserCheck, Key, Shield, HelpCircle
} from 'lucide-react';

export const TERMS_SECTIONS_DATA = {
  en: [
    {
      id: 'acceptance',
      num: 1,
      title: 'Acceptance of Terms',
      icon: CheckCircle2,
      badge: 'Core Agreement',
      summary: 'Binding agreement upon accessing Niramoy digital healthcare services.',
      fullText: 'By accessing or using the Niramoy platform, web application, API services, or digital healthcare tools ("Services"), you acknowledge that you have read, understood, and agree to be bound by these Terms of Service. If you do not agree to these terms, you must discontinue using Niramoy immediately.',
      contextMeaning: 'Whenever you search doctors, book appointments, check pharmacy stocks, or log into Niramoy, this agreement protects both your patient rights and system integrity.',
      protections: [
        'Universal access to verified healthcare directory without subscription fees',
        'Right to request account deletion and medical record portability',
        'Explicit consent required before sharing clinical notes with other doctors'
      ]
    },
    {
      id: 'platform-role',
      num: 2,
      title: 'Platform Role & Scope of Services',
      icon: Building2,
      badge: 'Intermediary Status',
      summary: 'Niramoy connects you with verified providers; clinical care is delivered independently.',
      fullText: 'Niramoy operates as an integrated healthcare technology ecosystem in Bangladesh, connecting patients with BMDC-verified physicians, licensed hospitals, registered pharmacies, diagnostic centers, and ambulance operators. Healthcare professionals and institutions are independent service providers solely responsible for their clinical evaluations, diagnoses, and treatments.',
      contextMeaning: 'Niramoy is your digital bridge to verified healthcare in Rajshahi. We ensure you get authentic information and easy serial booking, while clinical decisions remain strictly between you and your licensed doctor.',
      protections: [
        '100% BMDC registration verification for listed doctors',
        'Direct contact numbers and chamber addresses verified on-site',
        'Independent diagnostic reporting with no algorithmic alterations'
      ]
    },
    {
      id: 'account-security',
      num: 3,
      title: 'Account Registration & Security',
      icon: Lock,
      badge: 'Authentication',
      summary: 'Secure mobile number authentication and account confidentiality.',
      fullText: 'When registering on Niramoy, you agree to provide authentic, accurate, and current information. Patient accounts are authenticated via verified Bangladeshi mobile numbers and one-time passcodes (OTP). You are responsible for maintaining the confidentiality of your credentials and all activities occurring under your account.',
      contextMeaning: 'No complicated passwords to remember. Your verified mobile phone or email is your identity key. Each verification generates a secure 6-digit cryptographic OTP.',
      protections: [
        'Zero plaintext storage of verification codes (SHA-256 encrypted)',
        'Rate-limiting and brute-force protection with automatic lockouts',
        'Instant session termination across devices upon profile reset'
      ]
    },
    {
      id: 'appointments',
      num: 4,
      title: 'Appointment Bookings & Slot Holds',
      icon: Calendar,
      badge: 'Zero-Trust Booking',
      summary: 'Atomic slot reservation locks and serial attendance policies.',
      fullText: 'When booking a doctor appointment, Niramoy reserves your chosen serial slot atomically in the database to prevent double bookings. If payment or confirmation is required, the slot is held securely. Patients are requested to report to the doctor chamber 15 minutes before the scheduled visiting hour.',
      contextMeaning: 'Our system guarantees that two patients cannot book the exact same slot simultaneously. Once reserved, your serial number is confirmed and emailed with an official PDF slip.',
      protections: [
        'Instant official PDF voucher generation upon booking confirmation',
        'Direct SMS/Email confirmation containing doctor room number and chamber address',
        'Free cancellation and rescheduling up to 2 hours before visiting hour'
      ]
    },
    {
      id: 'payments',
      num: 5,
      title: 'Payment Processing & Refunds',
      icon: CreditCard,
      badge: 'Financial Security',
      summary: 'SSLCOMMERZ secure digital payments, sandbox testing, and chamber cash options.',
      fullText: 'Where online consultation fees or advance booking charges apply, payments are processed securely through licensed payment gateways (SSLCOMMERZ) supporting bKash, Nagad, Rocket, and Bangladeshi debit/credit cards. Alternatively, in-person chamber consultation fees are payable directly at the chamber reception.',
      contextMeaning: 'Your card numbers and mobile wallet PINs never touch Niramoy servers. All digital transactions are bank-grade encrypted. If a doctor cancels a session, advance fees are 100% refunded.',
      protections: [
        '100% refund guarantee if a doctor cancels or fails to attend a chamber session',
        'Zero platform commission added to the doctor official consultation fee',
        'Digital payment receipts verifiable directly on the platform'
      ]
    },
    {
      id: 'ai-tools',
      num: 6,
      title: 'AI Decision Support Tools',
      icon: Sparkles,
      badge: 'Clinical AI Advisory',
      summary: 'Guidance tools for informational triage, not substitute diagnosis.',
      fullText: 'Niramoy AI and health navigation assistants provide informational triage based on clinical guidelines. AI recommendations are intended as decision support tools and do not constitute definitive medical diagnosis, prescription issuance, or treatment plans.',
      contextMeaning: 'Our AI tools help you understand complex lab reports and navigate to the right specialty. However, always follow the recommendations of your licensed doctor.',
      protections: [
        'Plain-language explanations of medical abbreviations',
        'Clear medical disclaimers on every AI interaction',
        'Zero algorithmic prescription generation'
      ]
    },
    {
      id: 'liability',
      num: 7,
      title: 'Limitation of Liability',
      icon: AlertTriangle,
      badge: 'Legal Protections',
      summary: 'Limits of intermediary technology responsibility under Bangladeshi law.',
      fullText: 'To the maximum extent permitted by applicable law in Bangladesh, Niramoy shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising out of your access to or inability to use the platform or the clinical decisions made by independent medical practitioners.',
      contextMeaning: 'Niramoy is committed to 99.9% uptime and reliable data. However, medical decisions and chamber facilities operate independently under their respective licenses.',
      protections: [
        'Compliance with Bangladesh ICT Act 2006 & Digital Security Act 2018',
        'Consumer rights protection for all verified digital payments',
        'Direct dispute resolution desk in Rajshahi'
      ]
    }
  ],

  bn: [
    {
      id: 'acceptance',
      num: 1,
      title: 'শর্তাবলীর গ্রহণযোগ্যতা',
      icon: CheckCircle2,
      badge: 'মূল চুক্তি',
      summary: 'Niramoy ডিজিটাল স্বাস্থ্যসেবা ব্যবহারের সাথে সাথে এই শর্তাবলী কার্যকর হয়।',
      fullText: 'Niramoy প্ল্যাটফর্ম, ওয়েব অ্যাপ্লিকেশন, এপিআই সেবা বা ডিজিটাল স্বাস্থ্য টুলস ব্যবহারের মাধ্যমে আপনি নিশ্চিত করছেন যে আপনি এই ব্যবহারের শর্তাবলী পড়েছেন, বুঝেছেন এবং এতে সম্মত হয়েছেন। যদি আপনি এই শর্তাবলীতে সম্মত না হন, তবে অনুগ্রহ করে Niramoy ব্যবহার থেকে বিরত থাকুন।',
      contextMeaning: 'যখনই আপনি ডাক্তার খোঁজেন, অ্যাপয়েন্টমেন্ট নেন, ফার্মেসির ওষুধ খোঁজেন বা Niramoy-তে লগইন করেন, এই চুক্তি আপনার রোগীর অধিকার এবং তথ্যের সুরক্ষা নিশ্চিত করে।',
      protections: [
        'কোনো সাবস্ক্রিপশন ফি ছাড়াই যাচাইকৃত ডাক্তার ডিরেক্টরিতে সর্বজনীন অ্যাক্সেস',
        'যেকোনো সময় অ্যাকাউন্ট মুছে ফেলার ও মেডিকেল রেকর্ড স্থানান্তর করার অধিকার',
        'অন্য ডাক্তারের সাথে ক্লিনিক্যাল নোট শেয়ার করার পূর্বে রোগীর সুস্পষ্ট সম্মতি'
      ]
    },
    {
      id: 'platform-role',
      num: 2,
      title: 'প্ল্যাটফর্মের ভূমিকা ও সেবার পরিধি',
      icon: Building2,
      badge: 'মধ্যস্থতাকারী অবস্থান',
      summary: 'Niramoy আপনাকে যাচাইকৃত চিকিৎসকদের সাথে সংযুক্ত করে; চিকিৎসা সেবা সরাসরি প্রদান করা হয়।',
      fullText: 'Niramoy বাংলাদেশে একটি সমন্বিত স্বাস্থ্যপ্রযুক্তি ইকোসিস্টেম হিসেবে কাজ করে, যা রোগীদের সাথে বিএমডিসি-যাচাইকৃত চিকিৎসক, লাইসেন্সপ্রাপ্ত হাসপাতাল, অনুমোদিত ফার্মেসি, ডায়াগনস্টিক সেন্টার এবং অ্যাম্বুলেন্স অপারেটরদের সংযুক্ত করে। চিকিৎসক এবং স্বাস্থ্য প্রতিষ্ঠানসমূহ স্বাধীন পেশাদার সেবা প্রদানকারী এবং তাদের চিকিৎসার জন্য তারা নিজেরাই দায়িত্বপ্রাপ্ত।',
      contextMeaning: 'Niramoy রাজশাহীতে নির্ভরযোগ্য স্বাস্থ্যসেবার সাথে আপনার ডিজিটাল সেতুবন্ধন। আমরা আপনাকে খাঁটি তথ্য ও সহজ সিরিয়াল ব্যবস্থা প্রদান করি, আর চিকিৎসার সিদ্ধান্ত সম্পূর্ণভাবে আপনার দায়িত্বপ্রাপ্ত ডাক্তারের ওপর ন্যস্ত।',
      protections: [
        'তালিকাভুক্ত সকল চিকিৎসকের ১০০% বিএমডিসি সনদ যাচাইকরণ',
        'সরাসরি যোগাযোগের ফোন নম্বর ও চেম্বারের ঠিকানা সরেজমিনে যাচাইকৃত',
        'স্বতন্ত্র ডায়াগনস্টিক রিপোর্ট যাতে কোনো অ্যালগরিদমিক পরিবর্তন করা হয় না'
      ]
    },
    {
      id: 'account-security',
      num: 3,
      title: 'অ্যাকাউন্ট নিবন্ধন ও নিরাপত্তা',
      icon: Lock,
      badge: 'অথেনটিকেশন',
      summary: 'সুরক্ষিত মোবাইল নম্বর অথেনটিকেশন এবং অ্যাকাউন্টের সম্পূর্ণ গোপনীয়তা।',
      fullText: 'Niramoy-তে নিবন্ধনের সময় আপনি সঠিক, নির্ভুল এবং বর্তমান তথ্য প্রদান করতে সম্মত হন। রোগীদের অ্যাকাউন্ট যাচাইকৃত বাংলাদেশি মোবাইল নম্বর এবং ওটিপির (OTP) মাধ্যমে সুরক্ষিতভাবে পরিচালিত হয়। আপনার অ্যাকাউন্টের তথ্যের গোপনীয়তা রক্ষা করা আপনার দায়িত্ব।',
      contextMeaning: 'কোনো জটিল পাসওয়ার্ড মনে রাখার ঝামেলা নেই। আপনার যাচাইকৃত মোবাইল নম্বর বা ইমেইলই আপনার ডিজিটাল চাবি। প্রতিটি লগইনে নিরাপদ ৬-সংখ্যার ক্রিপ্টোগ্রাফিক ওটিপি তৈরি হয়।',
      protections: [
        'যাচাইকরণ কোড কোনো সাধারণ টেক্সট হিসেবে সংরক্ষণ করা হয় না (SHA-256 এনক্রিপ্টেড)',
        'রেট-লিমিটিং ও ব্রুট-ফোর্স আক্রমণ প্রতিরোধে স্বয়ংক্রিয় সুরক্ষা ব্যবস্থা',
        'প্রোফাইল রিসেটের ক্ষেত্রে সকল ডিভাইস থেকে তাৎক্ষণিক লগআউট সুবিধা'
      ]
    },
    {
      id: 'appointments',
      num: 4,
      title: 'অ্যাপয়েন্টমেন্ট বুকিং ও স্লট সংরক্ষণ নীতি',
      icon: Calendar,
      badge: 'নিখুঁত বুকিং ব্যবস্থা',
      summary: 'ডাটাবেসে একক স্লট সংরক্ষণ এবং চেম্বারে উপস্থিতির নিয়মাবলী।',
      fullText: 'ডাক্তারের অ্যাপয়েন্টমেন্ট বুকিং করার সময় Niramoy আপনার নির্বাচিত স্লটটি ডাটাবেসে তাৎক্ষণিকভাবে লক করে যাতে একই সাথে দুইজন রোগী একই সিরিয়াল না পান। নির্ধারিত ভিজিটিং সময়ের কমপক্ষে ১৫ মিনিট পূর্বে চেম্বারে উপস্থিত হওয়ার জন্য অনুরোধ করা হচ্ছে।',
      contextMeaning: 'আমাদের প্রযুক্তি নিশ্চিত করে যে একই চেম্বারে একই সময়ে দুজনের ডাবল-বুকিং কখনোই সম্ভব নয়। সিরিয়াল নিশ্চিত হওয়ামাত্রই ইমেইলে অফিসিয়াল পিডিএফ স্লিপ পৌঁছে যায়।',
      protections: [
        'বুকিং নিশ্চিত হওয়ার সাথে সাথে তাৎক্ষণিক অফিসিয়াল পিডিএফ ভাউচার তৈরি',
        'ডাক্তারের রুম নম্বর এবং চেম্বারের ঠিকানাসহ সরাসরি নিশ্চিতকরণ বার্তা',
        'ভিজিটিং সময়ের ২ ঘণ্টা পূর্ব পর্যন্ত বিনামূল্যে সিরিয়াল বাতিলের সুবিধা'
      ]
    },
    {
      id: 'payments',
      num: 5,
      title: 'পেমেন্ট প্রক্রিয়া ও রিফান্ড নীতিমালা',
      icon: CreditCard,
      badge: 'আর্থিক নিরাপত্তা',
      summary: 'SSLCOMMERZ ডিজিটাল পেমেন্ট এবং চেম্বারে সরাসরি নগদ পরিশোধের সুবিধা।',
      fullText: 'যেসব ক্ষেত্রে অনলাইন পরামর্শ ফি বা অগ্রিম বুকিং ফি প্রযোজ্য, সেখানে বাংলাদেশ ব্যাংক অনুমোদিত SSLCOMMERZ গেটওয়ের মাধ্যমে বিকাশ, নগদ, রকেট ও কার্ডে পেমেন্ট গ্রহণ করা হয়। সরাসরি চেম্বারে সাক্ষাতের ক্ষেত্রে অধিকাংশ ডাক্তারের ফি চেম্বার অভ্যর্থনায় পরিশোধযোগ্য।',
      contextMeaning: 'আপনার পিন বা কার্ডের গোপন নম্বর কখনোই Niramoy-তে সেভ হয় না। সকল ডিজিটাল লেনদেন ব্যাংকিং মানের এনক্রিপশনে সুরক্ষিত। ডাক্তার সেশন বাতিল করলে সম্পূর্ণ অগ্রিম ফি ফেরত দেওয়া হয়।',
      protections: [
        'ডাক্তার কোনো কারণে চেম্বার বাতিল করলে ১০০% অগ্রিম ফি ফেরত নিশ্চয়তা',
        'ডাক্তারের নির্ধারিত মূল ফির ওপর প্ল্যাটফর্মের কোনো বাড়তি চার্জ নেই',
        'প্ল্যাটফর্মে যেকোনো ডিজিটাল পেমেন্টের অফিসিয়াল রসিদ তাৎক্ষণিক যাচাইযোগ্য'
      ]
    },
    {
      id: 'ai-tools',
      num: 6,
      title: 'এআই সিদ্ধান্ত-সহায়তা টুলস',
      icon: Sparkles,
      badge: 'ক্লিনিক্যাল এআই সহায়িকা',
      summary: 'তথ্যমূলক ট্রায়াজ ও দিকনির্দেশনার জন্য, বিকল্প রোগ নির্ণয় নয়।',
      fullText: 'Niramoy এআই স্বাস্থ্য সহকারী ক্লিনিক্যাল নির্দেশিকার ভিত্তিতে তথ্যমূলক ট্রায়াজ প্রদান করে। এআই সুপারিশসমূহ প্রাথমিক সহায়তার জন্য তৈরি এবং কখনোই চূড়ান্ত রোগ নির্ণয় বা প্রেসক্রিপশনের বিকল্প নয়।',
      contextMeaning: 'আমাদের এআই টুল আপনাকে ল্যাব টেস্টের রিপোর্ট পরিভাষা বুঝতে এবং সঠিক বিশেষত্ব খুঁজে পেতে সাহায্য করে। তবে চিকিৎসার জন্য সবসময় আপনার ডাক্তারের পরামর্শ অনুসরণ করুন।',
      protections: [
        'চিকিৎসাগত পরিভাষার সহজ ও প্রাঞ্জল বাংলা ব্যাখ্যা',
        'প্রতিটি এআই প্রতিক্রিয়ার সাথে সুস্পষ্ট সতর্কবার্তা ও দিকনির্দেশনা',
        'কৃত্রিম বুদ্ধিমত্তা কখনোই কোনো প্রেসক্রিপশন তৈরি করে না'
      ]
    },
    {
      id: 'liability',
      num: 7,
      title: 'দায়বদ্ধতার আইনি সীমারেখা',
      icon: AlertTriangle,
      badge: 'আইনি সুরক্ষা',
      summary: 'বাংলাদেশি আইনের আওতায় প্রযুক্তিগত মধ্যস্থতাকারীর দায়িত্বের পরিধি।',
      fullText: 'বাংলাদেশের প্রচলিত আইনের সর্বোচ্চ সীমার মধ্যে, Niramoy প্ল্যাটফর্ম স্বাধীন চিকিৎসকদের চিকিৎসা ফলাফল, চিকিৎসা অবহেলা বা ক্লিনিক্যাল সিদ্ধান্তের জন্য সরাসরি দায়ী থাকবে না। চিকিৎসাগত সিদ্ধান্ত সম্পূর্ণভাবে আপনার দায়িত্বপ্রাপ্ত ডাক্তারের ওপর ন্যস্ত।',
      contextMeaning: 'Niramoy নির্ভরযোগ্য তথ্য ও আধুনিক প্রযুক্তি সেবা প্রদানে প্রতিশ্রুতিবদ্ধ। তবে চিকিৎসা সিদ্ধান্ত ও চেম্বার পরিচালনা সংশ্লিষ্ট পেশাদারদের স্বাধীন লাইসেন্সের অধীন।',
      protections: [
        'বাংলাদেশ তথ্য ও যোগাযোগ প্রযুক্তি আইন ২০০৬ এবং ডিজিটাল নিরাপত্তা আইনের পূর্ণ আনুগত্য',
        'যাচাইকৃত সকল ডিজিটাল লেনদেনের ক্ষেত্রে ভোক্তা অধিকার সুরক্ষা',
        'রাজশাহীতে সরাসরি অভিযোগ গ্রহণ ও সমাধানের গ্রাহক সেবা কেন্দ্র'
      ]
    }
  ]
};

export const PRIVACY_SECTIONS_DATA = {
  en: [
    {
      id: 'info-collection',
      num: 1,
      title: 'Information We Collect',
      icon: Database,
      badge: 'Data Collection',
      summary: 'Only information required for safe, personalized healthcare coordination.',
      fullText: 'We collect account data (verified mobile number, name, authentication tokens), clinical profile data (blood group, date of birth, gender, allergies, pre-existing conditions), service records (consultations, digital prescriptions, test orders), and technical audit logs used solely for security auditing and spam mitigation.',
      contextMeaning: 'We only ask for details that help doctors treat you accurately and pharmacies dispense genuine medicines. We never collect data for advertiser tracking.',
      protections: [
        'No tracking cookies or commercial ad trackers',
        'Clinical profile data is voluntary and editable anytime',
        'Encrypted mobile number authentication'
      ]
    },
    {
      id: 'data-use',
      num: 2,
      title: 'How We Use Your Data',
      icon: UserCheck,
      badge: 'Purpose Limitation',
      summary: 'Your information is used strictly for legitimate healthcare workflows.',
      fullText: 'Your information is processed for scheduling appointments with verified physicians, generating SMS and PDF appointment vouchers, enabling authorized doctors to review clinical history during consultations, matching prescriptions with licensed pharmacies, processing payments via SSLCOMMERZ, and maintaining audit trails.',
      contextMeaning: 'Your data is only used to fulfill your requested medical services. It is never sold, rented, or shared with commercial marketing agencies.',
      protections: [
        'Zero commercial marketing resale',
        'Automated SMS vouchers delivered directly to your verified phone',
        'Tamper-evident audit trails for doctor note accesses'
      ]
    },
    {
      id: 'zero-trust',
      num: 3,
      title: 'Zero-Trust Healthcare Authorization',
      icon: Lock,
      badge: 'Multi-Tenant Isolation',
      summary: 'Cryptographic separation between patients, doctors, and pharmacy records.',
      fullText: 'Niramoy implements strict server-side authorization: Patient A can never view or modify appointments, prescriptions, or files belonging to Patient B. Doctors can only access clinical records for patients with active scheduled consultations. Pharmacies only see orders placed with their store.',
      contextMeaning: 'Your medical history is completely isolated. Even if someone tries to tamper with page URLs or IDs, server-side zero-trust checks block unauthorized access.',
      protections: [
        'Strict multi-tenant database isolation verified by automated test suites',
        'Zero OTP leakage in API responses (hashed with SHA-256)',
        'Role-based permissions for doctors, pharmacists, and hospital admins'
      ]
    },
    {
      id: 'ai-privacy',
      num: 4,
      title: 'Artificial Intelligence & Data Privacy',
      icon: Sparkles,
      badge: 'AI Confidentiality',
      summary: 'Localized clinical triage without transmitting records to public ad engines.',
      fullText: 'Queries submitted to Niramoy AI are scrubbed of personal identifiers before processing. Health triage interactions are used solely to generate real-time navigational advice and are never used to build public advertising profiles.',
      contextMeaning: 'When you ask our AI about symptoms or medical terms, your identity remains private. Your questions are not linked to commercial tracking profiles.',
      protections: [
        'Automated anonymization of symptom queries',
        'Zero advertising data sharing',
        'Immediate local session clearing capability'
      ]
    }
  ],

  bn: [
    {
      id: 'info-collection',
      num: 1,
      title: 'আমরা যেসব তথ্য সংগ্রহ করি',
      icon: Database,
      badge: 'তথ্য সংগ্রহ',
      summary: 'শুধুমাত্র নিরাপদ ও সঠিক স্বাস্থ্যসেবা সমন্বয়ের জন্য প্রয়োজনীয় তথ্য।',
      fullText: 'আমরা অ্যাকাউন্ট সংক্রান্ত তথ্য (যাচাইকৃত মোবাইল নম্বর, নাম, অথেনটিকেশন টোকেন), প্রাথমিক স্বাস্থ্য তথ্য (রক্তের গ্রুপ, জন্মতারিখ, লিঙ্গ, কোনো অ্যালার্জি বা পূর্ব রোগ থাকলে), সেবার রেকর্ড (অ্যাপয়েন্টমেন্ট, প্রেসক্রিপশন) এবং নিরাপত্তা অডিট লগ সংগ্রহ করি।',
      contextMeaning: 'আমরা শুধুমাত্র সেইসব তথ্যই গ্রহণ করি যা ডাক্তারদের আপনাকে সঠিকভাবে বুঝতে এবং ফার্মেসিকে খাঁটি ওষুধ দিতে সাহায্য করে। বিজ্ঞাপনের জন্য কোনো তথ্য নেওয়া হয় না।',
      protections: [
        'কোনো কমার্শিয়াল অ্যাড ট্র্যাকার বা থার্ড-পার্টি ট্র্যাকিং কুকি নেই',
        'স্বাস্থ্য তথ্য প্রদান ঐচ্ছিক এবং যেকোনো সময় পরিবর্তনযোগ্য',
        'এনক্রিপ্টেড মোবাইল নম্বর ও নিরাপদ ওটিপি ব্যবস্থাপনা'
      ]
    },
    {
      id: 'data-use',
      num: 2,
      title: 'আপনার তথ্য যেভাবে ব্যবহৃত হয়',
      icon: UserCheck,
      badge: 'উদ্দেশ্যের সীমাবদ্ধতা',
      summary: 'আপনার তথ্য কঠোরভাবে শুধুমাত্র স্বাস্থ্যসেবা পরিচালনার কাজে ব্যবহৃত হয়।',
      fullText: 'আপনার তথ্য যাচাইকৃত চিকিৎসকের সাথে অ্যাপয়েন্টমেন্ট শিডিউলিং, এসএমএস ও পিডিএফ ভাউচার তৈরি, পরামর্শকালে ডাক্তারের কাছে পূর্ব ইতিহাস উপস্থাপন, ফার্মেসিতে প্রেসক্রিপশন মিলানো এবং SSLCOMMERZ-এর মাধ্যমে নিরাপদ লেনদেন নিষ্পত্তিতে ব্যবহৃত হয়।',
      contextMeaning: 'আপনার তথ্য শুধুমাত্র আপনার কাঙ্ক্ষিত স্বাস্থ্যসেবা নিশ্চিত করতে ব্যবহৃত হয়। কোনো অবস্থাতেই বাণিজ্যিক বিপণন সংস্থাগুলোর কাছে তথ্য বিক্রি বা ভাড়া দেওয়া হয় না।',
      protections: [
        'বাণিজ্যিক বিপণনের জন্য তথ্য পুনর্বিক্রয় সম্পূর্ণ নিষিদ্ধ',
        'সরাসরি আপনার মোবাইল বা ইমেইলে স্বয়ংক্রিয় ভাউচার ডেলিভারি',
        'প্রেসক্রিপশন ও মেডিকেল ফাইল অ্যাক্সেসের ক্ষেত্রে ডিজিটাল অডিট ট্রেইল'
      ]
    },
    {
      id: 'zero-trust',
      num: 3,
      title: 'জিরো-ট্রাস্ট স্বাস্থ্যসেবা নিরাপত্তা',
      icon: Lock,
      badge: 'কঠোর তথ্য পৃথকীকরণ',
      summary: 'রোগী, ডাক্তার ও ফার্মেসির তথ্যের মধ্যে ক্রিপ্টোগ্রাফিক সুরক্ষা প্রাচীর।',
      fullText: 'Niramoy কঠোর সার্ভার-সাইড অনুমোদন নীতি অনুসরণ করে: একজন রোগী কখনোই অন্য রোগীর অ্যাপয়েন্টমেন্ট বা প্রেসক্রিপশন দেখতে পারেন না। ডাক্তাররা কেবল তাদের সাথে সরাসরি বুকিং থাকা রোগীর সক্রিয় রেকর্ড দেখতে পারেন। ফার্মেসি কেবল তাদের দোকানে আসা অর্ডার দেখতে পায়।',
      contextMeaning: 'আপনার চিকিৎসার ইতিহাস সম্পূর্ণভাবে ব্যক্তিগত। সার্ভারের জিরো-ট্রাস্ট ফিল্টার অননুমোদিত যেকোনো প্রবেশাধিকার কঠোরভাবে প্রতিহত করে।',
      protections: [
        'ডাটাবেসে প্রতিটি ব্যবহারকারীর তথ্যের সম্পূর্ণ স্বতন্ত্র ও নিরাপদ বিভাজন',
        'এপিআই রেসপন্সে ওটিপি কোড কখনো উন্মুক্ত হয় না (SHA-256 এনক্রিপ্টেড)',
        'ডাক্তার, ফার্মাসিস্ট ও হাসপাতাল কর্তৃপক্ষের জন্য পৃথক রোল-ভিত্তিক পারমিশন'
      ]
    },
    {
      id: 'ai-privacy',
      num: 4,
      title: 'কৃত্রিম বুদ্ধিমত্তা ও তথ্যের গোপনীয়তা',
      icon: Sparkles,
      badge: 'এআই গোপনীয়তা',
      summary: 'ব্যক্তিগত তথ্য উন্মুক্ত না করে নির্ভরযোগ্য ক্লিনিক্যাল ট্রায়াজ পরিচালনা।',
      fullText: 'Niramoy এআই-তে প্রেরিত স্বাস্থ্য বিষয়ক প্রশ্নাবলি প্রক্রিয়াকরণের পূর্বে ব্যক্তিগত শনাক্তকারী তথ্য মুছে ফেলা হয়। স্বাস্থ্য ট্রায়াজ কেবলমাত্র তাৎক্ষণিক দিকনির্দেশনা দিতে ব্যবহৃত হয় এবং বিজ্ঞাপনী উদ্দেশ্যে সংরক্ষিত হয় না।',
      contextMeaning: 'উপসর্গ বা স্বাস্থ্য জিজ্ঞাসা নিয়ে এআই-এর সাথে কথা বলার সময় আপনার পরিচয় সুরক্ষিত থাকে। এটি কোনো বাণিজ্যিক বিজ্ঞাপনের প্রোফাইলে যুক্ত হয় না।',
      protections: [
        'উপসর্গের প্রশ্নাবলি থেকে ব্যক্তিগত তথ্যের স্বয়ংক্রিয় বিচ্ছিন্নকরণ',
        'কোনো কমার্শিয়াল বিজ্ঞাপনী সংস্থার সাথে ডেটা শেয়ারিং নিষিদ্ধ',
        'যেকোনো সময় চ্যাট হিস্ট্রি মুছে ফেলার তাৎক্ষণিক সুবিধা'
      ]
    }
  ]
};

export const COOKIE_SECTIONS_DATA = {
  en: [
    {
      id: 'essential',
      num: 1,
      title: 'Essential Session Cookies',
      badge: 'Strictly Necessary',
      summary: 'Required for authentication, language preferences, and CSRF protection.',
      fullText: 'These cookies are strictly required to navigate Niramoy, retain your active login session, remember your English/Bangla language preference, and protect forms against cross-site request forgery.',
      actions: ['Authentication token persistence', 'Language toggle preference (en/bn)', 'Zero-trust security cookies']
    },
    {
      id: 'functional',
      num: 2,
      title: 'Healthcare Functional Storage',
      badge: 'Functional Storage',
      summary: 'Locally caches cart items, recent doctor filters, and active booking drafts.',
      fullText: 'We utilize browser LocalStorage to temporarily keep your medicine cart contents and doctor search filters intact between page transitions so you do not lose your selections upon navigation.',
      actions: ['Medicine cart item persistence', 'Doctor filter memory', 'No commercial tracking']
    }
  ],
  bn: [
    {
      id: 'essential',
      num: 1,
      title: 'অপরিহার্য সেশন কুকিজ',
      badge: 'কঠোরভাবে আবশ্যক',
      summary: 'লগইন সেশন, ভাষা নির্বাচন এবং সিস্টেম সুরক্ষার জন্য অপরিহার্য।',
      fullText: 'Niramoy প্ল্যাটফর্মে নির্বিঘ্নে ব্রাউজ করতে, সক্রিয় লগইন ধরে রাখতে, আপনার বাংলা/ইংরেজি ভাষার পছন্দ মনে রাখতে এবং সাইট সুরক্ষা বজায় রাখতে এই কুকিগুলো অপরিহার্য।',
      actions: ['লগইন সেশন ও অথেনটিকেশন সুরক্ষা', 'ভাষা পছন্দের মেমোরি (en/bn)', 'ক্রস-সাইট রিকোয়েস্ট ফোরজারি প্রতিরোধ']
    },
    {
      id: 'functional',
      num: 2,
      title: 'কার্যকরী স্বাস্থ্য তথ্য স্টোরেজ',
      badge: 'ফাংশনাল স্টোরেজ',
      summary: 'কার্টের ওষুধ, ডাক্তার অনুসন্ধানের ফিল্টার ও বুকিং ড্রাফট সাময়িকভাবে সংরক্ষণ।',
      fullText: 'আমরা ব্রাউজারের লোকালস্টোরেজ ব্যবহার করে আপনার নির্বাচিত ওষুধের কার্ট এবং ডাক্তারের ফিল্টার সাময়িকভাবে ধরে রাখি যাতে পেজ পরিবর্তনের সময় আপনার নির্বাচন হারিয়ে না যায়।',
      actions: ['মেডিসিন কার্টের তালিকা সংরক্ষণ', 'ডাক্তার সার্চের নির্বাচিত ফিল্টার মনে রাখা', 'কোনো বাণিজ্যিক ট্র্যাকিং নেই']
    }
  ]
};
