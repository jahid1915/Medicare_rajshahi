const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { MongoClient } = require('mongodb');

async function audit() {
  const uri = process.env.MONGO_URI;
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 20000, connectTimeoutMS: 20000 });
  try {
    console.log('Connecting to MongoDB Atlas via MongoClient...');
    await client.connect();
    console.log('Connected to Atlas successfully!');
    const db = client.db('medicare_rajshahi');
    const doctorsCol = db.collection('doctors');

    const total = await doctorsCol.countDocuments({});
    const active = await doctorsCol.countDocuments({ is_active: true });
    const verified = await doctorsCol.countDocuments({ verified: true });
    const is_verified = await doctorsCol.countDocuments({ is_verified: true });
    const verifiedOrIsVerified = await doctorsCol.countDocuments({ $or: [{ verified: true }, { is_verified: true }] });

    console.log('\n--- DOCTOR COUNTS IN MONGO ---');
    console.log('Total Doctor documents:', total);
    console.log('is_active: true ->', active);
    console.log('verified: true ->', verified);
    console.log('is_verified: true ->', is_verified);
    console.log('verified: true OR is_verified: true ->', verifiedOrIsVerified);

    const specAgg = await doctorsCol.aggregate([
      {
        $group: {
          _id: '$specialty',
          count: { $sum: 1 },
          verifiedCount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ['$verified', true] }, { $eq: ['$is_verified', true] }] },
                1,
                0
              ]
            }
          }
        }
      },
      { $sort: { count: -1 } }
    ]).toArray();

    console.log('\n--- SPECIALTIES IN MONGO ---');
    console.log(`Distinct specialties count: ${specAgg.length}`);
    specAgg.forEach((s, idx) => {
      console.log(`${idx + 1}. "${s._id}": total=${s.count}, verified=${s.verifiedCount}`);
    });

    // Check specific specialties requested by user:
    const targetSpecs = [
      'Cardiothoracic Surgery',
      'Cardiothoracic surgery',
      'Dentistry',
      'ENT',
      'ENT (Ear, Nose, Throat)',
      'Medicine',
      'Medicine Specialist',
      'Ophthalmology',
      'Ophthalmology (Eye)',
      'Neurology'
    ];
    console.log('\n--- TARGET SPECIALTIES IN MONGO ---');
    for (const ts of targetSpecs) {
      const cnt = await doctorsCol.countDocuments({ specialty: ts });
      const vCnt = await doctorsCol.countDocuments({ specialty: ts, $or: [{ verified: true }, { is_verified: true }] });
      console.log(`- "${ts}": total=${cnt}, verified=${vCnt}`);
    }

  } catch (err) {
    console.error('Audit error:', err);
  } finally {
    await client.close();
    console.log('\nClient closed. Audit complete.');
  }
}

audit();

