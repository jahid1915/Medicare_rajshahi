const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const Doctor = require('../models/Doctor');

async function inspect() {
  await connectToDatabase();
  const sampleNames = ['Noor-E-Atia Lovely', 'Abdullah Al Mamun', 'Ashik Iqbal'];
  
  for (const name of sampleNames) {
    console.log(`\n================== DOCTOR: ${name} ==================`);
    const docs = await Doctor.find({ name: new RegExp(name, 'i') }).lean();
    docs.forEach((doc, idx) => {
      console.log(`Record #${idx + 1}:`);
      console.log(`  _id: ${doc._id}`);
      console.log(`  name: "${doc.name}"`);
      console.log(`  slug: "${doc.slug}"`);
      console.log(`  specialty: "${doc.specialty}"`);
      console.log(`  degrees: ${JSON.stringify(doc.degrees || doc.qualifications || doc.qualification)}`);
      console.log(`  designation: "${doc.designation}"`);
      console.log(`  workplace: "${doc.workplace}"`);
      console.log(`  chambers count: ${doc.chambers ? doc.chambers.length : 0}`);
      if (doc.chambers) {
        doc.chambers.forEach((c, cIdx) => {
          console.log(`    Chamber ${cIdx + 1}: ${c.chamber_name || c.name || c.hospital_name} | ${c.address} | ${c.visiting_hours || c.time}`);
        });
      }
    });
  }
  process.exit(0);
}

inspect().catch(err => {
  console.error(err);
  process.exit(1);
});

