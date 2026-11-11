const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const ragKnowledgeService = require('../services/ragKnowledgeService');

async function main() {
  console.log('--- Niramoy Central RAG Knowledge Ingestion ---');
  if (!process.env.MONGO_URI) {
    console.error('ERROR: MONGO_URI is missing in .env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB Atlas:', mongoose.connection.host);

  const t0 = Date.now();
  console.log('Starting ingestion of Doctors, Hospitals, Diagnostics, Medicines, Pharmacies, Ambulances, and FAQs...');

  const result = await ragKnowledgeService.ingestAll({ force: true });
  console.log('✅ Ingestion completed in', ((Date.now() - t0) / 1000).toFixed(2), 'seconds');
  console.log('Summary:', result.summary);
  console.log('\nBreakdown by Category:');
  for (const cat of result.categories) {
    console.log(`- ${cat.category.padEnd(16)}: ${cat.totalSource} source records | Created: ${cat.created} | Updated: ${cat.updated} | Skipped: ${cat.skipped}`);
  }

  const stats = await ragKnowledgeService.getStats();
  console.log('\nTotal Indexed Documents in RagKnowledgeChunk:', stats.totalIndexedChunks);

  // Test sample search
  console.log('\n--- Running Verification Searches ---');
  const docResults = await ragKnowledgeService.search('cardiology doctor in Rajshahi');
  console.log('1. Doctor query ("cardiology doctor"):', docResults.length, 'results. Top result:', docResults[0]?.title);

  const hospResults = await ragKnowledgeService.search('ICU and CCU bed hospital');
  console.log('2. Hospital query ("ICU and CCU bed"):', hospResults.length, 'results. Top result:', hospResults[0]?.title);

  const diagResults = await ragKnowledgeService.search('CBC test fee');
  console.log('3. Diagnostic query ("CBC test fee"):', diagResults.length, 'results. Top result:', diagResults[0]?.title);

  const medResults = await ragKnowledgeService.search('Napa 500mg');
  console.log('4. Medicine query ("Napa 500mg"):', medResults.length, 'results. Top result:', medResults[0]?.title);

  const faqResults = await ragKnowledgeService.search('কিভাবে ডাক্তার বুকিং করবো');
  console.log('5. Bangla FAQ query ("কিভাবে ডাক্তার বুকিং করবো"):', faqResults.length, 'results. Top result:', faqResults[0]?.title);

  console.log('\n✅ All verification searches succeeded!');
  process.exit(0);
}

main().catch(err => {
  console.error('Sync failed:', err);
  process.exit(1);
});

