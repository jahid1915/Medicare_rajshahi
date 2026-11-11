const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');

const Hospital = require('../models/Hospital');
const Diagnostic = require('../models/Diagnostic');
const Test = require('../models/Test');
const Ambulance = require('../models/Ambulance');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const RagKnowledgeBase = require('../models/RagKnowledgeBase');

async function checkAllCollections() {
  await connectToDatabase();
  console.log('=== CHECKING DUPLICATES ACROSS ALL COLLECTIONS ===\n');

  const collections = [
    { name: 'Hospital', model: Hospital, key: 'name' },
    { name: 'Diagnostic', model: Diagnostic, key: 'name' },
    { name: 'Test', model: Test, key: 'test_name' },
    { name: 'Ambulance', model: Ambulance, key: 'name' },
    { name: 'Pharmacy', model: Pharmacy, key: 'name' },
    { name: 'Medicine', model: Medicine, key: 'name' },
    { name: 'RagKnowledgeBase', model: RagKnowledgeBase, key: 'title' }
  ];

  for (const c of collections) {
    const total = await c.model.countDocuments();
    const dups = await c.model.aggregate([
      {
        $project: {
          val: { $toLower: { $trim: { input: { $ifNull: [`$${c.key}`, ''] } } } }
        }
      },
      {
        $group: {
          _id: "$val",
          count: { $sum: 1 },
          ids: { $push: "$_id" }
        }
      },
      { $match: { count: { $gt: 1 }, _id: { $ne: "" } } },
      { $sort: { count: -1 } }
    ]);

    console.log(`Collection ${c.name} (Key: ${c.key}): Total = ${total}, Duplicate Groups = ${dups.length}`);
    if (dups.length > 0) {
      console.log(`  Top duplicates:`);
      dups.slice(0, 5).forEach(d => console.log(`    - "${d._id}": ${d.count} copies`));
    }
  }

  process.exit(0);
}

checkAllCollections().catch(err => {
  console.error(err);
  process.exit(1);
});

