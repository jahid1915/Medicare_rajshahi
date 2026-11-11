const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { importPharmacyDirectory } = require('../services/pharmacyDirectoryService');
const Pharmacy = require('../models/Pharmacy');

async function run() {
  console.log('🚀 Starting Niramoy Rajshahi Pharmacy Directory Import...');
  try {
    await connectDB();
    const filePath = path.join(__dirname, '../../data/rajshahi_pharmacy_directory.xlsx');
    console.log(`📁 Source file: ${filePath}`);

    const report = await importPharmacyDirectory({ filePath });
    console.log('\n📊 ─── Ingestion Report ───');
    console.log(`Total Source Rows:       ${report.totalRows}`);
    console.log(`New Records Created:     ${report.imported}`);
    console.log(`Existing Records Updated:${report.updated}`);
    console.log(`Records Skipped:         ${report.skipped}`);
    console.log(`Duplicates Flagged:      ${report.duplicatesFlagged}`);
    console.log(`Verified/Decoded Coords: ${report.verifiedCoords}`);
    console.log(`Unverified Coordinates:  ${report.unverifiedCoords}`);
    console.log('\n🏙️ Area Distribution:');
    console.table(report.areasCount);

    if (report.errors.length) {
      console.warn('\n⚠️ Encountered Errors:', report.errors);
    }

    const totalInDb = await Pharmacy.countDocuments();
    console.log(`\n✅ Verification: Total pharmacies now in MongoDB: ${totalInDb}`);

  } catch (err) {
    console.error('❌ Import failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('🔒 Database connection closed.');
  }
}

run();

