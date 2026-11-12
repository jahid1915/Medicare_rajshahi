const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const fs = require('fs');

async function runForensicAudit() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI is missing');
    process.exit(1);
  }

  const maskedUri = uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
  console.log('Connecting to:', maskedUri);

  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const dbName = db.databaseName;
  console.log('Connected Database Name:', dbName);

  const collections = await db.listCollections().toArray();
  console.log('Total collections in Atlas:', collections.length);

  const auditData = {
    databaseName: dbName,
    auditTimestamp: new Date().toISOString(),
    totalCollections: collections.length,
    totalDocuments: 0,
    collections: []
  };

  for (const c of collections) {
    const collName = c.name;
    const coll = db.collection(collName);
    const count = await coll.countDocuments();
    auditData.totalDocuments += count;

    let stats = {};
    try {
      stats = await coll.stats();
    } catch (e) {
      stats = {};
    }

    let indexes = [];
    try {
      indexes = await coll.indexes();
    } catch (e) {
      indexes = [];
    }

    // Sample one document for schema field analysis
    const sample = count > 0 ? await coll.findOne({}, { projection: { password: 0, token: 0, resetPasswordToken: 0, verificationToken: 0 } }) : null;

    const fields = sample ? Object.keys(sample).map(k => {
      const val = sample[k];
      let type = typeof val;
      if (val === null) type = 'null';
      else if (Array.isArray(val)) {
        type = 'Array<' + (val.length > 0 ? (typeof val[0] === 'object' ? (val[0]?._bsontype === 'ObjectID' ? 'ObjectId' : 'Object') : typeof val[0]) : 'empty') + '>';
      } else if (val instanceof Date) {
        type = 'Date';
      } else if (val && val._bsontype === 'ObjectID') {
        type = 'ObjectId';
      } else if (typeof val === 'object') {
        type = 'Object';
      }
      return {
        field: k,
        type,
        isObjectId: val && val._bsontype === 'ObjectID',
        isArray: Array.isArray(val)
      };
    }) : [];

    // Check for timestamps
    const hasTimestamps = fields.some(f => f.field === 'createdAt' || f.field === 'created_at' || f.field === 'timestamp');

    auditData.collections.push({
      name: collName,
      count,
      sizeBytes: stats.size || 0,
      storageSizeBytes: stats.storageSize || 0,
      avgObjSizeBytes: stats.avgObjSize || 0,
      indexes: indexes.map(idx => ({ name: idx.name, key: idx.key, unique: !!idx.unique })),
      fieldCount: fields.length,
      fields,
      hasTimestamps
    });
  }

  auditData.collections.sort((a, b) => b.count - a.count);

  const outputPath = path.join(__dirname, '../../docs/database_audit_raw.json');
  fs.writeFileSync(outputPath, JSON.stringify(auditData, null, 2), 'utf8');
  console.log(`Audit saved to ${outputPath}. Total documents: ${auditData.totalDocuments}`);

  await mongoose.disconnect();
}

runForensicAudit().catch(err => {
  console.error('Forensic Audit Error:', err);
  process.exit(1);
});

