const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');

async function compareDiagnostics() {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  const countDiagnosticsColl = await db.collection('diagnostics').countDocuments();
  const countHospitalsDiag = await db.collection('hospitals').countDocuments({ facility_type: 'diagnostic_center' });
  const countHospitalsAll = await db.collection('hospitals').countDocuments();
  const countTests = await db.collection('tests').countDocuments();

  console.log('Collection "diagnostics" count:', countDiagnosticsColl);
  console.log('Collection "hospitals" with facility_type="diagnostic_center":', countHospitalsDiag);
  console.log('Collection "hospitals" total:', countHospitalsAll);
  console.log('Collection "tests" count:', countTests);

  const sampleDiagnostics = await db.collection('diagnostics').findOne();
  console.log('\nSample from "diagnostics" collection:');
  console.log(JSON.stringify(sampleDiagnostics, null, 2));

  const sampleHospitalDiag = await db.collection('hospitals').findOne({ facility_type: 'diagnostic_center' });
  console.log('\nSample from "hospitals" (facility_type=diagnostic_center):');
  console.log(JSON.stringify(sampleHospitalDiag, null, 2));

  await mongoose.disconnect();
}
compareDiagnostics().catch(console.error);

