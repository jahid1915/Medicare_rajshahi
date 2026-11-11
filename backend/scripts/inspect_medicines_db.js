const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const mongoose = require('mongoose');

async function inspectMedicines() {
  await connectToDatabase();
  const db = mongoose.connection.db;

  const medCount = await db.collection('medicines').countDocuments({});
  const catCount = await db.collection('medicinecategories').countDocuments({});
  console.log(`MongoDB 'medicines' count: ${medCount}`);
  console.log(`MongoDB 'medicinecategories' count: ${catCount}`);

  const recordsDir = path.join(__dirname, '../../data/medicines/records');
  if (fs.existsSync(recordsDir)) {
    const files = fs.readdirSync(recordsDir).filter(f => f.endsWith('.json'));
    console.log(`JSON files in data/medicines/records: ${files.length}`);
  }

  const sample = await db.collection('medicines').findOne({});
  console.log('Sample Medicine:', {
    _id: sample._id,
    name: sample.name || sample.brand_name,
    generic: sample.generic_name,
    strength: sample.strength,
    price: sample.price || sample.unit_price,
    images: sample.images
  });

  process.exit(0);
}

inspectMedicines().catch(console.error);

