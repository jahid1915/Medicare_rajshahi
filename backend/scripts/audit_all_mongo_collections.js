const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const mongoose = require('mongoose');

async function auditMongo() {
  await connectToDatabase();
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  
  console.log(`\n======================================================`);
  console.log(`MONGODB ATLAS: ${mongoose.connection.name} (${collections.length} COLLECTIONS)`);
  console.log(`======================================================\n`);

  const results = [];
  for (const c of collections) {
    const count = await db.collection(c.name).countDocuments();
    results.push({ name: c.name, count });
  }

  results.sort((a, b) => b.count - a.count);

  results.forEach((r, i) => {
    console.log(`${(i + 1).toString().padStart(2, ' ')}. ${r.name.padEnd(30, ' ')} : ${r.count} docs`);
  });

  process.exit(0);
}

auditMongo().catch(err => {
  console.error(err);
  process.exit(1);
});

