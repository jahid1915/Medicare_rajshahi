const fs = require('fs');
const path = require('path');

const routesDir = path.join(__dirname, '../routes');
const routeFiles = fs.readdirSync(routesDir).filter(f => f.endsWith('.js'));

const endpoints = [];

routeFiles.forEach(file => {
  const content = fs.readFileSync(path.join(routesDir, file), 'utf8');
  const lines = content.split('\n');
  const basePrefix = '/api/' + file.replace('.js', '');

  lines.forEach((line, idx) => {
    // Match router.get('/', ...), router.post('/path', ...)
    const match = line.match(/router\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/);
    if (match) {
      const method = match[1].toUpperCase();
      const subpath = match[2];
      const fullPath = subpath === '/' ? basePrefix : (basePrefix + (subpath.startsWith('/') ? subpath : '/' + subpath));
      
      // Look for controller or handler name
      const handlerMatch = line.match(/([a-zA-Z0-9_]+)\s*\)?\s*;?$/);
      const handler = handlerMatch ? handlerMatch[1] : 'inline';

      endpoints.push({
        file,
        method,
        subpath,
        fullPath,
        handlerLine: idx + 1,
        snippet: line.trim()
      });
    }
  });
});

console.log('Total routes found:', endpoints.length);
fs.writeFileSync(path.join(__dirname, '../../docs/api_routes_raw.json'), JSON.stringify(endpoints, null, 2));
console.log('Saved to docs/api_routes_raw.json');

