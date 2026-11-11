const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '../../');
const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', '.gemini', '.system_generated', 'brain']);
const DATA_EXTS = new Set(['.json', '.csv', '.tsv', '.sql']);

function walk(dir, fileList = []) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return fileList;
  }

  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, fileList);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (DATA_EXTS.has(ext)) {
        if (!['package.json', 'package-lock.json', 'tsconfig.json', 'jsconfig.json'].includes(entry.name)) {
          const stats = fs.statSync(fullPath);
          fileList.push({
            path: fullPath.replace(ROOT_DIR, '').replace(/^[\\\/]/, ''),
            size: stats.size,
            ext
          });
        }
      }
    }
  }
  return fileList;
}

const files = walk(ROOT_DIR);
console.log(`Found ${files.length} non-node_modules data files:`);
files.forEach(f => {
  console.log(`- ${f.path} (${(f.size / 1024).toFixed(1)} KB)`);
});

