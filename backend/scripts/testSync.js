const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

async function test() {
  await mongoose.connect(process.env.MONGO_URI);
  const service = require('../services/ragKnowledgeService');
  console.log('Testing incremental sync (force: false)...');
  const t0 = Date.now();
  const res = await service.ingestAll({ force: false });
  console.log('Sync completed in', ((Date.now() - t0) / 1000).toFixed(2), 'seconds');
  console.log('Results:');
  res.categories.forEach(c => {
    console.log(`  - ${c.category}: total=${c.totalSource}, created=${c.created}, updated=${c.updated}, skipped=${c.skipped}, deactivated=${c.deactivated}`);
  });
  process.exit(0);
}

test().catch(err => {
  console.error(err);
  process.exit(1);
});

