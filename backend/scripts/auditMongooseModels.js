const fs = require('fs');
const path = require('path');
const modelsDir = path.join(__dirname, '../models');
const files = fs.readdirSync(modelsDir).filter(f => f.endsWith('.js'));

const modelReport = [];
files.forEach(f => {
  const content = fs.readFileSync(path.join(modelsDir, f), 'utf8');
  const match = content.match(/mongoose\.model\(\s*['"]([^'"]+)['"]\s*,\s*[^,)]+(?:,\s*['"]([^'"]+)['"])?/);
  const schemaOptionsMatch = content.match(/collection:\s*['"]([^'"]+)['"]/);
  
  const modelName = match ? match[1] : 'Unknown';
  let targetCollection = match && match[2] ? match[2] : (schemaOptionsMatch ? schemaOptionsMatch[1] : null);
  
  if (!targetCollection && modelName !== 'Unknown') {
    // Mongoose default pluralization rule (lowercase + 's')
    targetCollection = modelName.toLowerCase() + 's';
  }

  modelReport.push({
    file: f,
    modelName,
    targetCollection: targetCollection || 'unspecified'
  });
});

console.log(JSON.stringify(modelReport, null, 2));

