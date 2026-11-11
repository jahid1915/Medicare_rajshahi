const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectDB = require('../config/db');
const Medicine = require('../models/Medicine');

async function main() {
  await connectDB();
  console.log('Connected to DB');
  
  const total = await Medicine.countDocuments();
  console.log('Total medicines in DB:', total);

  const keys = await Medicine.distinct('source_key');
  console.log('Distinct source_keys in DB:', keys);
  for (const k of keys) {
    const c = await Medicine.countDocuments({ source_key: k });
    console.log(`  ${k || '(null/empty)'}: ${c}`);
  }

  const sample = await Medicine.findOne({ source_key: 'arogga_catalog' });
  if (sample) {
    console.log('Sample arogga_catalog item:');
    console.log('  brand_name:', sample.brand_name);
    console.log('  image_url:', sample.image_url);
    console.log('  images:', sample.images);
    console.log('  image_rights_reference:', sample.image_rights_reference);
  }

  await mongoose.disconnect();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
