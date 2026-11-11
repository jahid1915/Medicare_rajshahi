const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectDB = require('../config/db');
const Medicine = require('../models/Medicine');
const MedicineCategory = require('../models/MedicineCategory');
const MedicineImage = require('../models/MedicineImage');
const MedicineIngestionJob = require('../models/MedicineIngestionJob');

async function resetMedicineDatabase() {
  await connectDB();
  console.log('Connected to MongoDB. Deleting old medicine catalog collections...');

  const medRes = await Medicine.deleteMany({});
  console.log(`Deleted ${medRes.deletedCount} records from 'medicines' collection.`);

  const catRes = await MedicineCategory.deleteMany({});
  console.log(`Deleted ${catRes.deletedCount} records from 'medicinecategories' collection.`);

  const imgRes = await MedicineImage.deleteMany({});
  console.log(`Deleted ${imgRes.deletedCount} records from 'medicineimages' collection.`);

  const jobRes = await MedicineIngestionJob.deleteMany({});
  console.log(`Deleted ${jobRes.deletedCount} records from 'medicineingestionjobs' collection.`);

  console.log('✅ Medicine database completely cleared and ready for fresh ingestion.');
  process.exit(0);
}

resetMedicineDatabase().catch(err => {
  console.error('Error resetting database:', err);
  process.exit(1);
});

