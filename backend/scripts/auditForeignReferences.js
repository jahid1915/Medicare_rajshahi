const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');

async function checkForeignReferences() {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  console.log('--- AUDITING FOREIGN KEY & OBJECTID INTEGRITY ---');

  // 1. Check Doctor Schedules -> Doctors
  const doctorIds = new Set((await db.collection('doctors').find({}, { projection: { _id: 1 } }).toArray()).map(d => d._id.toString()));
  const schedules = await db.collection('doctorschedules').find({}, { projection: { _id: 1, doctor_id: 1 } }).toArray();
  const orphanSchedules = schedules.filter(s => s.doctor_id && !doctorIds.has(s.doctor_id.toString()));
  console.log(`Doctor Schedules: total ${schedules.length}, orphaned (no matching doctor): ${orphanSchedules.length}`);

  // 2. Check Doctor Branches -> Doctors
  const branches = await db.collection('doctorbranches').find({}, { projection: { _id: 1, doctor_id: 1 } }).toArray();
  const orphanBranches = branches.filter(b => b.doctor_id && !doctorIds.has(b.doctor_id.toString()));
  console.log(`Doctor Branches: total ${branches.length}, orphaned (no matching doctor): ${orphanBranches.length}`);

  // 3. Check Appointments -> Doctors & Users
  const userIds = new Set((await db.collection('users').find({}, { projection: { _id: 1 } }).toArray()).map(u => u._id.toString()));
  const appointments = await db.collection('appointments').find({}, { projection: { _id: 1, doctor_id: 1, user_id: 1, patient_id: 1 } }).toArray();
  const orphanApptDoctors = appointments.filter(a => a.doctor_id && !doctorIds.has(a.doctor_id.toString()));
  const orphanApptUsers = appointments.filter(a => {
    const uid = a.user_id || a.patient_id;
    return uid && !userIds.has(uid.toString());
  });
  console.log(`Appointments: total ${appointments.length}, orphaned doctor: ${orphanApptDoctors.length}, orphaned user: ${orphanApptUsers.length}`);

  // 4. Check Prescriptions -> Doctors & Appointments
  const prescriptions = await db.collection('prescriptions').find({}, { projection: { _id: 1, doctor_id: 1, appointment_id: 1 } }).toArray();
  const orphanRxDoctors = prescriptions.filter(p => p.doctor_id && !doctorIds.has(p.doctor_id.toString()));
  console.log(`Prescriptions: total ${prescriptions.length}, orphaned doctor: ${orphanRxDoctors.length}`);

  // 5. Check Pharmacy Inventories -> Medicines & Pharmacies
  const medicineIds = new Set((await db.collection('medicines').find({}, { projection: { _id: 1 } }).toArray()).map(m => m._id.toString()));
  const pharmacyIds = new Set((await db.collection('pharmacies').find({}, { projection: { _id: 1 } }).toArray()).map(p => p._id.toString()));
  const inventories = await db.collection('pharmacyinventories').find({}, { projection: { _id: 1, medicine_id: 1, pharmacy_id: 1 } }).toArray();
  const orphanInvMeds = inventories.filter(i => i.medicine_id && !medicineIds.has(i.medicine_id.toString()));
  const orphanInvPharms = inventories.filter(i => i.pharmacy_id && !pharmacyIds.has(i.pharmacy_id.toString()));
  console.log(`Pharmacy Inventories: total ${inventories.length}, orphaned medicine: ${orphanInvMeds.length}, orphaned pharmacy: ${orphanInvPharms.length}`);

  await mongoose.disconnect();
}
checkForeignReferences().catch(console.error);

