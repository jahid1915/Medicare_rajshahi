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
async function searchDoctors(a = {}) {
  const filter = { is_active: true };
  if (a.specialty) {
    const specialties = await Doctor.distinct('specialty', { is_active: true });
    const resolved = specialties.filter(s => rx(a.specialty).test(s));
    if (!resolved.length) return [];
    filter.specialty = { $in: resolved };
  }
  if (a.city) filter.city = rx(a.city);
  if (a.mode === 'online') filter.available_for_telemedicine = true;
  
  // Rank and limit to top candidates to ensure fast sub-second tool execution
  const doctors = await Doctor.find(filter)
    .sort({ verified: -1, rating: -1, reviewCount: -1 })
    .limit(a.specialty ? 24 : 16)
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
    results.push({ ...d, branches, slots: slots.slice(0, 3), date: a.date, score: rankDoctor(d, slots.length > 0) });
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
  return Promise.all(rows.map(async m => ({ ...m, requiresPrescription: m.requires_prescription !== false, offers: await offersFor(m._id) })));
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
async function compareDiagnosticTests({ query, city }) {
  const normalized = /^(cbc|সিবিসি)$/i.test(query.trim()) ? 'Complete Blood Count' : query;
  
  // 1. First check dedicated Test collection in MongoDB Atlas
  try {
    const Test = require('../../models/Test');
    const directTests = await Test.find({
      is_active: true,
      $or: [{ name: rx(normalized) }, { synonyms: rx(query) }, { search_text: rx(query) }]
    }).sort({ fee: 1 }).limit(12).lean();

    if (directTests.length > 0) {
      return directTests.map(t => ({
        _id: t._id,
        name: t.name,
        centerName: t.center_name,
        fee: t.fee,
        preparation: t.preparation,
        phone: t.center_phone,
        address: t.center_address
      }));
    }
  } catch (e) {}

  // 2. Fallback to Hospital embedded tests
  const centers = await Hospital.find({ is_active: true, ...(city ? { city: rx(city) } : {}), diagnostic_tests: { $elemMatch: { active: true, $or: [{ name: rx(normalized) }, { synonyms: rx(query) }] } } }).select('name phone address latitude longitude diagnostic_tests').limit(20).lean();
  return centers.flatMap(c => c.diagnostic_tests.filter(t => t.active !== false && (rx(normalized).test(t.name) || (t.synonyms && t.synonyms.some(s => rx(query).test(s))))).map(t => ({ _id: t._id, centerId: c._id, name: t.name, centerName: c.name, fee: t.fee, preparation: t.preparation, phone: c.phone, address: c.address, latitude: c.latitude, longitude: c.longitude }))).sort((a, b) => a.fee - b.fee);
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
    return rows.filter(r => r.driverId).map(r => ({ _id: r._id, ambulanceId: r.ambulanceId, providerName: r.providerName, ambulanceType: r.ambulanceType, phone: r.driverId.phone, lastUpdated: r.lastUpdatedAt, availability: 'Call to confirm dispatch', approximateDistanceKm: r.isTrackingActive && Date.now() - +r.lastUpdatedAt < 300000 ? distance(latitude, longitude, r.currentLocation?.latitude, r.currentLocation?.longitude) : null })).sort((a, b) => (a.approximateDistanceKm ?? Infinity) - (b.approximateDistanceKm ?? Infinity)).slice(0, 12);
  }

  // Fallback to verified Ambulance directory in MongoDB Atlas
  const Ambulance = require('../../models/Ambulance');
  const filter = { is_active: true };
  if (vehicleType) filter.ambulance_type = types[vehicleType] || rx(vehicleType);
  const verifiedList = await Ambulance.find(filter).sort({ base_fare: 1 }).limit(10).lean();
  return verifiedList.map(a => ({
    _id: a._id,
    ambulanceId: a.ambulance_id,
    providerName: a.provider_name,
    ambulanceType: a.ambulance_type,
    phone: a.phone,
    altPhone: a.alt_phone,
    area: a.area,
    baseFare: a.base_fare,
    equipment: a.equipment,
    availability: '24/7 Emergency Dispatch'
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
