const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const Hospital = require('../models/Hospital');

async function inspectHospitals() {
  await connectToDatabase();
  const total = await Hospital.countDocuments({});
  const active = await Hospital.countDocuments({ is_active: true });
  const byFacilityType = await Hospital.aggregate([
    { $group: { _id: '$facility_type', count: { $sum: 1 } } }
  ]);
  console.log('Total Hospitals in DB:', total);
  console.log('Active Hospitals in DB:', active);
  console.log('By Facility Type:', byFacilityType);

  const sample = await Hospital.findOne({});
  console.log('Sample Hospital keys:', Object.keys(sample.toObject()));
  process.exit(0);
}

inspectHospitals().catch(console.error);

