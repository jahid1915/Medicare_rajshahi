const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');

async function inspect() {
  await mongoose.connect(process.env.MONGO_URI);

  const docsWithHospital = await Doctor.countDocuments({ hospital_id: { $ne: null } });
  console.log('Doctors with hospital_id:', docsWithHospital);

  const allDoctors = await Doctor.find({}).lean();
  console.log('Total doctors:', allDoctors.length);

  // Group all chamber & workplace data
  // Let's identify the facility names, clean them, normalize them
  const rawChamberMap = new Map();

  allDoctors.forEach(doc => {
    (doc.chambers || []).forEach(ch => {
      let rawName = (ch.name || '').trim();
      if (!rawName) return;

      if (!rawChamberMap.has(rawName)) {
        rawChamberMap.set(rawName, {
          rawName,
          count: 0,
          doctors: [],
          specialties: new Set(),
          addresses: new Set(),
          visitingHours: new Set(),
          phones: new Set()
        });
      }
      const entry = rawChamberMap.get(rawName);
      entry.count++;
      entry.doctors.push(doc._id);
      if (doc.specialty) entry.specialties.add(doc.specialty);
      if (ch.address && ch.address.trim()) entry.addresses.add(ch.address.trim());
      if (ch.visiting_hours) entry.visitingHours.add(ch.visiting_hours.trim());
      if (ch.visiting_hour) entry.visitingHours.add(ch.visiting_hour.trim());
      if (ch.appointment) entry.phones.add(ch.appointment.trim());
      if (Array.isArray(ch.appointment_numbers)) {
        ch.appointment_numbers.forEach(p => p && entry.phones.add(p.trim()));
      }
    });
  });

  console.log(`\nFound ${rawChamberMap.size} unique raw chamber names across all doctor profiles.`);

  // Let's print all facilities and how they could be normalized / classified
  console.log('\n--- ALL RAW CHAMBER FACILITIES ---');
  Array.from(rawChamberMap.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .forEach(([name, info]) => {
      console.log(`[Count: ${info.count}] "${name}"`);
      if (info.addresses.size > 0) console.log(`   Addresses: ${Array.from(info.addresses).slice(0, 2).join(' | ')}`);
      if (info.phones.size > 0) console.log(`   Phones: ${Array.from(info.phones).slice(0, 2).join(' | ')}`);
    });

  await mongoose.disconnect();
}

inspect().catch(err => {
  console.error(err);
  process.exit(1);
});
