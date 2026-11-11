const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');

async function audit() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const doctorCount = await Doctor.countDocuments();
  const hospitalCount = await Hospital.countDocuments();
  console.log(`Total doctors: ${doctorCount}`);
  console.log(`Total hospitals in Hospital collection: ${hospitalCount}`);

  // Fetch some doctors and inspect their workplaces and chambers
  const doctors = await Doctor.find({}, 'name specialty workplace chambers').lean();
  console.log(`Scanned ${doctors.length} doctors.`);

  const workplaces = new Set();
  const chamberNames = new Map();

  doctors.forEach(doc => {
    if (doc.workplace && doc.workplace.trim()) {
      workplaces.add(doc.workplace.trim());
    }
    if (Array.isArray(doc.chambers)) {
      doc.chambers.forEach(ch => {
        if (ch && ch.name && ch.name.trim()) {
          const name = ch.name.trim();
          if (!chamberNames.has(name)) {
            chamberNames.set(name, {
              count: 0,
              addresses: new Set(),
              sampleDoc: doc.name,
              specialties: new Set()
            });
          }
          const item = chamberNames.get(name);
          item.count++;
          if (ch.address) item.addresses.add(ch.address.trim());
          if (doc.specialty) item.specialties.add(doc.specialty);
        }
      });
    }
  });

  console.log(`\nDistinct doctor workplaces count: ${workplaces.size}`);
  console.log(`Sample workplaces (first 10):`, Array.from(workplaces).slice(0, 10));

  console.log(`\nDistinct doctor chamber facility names count: ${chamberNames.size}`);
  console.log(`Top 15 most frequent chamber facilities:`);
  const sortedChambers = Array.from(chamberNames.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 20);

  sortedChambers.forEach(([name, data]) => {
    console.log(`- "${name}": ${data.count} doctors, Address: [${Array.from(data.addresses).join(' | ')}]`);
  });

  const existingHospitals = await Hospital.find({}).lean();
  console.log(`\nExisting Hospitals (${existingHospitals.length}):`);
  existingHospitals.forEach(h => {
    console.log(`- [${h.type || 'N/A'}] "${h.name}" (Area: ${h.area || 'N/A'}, Phone: ${h.phone || 'N/A'}, Verified: ${h.is_verified})`);
  });

  await mongoose.disconnect();
}

audit().catch(err => {
  console.error('Audit error:', err);
  process.exit(1);
});
