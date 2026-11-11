require('dotenv').config({ path: './backend/.env' });
const connectDB = require('../config/db');
const Hospital = require('../models/Hospital');

(async () => {
  await connectDB();
  const hospitals = await Hospital.find({ facility_type: { $ne: 'diagnostic_center' } }).lean();
  console.log('Count of non-diagnostic_center hospitals:', hospitals.length);
  console.log('Sample names and areas:');
  hospitals.slice(0, 20).forEach(h => console.log('-', h.name, '| area:', h.area, '| facility_type:', h.facility_type, '| coords:', h.latitude, h.longitude));
  process.exit(0);
})().catch(err => {
  console.error(err);
  process.exit(1);
});

