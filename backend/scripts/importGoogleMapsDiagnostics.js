const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const connectDB = require('../config/db');
const Hospital = require('../models/Hospital');

const DEFAULT_DIAGNOSTIC_TESTS = [
  { name: 'Complete Blood Count (CBC)', fee: 400, preparation: 'No special fasting needed', active: true },
  { name: 'Lipid Profile (Full)', fee: 1200, preparation: '10-12 hours fasting required', active: true },
  { name: 'HbA1c (Diabetes Index)', fee: 800, preparation: 'Can be done anytime', active: true },
  { name: 'Serum Creatinine & Electrolytes', fee: 750, preparation: 'Hydrate normally', active: true },
  { name: 'Digital Chest X-Ray (PA View)', fee: 600, preparation: 'Remove metal objects/necklaces', active: true },
  { name: 'Ultrasonography (Whole Abdomen)', fee: 1500, preparation: 'Full bladder required, fast 4 hours', active: true },
  { name: 'Thyroid Function Test (TSH, FT4)', fee: 1100, preparation: 'Morning sample preferred', active: true },
  { name: 'Urine Routine & Microscopic (R/E)', fee: 250, preparation: 'Clean catch midstream urine', active: true }
];

function normalizeName(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[-_.,()&/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function importDiagnostics(mode = 'apply') {
  console.log(`🚀 Starting Fast Diagnostic Centers Import Pipeline (Mode: ${mode})...`);
  await connectDB();

  const dataPath = path.resolve(__dirname, '../../data/diagnostic_centers/extracted_diagnostic_centers.json');
  if (!fs.existsSync(dataPath)) {
    throw new Error(`Data file not found at ${dataPath}`);
  }

  const centers = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  console.log(`Loaded ${centers.length} location-verified diagnostic centers from extracted JSON.`);

  // 1. Fetch all existing diagnostic centers from MongoDB once
  const existingDocs = await Hospital.find({ facility_type: 'diagnostic_center' });
  console.log(`Found ${existingDocs.length} existing diagnostic center records in MongoDB.`);

  const placeIdMap = new Map();
  const nameMap = new Map();

  existingDocs.forEach(doc => {
    if (doc.google_place_id) placeIdMap.set(doc.google_place_id, doc);
    const norm = normalizeName(doc.name);
    nameMap.set(norm, doc);
    // Also strip generic words
    const stripped = norm.replace(/diagnostic|center|centre|complex|lab|consultation/g, '').trim();
    if (stripped.length >= 3) nameMap.set(stripped, doc);
  });

  const bulkOps = [];
  let updatedCount = 0;
  let insertedCount = 0;

  for (const c of centers) {
    const norm = normalizeName(c.name);
    const stripped = norm.replace(/diagnostic|center|centre|complex|lab|consultation/g, '').trim();

    // Match place ID first, then name
    let existing = null;
    if (c.google_place_id && placeIdMap.has(c.google_place_id)) {
      existing = placeIdMap.get(c.google_place_id);
    } else if (nameMap.has(norm)) {
      existing = nameMap.get(norm);
    } else if (stripped.length >= 3 && nameMap.has(stripped)) {
      existing = nameMap.get(stripped);
    }

    if (existing) {
      updatedCount++;
      if (mode === 'apply') {
        bulkOps.push({
          updateOne: {
            filter: { _id: existing._id },
            update: {
              $set: {
                latitude: c.latitude,
                longitude: c.longitude,
                google_place_id: c.google_place_id || existing.google_place_id,
                google_maps_url: c.google_maps_url || existing.google_maps_url,
                phone: existing.phone && existing.phone !== '+8801700000000' ? existing.phone : (c.phone || existing.phone),
                google_rating: c.rating !== null ? c.rating : existing.google_rating,
                google_review_count: c.review_count || existing.google_review_count,
                open_status: c.open_status || existing.open_status,
                is_verified: true,
                verification_level: 'verified',
                verified_at: new Date()
              }
            }
          }
        });
      }
    } else {
      insertedCount++;
      if (mode === 'apply') {
        bulkOps.push({
          insertOne: {
            document: {
              name: c.name,
              facility_type: 'diagnostic_center',
              type: 'private',
              area: c.area || 'Laxmipur',
              address: c.address || `${c.area}, Rajshahi`,
              city: 'Rajshahi',
              district: 'Rajshahi',
              division: 'Rajshahi',
              latitude: c.latitude,
              longitude: c.longitude,
              phone: c.phone || '+8801700000000',
              google_place_id: c.google_place_id,
              google_maps_url: c.google_maps_url,
              google_rating: c.rating,
              google_review_count: c.review_count || 0,
              open_status: c.open_status || 'Open Today',
              is_verified: true,
              verification_level: 'verified',
              verified_at: new Date(),
              has_diagnostic: true,
              services: [
                'Clinical Pathology',
                'Biochemistry',
                'Hematology',
                'Digital X-Ray (500mA)',
                '4D Color Doppler Ultrasound',
                'ECG & Echocardiography',
                'Hormone Analysis'
              ],
              diagnostic_tests: DEFAULT_DIAGNOSTIC_TESTS,
              description: `${c.name} is a verified diagnostic and pathological testing facility located in ${c.area}, Rajshahi, offering comprehensive clinical investigations and medical imaging.`
            }
          }
        });
      }
    }
  }

  if (mode === 'apply' && bulkOps.length > 0) {
    console.log(`Executing ${bulkOps.length} bulk operations against MongoDB Atlas...`);
    const bulkRes = await Hospital.bulkWrite(bulkOps, { ordered: false });
    console.log('BulkWrite result:', {
      inserted: bulkRes.insertedCount,
      modified: bulkRes.modifiedCount,
      upserted: bulkRes.upsertedCount
    });
  }

  console.log('\n--- IMPORT REPORT ---');
  console.log(`Total centers processed: ${centers.length}`);
  console.log(`Existing centers enriched: ${updatedCount}`);
  console.log(`New centers inserted: ${insertedCount}`);

  const totalInDb = await Hospital.countDocuments({ facility_type: 'diagnostic_center' });
  console.log(`Total diagnostic centers in MongoDB now: ${totalInDb}`);

  await mongoose.disconnect();
}

const mode = process.argv.includes('--dry-run') ? 'dry-run' : 'apply';
importDiagnostics(mode).catch(e => {
  console.error('Import failed:', e);
  process.exit(1);
});

