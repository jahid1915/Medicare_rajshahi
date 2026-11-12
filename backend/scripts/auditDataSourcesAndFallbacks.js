const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '../..');

function walk(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    if (['node_modules', 'dist', '.git', '.system_generated', '__pycache__'].includes(file)) continue;
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      walk(fullPath, fileList);
    } else if (/\.(js|jsx|ts|tsx)$/.test(file)) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

const allFiles = walk(rootDir);
console.log('Auditing total source files:', allFiles.length);

const findings = {
  localStorageUsages: [],
  sessionStorageUsages: [],
  jsonImports: [],
  externalApiUrls: [],
  fallbackPatterns: [],
  mockOrDummyVariables: []
};

allFiles.forEach(f => {
  const relPath = path.relative(rootDir, f).replace(/\\/g, '/');
  const content = fs.readFileSync(f, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, lineNum) => {
    // 1. LocalStorage
    if (line.includes('localStorage.')) {
      findings.localStorageUsages.push({ file: relPath, line: lineNum + 1, snippet: line.trim() });
    }
    // 2. SessionStorage
    if (line.includes('sessionStorage.')) {
      findings.sessionStorageUsages.push({ file: relPath, line: lineNum + 1, snippet: line.trim() });
    }
    // 3. JSON requires or imports
    if (/require\(.*\.json['"]\)/.test(line) || /import.*from.*\.json['"]/.test(line)) {
      findings.jsonImports.push({ file: relPath, line: lineNum + 1, snippet: line.trim() });
    }
    // 4. External APIs
    const urlMatches = line.match(/https?:\/\/(?!localhost|127\.0\.0\.1|schema\.org|www\.w3\.org)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^\s'"`)]*/g);
    if (urlMatches) {
      urlMatches.forEach(u => {
        findings.externalApiUrls.push({ file: relPath, line: lineNum + 1, url: u });
      });
    }
    // 5. Fallback/Mock
    if (/fallback|mock|dummy|sample/i.test(line) && !line.includes('//') && !line.includes('test')) {
      findings.mockOrDummyVariables.push({ file: relPath, line: lineNum + 1, snippet: line.trim() });
    }
  });
});

console.log('--- FINDINGS SUMMARY ---');
console.log('localStorage occurrences:', findings.localStorageUsages.length);
console.log('sessionStorage occurrences:', findings.sessionStorageUsages.length);
console.log('JSON requires/imports:', findings.jsonImports.length);
console.log('External API URLs:', findings.externalApiUrls.length);
console.log('Mock/Fallback references:', findings.mockOrDummyVariables.length);

fs.writeFileSync(path.join(rootDir, 'docs/data_sources_scan.json'), JSON.stringify(findings, null, 2));
console.log('Wrote docs/data_sources_scan.json');

