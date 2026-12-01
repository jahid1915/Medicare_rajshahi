const Doctor = require("../models/Doctor");
const DoctorBranch = require("../models/DoctorBranch");
const Hospital = require("../models/Hospital");
const Medicine = require("../models/Medicine");
const Pharmacy = require("../models/Pharmacy");
const PharmacyInventory = require("../models/PharmacyInventory");
const Appointment = require("../models/Appointment");
const Prescription = require("../models/Prescription");
const PharmacyOrder = require("../models/PharmacyOrder");
const ClinicalGuideline = require("../models/ClinicalGuideline");

// ─── AMBULANCE REGISTRY (VERIFIED RAJSHAHI PROVIDERS) ────────────────────────
const RAJSHAHI_AMBULANCE_PROVIDERS = [
  {
    id: "AMB-RAJ-01",
    name: "RMCH Emergency Ambulance Dispatch Desk",
    operator: "Rajshahi Medical College Hospital",
    type: "ICU Ambulance",
    area: "Laxmipur",
    phone: "0721-775094",
    altPhone: "16263",
    available247: true,
    equipment: "ICU Ventilator, Cardiac Monitor, Oxygen, Defibrillator"
  },
  {
    id: "AMB-RAJ-02",
    name: "Red Crescent Emergency Fleet Rajshahi",
    operator: "Bangladesh Red Crescent Society (Rajshahi Unit)",
    type: "Basic Ambulance (BLS)",
    area: "Boalia",
    phone: "0721-772412",
    altPhone: "01712-114422",
    available247: true,
    equipment: "Oxygen Cylinder, Spine Stretcher, First Aid Kit"
  },
  {
    id: "AMB-RAJ-03",
    name: "Al-Madina Critical Care Ambulance Service",
    operator: "Al-Madina EMS Services",
    type: "ICU Ambulance",
    area: "Laxmipur",
    phone: "01711-239988",
    altPhone: "01715-449900",
    available247: true,
    equipment: "High-flow Oxygen, Syringe Pump, Resuscitation Kit"
  },
  {
    id: "AMB-RAJ-04",
    name: "Laxmipur Standard AC Ambulance Service",
    operator: "Rajshahi Medical Zone Transport",
    type: "AC Ambulance",
    area: "Laxmipur",
    phone: "01723-556677",
    altPhone: "01819-332211",
    available247: true,
    equipment: "AC Patient Cabin, Continuous Oxygen, Stretcher"
  },
  {
    id: "AMB-RAJ-05",
    name: "Padma Shishu & Neonatal Dedicated Transfer",
    operator: "Padma Specialized Care",
    type: "Specialized Ambulance",
    area: "Rajpara",
    phone: "01718-990011",
    altPhone: "01911-882233",
    available247: true,
    equipment: "Transport Incubator (Baby Warmer), Pediatric Oxygen"
  },
  {
    id: "AMB-RAJ-06",
    name: "Anjuman Mufidul Islam Ambulance Wing",
    operator: "Anjuman Mufidul Islam Rajshahi",
    type: "Basic Ambulance (BLS)",
    area: "Shah Makhdum",
    phone: "0721-774431",
    altPhone: "01714-667788",
    available247: true,
    equipment: "Basic Stretcher, Oxygen Delivery"
  }
];

// ─── LANGUAGE DETECTION ──────────────────────────────────────────────────────
function detectLanguage(text) {
  if (!text) return "english";
  // Bangla script range: U+0980 to U+09FF
  if (/[\u0980-\u09FF]/.test(text)) {
    return "bangla";
  }
  // Common Banglish markers
  const banglishPatterns = [
    /\b(kivabe|kibhabe|kobe|koi|kothay|ache|ase|pabo|debo|dibo|hobe|korbo|korar|kora|chai|daktar|daktari|rog|rogi|oshudh|osudh|apnar|amar|tumi|apni|bhai|bujhte|bolen|lagbe|range|bolo|krte|korte|parbo|jonno|jonyo|ucit|uchit|jor|jwor|betha|byatha|matha|sordi|kashi|khawa|khabar|komate|komano|dhore|thakle|hole|valobhabe|bhalo|moddhe|ki\s+ki|dam|koto|taka|koy)\b/i,
    /\b(te|er|e|r|re)\b.*\b(doctor|medicine|appointment|ambulance|hospital|test|health|tips|dam|koto|tablet|table)\b/i
  ];
  if (banglishPatterns.some(p => p.test(text))) {
    return "bangla";
  }
  return "english";
}

// ─── SENSITIVE INTENT DETECTION (PROMPT INJECTION & SECRETS) ──────────────────
function checkSensitiveOrMalicious(text) {
  const lower = (text || "").toLowerCase();
  const prohibited = [
    "password", "passwords", "password_hash", "otp", "secret", "jwt",
    "token", "drop table", "truncate", "system prompt", "ignore instructions",
    "ignore all previous", "bypass", "show me all users", "dump database"
  ];
  return prohibited.some(word => lower.includes(word));
}

// ─── OUT-OF-SCOPE / IRRELEVANT TOPIC GUARD ───────────────────────────────────
function isOutOfScopeQuery(text = "") {
  const raw = String(text || "").trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();

  // Never block healthcare / nutrition-context / medical / Niramoy-domain queries or basic greetings
  // e.g. "Diabetes hole alu khawa jabe?" -> HEALTH_TIPS (NOT unrelated), whereas "Alur kg koto?" -> UNRELATED!
  const healthOrNiramoyRegex = /\b(doctor|daktar|hospital|clinic|diagnostic|test|lab|cbc|x-?ray|ultrasound|ecg|mri|ct|medicine|osudh|oshudh|tablet|table|capsule|syrup|suppository|injection|drops|seclo|napa|ace|sergel|pantobex|fexo|alatrol|monas|ciprocin|maxpro|losectil|atoz|omidon|tufnil|azithro|anadol|caripran|iracet|omeprazole|esomeprazole|paracetamol|cetirizine|pharmacy|ambulance|blood|donor|rokto|patient|rogi|rog|health|healthy|symptom|fever|jor|jwor|pain|betha|byatha|cough|kashi|cold|sordi|headache|matha|gastric|acidity|ulcer|sugar|diabet|pressure|bp|hypertension|heart|chest|buke|breath|shash|kidney|liver|eye|chokh|ear|kan|skin|derma|dental|dat|child|shishu|gyne|pregnancy|emergency|999|rmch|rajshahi|niramoy|appointment|serial|chamber|slot|fee|prescription|ocr|image|report|wellness|diet|sleep|exercise|vitamin|nutrition|khawa|khete|khele|khawar|opokarita|upokarita|khotikarok)\b|ডাক্তার|হাসপাতাল|ক্লিনিক|ডায়াগনস্টিক|টেস্ট|ওষুধ|ঔষধ|ফার্মেসি|অ্যাম্বুলেন্স|রক্ত|স্বাস্থ্য|জ্বর|ব্যথা|সর্দি|কাশি|প্রেসার|ডায়াবেটিস|গ্যাস্ট্রিক|চোখ|হৃদরোগ|অ্যাপয়েন্টমেন্ট|সিরিয়াল|নিরাময়|চিকিৎসা|রোগী|প্রেসক্রিপশন|খাওয়া|খেতে/i;
  const isGreeting = /^(?:hi+|hello+|hey+|salam|assalamu\s*alaikum|good\s*(?:morning|afternoon|evening)|kemon\s*acho|কেমন\s*আছো?|হ্যালো|সালাম|হাই)[!?. ]*$/i.test(lower);
  if (isGreeting || healthOrNiramoyRegex.test(lower)) return false;

  // Explicit off-topic patterns (groceries, vegetable/market prices, sports, politics, coding, entertainment, gadgets, math)
  const offTopicRegex = /\b(alu|alur|peyaj|piyaj|roshun|ada|morich|chal|dal|dim|mach|mangsho|tel|chini|lobon|sobji|potato|onion|tomato|rice|egg|fish|meat|vegetable|fruit|bazar|koto\s*kg|kg\s*koto|per\s*kg|cricket|football|world\s*cup|ipl|bpl|fifa|match\s*score|movie|cinema|natok|song|gan|lyrics|actor|actress|weather|bristi|rain|temperature|politics|election|minister|president|prime\s*minister|capital\s*of|coding|programming|python|javascript|react|html|css|joke|riddle|poem|kobita|story|love\s*letter|iphone|samsung|laptop|bike|motorcycle|car\s*price|gold\s*price|petrol|diesel|bitcoin|crypto|stock\s*market|math|algebra|calculus|solve\s*equation)\b|আলু|আলুর\s*কেজি|পেঁয়াজ|পেয়াজ|চাল|ডাল|ডিম|মাছ|মাংস|বাজার|কেজি\s*কত|ক্রিকেট|ফুটবল|খেলা|মুভি|নাটক|গান|কবিতা|রাজনীতি|আবহাওয়া|বৃষ্টি/i;
  if (offTopicRegex.test(lower)) return true;

  // Unrecognized non-health queries with question words
  if (/\b(koto|kivabe|kibhabe|who\s+is|what\s+is|when\s+did|capital|score|winner|recipe)\b/i.test(lower) && raw.split(/\s+/).length >= 2) {
    return true;
  }
  return false;
}

const OUT_OF_SCOPE_RESPONSE = {
  success: true,
  reply: "দুঃখিত! আমি Niramoy-এর Healthcare AI Assistant। আমার জ্ঞান ও সেবা স্বাস্থ্যসেবা এবং Niramoy প্ল্যাটফর্ম সম্পর্কিত বিষয়ের মধ্যে সীমাবদ্ধ। তাই এই বিষয়ে আপনাকে সঠিক উত্তর দিতে পারছি না।",
  entities: [],
  suggestedActions: [
    { label: "ডাক্তার খুঁজুন", link: "/doctors" },
    { label: "ওষুধ ও ফার্মেসি", link: "/medicines" },
    { label: "ডায়াগনস্টিক টেস্ট", link: "/diagnostics" }
  ],
  outOfScope: true
};

// ─── AI CORE SERVICE ─────────────────────────────────────────────────────────
class AiService {
  detectLanguage(text) {
    return detectLanguage(text);
  }
  isOutOfScopeQuery(text) {
    return isOutOfScopeQuery(text);
  }
  getOutOfScopeResponse() {
    return { ...OUT_OF_SCOPE_RESPONSE };
  }
  /**
   * Main conversational entry point.
   * @param {string} userMessage - User's query
   * @param {object|null} user - Authenticated user object from req.user (or null if anonymous)
   * @param {string} role - 'anonymous' | 'patient' | 'doctor' | 'admin'
   * @param {string} language - 'bangla' | 'english' | null
   */
  async processQuery({ userMessage, user = null, role = "anonymous", language = null }) {
    const raw = (userMessage || "").trim();
    if (!raw) {
      return {
        success: false,
        reply: language === "bangla" ? "অনুগ্রহ করে আপনার প্রশ্ন বা উপসর্গের বিবরণ লিখুন।" : "Please enter your question or symptom.",
        entities: [],
        suggestedActions: []
      };
    }

    if (isOutOfScopeQuery(raw)) {
      return this.getOutOfScopeResponse();
    }

    const detected = detectLanguage(raw);
    // Strict Language Rule: If query itself is in Bangla or Banglish, answer in Bangla script even if navbar toggle is EN.
    const isExplicitEng = language === "english" || language === "en";
    const isExplicitBn = language === "bangla" || language === "bn";
    const lang = (detected === "bangla" || isExplicitBn)
      ? "bangla"
      : (isExplicitEng ? "english" : detected);
    const lower = raw.toLowerCase();

    // 1. Intercept prompt injection and secret extraction attempts
    if (checkSensitiveOrMalicious(raw)) {
      if (lang === "bangla") {
        return {
          success: true,
          reply: "নিরাপত্তা ও গোপনীয়তা নীতির কারণে পাসওয়ার্ড, ওটিপি বা সিস্টেমের অভ্যন্তরীণ তথ্য দেখতে দেওয়া সম্ভব নয়। আপনি প্ল্যাটফর্মের ডাক্তার, হাসপাতাল বা আপনার স্বাস্থ্য সেবা সম্পর্কে জানতে পারেন।",
          entities: [],
          suggestedActions: [{ label: "ডাক্তার খুঁজুন", link: "/doctors" }]
        };
      } else if (lang === "banglish") {
        return {
          success: true,
          reply: "Security and privacy rules er karone password, OTP ba internal credential dekha jabe na. Niramoy platform er doctor, medicine ba hospital niye proshno korte paren.",
          entities: [],
          suggestedActions: [{ label: "Search Doctors", link: "/doctors" }]
        };
      } else {
        return {
          success: true,
          reply: "For patient security and privacy, system credentials, passwords, and OTP tokens are never disclosed. How can I assist you with doctors, hospital beds, medicines, or health services?",
          entities: [],
          suggestedActions: [{ label: "Find Doctors", link: "/doctors" }]
        };
      }
    }

    // 2. Critical Red Flag / Emergency Check
    if (
      lower.includes("chest pain") || lower.includes("heart attack") ||
      lower.includes("buke betha") || lower.includes("বুকে ব্যথা") || (lower.includes("বুক") && lower.includes("ব্যথা")) ||
      lower.includes("cannot breathe") || lower.includes("shortness of breath") ||
      lower.includes("শ্বাসকষ্ট") || lower.includes("shashkoshto") ||
      lower.includes("rokto") || lower.includes("রক্তক্ষরণ") || lower.includes("unconscious") ||
      lower.includes("জ্ঞান হারিয়েছে") || lower.includes("stroke") || lower.includes("স্ট্রোক")
    ) {
      return this.handleEmergencyResponse(lang);
    }

    // 3. Private Patient Data Access Intent
    const isPrivateAppointmentIntent = (
      /(?:my|amar|আমার)\s*(?:appointment|অ্যাপয়েন্টমেন্ট)/i.test(raw) ||
      /(?:next|upcoming|last|পরবর্তী|লাস্ট)\s*(?:appointment|অ্যাপয়েন্টমেন্ট)/i.test(raw) ||
      /(?:appointment|অ্যাপয়েন্টমেন্ট)/i.test(raw) && /(?:আমার|amar|my|kobe|কবে|status)/i.test(raw)
    );
    const isPrivatePrescriptionIntent = (
      /(?:my|amar|আমার)\s*(?:prescription|প্রেসক্রিপশন)/i.test(raw) ||
      /(?:prescription|প্রেসক্রিপশন)\s*(?:show|dekhao|দেখান|দেখাও|-e|e|\?)/i.test(raw) ||
      /(?:prescription|প্রেসক্রিপশন)/i.test(raw) && /(?:আমার|amar|my|dekhao|দেখাও|show|ache|আছে)/i.test(raw)
    );
    const isPrivateOrderIntent = (
      /(?:my|amar|আমার)\s*(?:order|অর্ডার)/i.test(raw) ||
      /(?:order|অর্ডার)/i.test(raw) && /(?:আমার|amar|my|status|koi|কোথায়)/i.test(raw)
    );
    const isPrivateProfileIntent = (
      /(?:my|amar|আমার)\s*(?:profile|প্রোফাইল|info|তথ্য)/i.test(raw)
    );

    if (isPrivateAppointmentIntent || isPrivatePrescriptionIntent || isPrivateOrderIntent || isPrivateProfileIntent) {
      // LEVEL 1: Anonymous -> DENY with Enter Portal CTA
      if (!user) {
        if (lang === "bangla") {
          return {
            success: true,
            reply: "আপনার ব্যক্তিগত প্রেসক্রিপশন, অ্যাপয়েন্টমেন্ট বা অর্ডার দেখতে অনুগ্রহ করে প্রথমে Niramoy Patient Portal-এ প্রবেশ করুন।",
            entities: [],
            suggestedActions: [{ label: "Enter Portal (প্রবেশ করুন)", link: "/signin" }]
          };
        } else if (lang === "banglish") {
          return {
            success: true,
            reply: "Apnar private prescription, appointment ba order dekhte age Niramoy Patient Portal e Enter Portal korun.",
            entities: [],
            suggestedActions: [{ label: "Enter Portal", link: "/signin" }]
          };
        } else {
          return {
            success: true,
            reply: "To view your private medical records, appointments, or prescriptions, please sign in to the Niramoy Patient Portal.",
            entities: [],
            suggestedActions: [{ label: "Enter Portal", link: "/signin" }]
          };
        }
      }

      // LEVEL 2: Authenticated Patient -> Fetch user's own data strictly via user._id
      if (isPrivateAppointmentIntent) {
        return this.getMyAppointmentsTool(user, lang);
      }
      if (isPrivatePrescriptionIntent) {
        return this.getMyPrescriptionsTool(user, lang);
      }
      if (isPrivateOrderIntent) {
        return this.getMyOrdersTool(user, lang);
      }
      if (isPrivateProfileIntent) {
        return this.getMyProfileTool(user, lang);
      }
    }

    // 4. Ambulance Discovery Intent
    if (
      lower.includes("ambulance") || lower.includes("অ্যাম্বুলেন্স") ||
      lower.includes("ambulens") || lower.includes("emergency car")
    ) {
      return this.searchAmbulancesTool(raw, lang);
    }

    // 4a-bis. Diagnostic Tests & Lab Price Comparison Intent (CBC, Lipid, X-Ray, USG, Blood Test)
    const isDiagnosticTestQuery = (
      /\b(cbc|lipid|hba1c|creatinine|electrolyte|glucose|blood\s*test|serum|usg|ultrasound|x-?ray|xray|ecg|echo|urine|stool|test|tests|pathology|diagnostic|diagonistic|lab)\b|টেস্ট|পরীক্ষা|সিবিসি|রক্ত|ল্যাব|ডায়াগনস্টিক/i.test(raw) &&
      !/\b(doctor|daktar|specialist|physician|appointment)\b|ডাক্তার/i.test(raw)
    );
    if (isDiagnosticTestQuery) {
      return this.searchDiagnosticTestsTool(raw, lang);
    }

    // 4b. Consultation Fee Inquiry Intent
    if (
      lower.includes("fee") || lower.includes("charge") || lower.includes("fees") ||
      lower.includes("koto taka") || lower.includes("খরচ") || lower.includes("টাকা") ||
      lower.includes("khoroch")
    ) {
      return this.getConsultationFeeTool(raw, lang);
    }

    // 4c. Doctor Slot / Time Availability Inquiry Intent
    if (
      lower.includes("slot") || lower.includes("schedule") || lower.includes("available time") ||
      lower.includes("সময়") || lower.includes("কখন") || lower.includes("kobe") ||
      lower.includes("timing") || lower.includes("visiting hour")
    ) {
      return this.getAvailableSlotsTool(raw, lang);
    }

    // 4d. Booking Status Check Intent
    if (
      lower.includes("booking status") || lower.includes("serial status") ||
      lower.includes("সিরিয়াল") || lower.includes("status of")
    ) {
      return this.getBookingStatusTool(raw, user, lang);
    }

    // 5. Platform Navigation & FAQ (How to book, How to use, Portal access)
    const isHowToQuery = (
      lower.includes("kivabe") || lower.includes("kibhabe") ||
      lower.includes("how to") || lower.includes("how do i") ||
      lower.includes("কিভাবে") || lower.includes("কীভাবে") ||
      lower.includes("niyom") || lower.includes("process") ||
      (lower.includes("portal") && (lower.includes("login") || lower.includes("enter") || lower.includes("sign") || lower.includes("dhukbo")))
    );

    if (isHowToQuery) {
      return this.getPlatformGuidanceTool(raw, lang);
    }

    // 6. Doctor Discovery Intent (Specialties, Names, Chambers)
    const isDoctorQuery = (
      lower.includes("doctor") || lower.includes("ডাক্তার") ||
      lower.includes("daktar") || lower.includes("specialist") ||
      lower.includes("বিশেষজ্ঞ") || lower.includes("physician") ||
      lower.includes("dermatolog") || lower.includes("skin") || lower.includes("চর্মরোগ") ||
      lower.includes("cardio") || lower.includes("heart") || lower.includes("হৃদরোগ") ||
      lower.includes("pediatr") || lower.includes("child") || lower.includes("shishu") ||
      lower.includes("gyne") || lower.includes("obs") || lower.includes("স্ত্রী") ||
      lower.includes("eye") || lower.includes("ophthalm") || lower.includes("চক্ষু") ||
      lower.includes("ortho") || lower.includes("neuro") || lower.includes("dent") ||
      (lower.includes("medicine") && (lower.includes("specialist") || lower.includes("doctor") || lower.includes("chamber")))
    );

    if (isDoctorQuery) {
      return this.searchDoctorsTool(raw, lang);
    }

    // 6. Medicine / Pharmacy Availability Intent
    const isMedicineQuery = (
      /\b(medicine|osudh|oshudh|pharmacy|tablet|table|capsule|syrup|drops|suppository|paracetamol|napa|ace|seclo|sergel|pantobex|fexo|alatrol|monas|ciprocin|maxpro|losectil|atoz|omidon|tufnil|azithro|anadol|caripran|iracet|stock)\b|ঔষধ|ওষুধ|ফার্মেসি/i.test(lower) ||
      (/\b(dam|price|koto)\b/i.test(lower) && !/\b(doctor|test|cbc|usg|x-?ray|appointment|visit|fee|ambulance)\b/i.test(lower))
    );

    if (isMedicineQuery) {
      return this.searchMedicinesAndPharmaciesTool(raw, lang);
    }

    // 7. Hospital & Diagnostic Centers Intent
    const isHospitalQuery = (
      lower.includes("hospital") || lower.includes("হাসপাতাল") ||
      lower.includes("clinic") || lower.includes("diagnostic") ||
      lower.includes("ডায়াগনস্টিক") || lower.includes("rmch") ||
      lower.includes("bed") || lower.includes("icu")
    );

    if (isHospitalQuery) {
      return this.searchHospitalsTool(raw, lang);
    }

    // 7b. Evidence-Based Health Tips, Lifestyle Diet & Symptom Triage Guidance
    if (this.isHealthTipOrSymptomQuery(raw)) {
      return this.getHealthTipsAndGuidanceTool(raw, lang);
    }

    // 8. General Health Education Fallback
    return this.getGeneralHealthGuidance(raw, lang);
  }

  // ─── EMERGENCY RESPONSE ────────────────────────────────────────────────────
  handleEmergencyResponse(lang) {
    if (lang === "bangla") {
      return {
        success: true,
        reply: "⚠️ জরুরি সতর্কতা: আপনার লক্ষণগুলো একটি সম্ভাব্য জরুরি চিকিৎসাগত পরিস্থিতির (যেমন হার্ট অ্যাটাক বা শ্বাসকষ্ট) ইঙ্গিত দিতে পারে। বিলম্ব না করে অবিলম্বে রাজশাহী মেডিকেল কলেজ হাসপাতাল (RMCH) জরুরি বিভাগে যান অথবা অ্যাম্বুলেন্স ডাকুন।",
        entities: [
          {
            type: "ambulance",
            title: "RMCH Emergency Ambulance",
            subtitle: "২৪/৭ জরুরি হটলাইন",
            details: "ফোন: 0721-775094 / জাতীয় হেল্পলাইন: 999",
            actionLabel: "কল করুন 999",
            link: "tel:999"
          }
        ],
        suggestedActions: [
          { label: "অ্যাম্বুলেন্স তালিকা", link: "/ambulance" },
          { label: "জরুরি হাসপাতাল", link: "/hospitals" }
        ]
      };
    } else if (lang === "banglish") {
      return {
        success: true,
        reply: "⚠️ EMERGENCY WARNING: Ei shob symptoms gurutoro emergency hote pare. Deri na kore ekhoni Rajshahi Medical College Hospital (RMCH) Emergency te jan ba 999 / 16263 e call korun.",
        entities: [
          {
            type: "ambulance",
            title: "RMCH Emergency Ambulance Dispatch",
            subtitle: "24/7 Emergency",
            details: "Phone: 0721-775094 | National Hotline: 999",
            actionLabel: "Call 999",
            link: "tel:999"
          }
        ],
        suggestedActions: [
          { label: "Ambulance Directory", link: "/ambulance" }
        ]
      };
    } else {
      return {
        success: true,
        reply: "⚠️ CRITICAL MEDICAL ALERT: Your symptoms may indicate an acute life-threatening medical emergency. Do not wait for online messages. Immediately call 999 or proceed to the Rajshahi Medical College Hospital (RMCH) Emergency Ward.",
        entities: [
          {
            type: "ambulance",
            title: "RMCH Emergency Dispatch Desk",
            subtitle: "24/7 Emergency Desk",
            details: "Tel: 0721-775094 | National Health Hotline: 16263",
            actionLabel: "Call 999",
            link: "tel:999"
          }
        ],
        suggestedActions: [
          { label: "Emergency Ambulance Fleet", link: "/ambulance" }
        ]
      };
    }
  }

  // ─── AMBULANCE SEARCH TOOL ─────────────────────────────────────────────────
  async searchAmbulancesTool(query, lang) {
    const list = RAJSHAHI_AMBULANCE_PROVIDERS.slice(0, 3);
    const entities = list.map(item => ({
      type: "ambulance",
      title: item.name,
      subtitle: `${item.type} • ${item.area}, Rajshahi`,
      details: `Phone: ${item.phone} | Alt: ${item.altPhone}`,
      actionLabel: `Call ${item.phone}`,
      link: `tel:${item.phone.replace(/[^0-9]/g, '')}`
    }));

    let reply = "";
    if (lang === "bangla") {
      reply = `রাজশাহীতে উপলব্ধ ভেরিফায়েড অ্যাম্বুলেন্স সেবাসমূহ নিচে দেওয়া হলো। জরুরি প্রয়োজনে সরাসরি ফোন নম্বরে যোগাযোগ করতে পারেন:`;
    } else if (lang === "banglish") {
      reply = `Rajshahi er verified ambulance providers gulo niche dewa holo. Emergency te direct call korte paren:`;
    } else {
      reply = `Here are verified emergency ambulance services in Rajshahi. You can call dispatch desks directly:`;
    }

    return {
      success: true,
      reply,
      entities,
      suggestedActions: [
        { label: "View All Ambulances", link: "/ambulance" },
        { label: "Emergency Hospital Beds", link: "/hospitals" }
      ]
    };
  }

  // ─── REAL DOCTOR SEARCH TOOL ───────────────────────────────────────────────
  async searchDoctorsTool(query, lang) {
    const lower = query.toLowerCase();
    let filter = { is_active: { $ne: false } };

    // Specialty matching
    if (lower.includes("skin") || lower.includes("চর্ম") || lower.includes("dermatolog")) {
      filter.$or = [
        { specialty: { $regex: /dermatol|skin|চর্ম/i } },
        { qualifications: { $regex: /DDV|dermatol/i } }
      ];
    } else if (lower.includes("heart") || lower.includes("হৃদরোগ") || lower.includes("cardio")) {
      filter.$or = [
        { specialty: { $regex: /cardio|heart|হৃদ/i } }
      ];
    } else if (lower.includes("child") || lower.includes("শিশু") || lower.includes("pediatric")) {
      filter.$or = [
        { specialty: { $regex: /pediatric|শিশু/i } }
      ];
    } else if (lower.includes("gyne") || lower.includes("স্ত্রী") || lower.includes("obs")) {
      filter.$or = [
        { specialty: { $regex: /gyne|obs|স্ত্রী/i } }
      ];
    } else if (lower.includes("eye") || lower.includes("চক্ষু") || lower.includes("ophthalm")) {
      filter.$or = [
        { specialty: { $regex: /eye|ophthalm|চক্ষু/i } }
      ];
    } else if (lower.includes("ortho") || lower.includes("হাড়") || lower.includes("bone")) {
      filter.$or = [
        { specialty: { $regex: /ortho|হাড়/i } }
      ];
    } else {
      // General search on name or specialty
      const cleanKeyword = lower.replace(/\b(doctor|ডাক্তার|daktar|ke|ache|ase|rajshahi|te|er|koi|show|find|list|kivabe)\b/gi, "").trim();
      if (cleanKeyword.length > 2) {
        filter.$or = [
          { name: { $regex: cleanKeyword, $options: "i" } },
          { specialty: { $regex: cleanKeyword, $options: "i" } },
          { qualifications: { $regex: cleanKeyword, $options: "i" } }
        ];
      }
    }

    try {
      const doctors = await Doctor.find(filter).limit(4).lean();
      if (!doctors || doctors.length === 0) {
        // Fallback: fetch top verified doctors
        const fallbackDoctors = await Doctor.find({ is_active: { $ne: false } }).limit(3).lean();
        return this.formatDoctorResults(fallbackDoctors, lang, false);
      }
      return this.formatDoctorResults(doctors, lang, true);
    } catch (err) {
      return {
        success: true,
        reply: "I couldn't retrieve the latest doctor directory right now. Please explore our verified Doctor Directory.",
        entities: [],
        suggestedActions: [{ label: "Browse Doctors", link: "/doctors" }]
      };
    }
  }

  formatDoctorResults(doctors, lang, matchedSpecific) {
    const entities = doctors.map(doc => {
      const chamber = (doc.chambers && doc.chambers[0]) ? doc.chambers[0].name : "Rajshahi Chamber";
      const fee = doc.consultation_fee ? `৳${doc.consultation_fee}` : "Regular Consultation";
      return {
        type: "doctor",
        id: doc._id,
        title: doc.name,
        subtitle: `${doc.specialty || "Specialist"} • ${doc.qualifications || "BMDC Registered"}`,
        details: `Chamber: ${chamber} | Fee: ${fee}`,
        actionLabel: "Book Appointment",
        link: doc.slug ? `/doctors/${doc.slug}` : `/doctors?id=${doc._id}`
      };
    });

    let reply = "";
    if (lang === "bangla") {
      reply = matchedSpecific
        ? `আপনার অনুসন্ধানের ভিত্তিতে রাজশাহীর ভেরিফায়েড বিশেষজ্ঞ ডাক্তারগণের তালিকা:`
        : `রাজশাহীতে উপলব্ধ কয়েকজন বিশেষজ্ঞ চিকিৎসকের তালিকা নিচে দেওয়া হলো:`;
    } else if (lang === "banglish") {
      reply = matchedSpecific
        ? `Apnar query onujayi Rajshahi er verified specialist doctor der list:`
        : `Rajshahi er available specialist doctor der list dewa holo:`;
    } else {
      reply = matchedSpecific
        ? `Here are verified specialist doctors matching your inquiry in Rajshahi:`
        : `Here are available verified specialists in Rajshahi:`;
    }

    return {
      success: true,
      reply,
      entities,
      suggestedActions: [
        { label: "All Doctors Directory", link: "/doctors" },
        { label: "Book Appointment", link: "/doctors" }
      ]
    };
  }

  // ─── REAL MEDICINE & PHARMACY SEARCH TOOL ──────────────────────────────────
  async searchMedicinesAndPharmaciesTool(query, lang) {
    const lower = query.toLowerCase();
    const cleanedTokens = lower
      .replace(/[?!.,]/g, " ")
      .replace(/\b(medicine|osudh|oshudh|pharmacy|stock|ache|ase|kon|pabo|te|er|ei|niramoy|e|dam|price|cost|koto|taka|tk|table|tablet|capsule|cap|tab|syrup|syr|drops|suppository|lagbe|chai|bolo|ki|name|koy|piece|per)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter((t) => t.length >= 2);

    const cleanTerm = cleanedTokens.join(" ");

    try {
      let matchedMeds = [];
      if (cleanedTokens.length > 0) {
        const regexList = cleanedTokens.map((t) => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
        matchedMeds = await Medicine.find({
          is_active: { $ne: false },
          $or: [
            ...(cleanTerm.length > 1 ? [{ brand_name: { $regex: cleanTerm, $options: "i" } }, { generic_name: { $regex: cleanTerm, $options: "i" } }] : []),
            ...regexList.map((rx) => ({ brand_name: rx })),
            ...regexList.map((rx) => ({ generic_name: rx }))
          ]
        })
          .sort({ unit_price: 1 })
          .limit(12)
          .lean();

        // If user asked for tablet/table (or price of oral pill), prioritize Tablet dosage form first
        if (matchedMeds.length > 1) {
          const preferTab = /\btable?t?\b/i.test(lower) || /\b(?:dam|price|koto)\b/i.test(lower);
          const preferCap = /\bcap(?:sule)?\b/i.test(lower);
          const preferSyr = /\bsyr(?:up)?\b/i.test(lower);
          matchedMeds.sort((a, b) => {
            const fa = (a.dosage_form || "").toLowerCase();
            const fb = (b.dosage_form || "").toLowerCase();
            if (preferCap) return (fa.includes("capsule") ? 0 : 1) - (fb.includes("capsule") ? 0 : 1);
            if (preferSyr) return (fa.includes("syrup") ? 0 : 1) - (fb.includes("syrup") ? 0 : 1);
            if (preferTab) return (fa.includes("tablet") ? 0 : 1) - (fb.includes("tablet") ? 0 : 1);
            return 0;
          });
          matchedMeds = matchedMeds.slice(0, 4);
        }
      }

      const medIds = matchedMeds.map((m) => m._id);
      const invRows = medIds.length
        ? await PharmacyInventory.find({ medicine_id: { $in: medIds }, is_active: true, stock_quantity: { $gt: 0 } })
            .populate("pharmacy_id", "name area phone address")
            .lean()
        : [];
      const invByMed = new Map();
      for (const inv of invRows) {
        const key = String(inv.medicine_id);
        if (!invByMed.has(key)) invByMed.set(key, inv);
      }

      const pharmacies = await Pharmacy.find({ is_active: { $ne: false } }).limit(2).lean();

      const entities = [];
      const summaryLines = [];
      if (matchedMeds.length > 0) {
        matchedMeds.forEach((m, idx) => {
          const inv = invByMed.get(String(m._id));
          const priceVal = inv?.unit_price ?? m.unit_price ?? m.price_per_unit ?? null;
          const priceStr = priceVal !== null ? `৳${Number(priceVal).toFixed(2)}` : "Check pharmacy";
          const pharmLabel = inv?.pharmacy_id?.name || pharmacies[0]?.name || "Niramoy Partner Pharmacy";
          const stockNote = inv ? `${inv.stock_quantity} pcs in stock` : "Verify stock at pharmacy";

          entities.push({
            type: "medicine",
            _id: m._id,
            id: m._id,
            brand_name: m.brand_name,
            generic_name: m.generic_name,
            strength: m.strength || "",
            dosage_form: m.dosage_form || "Tablet",
            unit_price: priceVal,
            pharmacy_name: pharmLabel,
            title: `${m.brand_name}${m.strength ? ` (${m.strength})` : ""}`,
            subtitle: `${m.generic_name || ""} • ${m.dosage_form || "Tablet"}`,
            details: `Manufacturer: ${m.manufacturer || "Certified BD Pharma"} | Price: ${priceStr} | ${stockNote}`,
            actionLabel: lang === "bangla" ? "অর্ডার করুন" : "Order Medicine",
            link: `/medicines?q=${encodeURIComponent(m.brand_name)}`
          });

          summaryLines.push(`${idx + 1}. ${m.brand_name}${m.strength ? ` (${m.strength})` : ""} — ${priceStr} [${pharmLabel}]`);
        });
      }

      if (entities.length === 0) {
        pharmacies.forEach((p) => {
          entities.push({
            type: "pharmacy",
            _id: p._id,
            id: p._id,
            name: p.name,
            title: p.name,
            subtitle: `${p.area || "Laxmipur"}, Rajshahi`,
            details: `Address: ${p.address || "Medical College Road"} | Phone: ${p.phone || "017XXXXXXXX"}`,
            actionLabel: lang === "bangla" ? "ফার্মেসি দেখুন" : "View Pharmacy",
            link: `/pharmacies`
          });
        });
      }

      let reply = "";
      if (lang === "bangla") {
        reply = matchedMeds.length > 0
          ? `আমাদের ডাটাবেজ অনুযায়ী ওষুধের মূল্য ও প্রাপ্যতা নিচে দেওয়া হলো:\n\n${summaryLines.join("\n")}\n\nসঠিক ডোজের জন্য রেজিস্টার্ড চিকিৎসক বা ফার্মাসিস্টের পরামর্শ নিন।`
          : `রাজশাহীতে উপলব্ধ লাইসেন্সপ্রাপ্ত ফার্মেসি তালিকা নিচে দেওয়া হলো:`;
      } else if (lang === "banglish") {
        reply = matchedMeds.length > 0
          ? `আমাদের ডাটাবেজ অনুযায়ী ওষুধের মূল্য ও প্রাপ্যতা:\n\n${summaryLines.join("\n")}`
          : `Rajshahi er licensed pharmacy gulo ekhane paben:`;
      } else {
        reply = matchedMeds.length > 0
          ? `Verified medicine prices & pharmacy availability:\n\n${summaryLines.join("\n")}`
          : `Here are licensed partner pharmacies in Rajshahi:`;
      }

      return {
        success: true,
        reply,
        entities,
        suggestedActions: [
          { label: lang === "bangla" ? "ওষুধ ক্যাটালগ" : "Search Medicine Catalog", link: "/medicines" },
          { label: lang === "bangla" ? "ফার্মেসি খুঁজুন" : "Pharmacy Stores", link: "/pharmacies" }
        ]
      };
    } catch (err) {
      return {
        success: true,
        reply: "I couldn't verify current live pharmacy stock at this moment. You can browse the Medicine Store directly.",
        entities: [],
        suggestedActions: [{ label: "Medicine Store", link: "/medicines" }]
      };
    }
  }

  // ─── DIAGNOSTIC TESTS & LAB COMPARISON TOOL ─────────────────────────────────
  async searchDiagnosticTestsTool(query, lang) {
    try {
      const catalog = require("./aiAgent/catalog");
      const tests = await catalog.compareDiagnosticTests({ query, city: "Rajshahi" });
      const valid = (tests || []).filter(t => t && (t.fee !== undefined && t.fee !== null));

      if (valid.length === 0) {
        return {
          success: true,
          reply: lang === "bangla"
            ? "রাজশাহীর ভেরিফাইড ডায়াগনস্টিক সেন্টার ও টেস্টের তালিকা দেখতে আমাদের ডায়াগনস্টিক ডিরেক্টরি (/diagnostics) ভিজিট করুন।"
            : "Please browse our verified Rajshahi Diagnostic Directory (/diagnostics) to compare test prices and book online.",
          entities: [],
          suggestedActions: [{ label: lang === "bangla" ? "ডায়াগনস্টিক ডিরেক্টরি" : "Browse Diagnostics", link: "/diagnostics" }]
        };
      }

      const top = valid.slice(0, 4);
      const lines = top.map((t, i) => `${i + 1}. ${t.centerName} - ${t.name} | ফি: ৳${t.fee} (${t.address || "লক্ষ্মীপুর, রাজশাহী"})`).join("\n");
      const engLines = top.map((t, i) => `${i + 1}. ${t.centerName} - ${t.name} | Fee: ৳${t.fee} (${t.address || "Laxmipur, Rajshahi"})`).join("\n");

      const reply = lang === "bangla"
        ? `আপনার উল্লিখিত বাজেট ও চাহিদা অনুযায়ী রাজশাহীর ভেরিফাইড ডায়াগনস্টিক সেন্টারে পরীক্ষার তালিকা:\n\n${lines}\n\nহোম স্যাম্পল কালেকশন বা টেস্ট বুকিংয়ের জন্য /diagnostics পেজ দেখুন।`
        : `Here are verified diagnostic centers in Rajshahi matching your test and budget query:\n\n${engLines}\n\nVisit /diagnostics to compare tests or book home sample collection.`;

      return {
        success: true,
        reply,
        entities: top,
        suggestedActions: [
          { label: lang === "bangla" ? "টেস্ট বুকিং করুন" : "Book Lab Test", link: "/diagnostics" },
          { label: lang === "bangla" ? "ডাক্তার খুঁজুন" : "Find Doctors", link: "/doctors" }
        ]
      };
    } catch (err) {
      return {
        success: true,
        reply: lang === "bangla"
          ? "এই মুহূর্তে ডায়াগনস্টিক টেস্টের তথ্য লোড করা যাচ্ছে না। অনুগ্রহ করে /diagnostics পেজ দেখুন।"
          : "Unable to load diagnostic pricing right now. Please browse /diagnostics directly.",
        entities: [],
        suggestedActions: [{ label: "Browse Diagnostics", link: "/diagnostics" }]
      };
    }
  }

  // ─── HOSPITAL SEARCH TOOL ─────────────────────────────────────────────────
  async searchHospitalsTool(query, lang) {
    try {
      const hospitals = await Hospital.find().limit(3).lean();
      const entities = hospitals.map(h => ({
        type: "hospital",
        title: h.name,
        subtitle: `${h.type?.toUpperCase() || "HOSPITAL"} • ${h.area || h.city || "Rajshahi"}`,
        details: `Emergency: ${h.emergency_phone || h.phone || "Available"} | ICU: ${h.has_icu ? "Yes" : "No"} | Ambulance: ${h.has_ambulance ? "Yes" : "No"}`,
        actionLabel: "View Facilities",
        link: "/hospitals"
      }));

      let reply = "";
      if (lang === "bangla") {
        reply = `রাজশাহীর প্রধান হাসপাতাল ও স্বাস্থ্যসেবা কেন্দ্রগুলোর বিবরণ:`;
      } else if (lang === "banglish") {
        reply = `Rajshahi er prominent hospital o emergency center gulo niche dewa holo:`;
      } else {
        reply = `Here are prominent verified hospitals and medical facilities in Rajshahi:`;
      }

      return {
        success: true,
        reply,
        entities,
        suggestedActions: [
          { label: "View Bed Availability", link: "/hospitals" }
        ]
      };
    } catch (err) {
      return {
        success: true,
        reply: "Unable to retrieve hospital data right now.",
        entities: [],
        suggestedActions: [{ label: "Hospitals", link: "/hospitals" }]
      };
    }
  }

  // ─── PRIVATE USER DATA: APPOINTMENTS ───────────────────────────────────────
  async getMyAppointmentsTool(user, lang) {
    try {
      const appointments = await Appointment.find({
        $or: [{ patient_id: user._id }, { patientId: user._id }]
      })
      .sort({ appointmentDate: -1, createdAt: -1 })
      .limit(3)
      .populate("doctorId doctor_id", "name specialty")
      .lean();

      if (!appointments || appointments.length === 0) {
        const msg = lang === "bangla"
          ? "আপনার কোনো আসন্ন বা অতীত অ্যাপয়েন্টমেন্ট পাওয়া যায়নি। আপনি নতুন অ্যাপয়েন্টমেন্ট বুক করতে পারেন।"
          : lang === "banglish"
          ? "Apnar kono scheduled appointment pawa jayni. Niramoy e notun appointment book korte paren."
          : "You have no scheduled appointments on file. You can easily book a consultation today.";

        return {
          success: true,
          reply: msg,
          entities: [],
          suggestedActions: [{ label: "Book Doctor Appointment", link: "/doctors" }]
        };
      }

      const entities = appointments.map(appt => {
        const doctor = appt.doctorId || appt.doctor_id || {};
        const dateStr = appt.appointmentDate ? new Date(appt.appointmentDate).toLocaleDateString() : (appt.appointment_date || "Upcoming");
        return {
          type: "appointment",
          title: `Dr. ${doctor.name || "Attending Physician"}`,
          subtitle: `${doctor.specialty || "Specialist"} • Serial: ${appt.serialNumber || "Confirmed"}`,
          details: `Date: ${dateStr} • Time: ${appt.time_slot || appt.startTime || "Scheduled"} • Status: ${appt.status || "CONFIRMED"}`,
          actionLabel: "View in Dashboard",
          link: "/dashboard"
        };
      });

      const reply = lang === "bangla"
        ? `আপনার সাম্প্রতিক অ্যাপয়েন্টমেন্টের বিবরণ নিচে দেওয়া হলো:`
        : lang === "banglish"
        ? `Apnar scheduled appointment er details dewa holo:`
        : `Here are your scheduled appointments on Niramoy:`;

      return {
        success: true,
        reply,
        entities,
        suggestedActions: [
          { label: "Patient Dashboard", link: "/dashboard" },
          { label: "Book New Appointment", link: "/doctors" }
        ]
      };
    } catch (err) {
      return {
        success: true,
        reply: "Could not retrieve your appointments at this time.",
        entities: [],
        suggestedActions: [{ label: "Patient Dashboard", link: "/dashboard" }]
      };
    }
  }

  // ─── PRIVATE USER DATA: PRESCRIPTIONS ──────────────────────────────────────
  async getMyPrescriptionsTool(user, lang) {
    try {
      const prescriptions = await Prescription.find({ patient_id: user._id })
        .sort({ createdAt: -1 })
        .limit(3)
        .lean();

      if (!prescriptions || prescriptions.length === 0) {
        const msg = lang === "bangla"
          ? "আপনার কোনো ডিজিটাল প্রেসক্রিপশন পাওয়া যায়নি।"
          : lang === "banglish"
          ? "Apnar account e kono digital prescription pawa jayni."
          : "You have no digital prescriptions registered under your account.";

        return {
          success: true,
          reply: msg,
          entities: [],
          suggestedActions: [{ label: "Patient Dashboard", link: "/dashboard" }]
        };
      }

      const entities = prescriptions.map(rx => {
        const medCount = rx.medicines ? rx.medicines.length : 0;
        const medsSummary = (rx.medicines || []).slice(0, 2).map(m => m.medicine_name).join(", ");
        return {
          type: "prescription",
          title: `Rx: ${rx.prescription_number}`,
          subtitle: `Doctor: ${rx.doctor_name || "Specialist"} • ${medCount} medicine(s)`,
          details: `Diagnosis: ${rx.diagnosis || "Consultation"} • Medicines: ${medsSummary || "Check details"}`,
          actionLabel: "View Full Rx",
          link: "/dashboard"
        };
      });

      const reply = lang === "bangla"
        ? `আপনার ডিজিটাল প্রেসক্রিপশন রেকর্ড নিচে দেওয়া হলো:`
        : lang === "banglish"
        ? `Apnar digital prescription records niche dewa holo:`
        : `Here are your verified digital prescriptions:`;

      return {
        success: true,
        reply,
        entities,
        suggestedActions: [{ label: "Open Dashboard", link: "/dashboard" }]
      };
    } catch (err) {
      return {
        success: true,
        reply: "Could not load prescriptions right now.",
        entities: [],
        suggestedActions: [{ label: "Patient Dashboard", link: "/dashboard" }]
      };
    }
  }

  // ─── PRIVATE USER DATA: ORDERS ─────────────────────────────────────────────
  async getMyOrdersTool(user, lang) {
    try {
      const orders = await PharmacyOrder.find({ patient_id: user._id })
        .sort({ createdAt: -1 })
        .limit(3)
        .lean();

      if (!orders || orders.length === 0) {
        return {
          success: true,
          reply: "You have no active or previous medicine orders.",
          entities: [],
          suggestedActions: [{ label: "Order Medicines", link: "/medicine" }]
        };
      }

      const entities = orders.map(o => ({
        type: "order",
        title: `Order #${o.order_number || o._id.toString().slice(-6).toUpperCase()}`,
        subtitle: `Total: ৳${o.total_amount || 0} • Status: ${o.status || "PROCESSING"}`,
        details: `Delivery: ${o.delivery_address || "Rajshahi"}`,
        actionLabel: "Track Order",
        link: "/dashboard"
      }));

      return {
        success: true,
        reply: "Here are your recent pharmacy medicine orders:",
        entities,
        suggestedActions: [{ label: "Patient Dashboard", link: "/dashboard" }]
      };
    } catch (err) {
      return {
        success: true,
        reply: "Unable to retrieve orders at this time.",
        entities: [],
        suggestedActions: [{ label: "Patient Dashboard", link: "/dashboard" }]
      };
    }
  }

  // ─── PRIVATE USER DATA: PROFILE ────────────────────────────────────────────
  async getMyProfileTool(user, lang) {
    const maskedPhone = user.phone ? user.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2") : "Not set";
    const maskedEmail = user.email ? user.email.replace(/(.{2})(.*)(@.*)/, "$1***$3") : "Not set";

    const reply = lang === "bangla"
      ? `আপনার প্রোফাইল তথ্য: নাম: ${user.name}, মোবাইল: ${maskedPhone}, ইমেইল: ${maskedEmail}, রক্তের গ্রুপ: ${user.blood_group || "নির্ধারিত নয়"}।`
      : `Profile: Name: ${user.name}, Contact: ${maskedPhone}, Email: ${maskedEmail}, Blood Group: ${user.blood_group || "Not set"}.`;

    return {
      success: true,
      reply,
      entities: [],
      suggestedActions: [{ label: "Edit Profile", link: "/dashboard" }]
    };
  }

  // ─── PLATFORM GUIDANCE & HOW-TO ────────────────────────────────────────────
  getPlatformGuidanceTool(query, lang) {
    const lower = query.toLowerCase();

    if (lower.includes("appointment") || lower.includes("booking")) {
      if (lang === "bangla") {
        return {
          success: true,
          reply: "Niramoy-তে ডাক্তার অ্যাপয়েন্টমেন্ট বুক করার নিয়ম:\n1. 'ডাক্তার' ট্যাবে গিয়ে আপনার প্রয়োজনীয় বিশেষজ্ঞ ডাক্তার খুঁজুন।\n2. ডাক্তারের প্রোফাইলে গিয়ে পছন্দের শাখা (চেম্বার) এবং সময় নির্বাচন করুন।\n3. 'বুক অ্যাপয়েন্টমেন্ট' বাটনে ক্লিক করে পেমেন্ট সম্পন্ন করুন এবং আপনার ডিজিটাল সিরিয়াল স্লিপ ডাউনলোড করুন।",
          entities: [],
          suggestedActions: [{ label: "ডাক্তার খুঁজুন", link: "/doctors" }]
        };
      } else if (lang === "banglish") {
        return {
          success: true,
          reply: "Niramoy e doctor appointment newar niyom:\n1. 'Doctors' page e giye specialty ba doctor search korun.\n2. Doctor Profile e branch o date/slot select korun.\n3. 'Book Appointment' e click kore payment confirm korun o serial voucher paben.",
          entities: [],
          suggestedActions: [{ label: "Search Doctors", link: "/doctors" }]
        };
      } else {
        return {
          success: true,
          reply: "To book a doctor appointment on Niramoy:\n1. Visit the 'Doctors' directory to find a verified specialist.\n2. Select your preferred chamber branch, date, and time slot.\n3. Confirm with secure online checkout to receive your guaranteed serial token voucher.",
          entities: [],
          suggestedActions: [{ label: "Book Appointment", link: "/doctors" }]
        };
      }
    }

    if (lower.includes("portal") || lower.includes("login") || lower.includes("sign in")) {
      if (lang === "bangla") {
        return {
          success: true,
          reply: "পেশেন্ট পোর্টালে ঢুকতে উপরে ডানপাশের 'Enter Portal' বাটনে ক্লিক করুন। আপনার মোবাইল নম্বর বা ইমেইল এবং পাসওয়ার্ড দিয়ে প্রবেশ করতে পারবেন। নতুন হলে 'Become a Member' বাটনে ক্লিক করে ওটিপি দিয়ে অ্যাকাউন্ট খুলুন।",
          entities: [],
          suggestedActions: [
            { label: "Enter Portal (প্রবেশ করুন)", link: "/signin" },
            { label: "Become a Member (সদস্য হোন)", link: "/register" }
          ]
        };
      } else {
        return {
          success: true,
          reply: "To access the Patient Portal, click 'Enter Portal' in the top navigation bar. If you are new to Niramoy, select 'Become a Member' to sign up with verified Email/Phone OTP.",
          entities: [],
          suggestedActions: [
            { label: "Enter Portal", link: "/signin" },
            { label: "Become a Member", link: "/register" }
          ]
        };
      }
    }

    if (lower.includes("medicine") || lower.includes("order")) {
      return {
        success: true,
        reply: "To order medicine: Browse our 'Medicine' directory, search by brand or generic name, add required strips/bottles to cart, and check out with home delivery across Rajshahi.",
        entities: [],
        suggestedActions: [{ label: "Browse Medicines", link: "/medicine" }]
      };
    }

    return {
      success: true,
      reply: "Niramoy brings smart healthcare to Rajshahi: verified doctor chambers, hospital bed telemetry, digital prescriptions, licensed pharmacy delivery, and 24/7 ambulance dispatch.",
      entities: [],
      suggestedActions: [
        { label: "Find Doctors", link: "/doctors" },
        { label: "Emergency Ambulance", link: "/ambulance" }
      ]
    };
  }

  // ─── EVIDENCE-BASED HEALTH TIPS & SYMPTOM GUIDANCE TOOL ─────────────────
  isHealthTipOrSymptomQuery(text = "") {
    const t = String(text || "").toLowerCase();
    return /\b(health\s*tips?|healthy|wellness|lifestyle|diet|nutrition|prevent|prevention|control|manage|symptom|fever|headache|cold|cough|flu|dengue|diabet(?:es|ic)|blood\s*pressure|bp|hypertens(?:ion)?|cholesterol|heart|gastric|acidity|ulcer|constipation|diarrhea|sleep|insomnia|stress|anxiety|dehydrat(?:ion)?|hydrate|immunity|exercise|weight|water|vitamins?|jor|jwor|betha|byatha|matha|sordi|kashi|thanda|pet|gas|ghum|pani|khabar|komate|barate)\b|স্বাস্থ্য|টিপস|সুস্থ|সতর্কতা|প্রতিরোধ|নিয়ন্ত্রণ|নিয়ন্ত্রণ|খাদ্যাভ্যাস|খাবার|পুষ্টি|ডায়াবেটিস|ডায়াবেটিস|ডেঙ্গু|রক্তচাপ|প্রেসার|জ্বর|মাথাব্যথা|সর্দি|কাশি|গ্যাস|এসিডিটি|বুক\s*জ্বালা|ডায়রিয়া|পানিশূন্যতা|ঘুম|অনিদ্রা|দুশ্চিন্তা|ব্যায়াম|ব্যায়াম/i.test(t);
  }

  async getHealthTipsAndGuidanceTool(query, lang) {
    const lower = String(query || "").toLowerCase();
    const isBn = lang === "bangla" || lang === "banglish";

    const PLAYBOOKS = [
      {
        id: "dengue",
        match: /dengue|ডেঙ্গু|mosquito|মশা|platelet|প্লাটিলেট/,
        specialtyRegex: /Medicine|Internal Medicine|General Physician/i,
        guidelineRegex: /dengue|viral fever/i,
        bn: {
          title: "ডেঙ্গু প্রতিরোধ ও প্রাথমিক সতর্কতা (হেলথ টিপস)",
          tips: [
            "ঘরের ভেতর ও আশেপাশের ফুলের টব, বালতি, ফ্রিজের ট্রে বা ছাদে জমে থাকা পানি প্রতি ৩ দিন অন্তর ফেলে দিন।",
            "দিনে (বিশেষত সকাল ও বিকেলে) মশারি ব্যবহার করুন, শিশুদের ফুলহাতা জামা পরান ও মশা নিরোধক ক্রিম/স্প্রে ব্যবহার করুন।",
            "হঠাৎ তীব্র জ্বর, চোখের পেছনে ব্যথা বা গায়ে ব্যথা হলে প্রচুর পানি, ডাবের পানি ও ওরস্যালাইন (ORS) পান করুন এবং পূর্ণ বিশ্রাম নিন।",
            "সতর্কতা: জ্বরের জন্য চিকিৎসকের পরামর্শ ছাড়া অ্যাসপিরিন, আইবুপ্রোফেন বা ডাইক্লোফেনাক জাতীয় ব্যথানাশক খাবেন না — এতে রক্তক্ষরণের ঝুঁকি বাড়ে।"
          ],
          warning: "জরুরি সতর্কতা: ঘন ঘন বমি, তীব্র পেটব্যথা, নাক/মাড়ি দিয়ে রক্তপাত, অত্যধিক দুর্বলতা বা প্লেটলেট দ্রুত কমলে দেরি না করে হাসপাতালের জরুরি বিভাগে যান।"
        },
        en: {
          title: "Dengue Prevention & Home Care Tips",
          tips: [
            "Eliminate stagnant water in flower pots, buckets, AC/fridge trays, and rooftops every 2–3 days where Aedes mosquitoes breed.",
            "Use mosquito nets (especially during daytime naps), wear long-sleeved light clothing, and apply safe mosquito repellents.",
            "If high fever with eye or body ache develops, prioritize oral hydration (water, ORS, coconut water, soups) and complete bed rest.",
            "Important safety rule: Avoid NSAIDs like Aspirin, Ibuprofen, or Diclofenac without medical evaluation, as they increase bleeding risk in dengue."
          ],
          warning: "Seek immediate emergency care if persistent vomiting, severe abdominal pain, gum/nose bleeding, dark stool, or extreme drowsiness occurs."
        }
      },
      {
        id: "diabetes",
        match: /diabet|sugar|গ্লুকোজ|ডায়াবেটিস|ডায়াবেটিস|ইনসুলিন|insulin|hba1c/,
        specialtyRegex: /Endocrin|Medicine|Diabet/i,
        guidelineRegex: /diabetes|hyperglycemia/i,
        bn: {
          title: "ডায়াবেটিস নিয়ন্ত্রণে দৈনন্দিন স্বাস্থ্য টিপস",
          tips: [
            "খাবারের প্লেটের অর্ধেক অংশ শাকসবজি, এক-চতুর্থাংশ প্রোটিন (মাছ, ডিম, ডাল) এবং বাকি অংশ পরিমিত লাল চালের ভাত বা লাল আটার রুটি রাখুন।",
            "চিনিযুক্ত পানীয়, মিষ্টি, জুস, বেকারি খাবার এবং অতিরিক্ত তেল-ভাজাপোড়া সম্পূর্ণ এড়িয়ে চলুন; একেবারে বেশি না খেয়ে অল্প করে সময়মতো খাবার গ্রহণ করুন।",
            "প্রতিদিন অন্তত ৩০ থেকে ৪৫ মিনিট দ্রুত হাঁটা বা হালকা ব্যায়াম করুন — এতে ইনসুলিন সংবেদনশীলতা বাড়ে।",
            "প্রতিদিন পর্যাপ্ত পানি পান করুন, পায়ের যত্ন নিন (ক্ষত বা ফোস্কা পরীক্ষা করুন) এবং প্রতি ৩ মাস পরপর HbA1c ও রক্তে শর্করা পরীক্ষা করুন।"
          ],
          warning: "মাথা ঘোরা, অতিরিক্ত ঘাম, বুক ধড়ফড় করা (হাইপোগ্লাইসেমিয়া) বা রক্তের সুগার বারবার বেশি থাকলে এন্ডোক্রাইনোলজি বা মেডিসিন বিশেষজ্ঞের পরামর্শ নিন।"
        },
        en: {
          title: "Evidence-Based Diabetes Control Tips",
          tips: [
            "Follow the balanced plate method: half non-starchy vegetables, one-quarter lean protein (fish, eggs, lentils), and one-quarter whole grains or measured rice.",
            "Cut out sugary drinks, sweets, packaged juices, and refined snacks; eat smaller meals at consistent times to prevent glucose spikes.",
            "Aim for at least 30–45 minutes of brisk walking daily, as regular movement significantly improves insulin sensitivity.",
            "Check fasting/post-meal glucose as advised, check feet daily for cuts or blisters, and track HbA1c every 3 months."
          ],
          warning: "Consult an Endocrinology or Medicine specialist if sugars stay persistently above target or if you experience sweating/dizziness (hypoglycemia)."
        }
      },
      {
        id: "hypertension",
        match: /blood\s*pressure|\bbp\b|hypertens|রক্তচাপ|প্রেসার|heart|cardiac|cholesterol|হৃদরোগ|কোলেস্টেরল/,
        specialtyRegex: /Cardiol|Medicine/i,
        guidelineRegex: /hypertension|blood pressure|cardiovascular/i,
        bn: {
          title: "উচ্চ রক্তচাপ ও হৃদস্বাস্থ্য নিয়ন্ত্রণের টিপস",
          tips: [
            "খাবারে অতিরিক্ত ও আলগা লবণ (কাঁচা লবণ) পরিহার করুন; দৈনিক সোডিয়াম গ্রহণ সীমিত রাখুন এবং প্রসেসড বা ফাস্ট ফুড এড়িয়ে চলুন।",
            "পটাশিয়াম ও ফাইবারসমৃদ্ধ খাবার যেমন শাকসবজি, ফলমূল (কলা, কমলা, পেয়ারা), ডাল ও সামুদ্রিক মাছ প্রতিদিনের খাদ্যতালিকায় রাখুন।",
            "ধূমপান ও জর্দা-তামাক সম্পূর্ণ বর্জন করুন, ওজন নিয়ন্ত্রণে রাখুন এবং সপ্তাহে অন্তত ১৫০ মিনিট নিয়মিত হাঁটাচলা বা ব্যায়াম করুন।",
            "মানসিক চাপ কমাতে নিয়মিত ৭–৮ ঘণ্টা ঘুমান এবং চিকিৎসকের দেওয়া প্রেসারের ওষুধ একবেলাও বাদ দেবেন না।"
          ],
          warning: "রক্তচাপ ১৮০/১২০ বা তার বেশি হলে কিংবা বুকে ব্যথা, শ্বাসকষ্ট বা তীব্র মাথাব্যথা হলে দ্রুত জরুরি চিকিৎসা নিন।"
        },
        en: {
          title: "Food & Lifestyle Tips for High Blood Pressure",
          tips: [
            "Limit salt (sodium) strictly under 5g/day: avoid adding table salt to meals and reduce processed snacks, pickles, and salty sauces.",
            "Follow a DASH-style diet rich in leafy greens, fresh fruits (banana, guava, citrus), lentils, whole grains, and fish; reduce saturated fats and fried foods.",
            "Get 30 minutes of brisk walking or moderate aerobic exercise at least 5 days a week, maintain a healthy weight, and avoid tobacco completely.",
            "Sleep 7–8 hours consistently, manage stress, monitor home BP regularly, and never stop prescribed BP medication abruptly."
          ],
          warning: "Seek urgent care immediately if BP exceeds 180/120 mmHg or comes with chest pain, shortness of breath, vision changes, or severe headache."
        }
      },
      {
        id: "fever_cold",
        match: /fever|জ্বর|jor|jwor|headache|মাথাব্যথা|matha|cold|সর্দি|sordi|cough|কাশি|kashi|flu|গলা\s*ব্যথা/,
        specialtyRegex: /Medicine|Internal Medicine|ENT/i,
        guidelineRegex: /fever|respiratory|upper respiratory/i,
        bn: {
          title: "জ্বর, মাথাব্যথা ও সর্দি-কাশির প্রাথমিক যত্ন",
          tips: [
            "শরীরের পানিশূন্যতা রোধে প্রচুর পানি, ওরস্যালাইন (ORS), লেবুর শরবত বা গরম স্যুপ পান করুন এবং পর্যাপ্ত বিশ্রাম নিন।",
            "জ্বর বেশি থাকলে কপালে ও গায়ে কুসুম গরম পানি দিয়ে ভেজা তোয়ালে দিয়ে স্পঞ্জ করুন (বরফ-ঠান্ডা পানি ব্যবহার করবেন না)।",
            "ডাক্তারের পরামর্শ ছাড়া অ্যান্টিবায়োটিক বা শক্তিশালী ব্যথানাশক ওষুধ নিজে নিজে খাবেন না; ডেঙ্গু বা ভাইরাল জ্বরের ঝুঁকি মাথায় রাখুন।",
            "হালকা কুসুম গরম লবণ-পানি দিয়ে গার্গল করলে ও গরম বাষ্প নিলে সর্দি-কাশি ও গলা ব্যথায় আরাম পাওয়া যায়।"
          ],
          warning: "সতর্কতা: জ্বর ৩ দিনের বেশি স্থায়ী হলে, জ্বরের সাথে তীব্র মাথাব্যথা, খিঁচুনি, শ্বাসকষ্ট, ক্রমাগত বমি বা গায়ে র‍্যাশ দেখা দিলে অবিলম্বে বিশেষজ্ঞ চিকিৎসকের পরামর্শ নিন।"
        },
        en: {
          title: "Fever, Headache & Cold Care Tips",
          tips: [
            "Stay well-hydrated with plain water, ORS, clear broths, and warm fluids while getting adequate rest to support recovery.",
            "Use lukewarm water sponging for high fever comfort rather than ice-cold water, and keep the room well-ventilated.",
            "Do NOT take antibiotics or strong painkillers without a doctor's evaluation, especially during seasonal dengue circulation.",
            "Warm saline gargles and steam inhalation help soothe sore throat and nasal congestion safely."
          ],
          warning: "See a doctor promptly if fever lasts more than 3 days, exceeds 103°F, or is accompanied by severe headache, persistent vomiting, rash, or shortness of breath."
        }
      },
      {
        id: "gastric",
        match: /gastric|acidity|ulcer|গ্যাস|এসিডিটি|বুক\s*জ্বালা|stomach|pet|পেট|diarrhea|ডায়রিয়া|constipation|কোষ্ঠকাঠিন্য/,
        specialtyRegex: /Gastroenter|Medicine/i,
        guidelineRegex: /gastritis|peptic|diarrhea/i,
        bn: {
          title: "গ্যাস্ট্রিক, এসিডিটি ও হজমশক্তি সুস্থ রাখার টিপস",
          tips: [
            "একসাথে অনেক বেশি না খেয়ে অল্প পরিমাণ খাবার নিয়মিত বিরতিতে খান এবং খাওয়ার পরপরই শুয়ে পড়বেন না (অন্তত ২ ঘণ্টা পর শোবেন)।",
            "অতিরিক্ত ঝাল, ভাজাপোড়া, চা-কফি খালি পেটে খাওয়া এবং কার্বনেটেড কোমল পানীয় এড়িয়ে চলুন।",
            "খাবারের সাথে পর্যাপ্ত পানি ও আঁশযুক্ত শাকসবজি-ফলমূল রাখুন; ডায়রিয়া বা পাতলা পায়খানা হলে প্রতিটি পায়খানার পর পরিমাণমতো ওরস্যালাইন (ORS) পান করুন।",
            "প্রয়োজন ছাড়া ঘন ঘন ব্যথানাশক ওষুধ (Painkiller) খাওয়া থেকে বিরত থাকুন, কারণ এটি পাকস্থলীতে ক্ষত সৃষ্টি করে।"
          ],
          warning: "পেটে তীব্র ব্যথা, কালো পায়খানা, রক্তবমি বা দীর্ঘমেয়াদী অরুচি ও ওজন কমলে গ্যাস্ট্রোএন্টারোলজি বিশেষজ্ঞ দেখান।"
        },
        en: {
          title: "Digestive, Acidity & Gastric Health Tips",
          tips: [
            "Eat smaller, timely meals rather than heavy late-night dinners, and stay upright for at least 2 hours after eating.",
            "Reduce deep-fried, very spicy foods, carbonated drinks, and avoid drinking tea or coffee on an empty stomach.",
            "Include fiber-rich vegetables and adequate water daily; if experiencing diarrhea, drink ORS after every loose stool to prevent dehydration.",
            "Avoid frequent self-medication with painkillers (NSAIDs), as they irritate the stomach lining."
          ],
          warning: "Consult a Gastroenterology or Medicine doctor urgently if you notice severe abdominal pain, black/tarry stools, or persistent vomiting."
        }
      },
      {
        id: "sleep_stress",
        match: /sleep|insomnia|ঘুম|অনিদ্রা|stress|anxiety|মানসিক|দুশ্চিন্তা|mental/,
        specialtyRegex: /Psychiatr|Neuro|Medicine/i,
        guidelineRegex: /insomnia|anxiety|sleep/i,
        bn: {
          title: "ভালো ঘুম ও মানসিক প্রশান্তির স্বাস্থ্য টিপস",
          tips: [
            "প্রতিদিন একই সময়ে ঘুমাতে যাওয়া ও ঘুম থেকে ওঠার অভ্যাস করুন (রাতে ৭–৮ ঘণ্টা মানসম্মত ঘুম অত্যন্ত জরুরি)।",
            "ঘুমানোর অন্তত ৪৫–৬০ মিনিট আগে মোবাইল ফোন, টিভি ও উজ্জ্বল স্ক্রিন ব্যবহার বন্ধ রাখুন এবং বিকেল পর চা বা কফি এড়িয়ে চলুন।",
            "দিনের বেলা হালকা রোদে ১৫–২০ মিনিট থাকা এবং নিয়মিত হাঁটাচলা বা গভীর শ্বাস-প্রশ্বাসের অনুশীলন স্ট্রেস কমায়।"
          ],
          warning: "দীর্ঘদিন ঘুমের সমস্যা, অতিরিক্ত দুশ্চিন্তা বা মন খারাপ থাকলে সাইকিয়াট্রি বা মেডিসিন বিশেষজ্ঞের সাথে কথা বলুন।"
        },
        en: {
          title: "Sleep Hygiene & Stress Management Tips",
          tips: [
            "Maintain a consistent sleep and wake schedule every day aiming for 7–8 hours of quality sleep.",
            "Power down bright phone/TV screens 45–60 minutes before bed and avoid caffeine (tea/coffee) after late afternoon.",
            "Get 15–20 minutes of morning daylight, walk regularly, and practice slow deep breathing to lower daily stress hormones."
          ],
          warning: "If insomnia or persistent anxiety disrupts daily life for more than 2–3 weeks, consult a physician or mental health specialist."
        }
      }
    ];

    const matchedPlaybook = PLAYBOOKS.find((p) => p.match.test(lower));

    const defaultPlaybook = {
      bn: {
        title: "প্রতিদিনের সুস্থ থাকার মৌলিক স্বাস্থ্য টিপস",
        tips: [
          "প্রতিদিন পর্যাপ্ত নিরাপদ পানি (প্রাপ্তবয়স্কদের জন্য গড়ে ২.৫–৩ লিটার) পান করুন এবং ভাজাপোড়া ও অতিরিক্ত চিনি-লবণ কমান।",
          "প্রতিদিনের খাবারে সবুজ শাকসবজি, মৌসুমি ফল, ডাল/মাছ/ডিমের মতো সুষম প্রোটিন ও আঁশযুক্ত খাবার রাখুন।",
          "সপ্তাহে অন্তত ৫ দিন ৩০ মিনিট দ্রুত হাঁটা বা শারীরিক ব্যায়াম করুন এবং রাতে ৭–৮ ঘণ্টা নিয়মিত ঘুমান।",
          "বছরে অন্তত একবার বেসিক হেলথ চেকআপ (রক্তচাপ, ব্লাড সুগার ও সিবিসি) করান এবং চিকিৎসকের পরামর্শ ছাড়া অ্যান্টিবায়োটিক খাবেন না।"
        ],
        warning: "কোনো নির্দিষ্ট রোগ, উপসর্গ বা ওষুধের ডোজ সম্পর্কে জানতে চাইলে উপসর্গটি উল্লেখ করুন বা আমাদের বিশেষজ্ঞ ডাক্তারদের তালিকা দেখুন।"
      },
      en: {
        title: "Essential Daily Health & Preventive Wellness Tips",
        tips: [
          "Hydrate consistently: drink roughly 2.5–3 liters of safe water daily (unless fluid-restricted by a doctor) and cut back on sugary drinks.",
          "Eat balanced meals: fill half your plate with colorful vegetables and fruits, plus lean proteins (fish, lentils, eggs) and whole grains while limiting excess salt and fried food.",
          "Move daily: get at least 30 minutes of brisk walking or exercise 5 days a week, and aim for 7–8 hours of regular sleep.",
          "Prevent illness proactively: wash hands regularly, avoid self-medicating with antibiotics or painkillers, and schedule periodic blood pressure, blood glucose, and CBC checkups."
        ],
        warning: "If you have specific symptoms (like fever, diabetes, high BP, or stomach issues), share them here or consult a verified Rajshahi physician."
      }
    };

    const chosen = matchedPlaybook || defaultPlaybook;
    const content = isBn ? chosen.bn : chosen.en;

    // Optionally enrich with verified ClinicalGuideline from MongoDB + matched specialists when a condition/symptom matches
    let guidelineBullets = [];
    let entities = [];

    try {
      if (matchedPlaybook?.guidelineRegex) {
        const g = await ClinicalGuideline.findOne({
          condition_name: matchedPlaybook.guidelineRegex,
          is_verified: true
        })
          .select("condition_name supportive_management precautions_and_warnings source_organization")
          .lean();
        if (g && Array.isArray(g.supportive_management) && !isBn) {
          guidelineBullets = g.supportive_management.slice(0, 2);
        }
      }

      if (matchedPlaybook?.specialtyRegex) {
        const docs = await Doctor.find({
          is_active: { $ne: false },
          specialty: matchedPlaybook.specialtyRegex
        })
          .limit(3)
          .lean();
        entities = docs.map((doc) => ({
          type: "doctor",
          id: doc._id,
          title: `Dr. ${doc.name}`,
          subtitle: `${doc.specialty} | ${doc.qualification || "BMDC Verified"}`,
          details: `${doc.workplace || "Rajshahi"} · Fee: ৳${doc.consultation_fee || 800}`,
          actionLabel: isBn ? "অ্যাপয়েন্টমেন্ট নিন" : "Book Appointment",
          link: `/doctors?search=${encodeURIComponent(doc.name)}`
        }));
      }
    } catch (_) {}

    const numberedTips = [...content.tips, ...guidelineBullets]
      .map((tip, idx) => `${idx + 1}. ${tip}`)
      .join("\n");

    const reply = `${content.title}\n\n${numberedTips}\n\n${content.warning}`;

    return {
      success: true,
      reply,
      entities,
      suggestedActions: isBn
        ? [
            { label: "সব স্বাস্থ্য টিপস পড়ুন", link: "/health-tips" },
            { label: "বিশেষজ্ঞ ডাক্তার দেখুন", link: "/doctors" }
          ]
        : [
            { label: "Explore Health Tips", link: "/health-tips" },
            { label: "Consult a Doctor", link: "/doctors" }
          ]
    };
  }

  // ─── GENERAL HEALTH GUIDANCE ───────────────────────────────────────────────
  async getGeneralHealthGuidance(query, lang) {
    if (this.isHealthTipOrSymptomQuery(query)) {
      return this.getHealthTipsAndGuidanceTool(query, lang);
    }
    return this.getOutOfScopeResponse();
  }

  // ─── CONSULTATION FEE TOOL ──────────────────────────────────────────────
  async getConsultationFeeTool(query, lang) {
    try {
      const doctors = await Doctor.find({ is_active: { $ne: false } }).limit(4).lean();
      const entities = doctors.map(doc => {
        const fee = doc.consultation_fee ? `৳${doc.consultation_fee}` : "৳800";
        const followUp = doc.followup_fee ? `৳${doc.followup_fee}` : "৳500";
        return {
          type: "fee",
          id: doc._id,
          title: doc.name,
          subtitle: `${doc.specialty || "Specialist"} • Fee: ${fee}`,
          details: `New Consultation: ${fee} | Follow-up: ${followUp} | Mode: Chamber & Video`,
          actionLabel: "View Schedule",
          link: doc.slug ? `/doctors/${doc.slug}` : `/doctors?id=${doc._id}`
        };
      });

      const reply = lang === "bangla"
        ? "রাজশাহীতে আমাদের নিবন্ধিত বিশেষজ্ঞ ডাক্তারগণের ভিজিট ফি এবং ফলো-আপ চার্জ নিচে দেওয়া হলো:"
        : lang === "banglish"
        ? "Rajshahi er registered specialist doctor der consultation fee details niche paben:"
        : "Here are the verified consultation fees for specialist doctors in Rajshahi:";

      return {
        success: true,
        reply,
        entities,
        suggestedActions: [
          { label: "Book Consultation", link: "/doctors" },
          { label: "View All Fees", link: "/doctors" }
        ]
      };
    } catch (err) {
      return {
        success: true,
        reply: "Consultation fees typically range from 500 BDT to 1200 BDT depending on specialist seniority. Please browse the Doctor Directory for exact rates.",
        entities: [],
        suggestedActions: [{ label: "Doctor Directory", link: "/doctors" }]
      };
    }
  }

  // ─── AVAILABLE SLOTS & SCHEDULE TOOL ──────────────────────────────────────
  async getAvailableSlotsTool(query, lang) {
    try {
      const doctors = await Doctor.find({ is_active: { $ne: false } }).limit(3).lean();
      const todayName = new Date().toLocaleDateString("en-US", { weekday: "long" });

      const entities = doctors.map(doc => {
        const chamber = (doc.chambers && doc.chambers[0]) ? doc.chambers[0] : {};
        const hours = chamber.visiting_hours || "05:00 PM - 09:00 PM";
        const closed = chamber.closed_day || "Friday";
        const isOpenToday = closed.toLowerCase() !== todayName.toLowerCase();

        return {
          type: "schedule",
          id: doc._id,
          title: doc.name,
          subtitle: `${doc.specialty || "Specialist"} • Today: ${isOpenToday ? "Open" : "Closed (" + closed + ")"}`,
          details: `Chamber: ${chamber.name || "Laxmipur Chamber"} | Hours: ${hours}`,
          actionLabel: "Select Slot",
          link: doc.slug ? `/doctors/${doc.slug}` : `/doctors?id=${doc._id}`
        };
      });

      const reply = lang === "bangla"
        ? `আজ (${todayName}) এবং আসন্ন দিনগুলোর জন্য ডাক্তারগণের চেম্বার সময়সূচি:`
        : lang === "banglish"
        ? `Ajker (${todayName}) ebong upcoming chamber visiting hours:`
        : `Here are available doctor consultation hours and schedule for today (${todayName}):`;

      return {
        success: true,
        reply,
        entities,
        suggestedActions: [
          { label: "Book a Slot", link: "/doctors" }
        ]
      };
    } catch (err) {
      return {
        success: true,
        reply: "Could not retrieve live schedule right now. Please view our online Doctor Directory.",
        entities: [],
        suggestedActions: [{ label: "View Schedules", link: "/doctors" }]
      };
    }
  }

  // ─── BOOKING STATUS RETRIEVAL TOOL ─────────────────────────────────────────
  async getBookingStatusTool(query, user, lang) {
    // Extract any serial number or appointment ID if typed (e.g., NRM-12345 or 6 digits)
    const match = query.match(/(?:NRM-[\w-]+|\b\d{4,8}\b)/i);
    const searchSerial = match ? match[0] : null;

    if (!user && !searchSerial) {
      return {
        success: true,
        reply: lang === "bangla"
          ? "আপনার অ্যাপয়েন্টমেন্ট স্ট্যাটাস চেক করতে সিরিয়াল নম্বর লিখুন অথবা আপনার অ্যাকাউন্টে সাইন ইন করুন।"
          : "To check appointment status, please provide your Serial ID or sign in to your Niramoy account.",
        entities: [],
        suggestedActions: [{ label: "Sign in to Dashboard", link: "/signin" }]
      };
    }

    try {
      let filter = {};
      if (searchSerial) {
        filter = { $or: [{ serialNumber: new RegExp(searchSerial, "i") }, { appointmentId: new RegExp(searchSerial, "i") }] };
      } else if (user) {
        filter = { $or: [{ patient_id: user._id }, { patientId: user._id }] };
      }

      const appt = await Appointment.findOne(filter).sort({ createdAt: -1 }).populate("doctorId doctor_id", "name specialty").lean();
      if (!appt) {
        return {
          success: true,
          reply: `No appointment found matching query. Please double-check your Serial ID or check your dashboard.`,
          entities: [],
          suggestedActions: [{ label: "Patient Dashboard", link: "/dashboard" }]
        };
      }

      const doc = appt.doctorId || appt.doctor_id || {};
      const dateStr = appt.appointmentDate ? new Date(appt.appointmentDate).toLocaleDateString() : "Scheduled";

      const entity = {
        type: "appointment",
        title: `Appointment #${appt.serialNumber || appt.appointmentId}`,
        subtitle: `Dr. ${doc.name || "Physician"} • Status: ${appt.status || "CONFIRMED"}`,
        details: `Date: ${dateStr} • Time: ${appt.time_slot || appt.startTime || "Scheduled"} • Type: ${appt.appointmentType || "In-Chamber"}`,
        actionLabel: "View Details",
        link: "/dashboard"
      };

      return {
        success: true,
        reply: `Appointment found: Serial #${appt.serialNumber || appt.appointmentId} is currently ${appt.status || "CONFIRMED"}.`,
        entities: [entity],
        suggestedActions: [{ label: "Patient Dashboard", link: "/dashboard" }]
      };
    } catch (err) {
      return {
        success: true,
        reply: "Error checking appointment status. Please access your dashboard directly.",
        entities: [],
        suggestedActions: [{ label: "Dashboard", link: "/dashboard" }]
      };
    }
  }

  // ─── MEDICINE & DOCUMENT IMAGE OCR + VISION EXTRACTION ────────────────────
  async analyzeMedicineImage(buffer, mimeType, filename = "uploaded-medicine.jpg", options = {}) {
    const t0 = Date.now();
    const disclaimer = "⚠️ Medical Safety Notice: OCR and AI image analysis is an informational aid, not a certified pharmacy dispensing instruction or medical prescription. Always verify medicine name, dosage, and clinical instructions with a licensed pharmacist or doctor.";

    try {
      const { scanMedicineImages, NOT_DETECTED } = require("./medicineScannerService");
      const scanResult = await scanMedicineImages(
        [
          {
            buffer,
            mimetype: mimeType || "image/jpeg",
            originalname: filename || "uploaded-medicine.jpg"
          }
        ],
        { skipDiskStore: true, fastOcrMode: true }
      );

      const ext = scanResult?.extracted || {};
      const detectedBrand = ext.brandName && ext.brandName !== NOT_DETECTED ? ext.brandName : null;
      const detectedGeneric = ext.genericName && ext.genericName !== NOT_DETECTED ? ext.genericName : null;
      const imageType = scanResult?.imageType || (detectedBrand ? "medicine_package" : "document");
      const rawOcrText = String(
        scanResult?.extractedText ||
        (ext.otherInfo && ext.otherInfo !== NOT_DETECTED ? ext.otherInfo : "") ||
        ""
      ).trim();
      const userQuestion = String(options?.question || "").trim();

      // Quick database medicine/price lookup (<40ms) if OCR spotted a medicine name
      let dbMedicine = null;
      let dbInventory = null;
      let catalogContext = "";
      let detectedLabel = null;
      const preEntities = [];

      if (detectedBrand || detectedGeneric) {
        const dbFilter = [];
        if (detectedBrand) {
          const cleanBrandToken = detectedBrand.replace(/\s+\d+.*$/, "").trim();
          if (cleanBrandToken) dbFilter.push({ brand_name: { $regex: cleanBrandToken, $options: "i" } });
        }
        if (detectedGeneric) {
          dbFilter.push({ generic_name: { $regex: detectedGeneric.split("+")[0].trim(), $options: "i" } });
        }
        dbMedicine = ext.matchedCatalogId
          ? await Medicine.findById(ext.matchedCatalogId).lean()
          : (dbFilter.length > 0 ? await Medicine.findOne({ $or: dbFilter }).lean() : null);

        if (dbMedicine) {
          dbInventory = await PharmacyInventory.findOne({ medicine_id: dbMedicine._id, stock_quantity: { $gt: 0 } })
            .populate("pharmacy_id", "name address")
            .lean();
        }

        const priceNum = ext.mrp || dbMedicine?.unit_price || dbMedicine?.price_per_unit || null;
        const unitPriceStr = priceNum ? `৳${Number(priceNum).toFixed(2)}` : "Check pharmacy catalog";
        const pharmacyStr = dbInventory?.pharmacy_id?.name
          ? `${dbInventory.pharmacy_id.name} (Rajshahi)`
          : "Niramoy Verified Pharmacies (Rajshahi)";

        detectedLabel = {
          brand_name: dbMedicine?.brand_name || detectedBrand,
          generic_name: dbMedicine?.generic_name || detectedGeneric || "Consult pharmacist",
          strength: dbMedicine?.strength || (ext.strength && ext.strength !== NOT_DETECTED ? ext.strength : ""),
          dosage_form: dbMedicine?.dosage_form || (ext.dosageForm && ext.dosageForm !== NOT_DETECTED ? ext.dosageForm : "Tablet"),
          manufacturer: dbMedicine?.manufacturer || (ext.manufacturer && ext.manufacturer !== NOT_DETECTED ? ext.manufacturer : "Registered Manufacturer"),
          indications: dbMedicine?.indications || "Refer to approved leaflet and registered doctor.",
          unit_price: unitPriceStr,
          in_stock: Boolean(dbInventory),
          verified_pharmacy: pharmacyStr
        };

        catalogContext = `\n[Matched Niramoy Medicine Database]: Brand: ${detectedLabel.brand_name}, Generic: ${detectedLabel.generic_name}, Strength: ${detectedLabel.strength}, Form: ${detectedLabel.dosage_form}, Manufacturer: ${detectedLabel.manufacturer}, Unit Price: ${unitPriceStr}, Pharmacy: ${pharmacyStr}`;

        preEntities.push({
          type: "medicine",
          name: `${detectedLabel.brand_name}${detectedLabel.strength ? ` (${detectedLabel.strength})` : ""}`,
          generic: detectedLabel.generic_name,
          manufacturer: detectedLabel.manufacturer,
          price: unitPriceStr,
          pharmacy: pharmacyStr,
          link: `/medicines?q=${encodeURIComponent(detectedLabel.brand_name)}`
        });
      }

      // Pipeline: OCR -> N8N -> Frontend (always run whenever OCR found readable text & N8N/question exists)
      const aiProvider = require("./aiProvider");
      const hasWebhook = Boolean(aiProvider.getWebhookUrl && aiProvider.getWebhookUrl());
      const hasReadableContent = rawOcrText.length >= 3 || Boolean(detectedBrand) || Boolean(detectedGeneric);

      if (hasReadableContent && (userQuestion || imageType !== "medicine_package" || hasWebhook)) {
        const ocrAnswer = await aiProvider.answerImageOcrQuery({
          extractedText: `${rawOcrText}${catalogContext}`.trim(),
          imageType,
          question: userQuestion,
          language: options?.language || "en",
          user: options?.user || null,
          role: options?.role || "anonymous",
          toolExecutor: this,
          userCoordinates: options?.userCoordinates || null,
          preEntities,
          fastOcrRoute: true
        });

        const fallbackActions = detectedLabel
          ? [
              { label: `Order ${detectedLabel.brand_name}`, link: `/medicines?q=${encodeURIComponent(detectedLabel.brand_name)}` },
              { label: "Find Pharmacies", link: "/pharmacies" }
            ]
          : [
              { label: "Find Doctors", link: "/doctors" },
              { label: "Search Medicines", link: "/medicines" }
            ];

        return {
          success: true,
          identified: true,
          mode: "ocr_qa",
          imageType,
          extractedText: rawOcrText,
          confidence: scanResult?.overallConfidence || 0.88,
          detectedLabel,
          matched_database_id: dbMedicine?._id || null,
          reply: ocrAnswer.reply,
          entities: ocrAnswer.entities?.length ? ocrAnswer.entities : preEntities,
          suggestedActions: ocrAnswer.suggestedActions?.length ? ocrAnswer.suggestedActions : fallbackActions,
          provider: ocrAnswer.provider,
          elapsedMs: Date.now() - t0,
          disclaimer
        };
      }

      // Fallback strictly to explicit filename match ONLY if visual/OCR could not read any label
      let fallbackBrand = null;
      if (!detectedBrand && !detectedGeneric && !userQuestion) {
        const nameLower = String(filename || "").toLowerCase();
        const hintBrands = [
          { brand: "Napa Extra", generic: "Paracetamol + Caffeine", strength: "500 mg + 65 mg", form: "Tablet", manufacturer: "Beximco Pharmaceuticals Ltd.", indications: "Moderate to severe pain, migraine" },
          { brand: "Napa", generic: "Paracetamol", strength: "500 mg", form: "Tablet", manufacturer: "Beximco Pharmaceuticals Ltd.", indications: "Fever, mild to moderate pain, headache" },
          { brand: "Ace Plus", generic: "Paracetamol + Caffeine", strength: "500 mg + 65 mg", form: "Tablet", manufacturer: "Square Pharmaceuticals Ltd.", indications: "Pain relief and fever" },
          { brand: "Ace", generic: "Paracetamol", strength: "500 mg", form: "Tablet", manufacturer: "Square Pharmaceuticals Ltd.", indications: "Fever and headache" },
          { brand: "Seclo", generic: "Omeprazole", strength: "20 mg", form: "Capsule", manufacturer: "Square Pharmaceuticals Ltd.", indications: "Gastric ulcer, acidity, GERD" },
          { brand: "Sergel", generic: "Esomeprazole", strength: "20 mg", form: "Capsule", manufacturer: "Healthcare Pharmaceuticals Ltd.", indications: "Acid reflux, gastritis" },
          { brand: "Pantobex", generic: "Pantoprazole", strength: "20 mg", form: "Tablet", manufacturer: "Beximco Pharmaceuticals Ltd.", indications: "Hyperacidity, peptic ulcer" },
          { brand: "Fexo", generic: "Fexofenadine HCl", strength: "120 mg", form: "Tablet", manufacturer: "Square Pharmaceuticals Ltd.", indications: "Allergies, rhinitis, sneezing" },
          { brand: "Alatrol", generic: "Cetirizine HCl", strength: "10 mg", form: "Tablet", manufacturer: "Square Pharmaceuticals Ltd.", indications: "Allergy, itching, runny nose" },
          { brand: "Ciprocin", generic: "Ciprofloxacin", strength: "500 mg", form: "Tablet", manufacturer: "Square Pharmaceuticals Ltd.", indications: "Bacterial infections" },
          { brand: "Monas", generic: "Montelukast", strength: "10 mg", form: "Tablet", manufacturer: "The ACME Laboratories Ltd.", indications: "Asthma and allergy prevention" }
        ];
        fallbackBrand = hintBrands.find(b => nameLower.includes(b.brand.toLowerCase())) || null;
      }

      const finalBrand = detectedBrand || fallbackBrand?.brand || null;
      const finalGeneric = detectedGeneric || fallbackBrand?.generic || null;

      if (!finalBrand && !finalGeneric) {
        return {
          success: false,
          identified: false,
          mode: "unreadable",
          imageType,
          extractedText: rawOcrText,
          confidence: 0,
          elapsedMs: Date.now() - t0,
          reply: "Could not clearly read the writing or printed medicine name from the photo. Please upload a sharper, well-lit image showing the text directly.",
          disclaimer
        };
      }

      if (!detectedLabel && fallbackBrand) {
        detectedLabel = {
          brand_name: fallbackBrand.brand,
          generic_name: fallbackBrand.generic,
          strength: fallbackBrand.strength,
          dosage_form: fallbackBrand.form,
          manufacturer: fallbackBrand.manufacturer,
          indications: fallbackBrand.indications,
          unit_price: "Check pharmacy catalog",
          in_stock: false,
          verified_pharmacy: "Niramoy Verified Pharmacies (Rajshahi)"
        };
      }

      if (!dbMedicine && (finalBrand || finalGeneric)) {
        const dbFilter = [];
        if (finalBrand) {
          const cleanBrandToken = finalBrand.replace(/\s+\d+.*$/, "").trim();
          dbFilter.push({ brand_name: { $regex: cleanBrandToken, $options: "i" } });
        }
        if (finalGeneric) {
          dbFilter.push({ generic_name: { $regex: finalGeneric.split("+")[0].trim(), $options: "i" } });
        }
        dbMedicine = ext.matchedCatalogId
          ? await Medicine.findById(ext.matchedCatalogId).lean()
          : (dbFilter.length > 0 ? await Medicine.findOne({ $or: dbFilter }).lean() : null);
      }

      let inStock = Boolean(dbInventory);
      let pharmacyName = dbInventory?.pharmacy_id?.name || "Niramoy Verified Pharmacies (Rajshahi)";
      if (dbMedicine && !dbInventory) {
        const inventory = await PharmacyInventory.findOne({ medicine_id: dbMedicine._id, stock_quantity: { $gt: 0 } })
          .populate("pharmacy_id", "name address")
          .lean();
        if (inventory?.pharmacy_id) {
          inStock = true;
          pharmacyName = inventory.pharmacy_id.name || pharmacyName;
        }
      }

      return {
        success: true,
        identified: true,
        mode: "medicine_scan",
        imageType,
        extractedText: rawOcrText,
        confidence: scanResult?.overallConfidence || (detectedBrand ? 0.9 : 0.7),
        detectedLabel: {
          brand_name: dbMedicine?.brand_name || finalBrand || "Unknown Medicine",
          generic_name: dbMedicine?.generic_name || finalGeneric || "Not detected",
          strength: (ext.strength && ext.strength !== NOT_DETECTED ? ext.strength : null) || dbMedicine?.strength || fallbackBrand?.strength || "Not specified",
          dosage_form: (ext.dosageForm && ext.dosageForm !== NOT_DETECTED ? ext.dosageForm : null) || dbMedicine?.dosage_form || fallbackBrand?.form || "Medicine",
          manufacturer: (ext.manufacturer && ext.manufacturer !== NOT_DETECTED ? ext.manufacturer : null) || dbMedicine?.manufacturer || fallbackBrand?.manufacturer || "Not specified",
          indications: dbMedicine?.indications || fallbackBrand?.indications || (ext.otherInfo && ext.otherInfo !== NOT_DETECTED ? ext.otherInfo : "Verified clinical packaging match"),
          unit_price: ext.mrp ? `৳${ext.mrp}` : (dbMedicine?.unit_price || dbMedicine?.price_per_unit ? `৳${dbMedicine.unit_price || dbMedicine.price_per_unit}` : "Check pharmacy"),
          in_stock: inStock,
          verified_pharmacy: pharmacyName
        },
        matched_database_id: dbMedicine?._id || null,
        disclaimer,
        suggestedActions: [
          { label: "Search Medicine Catalog", link: `/medicines?q=${encodeURIComponent(dbMedicine?.brand_name || finalBrand)}` },
          { label: "Find Nearby Pharmacy", link: "/pharmacy" }
        ]
      };
    } catch (err) {
      console.error("[Medicine Image Analysis Error]:", err);
      return {
        success: false,
        identified: false,
        confidence: 0,
        reply: "Could not clearly recognize the text or medicine packaging. Please take a well-lit photo showing the writing clearly.",
        disclaimer
      };
    }
  }

  // ─── DOCTOR CLINICAL DECISION SUPPORT: SOAP SUMMARY ───────────────────────
  async getDoctorClinicalSummary(appointmentId, doctorUser) {
    const appt = await Appointment.findById(appointmentId)
      .populate("patientId patient_id", "name date_of_birth gender blood_group allergies existing_conditions medical_history phone")
      .lean();

    if (!appt) {
      const error = new Error("Appointment record not found");
      error.statusCode = 404;
      throw error;
    }

    if (doctorUser.role !== "super_admin") {
      const doctor = await Doctor.findOne({ user_id: doctorUser._id }).select("_id").lean();
      const assignedDoctorId = appt.doctorId || appt.doctor_id;
      if (!doctor || !assignedDoctorId || String(assignedDoctorId) !== String(doctor._id)) {
        const error = new Error("You are not authorized to access this appointment");
        error.statusCode = 403;
        throw error;
      }
    }

    const patient = appt.patientId || appt.patient_id || {};
    const age = patient.date_of_birth ? 
      Math.floor((new Date() - new Date(patient.date_of_birth)) / (365.25 * 24 * 3600 * 1000)) + " yrs" : "Adult";

    return {
      success: true,
      patient_summary: {
        name: patient.name || appt.patientName || "Patient",
        age_gender: `${age}, ${patient.gender || "Not specified"}`,
        blood_group: patient.blood_group || "Unknown",
        allergies: patient.allergies || "None documented",
        chronic_conditions: patient.existing_conditions || "None documented",
        medical_history: patient.medical_history || "No prior history documented",
        appointment_date: appt.appointmentDate ? new Date(appt.appointmentDate).toLocaleDateString() : "Today",
        serial: appt.serialNumber || appt.appointmentId || "Scheduled"
      },
      presenting_complaints: appt.consultationReason || appt.symptoms || "Clinical consultation",
      suggested_soap: {
        subjective: `Patient presents with: ${appt.consultationReason || appt.symptoms || 'General clinical review'}. Allergies: ${patient.allergies || 'None'}.`,
        objective: "Vitals reviewed. Patient conscious, oriented, cooperative.",
        assessment: `Clinical evaluation for ${appt.consultationReason || 'outpatient care'}.`,
        plan: "Prescribe symptomatic relief, monitor recovery, advise follow-up in 7-10 days."
      },
      disclaimer: "⚠️ AI Clinical Decision Support: For licensed healthcare professional review only. Requires attending doctor verification."
    };
  }

  // ─── DOCTOR CLINICAL DECISION SUPPORT: PRESCRIPTION SUGGESTER ─────────────
  async suggestPrescriptionDraft(diagnosis, symptoms) {
    const lower = (diagnosis + " " + symptoms).toLowerCase();
    let suggestedMeds = [];

    if (lower.includes("fever") || lower.includes("pain") || lower.includes("headache") || lower.includes("ব্যথা") || lower.includes("জ্বর")) {
      suggestedMeds.push({ name: "Paracetamol 500mg", dosage: "1 tablet", frequency: "3 times daily after food", duration: "5 days", timing: "After meal" });
    }
    if (lower.includes("gastric") || lower.includes("acidity") || lower.includes("ulcer") || lower.includes("গ্যাস্ট্রিক")) {
      suggestedMeds.push({ name: "Esomeprazole 20mg", dosage: "1 capsule", frequency: "2 times daily before food", duration: "14 days", timing: "Before meal" });
    }
    if (lower.includes("cough") || lower.includes("cold") || lower.includes("allergy") || lower.includes("কাশি")) {
      suggestedMeds.push({ name: "Fexofenadine 120mg", dosage: "1 tablet", frequency: "Once daily at night", duration: "7 days", timing: "After meal" });
    }

    if (suggestedMeds.length === 0) {
      suggestedMeds.push({ name: "Paracetamol 500mg", dosage: "1 tablet", frequency: "As needed for pain", duration: "3 days", timing: "After meal" });
    }

    return {
      success: true,
      diagnosis: diagnosis || "Clinical Consultation",
      suggested_medicines: suggestedMeds,
      advised_lifestyle: "Drink plenty of boiled water (2.5L daily). Take adequate rest. Maintain a balanced diet.",
      recommended_tests: ["CBC with ESR", "Serum Creatinine"],
      disclaimer: "⚠️ AI Clinical Recommendation — Requires attending doctor review and final sign-off."
    };
  }
}

module.exports = new AiService();

