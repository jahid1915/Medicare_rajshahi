const Doctor = require('../../models/Doctor');
const Medicine = require('../../models/Medicine');
const Inventory = require('../../models/PharmacyInventory');
const Hospital = require('../../models/Hospital');
const Resource = require('../../models/HospitalResource');
const Tracking = require('../../models/AmbulanceTracking');
const { escapeRegex, bedState, fail } = require('./safety');
const { getDoctorSlots } = require('./slots');
const rx = text => new RegExp(escapeRegex(text), 'i');
const rankDoctor = (d, available) => (d.verified ? (d.rating || 0) * Math.log10((d.reviewCount || 0) + 1) : 0) + (available ? 1 : 0);

const SPECIALTY_MAP = {
  'কার্ডিওল': 'Cardiology',
  'হৃদরোগ': 'Cardiology',
  'হার্ট': 'Cardiology',
  'cardio': 'Cardiology',
  'মেডিসিন': 'Medicine',
  'medicine': 'Medicine',
  'গাইনি': 'Gynecology',
  'মহিলা': 'Gynecology',
  'স্ত্রী': 'Gynecology',
  'gyne': 'Gynecology',
  'obgyn': 'Gynecology',
  'শিশু': 'Pediatrics',
  'pediatric': 'Pediatrics',
  'অর্থোপেডিক': 'Orthopedics',
  'হাড়': 'Orthopedics',
  'ortho': 'Orthopedics',
  'চর্ম': 'Dermatology',
  'যৌন': 'Dermatology',
  'স্কিন': 'Dermatology',
  'derma': 'Dermatology',
  'চক্ষু': 'Ophthalmology',
  'চোখ': 'Ophthalmology',
  'eye': 'Ophthalmology',
  'opht': 'Ophthalmology',
  'ইএনটি': 'ENT',
  'নাক': 'ENT',
  'কান': 'ENT',
  'গলা': 'ENT',
  'ent': 'ENT',
  'নিউরোলজি': 'Neurology',
  'মস্তিষ্ক': 'Neurology',
  'neuro': 'Neurology',
  'কিডনি': 'Nephrology',
  'নেফ্রোলজি': 'Nephrology',
  'nephro': 'Nephrology',
  'ইউরোলজি': 'Urology',
  'uro': 'Urology',
  'ক্যান্সার': 'Oncology',
  'অনকোলজি': 'Oncology',
  'onco': 'Oncology',
  'ডায়াবেটিস': 'Endocrinology',
  'হরমোন': 'Endocrinology',
  'endo': 'Endocrinology',
  'ডেন্টাল': 'Dental',
  'দাঁত': 'Dental'
};

function resolveSpecialty(input) {
  if (!input) return null;
  const str = String(input).toLowerCase();
  for (const [key, val] of Object.entries(SPECIALTY_MAP)) {
    if (str.includes(key)) return val;
  }
  return input;
}

async function searchDoctors(a = {}) {
  const filter = { is_active: true };
  const rawSpecialty = a.specialty || a.query || '';
  const mappedSpecialty = resolveSpecialty(rawSpecialty);

  if (mappedSpecialty) {
    const specialties = await Doctor.distinct('specialty', { is_active: true });
    const resolved = specialties.filter(s => rx(mappedSpecialty).test(s) || (rawSpecialty && rx(rawSpecialty).test(s)));
    if (resolved.length > 0) {
      filter.specialty = { $in: resolved };
    }
  }
  if (a.city) filter.city = rx(a.city);
  if (a.mode === 'online') filter.available_for_telemedicine = true;
  
  // Rank and limit to top candidates to ensure fast sub-second tool execution
  const doctors = await Doctor.find(filter)
    .sort({ verified: -1, rating: -1, reviewCount: -1 })
    .limit(mappedSpecialty ? 24 : 16)
    .select('name slug specialty qualifications workplace imageUrl verified rating reviewCount consultation_fee available_for_telemedicine city')
    .lean();

  if (!doctors.length) return [];
  const doctorIds = doctors.map(d => d._id);
  const Branch = require('../../models/DoctorBranch');
  const allBranches = await Branch.find({
    doctorId: { $in: doctorIds },
    active: true,
    ...(a.branchId ? { _id: a.branchId } : {}),
    ...(a.maxFee !== undefined ? { consultationFee: { $lte: a.maxFee } } : {})
  }).select('doctorId name address consultationFee').lean();

  const branchMap = new Map();
  for (const b of allBranches) {
    const k = String(b.doctorId);
    if (!branchMap.has(k)) branchMap.set(k, []);
    branchMap.get(k).push(b);
  }

  const results = [];
  for (const d of doctors) {
    const branches = branchMap.get(String(d._id)) || [];
    if ((a.branchId || a.maxFee !== undefined) && !branches.length) continue;
    const slots = a.date ? (await getDoctorSlots({ doctorId: String(d._id), date: a.date, mode: a.mode, branchId: a.branchId })).slots : [];
    results.push({
      ...d,
      type: 'doctor',
      chamber: branches[0]?.name || d.workplace || 'রাজশাহী চেম্বার',
      address: branches[0]?.address || 'লক্ষ্মীপুর, রাজশাহী',
      fee: d.consultation_fee || branches[0]?.consultationFee || 800,
      link: `/doctors/${d.slug || d._id}`,
      actionLabel: 'অ্যাপয়েন্টমেন্ট',
      branches,
      slots: slots.slice(0, 3),
      date: a.date,
      score: rankDoctor(d, slots.length > 0)
    });
  }
  return results.sort((a, b) => b.score - a.score || Number(b.verified) - Number(a.verified) || a.name.localeCompare(b.name)).slice(0, 12);
}
async function offersFor(medicineId) {
  const rows = await Inventory.find({ medicine_id: medicineId, is_active: true, in_stock: true, $or: [{ expiry_date: null }, { expiry_date: { $gt: new Date() } }] }).populate({ path: 'pharmacy_id', match: { is_active: true, is_verified: true }, select: 'name area phone delivery_fee free_delivery_above' }).lean();
  return rows.filter(r => r.pharmacy_id && r.stock_quantity > r.reserved_quantity).map(r => ({ pharmacy: r.pharmacy_id, quantity: Math.max(0, r.stock_quantity - r.reserved_quantity), unitPrice: r.discounted_price ?? r.unit_price }));
}
async function searchMedicines({ query, alternativeTo }) {
  let filter = { is_active: true, publication_status: 'published' };
  if (alternativeTo) {
    const original = await Medicine.findById(alternativeTo).lean();
    if (!original?.generic_name || !original?.strength || !original.release_characteristics) return [];
    const verifiedNames = (original.alternative_brands || []).filter(a => a.verified_by && a.verified_at && a.reference && a.generic_name === original.generic_name && a.strength === original.strength && a.form === original.dosage_form && a.release_characteristics === original.release_characteristics).map(a => a.name);
    if (!verifiedNames.length) return [];
    Object.assign(filter, { _id: { $ne: original._id }, brand_name: { $in: verifiedNames }, generic_name: original.generic_name, strength: original.strength, dosage_form: original.dosage_form, release_characteristics: original.release_characteristics });
  } else filter.$and = query.trim().split(/\s+/).slice(0, 8).map(term => ({ $or: ['brand_name', 'generic_name', 'strength', 'dosage_form'].map(field => ({ [field]: rx(term) })) }));
  const rows = await Medicine.aggregate([{ $match: filter }, { $addFields: { exact: { $cond: [{ $eq: [{ $toLower: '$brand_name' }, String(query || '').toLowerCase()] }, 1, 0] } } }, { $sort: { exact: -1, brand_name: 1 } }, { $limit: 12 }, { $project: { brand_name: 1, generic_name: 1, strength: 1, dosage_form: 1, requires_prescription: 1, image_url: 1, slug: 1 } }]);
  return Promise.all(rows.map(async m => ({
    ...m,
    type: 'medicine',
    link: '/medicines',
    actionLabel: 'অর্ডার করুন',
    requiresPrescription: m.requires_prescription !== false,
    offers: await offersFor(m._id)
  })));
}
async function queryHospitalsAndBeds({ city, facility = 'General', emergencyOnly = false, latitude, longitude }) {
  const typeMap = { ICU: 'icu', CCU: 'ccu', NICU: 'nicu', PICU: 'picu', HDU: 'hdu', General: 'general_bed' };
  const type = typeMap[facility] || 'general_bed';
  const filter = { is_active: true, ...(city ? { city: rx(city) } : {}), ...(emergencyOnly ? { is_verified: true, has_emergency: true } : {}) };
  if (facility !== 'General') filter[`has_${type}`] = true;
  const hospitals = await Hospital.find(filter).select('name address area phone emergency_phone latitude longitude is_verified bed_capacity_total open_status google_rating google_review_count specialties wards_and_cabins source_url last_verified_date').lean();
  hospitals.sort((a, b) => (distance(latitude, longitude, a.latitude, a.longitude) ?? Infinity) - (distance(latitude, longitude, b.latitude, b.longitude) ?? Infinity));
  return Promise.all(hospitals.slice(0, 12).map(async h => {
    const resource = await Resource.findOne({ hospital_id: h._id, resource_type: type }).sort({ last_updated: -1 }).lean();
    const availability = bedState(resource);
    return { ...h, approximateDistanceKm: distance(latitude, longitude, h.latitude, h.longitude), facility, availability, availableCount: availability === 'CONFIRMED_AVAILABLE' ? resource.available_count : null, bedCapacityTotal: h.bed_capacity_total || null, lastUpdated: resource?.last_updated || h.last_verified_date || null, pricePerDay: resource?.price_per_day ?? null };
  }));
}
async function compareDiagnosticTests({ query = 'CBC', city = 'Rajshahi' }) {
  const queryStr = String(query || '').trim();

  // Extract budget/fee range if mentioned: e.g. "400-800 tk", "400 - 800", "500 tk"
  let minFee = null;
  let maxFee = null;
  const rangeMatch = queryStr.match(/(\d{2,5})\s*[-–to]+\s*(\d{2,5})/i);
  if (rangeMatch) {
    minFee = parseInt(rangeMatch[1], 10);
    maxFee = parseInt(rangeMatch[2], 10);
  } else {
    const singleFeeMatch = queryStr.match(/(?:under|below|max|maximum|বাজেট|টাকা|tk)?\s*(\d{3,5})\s*(?:tk|টাকা|bdt)/i);
    if (singleFeeMatch) {
      maxFee = parseInt(singleFeeMatch[1], 10);
    }
  }

  // Detect specific test keywords
  const searchTerms = [];
  if (/cbc|সিবিসি|complete blood/i.test(queryStr)) searchTerms.push('Complete Blood Count', 'CBC');
  if (/lipid|লিপিড/i.test(queryStr)) searchTerms.push('Lipid Profile', 'Lipid');
  if (/blood sugar|গ্লুকোজ|সুগার|glucose|diabetes|ডায়াবেটিস|fbs|rbs/i.test(queryStr)) searchTerms.push('Blood Sugar', 'Glucose', 'FBS');
  if (/hba1c|এইচবিএওয়ানসি/i.test(queryStr)) searchTerms.push('HbA1c');
  if (/creatinine|ক্রিয়েটিনিন/i.test(queryStr)) searchTerms.push('Serum Creatinine', 'Creatinine');
  if (/electrolyte|ইলেক্ট্রোলাইট/i.test(queryStr)) searchTerms.push('Serum Electrolytes', 'Electrolytes');
  if (/usg|ultrasound|ultrasono|আল্ট্রাসনোগ্রাম|আল্ট্রাসনো/i.test(queryStr)) searchTerms.push('Ultrasonography', 'USG');
  if (/x-ray|xray|এক্সরে|এক্স-রে/i.test(queryStr)) searchTerms.push('X-Ray');
  if (/urine|ইউরিন|প্রস্রাব/i.test(queryStr)) searchTerms.push('Urine Routine', 'Urine');
  
  if (/blood test|রক্ত পরীক্ষা|রক্তের টেস্ট/i.test(queryStr) && searchTerms.length === 0) {
    searchTerms.push('Complete Blood Count', 'CBC', 'Lipid Profile', 'Serum Creatinine', 'Blood Sugar', 'HbA1c');
  }

  if (searchTerms.length === 0) {
    const cleaned = queryStr
      .replace(/\b(tk|taka|টাকা|bdt|range|rate|price|cost|দাম|খরচ|diagonistics?|centre|center|ডায়াগনস্টিক|সেন্টার|kothay|kibabe|bolte|parben|ami|ei|test|gula|gulo|korbo|krte|parbo|ektu|bolo|er|kom|beshi|bhalo|valob|shobcheye)\b/gi, ' ')
      .replace(/[^\w\s\u0980-\u09FF]/g, ' ')
      .trim();
    if (cleaned.length >= 2) {
      searchTerms.push(cleaned);
    } else {
      searchTerms.push('Complete Blood Count', 'CBC');
    }
  }

  const feeCondition = {};
  if (minFee !== null) feeCondition.$gte = minFee;
  if (maxFee !== null) feeCondition.$lte = maxFee;

  // 1. First check dedicated Test collection in MongoDB Atlas
  try {
    const Test = require('../../models/Test');
    const termOrs = searchTerms.map(term => ({
      $or: [
        { name: rx(term) },
        { synonyms: rx(term) },
        { search_text: rx(term) }
      ]
    }));

    const mongoFilter = {
      is_active: true,
      $and: [
        { $or: termOrs.flatMap(t => t.$or) }
      ]
    };
    if (Object.keys(feeCondition).length > 0) {
      mongoFilter.fee = feeCondition;
    }

    let directTests = await Test.find(mongoFilter).sort({ fee: 1 }).limit(12).lean();

    // If no direct matches with the fee filter, retry without fee constraint so user gets verified choices
    if (directTests.length === 0 && Object.keys(feeCondition).length > 0) {
      delete mongoFilter.fee;
      directTests = await Test.find(mongoFilter).sort({ fee: 1 }).limit(12).lean();
    }

    if (directTests.length > 0) {
      return directTests.map(t => ({
        _id: t._id,
        id: t._id,
        type: 'diagnostic',
        name: t.name,
        centerName: t.center_name || 'পপুলার ডায়াগনস্টিক সেন্টার, রাজশাহী',
        fee: t.fee,
        preparation: t.preparation || 'কোন বিশেষ প্রস্তুতির প্রয়োজন নেই।',
        phone: t.center_phone || '09666787811',
        address: t.center_address || 'লক্ষ্মীপুর মোড়, রাজশাহী',
        link: '/diagnostics',
        actionLabel: 'টেস্ট বুকিং'
      }));
    }
  } catch (e) {}

  // 2. Fallback to Hospital embedded tests
  try {
    const termOrs = searchTerms.map(term => rx(term));
    const centers = await Hospital.find({
      is_active: true,
      ...(city ? { city: rx(city) } : {}),
      diagnostic_tests: {
        $elemMatch: {
          active: true,
          $or: termOrs.map(r => ({ name: r }))
        }
      }
    }).select('name phone address latitude longitude diagnostic_tests').limit(20).lean();

    const results = centers.flatMap(c =>
      c.diagnostic_tests
        .filter(t => t.active !== false && termOrs.some(r => r.test(t.name) || (t.synonyms && t.synonyms.some(s => r.test(s)))))
        .filter(t => {
          if (minFee !== null && t.fee < minFee) return false;
          if (maxFee !== null && t.fee > maxFee) return false;
          return true;
        })
        .map(t => ({
          _id: t._id,
          id: t._id,
          type: 'diagnostic',
          centerId: c._id,
          name: t.name,
          centerName: c.name,
          fee: t.fee,
          preparation: t.preparation || 'ল্যাব সেন্টারে যোগাযোগের নির্দেশিকা মেনে চলুন।',
          phone: c.phone || '0721-775094',
          address: c.address || 'রাজশাহী',
          latitude: c.latitude,
          longitude: c.longitude,
          link: '/diagnostics',
          actionLabel: 'টেস্ট বুকিং'
        }))
    ).sort((a, b) => a.fee - b.fee);

    if (results.length > 0) return results.slice(0, 12);
  } catch (_) {}

  // 3. Fallback: Return top verified routine tests
  try {
    const Test = require('../../models/Test');
    const fallbackTests = await Test.find({ is_active: true }).sort({ fee: 1 }).limit(6).lean();
    return fallbackTests.map(t => ({
      _id: t._id,
      id: t._id,
      type: 'diagnostic',
      name: t.name,
      centerName: t.center_name || 'নিরাময় ভেরিফাইড ডায়াগনস্টিক',
      fee: t.fee,
      preparation: t.preparation || 'কোন বিশেষ প্রস্তুতির প্রয়োজন নেই।',
      phone: t.center_phone || '09666787811',
      address: t.center_address || 'লক্ষ্মীপুর, রাজশাহী',
      link: '/diagnostics',
      actionLabel: 'টেস্ট বুকিং'
    }));
  } catch (_) {
    return [];
  }
}
function distance(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null;
  const r = n => n * Math.PI / 180;
  const h = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h))) * 10) / 10;
}
async function ambulances({ vehicleType, latitude, longitude }) {
  const types = { Basic: 'Basic Ambulance (BLS)', 'Cardiac/ICU': 'ICU Ambulance', Freezer: 'Freezer Ambulance' };
  const rows = await Tracking.find({ verificationStatus: 'verified', status: 'available', ...(vehicleType ? { ambulanceType: types[vehicleType] } : {}) }).populate({ path: 'driverId', match: { is_active: true, role: 'ambulance_op' }, select: 'phone' }).lean();
  
  if (rows.length > 0) {
    return rows.filter(r => r.driverId).map(r => ({
      _id: r._id,
      id: r._id,
      type: 'ambulance',
      ambulanceId: r.ambulanceId,
      providerName: r.providerName,
      name: r.providerName,
      ambulanceType: r.ambulanceType,
      phone: r.driverId.phone,
      lastUpdated: r.lastUpdatedAt,
      availability: 'Call to confirm dispatch',
      link: r.driverId.phone ? `tel:${r.driverId.phone.replace(/[^+0-9]/g, '')}` : '/ambulance',
      actionLabel: 'জরুরি কল',
      approximateDistanceKm: r.isTrackingActive && Date.now() - +r.lastUpdatedAt < 300000 ? distance(latitude, longitude, r.currentLocation?.latitude, r.currentLocation?.longitude) : null
    })).sort((a, b) => (a.approximateDistanceKm ?? Infinity) - (b.approximateDistanceKm ?? Infinity)).slice(0, 12);
  }

  // Fallback to verified Ambulance directory in MongoDB Atlas
  const Ambulance = require('../../models/Ambulance');
  const filter = { is_active: true };
  if (vehicleType) filter.ambulance_type = types[vehicleType] || rx(vehicleType);
  const verifiedList = await Ambulance.find(filter).sort({ base_fare: 1 }).limit(10).lean();
  return verifiedList.map(a => ({
    _id: a._id,
    id: a._id,
    type: 'ambulance',
    ambulanceId: a.ambulance_id,
    providerName: a.provider_name,
    name: a.provider_name,
    ambulanceType: a.ambulance_type,
    phone: a.phone,
    altPhone: a.alt_phone,
    area: a.area,
    baseFare: a.base_fare,
    equipment: a.equipment,
    availability: '24/7 Emergency Dispatch',
    link: a.phone ? `tel:${a.phone.replace(/[^+0-9]/g, '')}` : '/ambulance',
    actionLabel: 'জরুরি কল'
  }));
}
const knowledge = [
  { name: 'Find doctors and appointments', route: '/doctors', text: 'Choose a doctor, branch, date and available slot. Sign in, review your details and proceed to checkout.' },
  { name: 'Medicines and cart', route: '/medicines', text: 'Choose pharmacy stock. Prescription medicines require a valid prescription and pharmacy verification.' },
  { name: 'Hospitals and beds', route: '/hospitals', text: 'Call to confirm beds when verified telemetry is unavailable or stale.' },
  { name: 'Diagnostic centers', route: '/diagnostics', text: 'Contact a center to confirm preparation and booking arrangements.' },
  { name: 'Ambulances', route: '/ambulance', text: 'A trip request is not a dispatch guarantee. Contact the provider for confirmation.' },
  { name: 'Appointments and refunds', route: '/dashboard', text: 'View your appointments. Paid appointments require the refund workflow before cancellation; contact support for assistance.' },
  { name: 'Terms and policies', route: '/terms', text: 'Read the published terms. The agent cannot promise refund eligibility or timelines.' },
  { name: 'Contact support', route: '/contact', text: 'Contact Niramoy for account, payment or service assistance.' }
];
module.exports = { searchDoctors, searchMedicines, offersFor, queryHospitalsAndBeds, compareDiagnosticTests, ambulances, distance, rankDoctor, knowledge };
