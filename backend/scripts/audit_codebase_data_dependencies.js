const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '../../');
const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', '.gemini', '.system_generated', 'brain', 'build']);

const findings = {
  jsonImports: [],
  dataImports: [],
  hardcodedDatasets: [],
  localStorageUsage: []
};

function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const relPath = filePath.replace(ROOT_DIR, '').replace(/^[\\\/]/, '');

  // 1. JSON imports (exclude package.json, i18n, configs)
  const jsonImportRegex = /(?:import\s+.*?\s+from\s+['"]([^'"]+\.json)['"]|require\s*\(\s*['"]([^'"]+\.json)['"]\s*\))/g;
  let match;
  while ((match = jsonImportRegex.exec(content)) !== null) {
    const importPath = match[1] || match[2];
    if (!importPath.includes('package.json') && !importPath.includes('tsconfig') && !importPath.includes('n8n')) {
      findings.jsonImports.push({ file: relPath, importPath });
    }
  }

  // 2. Data directory imports (e.g. from data/doctors, data/hospitals, data/pharmacies)
  const dataImportRegex = /(?:import\s+.*?\s+from\s+['"]([^'"]*\/data\/[^'"]*)['"]|require\s*\(\s*['"]([^'"]*\/data\/[^'"]*)['"]\s*\))/g;
  while ((match = dataImportRegex.exec(content)) !== null) {
    const importPath = match[1] || match[2];
    findings.dataImports.push({ file: relPath, importPath });
  }

  // 3. Check for static mock data arrays (>15 lines array literal with healthcare terms)
  if (relPath.endsWith('.js') || relPath.endsWith('.jsx')) {
    if (content.includes('MOCK_') || content.includes('mockDoctors') || content.includes('mockHospitals') || content.includes('mockMedicines')) {
      findings.hardcodedDatasets.push({ file: relPath, pattern: 'MOCK_* pattern' });
    }
  }
}

function walk(dir) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.jsx') || entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
      scanFile(full);
    }
  }
}

walk(ROOT_DIR);

console.log('--- JSON IMPORTS IN CODE ---');
console.log(JSON.stringify(findings.jsonImports, null, 2));

console.log('\n--- DATA DIRECTORY IMPORTS IN CODE ---');
console.log(JSON.stringify(findings.dataImports, null, 2));

console.log('\n--- MOCK DATASETS IN CODE ---');
console.log(JSON.stringify(findings.hardcodedDatasets, null, 2));

