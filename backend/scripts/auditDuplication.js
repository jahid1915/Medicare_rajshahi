const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');

async function checkDuplicates() {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  console.log('--- CHECKING DUPLICATION ACROSS CORE COLLECTIONS ---');

  // 1. Doctors duplicate by BMDC number
  const doctorBmdcDups = await db.collection('doctors').aggregate([
    { $match: { bmdc_reg_number: { $exists: true, $ne: null, $ne: '' } } },
    { $group: { _id: '$bmdc_reg_number', count: { $sum: 1 }, names: { $push: '$name' } } },
    { $match: { count: { $gt: 1 } } }
  ]).toArray();
  console.log('Doctors with duplicate BMDC numbers:', doctorBmdcDups.length);

  // 2. Doctors duplicate by normalized Name
  const doctorNameDups = await db.collection('doctors').aggregate([
    { $project: { normName: { $toLower: '$name' }, name: 1, specialty: 1, phone: 1 } },
    { $group: { _id: '$normName', count: { $sum: 1 }, ids: { $push: '$_id' }, specialties: { $push: '$specialty' } } },
    { $match: { count: { $gt: 1 } } }
  ]).toArray();
  console.log('Doctors with identical names:', doctorNameDups.length);
  if (doctorNameDups.length > 0) {
    console.log('Sample doctor name dups:', JSON.stringify(doctorNameDups.slice(0, 3), null, 2));
  }

  // 3. Medicines duplicate by Brand Name + Strength
  const medicineDups = await db.collection('medicines').aggregate([
    { $project: { key: { $concat: [{ $toLower: '$brand_name' }, ' | ', { $toLower: { $ifNull: ['$strength', ''] } }] }, brand_name: 1, strength: 1, dosage_form: 1 } },
    { $group: { _id: '$key', count: { $sum: 1 }, ids: { $push: '$_id' }, dosage_forms: { $push: '$dosage_form' } } },
    { $match: { count: { $gt: 1 } } }
  ]).toArray();
  console.log('Medicines with identical brand + strength:', medicineDups.length);
  if (medicineDups.length > 0) {
    console.log('Sample medicine dups:', JSON.stringify(medicineDups.slice(0, 3), null, 2));
  }

  // 4. Hospitals duplicate by normalized Name
  const hospitalDups = await db.collection('hospitals').aggregate([
    { $project: { normName: { $toLower: '$name' }, name: 1, area: 1, facility_type: 1 } },
    { $group: { _id: '$normName', count: { $sum: 1 }, ids: { $push: '$_id' }, areas: { $push: '$area' } } },
    { $match: { count: { $gt: 1 } } }
  ]).toArray();
  console.log('Hospitals with identical names:', hospitalDups.length);

  // 5. Pharmacies duplicate by normalized Name + Area
  const pharmacyDups = await db.collection('pharmacies').aggregate([
    { $project: { key: { $concat: [{ $toLower: '$name' }, ' | ', { $toLower: { $ifNull: ['$area', ''] } }] }, name: 1, area: 1 } },
    { $group: { _id: '$key', count: { $sum: 1 }, ids: { $push: '$_id' } } },
    { $match: { count: { $gt: 1 } } }
  ]).toArray();
  console.log('Pharmacies with identical name + area:', pharmacyDups.length);

  // 6. Doctor Schedules count
  const totalSchedules = await db.collection('doctorschedules').countDocuments();
  console.log('Total Doctor Schedules:', totalSchedules);

  await mongoose.disconnect();
}
checkDuplicates().catch(console.error);

