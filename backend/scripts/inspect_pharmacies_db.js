const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const Pharmacy = require('../models/Pharmacy');

async function inspectPharmacies() {
  await connectToDatabase();
  const total = await Pharmacy.countDocuments({});
  const active = await Pharmacy.countDocuments({ is_active: true });
  const verified = await Pharmacy.countDocuments({ is_verified: true });
  const withCoords = await Pharmacy.countDocuments({ latitude: { $ne: null }, longitude: { $ne: null } });

  console.log('Total in Pharmacy Collection:', total);
  console.log('is_active: true ->', active);
  console.log('is_verified: true ->', verified);
  console.log('with valid coordinates ->', withCoords);

  const csvFile = path.join(__dirname, '../../data/rajshahi_pharmacy_directory.csv');
  if (fs.existsSync(csvFile)) {
    const lines = fs.readFileSync(csvFile, 'utf8').trim().split('\n');
    console.log(`CSV rajshahi_pharmacy_directory.csv lines: ${lines.length - 1} records`);
  }

  process.exit(0);
}

inspectPharmacies().catch(console.error);

