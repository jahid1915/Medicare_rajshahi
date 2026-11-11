require("dotenv").config({ path: "backend/.env" });
const mongoose = require("mongoose");

async function audit() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB Atlas: medicare_rajshahi");

  const collections = await mongoose.connection.db.listCollections().toArray();
  console.log(`\nTotal collections in database: ${collections.length}`);

  const results = [];
  for (const c of collections) {
    const count = await mongoose.connection.db.collection(c.name).countDocuments();
    results.push({ name: c.name, count });
  }

  results.sort((a, b) => b.count - a.count);

  console.log("\n--- COLLECTION INVENTORY ---");
  for (const r of results) {
    console.log(`${r.name.padEnd(35)} : ${r.count} documents`);
  }

  await mongoose.disconnect();
}

audit().catch(console.error);

