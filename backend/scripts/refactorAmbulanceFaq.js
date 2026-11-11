const fs = require('fs');
const path = require('path');

const targetPath = path.resolve(__dirname, '../services/ragKnowledgeService.js');
let code = fs.readFileSync(targetPath, 'utf8');

// 6. Refactor ingestAmbulances
const oldIngestAmbulancesRegex = /\/\*\*[\s\S]*?6\. Ingest Ambulances[\s\S]*?return \{ category: 'ambulances'[\s\S]*?\};?\s*\}/;
const newIngestAmbulances = `  /**
   * 6. Ingest Ambulances
   */
  async ingestAmbulances(options = {}) {
    return this.syncCollectionWithDeduplication({
      entityType: 'ambulance',
      sourceItems: STATIC_AMBULANCES,
      getId: a => a.ambulanceId,
      buildTitle: a => \`\${a.providerName} — \${a.ambulanceType} (Rajshahi)\`,
      buildSummary: a => \`\${a.providerName} provides 24/7 \${a.ambulanceType} services in \${a.area}. Hotline: \${a.phone} / \${a.altPhone}.\`,
      buildContent: a => \`
# Emergency Ambulance Dispatch Desk: \${a.providerName}
- **Operator / Authority:** \${a.operator}
- **Service Type:** \${a.ambulanceType}
- **Service Area:** \${a.area}
- **Primary 24/7 Hotline:** \${a.phone}
- **Alternative Dispatch Line:** \${a.altPhone}
- **24/7 On-Call Availability:** \${a.available247 ? 'Yes (24 Hours Open)' : 'Standard Operating Hours'}
- **Equipment & Life Support:** \${a.equipment}

### Dispatch Protocol:
1. Dial the emergency desk directly at \${a.phone} or \${a.altPhone}.
2. Inform the dispatcher of the patient's current condition and exact pickup landmark.
3. For acute cardiac or respiratory distress, request an ICU ambulance with a ventilator.
4. National emergency backup: Dial 999 or call RMCH at 0721-775094.
\`.trim(),
      buildEmbeddingText: a => \`\${a.providerName} \${a.ambulanceType} \${a.area} ambulance hotline Rajshahi\`,
      buildMetadata: a => ({
        ambulanceId: a.ambulanceId,
        providerName: a.providerName,
        ambulanceType: a.ambulanceType,
        phone: a.phone,
        area: a.area
      }),
      buildTags: a => [
        'ambulance', 'অ্যাম্বুলেন্স',
        a.providerName.toLowerCase(),
        a.ambulanceType.toLowerCase(),
        a.area.toLowerCase(),
        'emergency', 'icu', 'hotline', 'phone'
      ],
      sourceName: 'static:ambulances',
      options
    });
  }`;

code = code.replace(oldIngestAmbulancesRegex, newIngestAmbulances);

// 7. Refactor ingestPlatformGuidance
const oldIngestFaqRegex = /\/\*\*[\s\S]*?7\. Ingest Platform FAQs[\s\S]*?return \{ category: 'faq_policies'[\s\S]*?\};?\s*\}/;
const newIngestFaq = `  /**
   * 7. Ingest Platform FAQs & Guidance
   */
  async ingestPlatformGuidance(options = {}) {
    const faqs = PLATFORM_FAQS.map((faq, i) => ({ ...faq, id: \`faq-\${i + 1}\` }));
    return this.syncCollectionWithDeduplication({
      entityType: 'faq_policy',
      sourceItems: faqs,
      getId: f => f.id,
      buildTitle: f => f.title,
      buildSummary: f => f.title,
      buildContent: f => f.content,
      buildEmbeddingText: f => \`\${f.title} \${f.content.slice(0, 500)}\`,
      buildMetadata: f => ({
        faqId: f.id,
        title: f.title
      }),
      buildTags: f => f.tags || ['faq', 'guideline'],
      sourceName: 'system:guidance',
      options
    });
  }`;

code = code.replace(oldIngestFaqRegex, newIngestFaq);

fs.writeFileSync(targetPath, code, 'utf8');
console.log('Successfully refactored Ambulance & FAQ sync methods!');

