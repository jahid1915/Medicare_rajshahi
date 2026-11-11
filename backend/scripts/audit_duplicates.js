const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');

const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');
const Diagnostic = require('../models/Diagnostic');
const Test = require('../models/Test');
const Ambulance = require('../models/Ambulance');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');

async function audit() {
  await connectToDatabase();
  console.log('=== DUPLICATE AUDIT REPORT ===\n');

  // 1. Doctors
  const totalDoctors = await Doctor.countDocuments();
  console.log(`Total Doctors: ${totalDoctors}`);

  const sampleDup = await Doctor.find({ name: /Noor-E-Atia Lovely/i }).lean();
  console.log(`Found ${sampleDup.length} records for Dr. Noor-E-Atia Lovely:`);
  sampleDup.forEach(d => console.log(`  - ID: ${d._id} | Slug: ${d.slug} | Specialty: "${d.specialty}" | Chambers: ${d.chambers?.length}`));

  // Check specialties breakdown
  const specs = await Doctor.aggregate([
    { $group: { _id: "$specialty", count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ]);
  console.log('\nSpecialties breakdown (first 25):');
  specs.slice(0, 25).forEach(s => {
    const raw = s._id;
    const hex = Buffer.from(raw || '').toString('hex');
    console.log(`  ${JSON.stringify(raw)} (len ${raw?.length}, hex ${hex}): ${s.count}`);
  });

  // Group doctors by normalized name
  const nameGroups = await Doctor.aggregate([
    {
      $project: {
        name: 1,
        normalized_name: {
          $toLower: {
            $trim: { input: "$name" }
          }
        }
      }
    },
    {
      $group: {
        _id: "$normalized_name",
        count: { $sum: 1 },
        ids: { $push: "$_id" }
      }
    },
    { $match: { count: { $gt: 1 } } },
    { $sort: { count: -1 } }
  ]);

  console.log(`\nDuplicate Doctor Groups by Normalized Name: ${nameGroups.length}`);
  console.log('Top 10 duplicate doctor names:');
  nameGroups.slice(0, 10).forEach(g => console.log(`  - "${g._id}": ${g.count} copies`));

  // 2. Check other collections for duplicates
  console.log('\n--- Other Collections Audit ---');
  const [hospCount, diagCount, testCount, ambCount, pharmCount, medCount] = await Promise.all([
    Hospital.countDocuments(),
    Diagnostic.countDocuments(),
    Test.countDocuments(),
    Ambulance.countDocuments(),
    Pharmacy.countDocuments(),
    Medicine.countDocuments()
  ]);

  console.log(`Hospitals: ${hospCount}`);
  console.log(`Diagnostics: ${diagCount}`);
  console.log(`Tests: ${testCount}`);
  console.log(`Ambulances: ${ambCount}`);
  console.log(`Pharmacies: ${pharmCount}`);
  console.log(`Medicines: ${medCount}`);

  process.exit(0);
}

audit().catch(console.error);

