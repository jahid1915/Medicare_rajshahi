const fs = require('fs');
const content = fs.readFileSync('./frontend/src/data/rajshahiHospitals.js', 'utf8');

const match = content.match(/export const MOCK_RESOURCES = (\{[\s\S]*?\n\};)/);
if (match) {
  // evaluate or extract keys
  const keys = [...match[1].matchAll(/"(HOSP-[^"]+)":/g)].map(m => m[1]);
  console.log('MOCK_RESOURCES has hospital keys:', keys.length, keys);
} else {
  console.log('Could not match MOCK_RESOURCES');
}

