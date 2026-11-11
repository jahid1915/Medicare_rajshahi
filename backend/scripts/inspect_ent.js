const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { MongoClient } = require('mongodb');

async function getClient() {
  const uri = process.env.MONGO_URI;
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      const client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000
      });
      await client.connect();
      return client;
    } catch (err) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  throw new Error('Failed to connect to MongoDB Atlas');
}

async function run() {
  const client = await getClient();
  try {
    const docsCol = client.db('medicare_rajshahi').collection('doctors');
    const entDocs = await docsCol.find({ specialty: 'ENT (Ear, Nose, Throat)' }).toArray();
    console.log('Total in ENT (Ear, Nose, Throat):', entDocs.length);

    // Let's inspect the names and qualifications
    entDocs.forEach((d, idx) => {
      const q = (d.qualifications || (d.degrees || []).join(', ') || '').toLowerCase();
      const des = (d.designation || '').toLowerCase();
      const wp = (d.workplace || '').toLowerCase();
      let hint = 'ENT?';
      if (q.includes('bds') || des.includes('dental') || des.includes('dentist') || wp.includes('dental')) hint = 'DENTISTRY!';
      else if (q.includes('neuro') || des.includes('neuro') || des.includes('neurolog')) hint = 'NEUROLOGY!';
      else if (q.includes('medicine') || des.includes('medicine')) hint = 'MEDICINE!';
      else if (q.includes('eye') || des.includes('eye') || des.includes('ophthalm')) hint = 'OPHTHALMOLOGY!';
      console.log(`${idx + 1}. [${hint}] ${d.name} | ${d.designation} | ${d.qualifications} | ${d.workplace}`);
    });
  } finally {
    await client.close();
  }
}

run().catch(console.error);

