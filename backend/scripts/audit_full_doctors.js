const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { MongoClient } = require('mongodb');

async function getClient() {
  const uri = process.env.MONGO_URI;
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      console.log(`Connecting to MongoDB Atlas (Attempt ${attempt}/10)...`);
      const client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
        socketTimeoutMS: 30000
      });
      await client.connect();
      console.log('✅ Connected to MongoDB Atlas!');
      return client;
    } catch (err) {
      console.log(`Attempt ${attempt} failed: ${err.message}`);
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  throw new Error('Failed to connect to MongoDB Atlas after 10 attempts');
}

async function audit() {
  const client = await getClient();
  try {
    const db = client.db('medicare_rajshahi');
    const doctorsCol = db.collection('doctors');

    // 1. Fetch all docs from MongoDB
    const mongoDocs = await doctorsCol.find({}).toArray();
    console.log(`\n======================================================`);
    console.log(`TOTAL DOCTORS IN MONGODB: ${mongoDocs.length}`);
    console.log(`======================================================`);

    // 2. Specialty breakdown in MongoDB
    const mongoSpecialties = {};
    mongoDocs.forEach(d => {
      const sp = d.specialty || 'Unspecified';
      mongoSpecialties[sp] = (mongoSpecialties[sp] || 0) + 1;
    });

    console.log('\n--- SPECIALTY BREAKDOWN IN MONGODB ---');
    Object.entries(mongoSpecialties)
      .sort((a, b) => b[1] - a[1])
      .forEach(([sp, count], i) => {
        console.log(`${i + 1}. "${sp}": ${count}`);
      });

    // 3. Check verification flags
    let verifiedCount = 0;
    let isVerifiedCount = 0;
    let eitherVerified = 0;
    let isActiveCount = 0;

    mongoDocs.forEach(d => {
      if (d.verified === true) verifiedCount++;
      if (d.is_verified === true) isVerifiedCount++;
      if (d.verified === true || d.is_verified === true) eitherVerified++;
      if (d.is_active === true) isActiveCount++;
    });

    console.log('\n--- FLAGS IN MONGODB ---');
    console.log(`verified === true: ${verifiedCount}`);
    console.log(`is_verified === true: ${isVerifiedCount}`);
    console.log(`verified || is_verified: ${eitherVerified}`);
    console.log(`is_active === true: ${isActiveCount}`);

    // 4. Compare with frontend/src/data/doctors.js (371 records)
    const frontendFile = path.join(__dirname, '../../frontend/src/data/doctors.js');
    let feDoctors = [];
    if (fs.existsSync(frontendFile)) {
      const match = fs.readFileSync(frontendFile, 'utf8').match(/export const DOCTORS = (\[[\s\S]*?\]);/);
      if (match) feDoctors = JSON.parse(match[1]);
    }
    console.log(`\nFrontend cache doctors count: ${feDoctors.length}`);

    // Identify which doctors in feDoctors are missing from MongoDB
    const mongoSlugs = new Set(mongoDocs.map(d => (d.slug || '').toLowerCase().trim()));
    const mongoNames = new Set(mongoDocs.map(d => (d.name || '').toLowerCase().trim()));

    const missingInMongo = feDoctors.filter(d => {
      const slug = (d.slug || '').toLowerCase().trim();
      const name = (d.name || '').toLowerCase().trim();
      return !mongoSlugs.has(slug) && !mongoNames.has(name);
    });

    console.log(`\nDoctors in frontend cache but missing in MongoDB (${missingInMongo.length}):`);
    missingInMongo.forEach(d => {
      console.log(`- Name: "${d.name}", Slug: "${d.slug}", Specialty: "${d.specialty}"`);
    });

    // 5. Compare with backup_doctors_pre_medicbd.json (367 records)
    const backupFile = path.join(__dirname, '../seed/backup_doctors_pre_medicbd.json');
    let backupDoctors = [];
    if (fs.existsSync(backupFile)) {
      backupDoctors = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
    }
    const missingBackupInMongo = backupDoctors.filter(d => {
      const slug = (d.slug || '').toLowerCase().trim();
      const name = (d.name || '').toLowerCase().trim();
      return !mongoSlugs.has(slug) && !mongoNames.has(name);
    });
    console.log(`\nDoctors in pre-medicbd backup missing in MongoDB (${missingBackupInMongo.length}):`);
    missingBackupInMongo.forEach(d => {
      console.log(`- Name: "${d.name}", Slug: "${d.slug}", Specialty: "${d.specialty}"`);
    });

    // 6. Compare with scraped_supplemental_doctors.json (18 records)
    const suppFile = path.join(__dirname, '../seed/scraped_supplemental_doctors.json');
    let suppDoctors = [];
    if (fs.existsSync(suppFile)) {
      suppDoctors = JSON.parse(fs.readFileSync(suppFile, 'utf8'));
    }
    const missingSuppInMongo = suppDoctors.filter(d => {
      const slug = (d.slug || '').toLowerCase().trim();
      const name = (d.name || '').toLowerCase().trim();
      return !mongoSlugs.has(slug) && !mongoNames.has(name);
    });
    console.log(`\nSupplemental doctors missing in MongoDB (${missingSuppInMongo.length}):`);
    missingSuppInMongo.forEach(d => {
      console.log(`- Name: "${d.name}", Slug: "${d.slug}", Specialty: "${d.specialty}"`);
    });

  } finally {
    await client.close();
    console.log('\nAudit finished.');
  }
}

audit().catch(err => {
  console.error('Fatal audit error:', err);
  process.exit(1);
});

