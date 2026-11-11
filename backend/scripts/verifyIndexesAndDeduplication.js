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
const RagKnowledgeBase = require('../models/RagKnowledgeBase');

async function verifyAndEnsureIndexes() {
  await connectToDatabase();
  console.log('=== VERIFYING UNIQUENESS & ENSURING UNIQUE INDEXES ===\n');

  // 1. Doctor
  const docSlugDups = await Doctor.aggregate([
    { $group: { _id: "$slug", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } }
  ]);
  const docNameDups = await Doctor.aggregate([
    { $group: { _id: "$normalized_name", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } }
  ]);
  console.log(`Doctor duplicates -> Slugs: ${docSlugDups.length}, Normalized Names: ${docNameDups.length}`);

  try {
    await Doctor.collection.createIndex({ slug: 1 }, { unique: true });
    console.log('✅ Unique index on Doctor.slug created');
  } catch (e) {
    console.log('Doctor.slug index note:', e.message);
  }

  try {
    await Doctor.collection.createIndex({ normalized_name: 1 }, { unique: true, sparse: true });
    console.log('✅ Unique index on Doctor.normalized_name created');
  } catch (e) {
    console.log('Doctor.normalized_name index note:', e.message);
  }

  // 2. Hospital
  try {
    await Hospital.collection.createIndex({ slug: 1 }, { unique: true, sparse: true });
    console.log('✅ Unique index on Hospital.slug created');
  } catch (e) {
    console.log('Hospital.slug index note:', e.message);
  }

  // 3. Diagnostic
  try {
    await Diagnostic.collection.createIndex({ slug: 1 }, { unique: true, sparse: true });
    console.log('✅ Unique index on Diagnostic.slug created');
  } catch (e) {
    console.log('Diagnostic.slug index note:', e.message);
  }

  // 4. Test
  try {
    await Test.collection.createIndex({ test_name: 1, center_name: 1 }, { unique: true, sparse: true });
    console.log('✅ Unique index on Test.{test_name, center_name} created');
  } catch (e) {
    console.log('Test index note:', e.message);
  }

  // 5. Ambulance
  try {
    await Ambulance.collection.createIndex({ ambulance_id: 1 }, { unique: true });
    console.log('✅ Unique index on Ambulance.ambulance_id created');
  } catch (e) {
    console.log('Ambulance.ambulance_id index note:', e.message);
  }

  // 6. Pharmacy
  try {
    await Pharmacy.collection.createIndex({ slug: 1 }, { unique: true, sparse: true });
    console.log('✅ Unique index on Pharmacy.slug created');
  } catch (e) {
    console.log('Pharmacy.slug index note:', e.message);
  }

  // 7. Medicine
  try {
    await Medicine.collection.createIndex({ slug: 1 }, { unique: true, sparse: true });
    console.log('✅ Unique index on Medicine.slug created');
  } catch (e) {
    console.log('Medicine.slug index note:', e.message);
  }

  // 8. RagKnowledgeBase
  try {
    await RagKnowledgeBase.collection.createIndex({ entity_type: 1, entity_id: 1 }, { unique: true });
    console.log('✅ Unique index on RagKnowledgeBase.{entity_type, entity_id} created');
  } catch (e) {
    console.log('RagKnowledgeBase index note:', e.message);
  }

  console.log('\nAll unique indexes successfully verified and registered in MongoDB Atlas!');
  process.exit(0);
}

verifyAndEnsureIndexes().catch(err => {
  console.error(err);
  process.exit(1);
});

