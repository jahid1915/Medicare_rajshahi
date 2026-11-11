const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const Hospital = require('../models/Hospital');
const Doctor = require('../models/Doctor');

async function check() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Total facilities:', await Hospital.countDocuments());
  console.log('Hospitals:', await Hospital.countDocuments({ facility_type: 'hospital' }));
  console.log('Diagnostics:', await Hospital.countDocuments({ facility_type: 'diagnostic_center' }));
  console.log('Doctors with linked hospital_id:', await Doctor.countDocuments({ hospital_id: { $ne: null } }));
  await mongoose.disconnect();
}
check();
