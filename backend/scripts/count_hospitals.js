const fs = require('fs');
const content = fs.readFileSync('./frontend/src/data/rajshahiHospitals.js', 'utf8');
const idMatches = content.match(/"id":\s*"HOSP-[^"]+"/g);
console.log('Hospitals with HOSP- in rajshahiHospitals.js:', idMatches ? idMatches.length : 0);

// Check exported names
const exportsList = content.match(/export const (\w+)/g);
console.log('Exports:', exportsList);

