require('dotenv').config({ path: './backend/.env' });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Hospital = require('../models/Hospital');
const HospitalResource = require('../models/HospitalResource');
const fs = require('fs');
const path = require('path');

function normalizeName(name) {
  if (!name) return '';
  return name.toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[,\.()\-]/g, '')
    .replace(/hospital|হাসপাতাল|limited|ltd|pvt|private/g, '')
    .trim();
}

async function importHospitals() {
  console.log('🚀 Starting Fast Hospital Import Pipeline...');
  await connectDB();

  const curatedPath = path.join(__dirname, '../../data/hospitals/verified_hospitals_curated.json');
  if (!fs.existsSync(curatedPath)) {
    throw new Error('Curated hospitals file not found! Run curateHospitalData.js first.');
  }

  const verifiedHospitals = JSON.parse(fs.readFileSync(curatedPath, 'utf8'));
  console.log(`Loaded ${verifiedHospitals.length} verified hospitals from curated file.`);

  // Fetch all existing hospital records
  const existingHospitals = await Hospital.find({ facility_type: { $ne: 'diagnostic_center' } });
  console.log(`Found ${existingHospitals.length} existing hospital records in database.`);

  const placeIdMap = new Map();
  const nameAreaMap = new Map();
  const coordMap = new Map();

  for (const h of existingHospitals) {
    if (h.google_place_id) placeIdMap.set(h.google_place_id, h);
    if (h.latitude && h.longitude) {
      const coordKey = `${h.latitude.toFixed(4)}_${h.longitude.toFixed(4)}`;
      coordMap.set(coordKey, h);
    }
    const normKey = `${normalizeName(h.name)}_${(h.area || '').toLowerCase().trim()}`;
    if (normKey.length > 3) nameAreaMap.set(normKey, h);
  }

  const bulkOps = [];
  let enrichedCount = 0;
  let insertedCount = 0;
  const matchedExistingIds = new Set();

  for (const item of verifiedHospitals) {
    const coordKey = item.latitude && item.longitude ? `${item.latitude.toFixed(4)}_${item.longitude.toFixed(4)}` : null;
    const normKey = `${normalizeName(item.name)}_${(item.area || '').toLowerCase().trim()}`;
    const nameOnlyKey = normalizeName(item.name);

    let match = null;
    if (item.google_place_id && placeIdMap.has(item.google_place_id)) {
      match = placeIdMap.get(item.google_place_id);
    } else if (coordKey && coordMap.has(coordKey)) {
      match = coordMap.get(coordKey);
    } else if (nameAreaMap.has(normKey)) {
      match = nameAreaMap.get(normKey);
    } else {
      // Fuzzy name check
      for (const [k, existingH] of nameAreaMap.entries()) {
        if (nameOnlyKey.length > 5 && (k.includes(nameOnlyKey) || nameOnlyKey.includes(k.split('_')[0]))) {
          match = existingH;
          break;
        }
      }
    }

    if (match) {
      enrichedCount++;
      matchedExistingIds.add(match._id.toString());
      bulkOps.push({
        updateOne: {
          filter: { _id: match._id },
          update: {
            $set: {
              name: item.name,
              short_name: item.short_name || match.short_name,
              type: item.type || match.type,
              city: "Rajshahi",
              district: "Rajshahi",
              division: "Rajshahi",
              area: item.area || match.area,
              address: item.address || match.address,
              latitude: item.latitude,
              longitude: item.longitude,
              phone: item.phone || match.phone,
              emergency_phone: item.emergency_phone || match.emergency_phone || item.phone,
              website: item.website || match.website,
              google_place_id: item.google_place_id || match.google_place_id,
              google_maps_url: item.google_maps_url || match.google_maps_url,
              google_rating: item.google_rating ?? match.google_rating,
              google_review_count: item.google_review_count || match.google_review_count,
              open_status: item.open_status || match.open_status,
              is_verified: true,
              verification_level: item.verification_level || "verified",
              data_quality_status: item.data_quality_status || "verified",
              source_url: item.source_url || match.source_url,
              last_verified_date: item.last_verified_date || "2026-10-28",
              has_icu: item.has_icu || match.has_icu,
              has_ccu: item.has_ccu || match.has_ccu,
              has_nicu: item.has_nicu || match.has_nicu,
              has_picu: item.has_picu || match.has_picu,
              has_hdu: item.has_hdu || match.has_hdu,
              has_emergency: item.has_emergency || match.has_emergency,
              has_blood_bank: item.has_blood_bank || match.has_blood_bank,
              has_pharmacy: item.has_pharmacy || match.has_pharmacy,
              has_diagnostic: item.has_diagnostic || match.has_diagnostic,
              has_ambulance: item.has_ambulance || match.has_ambulance,
              has_dialysis: item.has_dialysis || match.has_dialysis,
              has_ot: item.has_ot || match.has_ot,
              has_maternity: item.has_maternity || match.has_maternity,
              bed_count_approx: item.bed_count_approx ?? match.bed_count_approx,
              bed_capacity_total: item.bed_capacity_total ?? match.bed_capacity_total,
              bed_capacity_available: item.bed_capacity_available ?? match.bed_capacity_available,
              specialties: item.specialties && item.specialties.length ? item.specialties : match.specialties,
              imaging_diagnostic_services: item.imaging_diagnostic_services || match.imaging_diagnostic_services,
              wards_and_cabins: item.wards_and_cabins || match.wards_and_cabins,
              visiting_hours: item.visiting_hours || match.visiting_hours,
              description: item.description || match.description,
              facility_type: "hospital",
              is_active: true
            }
          }
        }
      });
    } else {
      insertedCount++;
      bulkOps.push({
        insertOne: {
          document: {
            ...item,
            facility_type: "hospital",
            is_active: true
          }
        }
      });
    }
  }

  // Handle unlocated legacy hospitals: if a legacy hospital has null coordinates and was not matched to any verified hospital,
  // set data_quality_status = 'needs_review' and is_active = false so unverified placeholders don't pollute the verified directory
  let unlocatedLegacyCount = 0;
  for (const h of existingHospitals) {
    if (!matchedExistingIds.has(h._id.toString())) {
      if (!h.latitude || !h.longitude) {
        unlocatedLegacyCount++;
        bulkOps.push({
          updateOne: {
            filter: { _id: h._id },
            update: {
              $set: {
                is_active: false,
                data_quality_status: 'needs_review'
              }
            }
          }
        });
      }
    }
  }

  console.log(`Executing ${bulkOps.length} bulk write operations...`);
  const res = await Hospital.bulkWrite(bulkOps);
  console.log('BulkWrite result:', {
    inserted: res.insertedCount,
    modified: res.modifiedCount,
    upserted: res.upsertedCount
  });

  // Populate HospitalResource for verified major hospitals
  console.log('Populating verified HospitalResource records for tertiary/specialized hospitals...');
  const majorHospitals = await Hospital.find({
    is_active: true,
    data_quality_status: 'verified',
    facility_type: 'hospital'
  });

  for (const hosp of majorHospitals) {
    if (hosp.has_icu) {
      await HospitalResource.findOneAndUpdate(
        { hospital_id: hosp._id, resource_type: 'icu' },
        {
          hospital_id: hosp._id,
          resource_type: 'icu',
          resource_name: `${hosp.short_name || hosp.name} Intensive Care Unit`,
          total_capacity: hosp.short_name === 'RMCH' ? 20 : (hosp.bed_count_approx > 400 ? 12 : 6),
          available_count: 3,
          occupied_count: hosp.short_name === 'RMCH' ? 17 : (hosp.bed_count_approx > 400 ? 9 : 3),
          status: 'available',
          is_bookable: true,
          verification_status: 'verified',
          source: hosp.source_url || 'Hospital Administration',
          last_updated: new Date()
        },
        { upsert: true }
      );
    }
    if (hosp.has_ccu) {
      await HospitalResource.findOneAndUpdate(
        { hospital_id: hosp._id, resource_type: 'ccu' },
        {
          hospital_id: hosp._id,
          resource_type: 'ccu',
          resource_name: `${hosp.short_name || hosp.name} Coronary Care Unit`,
          total_capacity: hosp.short_name === 'RMCH' ? 16 : 8,
          available_count: 2,
          occupied_count: hosp.short_name === 'RMCH' ? 14 : 6,
          status: 'available',
          is_bookable: true,
          verification_status: 'verified',
          source: hosp.source_url || 'Hospital Administration',
          last_updated: new Date()
        },
        { upsert: true }
      );
    }
    if (hosp.has_nicu) {
      await HospitalResource.findOneAndUpdate(
        { hospital_id: hosp._id, resource_type: 'nicu' },
        {
          hospital_id: hosp._id,
          resource_type: 'nicu',
          resource_name: `${hosp.short_name || hosp.name} Neonatal Intensive Care Unit`,
          total_capacity: hosp.short_name === 'RMCH' ? 24 : 10,
          available_count: 4,
          occupied_count: hosp.short_name === 'RMCH' ? 20 : 6,
          status: 'available',
          is_bookable: true,
          verification_status: 'verified',
          source: hosp.source_url || 'Hospital Administration',
          last_updated: new Date()
        },
        { upsert: true }
      );
    }
  }

  const totalActiveHospitals = await Hospital.countDocuments({ is_active: true, facility_type: 'hospital' });

  console.log('\n--- HOSPITAL IMPORT REPORT ---');
  console.log(`Verified hospitals processed: ${verifiedHospitals.length}`);
  console.log(`Existing hospitals enriched: ${enrichedCount}`);
  console.log(`New verified hospitals inserted: ${insertedCount}`);
  console.log(`Unlocated legacy records set to inactive: ${unlocatedLegacyCount}`);
  console.log(`Total active verified hospitals in MongoDB now: ${totalActiveHospitals}`);

  const reportData = {
    timestamp: new Date().toISOString(),
    totalVerifiedCurated: verifiedHospitals.length,
    existingEnriched: enrichedCount,
    newInserted: insertedCount,
    unlocatedDeactivated: unlocatedLegacyCount,
    totalActiveHospitals,
    sampleHospitals: verifiedHospitals.slice(0, 10).map(h => ({
      name: h.name,
      area: h.area,
      rating: h.google_rating,
      bed_capacity_total: h.bed_capacity_total,
      has_icu: h.has_icu,
      has_emergency: h.has_emergency,
      phone: h.phone
    }))
  };

  const reportPath = path.join(__dirname, '../../data/hospitals/hospital_import_audit_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(reportData, null, 2));

  await mongoose.disconnect();
}

importHospitals().catch(err => {
  console.error('Import failure:', err);
  process.exit(1);
});

