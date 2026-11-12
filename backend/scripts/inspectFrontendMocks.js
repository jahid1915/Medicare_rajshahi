const scan = require('../../docs/data_sources_scan.json');

const frontendMocks = scan.mockOrDummyVariables.filter(v => v.file.startsWith('frontend/src'));
console.log('Total frontend mock/fallback occurrences:', frontendMocks.length);

// Group by file
const byFile = {};
frontendMocks.forEach(m => {
  byFile[m.file] = byFile[m.file] || [];
  byFile[m.file].push(m);
});

Object.keys(byFile).forEach(f => {
  console.log(`\nFile: ${f} (${byFile[f].length} occurrences)`);
  byFile[f].slice(0, 3).forEach(occ => console.log(`  Line ${occ.line}: ${occ.snippet}`));
});

