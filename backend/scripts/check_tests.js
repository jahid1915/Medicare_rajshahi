const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const Test = require('../models/Test');

async function checkTests() {
  await connectToDatabase();
  const sample = await Test.findOne().lean();
  console.log('Sample test:', sample);

  const dups = await Test.aggregate([
    { $group: { _id: { name: "$name", center: "$center_name" }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } }
  ]);
  console.log('Duplicates by { name, center_name }:', dups.length);

  await Test.collection.createIndex({ name: 1, center_name: 1 }, { unique: true });
  console.log('✅ Unique index on Test.{name, center_name} created successfully!');
  process.exit(0);
}

checkTests().catch(err => {
  console.error(err);
  process.exit(1);
});

