const fs = require('fs');

const files = [
  'n8n-workflows/niramoy-central-rag-all-in-one.json',
  'backend/n8n/niramoy_ai_workflow.json'
];

files.forEach(file => {
  let j = JSON.parse(fs.readFileSync(file, 'utf8'));

  let node = j.nodes.find(n => n.name === 'Format Grounded Response');
  if (node) {
    node.parameters.jsCode = `// Step 3: Format standard Niramoy Contract
const firstItem = $input.first()?.json || {};
const agentOutput = firstItem.output || firstItem.text || firstItem.reply || (typeof firstItem === 'string' ? firstItem : '');

let original = {};
try { original = $('Validate & Classify Intent').first().json; } catch (e1) {
  try { original = $node['Validate & Classify Intent']?.json || {}; } catch (e2) {}
}

const suggestions = [
  { label: 'Browse Doctors', link: '/doctors' },
  { label: 'Hospitals & Beds', link: '/hospitals' },
  { label: 'Diagnostic Tests', link: '/diagnostics' },
  { label: 'Emergency Ambulance', link: '/ambulance' }
];

let finalReply = agentOutput || 'নিরাময় হেলথকেয়ারে আপনাকে স্বাগতম। আপনার স্বাস্থ্যসেবা সংক্রান্ত তথ্যের জন্য নিচের অপশনগুলো ব্যবহার করুন।';
if (original.isEmergency && !finalReply.includes('999')) {
  finalReply = '⚠️ জরুরি সতর্কতা: যদি রোগীর অবস্থা সংকটজনক হয় (তীব্র বুকে ব্যথা, শ্বাসকষ্ট, অতিরিক্ত রক্তক্ষরণ বা অজ্ঞান), অবিলম্বে ৯৯৯ নম্বরে কল করুন অথবা রাজশাহী মেডিকেল কলেজ হাসপাতাল (RMCH) জরুরি বিভাগে যান।\\n\\n' + finalReply;
}

return [{
  json: {
    success: true,
    reply: finalReply,
    source: 'n8n_rag_central_agent',
    language: original.language || 'banglish',
    suggestedActions: suggestions,
    metadata: {
      agentModel: 'gemini-3.5-flash',
      timestamp: new Date().toISOString()
    }
  }
}];`;
  }

  fs.writeFileSync(file, JSON.stringify(j, null, 2), 'utf8');
  console.log('Updated:', file);
});

