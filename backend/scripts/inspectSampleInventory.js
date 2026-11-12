const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const sample = await mongoose.connection.db.collection('pharmacyinventories').find().limit(2).toArray();
  console.log(JSON.stringify(sample, null, 2));
  await mongoose.disconnect();
}
run().catch(console.error);

