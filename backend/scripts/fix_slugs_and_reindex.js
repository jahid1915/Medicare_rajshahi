const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const Doctor = require('../models/Doctor');
const Diagnostic = require('../models/Diagnostic');
const Test = require('../models/Test');

async function fixSlugsAndReindex() {
  await connectToDatabase();
  console.log('--- Fixing missing slugs & field names ---');

  // Fix Diagnostic slugs
  const diags = await Diagnostic.find({ $or: [{ slug: '' }, { slug: null }, { slug: { $exists: false } }] });
  console.log(`Diagnostics missing slug: ${diags.length}`);
  for (const d of diags) {
    const slug = (d.name || 'diag').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `diag-${d._id}`;
    await Diagnostic.updateOne({ _id: d._id }, { $set: { slug } });
  }

  // Fix Test test_name
  const tests = await Test.find({ $or: [{ test_name: null }, { test_name: '' }, { test_name: { $exists: false } }] });
  console.log(`Tests missing test_name: ${tests.length}`);
  for (const t of tests) {
    const test_name = t.name || t.test_name || 'Standard Lab Test';
    await Test.updateOne({ _id: t._id }, { $set: { test_name } });
  }

  // Drop old non-unique normalized_name index on Doctor and recreate as unique
  try {
    await Doctor.collection.dropIndex('normalized_name_1');
    console.log('Dropped old Doctor normalized_name_1 index');
  } catch (e) {
    console.log('Drop index note:', e.message);
  }
  await Doctor.collection.createIndex({ normalized_name: 1 }, { unique: true, sparse: true });
  console.log('Created unique index on Doctor.normalized_name');

  // Diagnostic slug unique index
  await Diagnostic.collection.createIndex({ slug: 1 }, { unique: true });
  console.log('Created unique index on Diagnostic.slug');

  // Test unique index
  await Test.collection.createIndex({ test_name: 1, center_name: 1 }, { unique: true });
  console.log('Created unique index on Test.{test_name, center_name}');

  console.log('✅ All indexes successfully rebuilt!');
  process.exit(0);
}

fixSlugsAndReindex().catch(err => {
  console.error(err);
  process.exit(1);
});

