const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Pharmacy = require('../models/Pharmacy');

async function main() {
  try {
    await connectDB();
    const count = await Pharmacy.countDocuments();
    const sample = await Pharmacy.find().limit(5).lean();
    console.log('Total pharmacies in database:', count);
    console.log('Sample pharmacies:', JSON.stringify(sample, null, 2));
  } catch (err) {
    console.error('Error inspecting pharmacies:', err);
  } finally {
    await mongoose.disconnect();
  }
}

main();
