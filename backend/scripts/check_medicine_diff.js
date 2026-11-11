const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const mongoose = require('mongoose');

async function checkMedicineDiff() {
  await connectToDatabase();
  const db = mongoose.connection.db;
  const medicinesCol = db.collection('medicines');

  const mongoMeds = await medicinesCol.find({}, { projection: { slug: 1, name: 1, brand_name: 1 } }).toArray();
  const mongoSlugs = new Set(mongoMeds.map(m => m.slug).filter(Boolean));
  const mongoNames = new Set(mongoMeds.map(m => (m.name || m.brand_name || '').toLowerCase().trim()));

  const recordsDir = path.join(__dirname, '../../data/medicines/records');
  const files = fs.readdirSync(recordsDir).filter(f => f.endsWith('.json'));

  const missingFiles = [];
  for (const f of files) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(recordsDir, f), 'utf8'));
      const slug = data.slug || data.id || f.replace('.json', '');
      const name = (data.name || data.brand_name || '').toLowerCase().trim();
      if (!mongoSlugs.has(slug) && !mongoNames.has(name)) {
        missingFiles.push({ file: f, slug, name: data.name, generic: data.generic_name });
      }
    } catch (_) {}
  }

  console.log(`Out of ${files.length} JSON files in data/medicines/records:`);
  console.log(`Found in MongoDB: ${mongoMeds.length}`);
  console.log(`Missing from MongoDB: ${missingFiles.length}`);
  if (missingFiles.length > 0) {
    console.log('Sample missing:', missingFiles.slice(0, 10));
  }

  process.exit(0);
}

checkMedicineDiff().catch(console.error);

