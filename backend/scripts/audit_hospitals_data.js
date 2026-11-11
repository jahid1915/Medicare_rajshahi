const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const mongoose = require('mongoose');

async function auditHospitals() {
  await connectToDatabase();
  const db = mongoose.connection.db;

  const mongoHospitals = await db.collection('hospitals').find({}).toArray();
  console.log(`MongoDB 'hospitals' collection count: ${mongoHospitals.length}`);

  const feHospitalsFile = path.join(__dirname, '../../frontend/src/data/rajshahiHospitals.js');
  let feCount = 0;
  if (fs.existsSync(feHospitalsFile)) {
    const content = fs.readFileSync(feHospitalsFile, 'utf8');
    const matches = content.match(/id:\s*['"]([^'"]+)['"]/g);
    feCount = matches ? matches.length : 0;
  }
  console.log(`Frontend rajshahiHospitals.js detected entries: ${feCount}`);

  // Sample fields of mongo document
  if (mongoHospitals.length > 0) {
    console.log('Sample hospital in MongoDB:', {
      _id: mongoHospitals[0]._id,
      name: mongoHospitals[0].name,
      type: mongoHospitals[0].type || mongoHospitals[0].category,
      address: mongoHospitals[0].address,
      phone: mongoHospitals[0].phone || mongoHospitals[0].contact,
      beds: mongoHospitals[0].beds || mongoHospitals[0].bed_capacity
    });
  }

  process.exit(0);
}

auditHospitals().catch(err => {
  console.error(err);
  process.exit(1);
});

