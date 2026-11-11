const fs = require('fs');
const path = require('path');

const curated = require('../../data/hospitals/verified_hospitals_curated.json');

const areas = ["All Areas", ...Array.from(new Set(curated.map(h => h.area).filter(Boolean))).sort()];

const content = `// Rajshahi Hospital Data — Niramoy Platform
// Verified Google Maps & Official Hospital Source Ingestion
// Source URL: https://maps.app.goo.gl/nLTTdMX7am98h6k3A
// Last Verified: 2026-10-28

export const RAJSHAHI_AREAS = ${JSON.stringify(areas, null, 2)};

export const RESOURCE_TYPE_CONFIG = {
  general_bed:     { label: "General Bed",      icon: "🛏️",  category: "Beds" },
  cabin:           { label: "Cabin",             icon: "🚪",  category: "Cabins" },
  ac_cabin:        { label: "AC Cabin",          icon: "❄️",  category: "Cabins" },
  non_ac_cabin:    { label: "Non-AC Cabin",      icon: "🛌",  category: "Cabins" },
  icu:             { label: "ICU",               icon: "🔴",  category: "Critical Care" },
  ccu:             { label: "CCU",               icon: "🫀",  category: "Critical Care" },
  nicu:            { label: "NICU",              icon: "👶",  category: "Critical Care" },
  picu:            { label: "PICU",              icon: "🧒",  category: "Critical Care" },
  hdu:             { label: "HDU",               icon: "⚡",  category: "Critical Care" },
  emergency_bed:   { label: "Emergency Bed",     icon: "🚨",  category: "Emergency" },
  isolation_bed:   { label: "Isolation Bed",     icon: "🔒",  category: "Emergency" },
  burn_bed:        { label: "Burn Unit",         icon: "🔥",  category: "Emergency" },
  operation_theatre: { label: "Operation Theatre", icon: "🔪", category: "OT" },
  dialysis_unit:   { label: "Dialysis Unit",     icon: "💧",  category: "Other" },
  ambulance:       { label: "Ambulance",         icon: "🚑",  category: "Other" },
  ventilator:      { label: "Ventilator",        icon: "💨",  category: "Other" }
};

export const MOCK_RESOURCES = {
  "HOSP-RMCH-001": [
    {
      id: "RES-001",
      resource_type: "general_bed",
      resource_name: "General Bed",
      total_capacity: 1200,
      available_count: 85,
      occupied_count: 1115,
      status: "available",
      is_bookable: false,
      last_updated: "2026-10-28T12:00:00Z",
      verification_status: "verified",
      source: "Director RMCH"
    },
    {
      id: "RES-002",
      resource_type: "icu",
      resource_name: "Intensive Care Unit (ICU)",
      total_capacity: 20,
      available_count: 3,
      occupied_count: 17,
      status: "available",
      is_bookable: true,
      last_updated: "2026-10-28T12:00:00Z",
      verification_status: "verified",
      source: "Director RMCH"
    },
    {
      id: "RES-003",
      resource_type: "ccu",
      resource_name: "Coronary Care Unit (CCU)",
      total_capacity: 16,
      available_count: 2,
      occupied_count: 14,
      status: "available",
      is_bookable: true,
      last_updated: "2026-10-28T12:00:00Z",
      verification_status: "verified",
      source: "Director RMCH"
    },
    {
      id: "RES-004",
      resource_type: "nicu",
      resource_name: "Neonatal ICU (NICU)",
      total_capacity: 24,
      available_count: 4,
      occupied_count: 20,
      status: "available",
      is_bookable: true,
      last_updated: "2026-10-28T12:00:00Z",
      verification_status: "verified",
      source: "Director RMCH"
    }
  ]
};

export const RAJSHAHI_HOSPITALS = ${JSON.stringify(curated.map((h, i) => ({
  id: `HOSP-${(h.short_name || 'GEN').replace(/[^a-zA-Z0-9]/g, '').slice(0, 5).toUpperCase()}-${String(i + 1).padStart(3, '0')}`,
  _id: `hosp_${i + 1}`,
  name: h.name,
  short_name: h.short_name,
  type: h.type,
  city: h.city || "Rajshahi",
  district: h.district || "Rajshahi",
  division: h.division || "Rajshahi",
  area: h.area || "Rajshahi",
  address: h.address,
  latitude: h.latitude,
  longitude: h.longitude,
  phone: h.phone,
  emergency_phone: h.emergency_phone,
  website: h.website,
  google_place_id: h.google_place_id,
  google_maps_url: h.google_maps_url,
  google_rating: h.google_rating,
  google_review_count: h.google_review_count,
  open_status: h.open_status,
  is_verified: h.is_verified,
  verification_level: h.verification_level,
  data_quality_status: h.data_quality_status,
  source_url: h.source_url,
  last_verified_date: h.last_verified_date,
  has_icu: h.has_icu,
  has_ccu: h.has_ccu,
  has_nicu: h.has_nicu,
  has_picu: h.has_picu,
  has_hdu: h.has_hdu,
  has_emergency: h.has_emergency,
  has_blood_bank: h.has_blood_bank,
  has_pharmacy: h.has_pharmacy,
  has_diagnostic: h.has_diagnostic,
  has_ambulance: h.has_ambulance,
  has_dialysis: h.has_dialysis,
  has_ot: h.has_ot,
  has_maternity: h.has_maternity,
  bed_count_approx: h.bed_count_approx,
  bed_capacity_total: h.bed_capacity_total,
  bed_capacity_available: h.bed_capacity_available,
  facility_type: "hospital",
  specialties: h.specialties,
  imaging_diagnostic_services: h.imaging_diagnostic_services,
  wards_and_cabins: h.wards_and_cabins,
  visiting_hours: h.visiting_hours,
  services: h.services,
  description: h.description
})), null, 2)};
`;

fs.writeFileSync(path.join(__dirname, '../../frontend/src/data/rajshahiHospitals.js'), content, 'utf8');
console.log('✅ Updated frontend/src/data/rajshahiHospitals.js with full exports.');

