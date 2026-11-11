// Dry run is the default. --apply only inserts new IDs; conflicts never overwrite existing data.
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const mongoose = require('mongoose');
const { inspect } = require('../services/aroggaCsvService');
const catalog = require('../services/catalogImportService');
const Source = require('../models/CatalogSource');
const Medicine = require('../models/Medicine');
const Job = require('../models/CatalogImport');
async function main() {
  const args = process.argv.slice(2), file = args.find(a=>!a.startsWith('--'));
  if (!file) throw Error('Usage: node scripts/importAroggaCsv.js CSV [--apply] [--resume=JOB_ID] [--report=PATH]');
  const output = args.find(a=>a.startsWith('--report='))?.slice(9) || path.resolve('arogga-import-report.json');
  const input = fs.readFileSync(file,'utf8');
  let inspected;
  try { inspected = inspect(input); }
  catch (e) {
    fs.writeFileSync(output,JSON.stringify({ status: 'invalid', inserted:0,updated:0,skipped:0,errors:[{message:e.message}] },null,2));
    throw e;
  }
  const { rows, report } = inspected;
  report.mode = args.includes('--apply') ? 'apply' : 'dry-run';
  fs.writeFileSync(output,JSON.stringify(report,null,2));
  if (report.errors.length) throw Error(`Validation failed; see ${output}`);
  if (!args.includes('--apply')) { console.log(JSON.stringify(report,null,2)); return; }
  if (!process.env.MONGO_URI) throw Error('MONGO_URI is not configured');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000, autoIndex: false });
  console.log('Connected to configured database. Preparing safeguarded import.');
  // Enforce the existing source identity constraint without dropping or rebuilding other indexes.
  await Medicine.collection.createIndex({ source_key: 1, source_id: 1 }, { unique: true, partialFilterExpression: { source_key: { $type: 'string' }, source_id: { $type: 'string' } } });
  const operator = await require('../models/User').findOne({ role: 'super_admin', is_active: { $ne: false } }).select('_id').lean();
  if (!operator) throw Error('An existing super administrator is required to attribute this import');
  const source = await Source.findOneAndUpdate({ key: 'arogga' }, { $setOnInsert: { key: 'arogga', name: 'Arogga user-supplied CSV', createdBy: operator._id, authorized: true, licenseReference: 'User supplied CSV for Niramoy import; no external scraping or publication rights asserted.', descriptionRights: false, imageRights: false, syncAllowed: false } }, { upsert: true, new: true, runValidators: true });
  if (!source.authorized) throw Error('Catalog source authorization has been revoked');
  const resume = args.find(a=>a.startsWith('--resume='))?.slice(9);
  let job = resume ? await Job.findOne({ publicId: resume, sourceKey: 'arogga', format: 'arogga-index' }) : await catalog.stage(rows,source,operator._id,report);
  if (!job || job.validation_report?.file_hash !== report.file_hash) throw Error('Resume job does not match the supplied file');
  report.job_id = job.publicId;
  fs.writeFileSync(output,JSON.stringify(report,null,2));
  try {
    while (job.status !== 'completed') {
      job = await catalog.run(job.publicId);
      console.log(`Import ${job.publicId}: ${job.processed}/${job.total}`);
    }
    report.inserted = job.inserted; report.updated = job.updated; report.skipped += job.skipped;
    report.processed = job.processed;
    report.imported_unique = await Medicine.countDocuments({ source_key: 'arogga', source_id: { $in: rows.map(r=>r.source_id) } });
    if (report.imported_unique !== report.valid_unique) throw Error('Imported record count mismatch');
    report.status = 'completed';
  } catch (e) {
    const current = await Job.findById(job._id).lean();
    Object.assign(report,{ status: 'failed', inserted: current.inserted, updated: current.updated, skipped: current.skipped, processed: current.processed });
    report.errors.push({ message: e.message }); throw e;
  } finally { fs.writeFileSync(output,JSON.stringify(report,null,2)); }
  console.log(JSON.stringify(report,null,2));
}
main().catch(e=>{ console.error(e.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/g,'[redacted connection]')); process.exitCode=1; }).finally(()=>mongoose.disconnect());
