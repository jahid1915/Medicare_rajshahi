// Runs the complete suite against disposable databases, including legacy tests that read .env.
const { MongoMemoryServer } = require('mongodb-memory-server');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
async function main() {
  const server = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  try {
    const mongoose = require('mongoose');
    await mongoose.connect(server.getUri('legacy_test'));
    // Explicit test fixtures for legacy OCR assertions; never used by the application.
    await require('../models/Medicine').create([
      { brand_name: 'Ace 500', generic_name: 'Paracetamol', strength: '500mg', dosage_form: 'Tablet', category: 'Other' },
      { brand_name: 'Omidon', generic_name: 'Domperidone', strength: '10mg', dosage_form: 'Tablet', category: 'Other' }
    ]);
    await mongoose.disconnect();
    const tests = fs.readdirSync(path.join(__dirname, '../test')).filter(f => f.endsWith('.test.js')).map(f => `test/${f}`);
    process.exitCode = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ['--test', ...tests], { cwd: path.join(__dirname, '..'), stdio: 'inherit', env: { ...process.env, NODE_ENV: 'test', MONGO_URI: server.getUri('legacy_test') } });
      child.on('error', reject); child.on('exit', code => resolve(code ?? 1));
    });
  } finally { await server.stop(); }
}
main().catch(err => { console.error(err.message); process.exitCode = 1; });
