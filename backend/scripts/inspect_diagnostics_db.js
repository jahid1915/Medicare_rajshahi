const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const mongoose = require('mongoose');

async function inspectDiagnostics() {
  await connectToDatabase();
  const db = mongoose.connection.db;

  const diagCount = await db.collection('diagnostics').countDocuments({});
  const testCount = await db.collection('tests').countDocuments({});
  console.log(`MongoDB 'diagnostics' count: ${diagCount}`);
  console.log(`MongoDB 'tests' count: ${testCount}`);

  const feDiagFile = path.join(__dirname, '../../frontend/src/data/diagnostics.js');
  if (fs.existsSync(feDiagFile)) {
    const content = fs.readFileSync(feDiagFile, 'utf8');
    const matches = content.match(/id:\s*['"][^'"]+['"]/g);
    console.log(`Frontend diagnostics.js entries: ${matches ? matches.length : 0}`);
  }

  process.exit(0);
}

inspectDiagnostics().catch(console.error);

