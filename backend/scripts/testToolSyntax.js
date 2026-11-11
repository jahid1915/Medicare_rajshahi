const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../../n8n-workflows/niramoy-central-rag-all-in-one.json');
const wf = JSON.parse(fs.readFileSync(filePath, 'utf8'));

console.log('=== VALIDATING TOOL JSON BODY SYNTAX ===\n');

wf.nodes.filter(n => n.type.includes('tool')).forEach(t => {
  let body = t.parameters.jsonBody;
  if (body.startsWith('=')) body = body.slice(1);

  // Replace expressions with placeholder strings to test JSON parsing
  const testJson = body.replace(/\{\{[\s\S]*?\}\}/g, '"dummy_value"');
  try {
    JSON.parse(testJson);
    console.log(`✅ [${t.name}]: Valid JSON Structure`);
  } catch (err) {
    console.error(`❌ [${t.name}]: Invalid JSON! Error: ${err.message}`);
    console.log('Body:', testJson);
  }
});

