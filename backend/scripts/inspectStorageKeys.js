const scan = require('../../docs/data_sources_scan.json');
console.log('SessionStorage occurrences:');
scan.sessionStorageUsages.forEach(u => console.log(`${u.file}:${u.line} -> ${u.snippet}`));

const storageKeys = new Set();
scan.localStorageUsages.forEach(u => {
  const match = u.snippet.match(/localStorage\.(getItem|setItem|removeItem)\(['"]([^'"]+)['"]/);
  if (match) storageKeys.add(match[2]);
});
console.log('\nLocalStorage Keys identified:');
console.log(Array.from(storageKeys));

