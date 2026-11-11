const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const Doctor = require('../models/Doctor');

async function verify() {
  await connectToDatabase();

  const total = await Doctor.countDocuments({});
  const verified = await Doctor.countDocuments({ verified: true });
  const active = await Doctor.countDocuments({ is_active: true });

  console.log('MongoDB Verification:');
  console.log('  Total doctors in DB:', total);
  console.log('  Verified doctors in DB:', verified);
  console.log('  Active doctors in DB:', active);

  const targets = [
    'Cardiothoracic Surgery',
    'Dentistry',
    'ENT (Ear, Nose, Throat)',
    'Medicine Specialist',
    'Ophthalmology (Eye)',
    'Neurology'
  ];

  console.log('\nVerified Doctor Counts for User Screenshot Categories:');
  for (const t of targets) {
    const c = await Doctor.countDocuments({ specialty: t, verified: true });
    console.log(`  - ${t}: ${c} Verified Doctors`);
  }

  // Test live API stats
  const stats = await fetch('http://localhost:5000/api/doctors/meta/stats').then(r => r.json());
  console.log('\nLive API Response (/api/doctors/meta/stats):', stats.data);

  process.exit(0);
}

verify().catch(console.error);

