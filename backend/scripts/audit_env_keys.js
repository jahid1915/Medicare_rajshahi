const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

console.log('=== ENVIRONMENT CONFIGURATION AUDIT (NAMES & STATUS ONLY - NO SECRETS) ===\n');

const backendEnvPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(backendEnvPath)) {
  const env = dotenv.parse(fs.readFileSync(backendEnvPath));
  console.log('Backend (.env) Variables:');
  Object.keys(env).forEach(k => {
    const val = env[k];
    const isConfigured = Boolean(val && val.trim().length > 0 && !val.includes('your_') && !val.includes('replace_') && !val.includes('placeholder'));
    console.log(`  - ${k}: ${isConfigured ? 'CONFIGURED' : 'NOT_SET / PLACEHOLDER'}`);
  });
} else {
  console.log('Backend .env not found');
}

const frontendEnvPath = path.resolve(__dirname, '../../frontend/.env');
if (fs.existsSync(frontendEnvPath)) {
  const env = dotenv.parse(fs.readFileSync(frontendEnvPath));
  console.log('\nFrontend (.env) Variables:');
  Object.keys(env).forEach(k => {
    const val = env[k];
    const isConfigured = Boolean(val && val.trim().length > 0);
    console.log(`  - ${k}: ${isConfigured ? 'CONFIGURED' : 'NOT_SET'}`);
  });
} else {
  console.log('Frontend .env not found');
}

process.exit(0);

