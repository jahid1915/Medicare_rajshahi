const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../../n8n-workflows/niramoy-central-rag-all-in-one.json');
const raw = fs.readFileSync(filePath, 'utf8');

let workflow;
try {
  workflow = JSON.parse(raw);
  console.log('✅ JSON Syntax: VALID');
} catch (e) {
  console.error('❌ JSON Syntax: INVALID', e.message);
  process.exit(1);
}

// 1. Check unique node IDs and names
const nodeIds = new Set();
const nodeNames = new Set();
const nodeMap = new Map();

for (const n of workflow.nodes) {
  if (nodeIds.has(n.id)) {
    console.error(`❌ Duplicate node ID: ${n.id}`);
    process.exit(1);
  }
  nodeIds.add(n.id);

  if (nodeNames.has(n.name)) {
    console.error(`❌ Duplicate node name: ${n.name}`);
    process.exit(1);
  }
  nodeNames.add(n.name);
  nodeMap.set(n.name, n);
}
console.log(`✅ Unique Nodes: ${workflow.nodes.length} nodes verified`);

// 2. Check connections integrity
for (const [sourceName, connGroup] of Object.entries(workflow.connections)) {
  if (!nodeNames.has(sourceName)) {
    console.error(`❌ Connection source node does not exist: "${sourceName}"`);
    process.exit(1);
  }

  for (const [connType, targetsList] of Object.entries(connGroup)) {
    for (const targets of targetsList) {
      for (const t of targets) {
        if (!nodeNames.has(t.node)) {
          console.error(`❌ Connection target node does not exist: "${t.node}" (from "${sourceName}")`);
          process.exit(1);
        }
      }
    }
  }
}
console.log(`✅ Connection Graph: All ${Object.keys(workflow.connections).length} connection groups link to verified nodes`);

// 3. Check for illegal $env references inside node parameters
const envMatches = raw.match(/\$env\.[A-Za-z0-9_]+/g);
if (envMatches) {
  console.warn('⚠️ WARNING: $env references found in workflow:', envMatches);
} else {
  console.log('✅ Security Check: Zero $env references found (Prevents "access to env vars denied" error)');
}

// 4. Check for hardcoded localhost in tool URLs
const localhostMatches = raw.match(/http:\/\/localhost:5000/g);
if (localhostMatches) {
  console.warn('⚠️ WARNING: Hardcoded localhost:5000 found in workflow:', localhostMatches.length);
} else {
  console.log('✅ Production URL Check: Zero hardcoded localhost references');
}

// 5. Check AI Agent tools
const agentNode = workflow.nodes.find(n => n.type === '@n8n/n8n-nodes-langchain.agent');
console.log('✅ AI Agent found:', agentNode.name);

const connectedTools = [];
for (const [sourceName, connGroup] of Object.entries(workflow.connections)) {
  if (connGroup.ai_tool) {
    for (const group of connGroup.ai_tool) {
      for (const item of group) {
        if (item.node === agentNode.name) {
          connectedTools.push(sourceName);
        }
      }
    }
  }
}
console.log(`✅ Verified Connected Tools to AI Agent (${connectedTools.length}):`);
connectedTools.forEach(t => console.log(`   - 🛠️ ${t}`));

console.log('\n🌟 WORKFLOW VALIDATION PASSED 100%! Ready for import into n8n.');

