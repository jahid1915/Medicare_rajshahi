const Source = require("../models/CatalogSource"),
  Job = require("../models/CatalogImport"),
  Row = require("../models/CatalogImportRow");
const Audit = require("../models/AuditLog");
const service = require("../services/catalogImportService");
const { fail, text, paging } = require("../utils/portal");
const { successResponse } = require("../utils/responseHelper");
const crypto = require("crypto");
const wrap = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (e) {
    next(e);
  }
};
async function audit(req, action, detail) {
  await Audit.create({
    actor_id: req.user._id,
    actor_role: req.user.role,
    action,
    detail,
  });
}
exports.sources = wrap(async (req, res) => {
  successResponse(res, {
    rows: await Source.find().select("-__v").limit(100).lean(),
    headers: service.HEADERS,
    categories: service.CATEGORIES,
    forms: service.FORMS,
  });
});
exports.revokeSource = wrap(async (req, res) => {
  const source = await Source.findOne({ key: text(req.params.key, 100, true) });
  if (!source) throw fail("Source not found", 404);
  source.authorized = false;
  source.syncAllowed = false;
  await source.save();
  await audit(
    req,
    "CATALOG_SOURCE_REVOKED",
    `${source.key}: ${req.body.reason}`,
  );
  successResponse(res, { revoked: true });
});
exports.source = wrap(async (req, res) => {
  const key = text(req.body.key, 100, true);
  if (!/^[a-z0-9_-]{3,100}$/.test(key))
    throw fail("Use a lowercase stable source key");
  const licenseReference = text(req.body.licenseReference, 2000, true);
  if (licenseReference.length < 10 || req.body.authorized !== true)
    throw fail("Document authorization before importing");
  const source = await Source.create({
    key,
    name: text(req.body.name, 150, true),
    licenseReference,
    authorized: true,
    imageRights: req.body.imageRights === true,
    descriptionRights: req.body.descriptionRights === true,
    syncAllowed: req.body.syncAllowed === true,
    createdBy: req.user._id,
  });
  await audit(req, "CATALOG_SOURCE_REGISTERED", key);
  successResponse(res, source, "Source registered", 201);
});
exports.jobs = wrap(async (req, res) => {
  const { page, limit, skip } = paging(req.query);
  const [rows, total] = await Promise.all([
    Job.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Job.countDocuments(),
  ]);
  successResponse(res, { rows, total, page, limit });
});
exports.preview = wrap(async (req, res) => {
  if (!req.file || !req.file.originalname.toLowerCase().endsWith(".csv"))
    throw fail("Upload a UTF-8 CSV file");
  const source = await Source.findOne({
    key: text(req.body.sourceKey, 100, true),
    authorized: true,
  });
  if (!source) throw fail("Select an authorized catalog source");
  const input = req.file.buffer.toString('utf8');
  const isIndex = input.replace(/^\uFEFF/, '').startsWith('index,id,name,');
  const inspected = isIndex ? require('../services/aroggaCsvService').inspect(input) : null;
  if (isIndex && source.key !== 'arogga') throw fail('Select the arogga source for this index');
  if (inspected?.report.errors.length) return res.status(422).json({ success: false, message: 'CSV validation failed', data: inspected.report });
  const job = await service.stage(
    inspected ? inspected.rows : service.csv(input),
    source,
    req.user._id,
    inspected?.report,
  );
  await audit(
    req,
    "CATALOG_IMPORT_STAGED",
    `${job.publicId}: ${job.total} rows`,
  );
  successResponse(
    res,
    {
      job,
      preview: await Row.find({ job: job._id })
        .sort({ index: 1 })
        .limit(10)
        .select("index data")
        .lean(),
    },
    "Review before importing",
    201,
  );
});
exports.run = wrap(async (req, res) => {
  const job = await service.run(req.params.jobId);
  await audit(
    req,
    "CATALOG_IMPORT_CHUNK",
    `${job.publicId}: ${job.processed}/${job.total}`,
  );
  successResponse(res, job);
});
exports.feed = wrap(async (req, res) => {
  const source = await Source.findOne({
    key: text(req.body.sourceKey, 100, true),
    authorized: true,
    syncAllowed: true,
  });
  if (!source) throw fail("Authorized sync-enabled source required");
  if (!process.env.CATALOG_FEED_URL)
    throw fail("Licensed feed endpoint is not configured", 503);
  const job = await Job.create({
    publicId: crypto.randomUUID(),
    sourceKey: source.key,
    actor: req.user._id,
    mode: "feed",
  });
  await audit(req, "CATALOG_FEED_STAGED", job.publicId);
  successResponse(res, { job }, "Feed job staged", 201);
});

exports.ingestionJobs = wrap(async (req, res) => {
  const MedicineIngestionJob = require('../models/MedicineIngestionJob');
  const rows = await MedicineIngestionJob.find().sort({ created_at: -1 }).limit(50).lean();
  successResponse(res, rows, 'Ingestion jobs retrieved');
});

exports.ingestionReport = wrap(async (req, res) => {
  const MedicineIngestionJob = require('../models/MedicineIngestionJob');
  const latestJob = await MedicineIngestionJob.findOne().sort({ created_at: -1 }).lean();
  if (latestJob) {
    return successResponse(res, latestJob, 'Latest ingestion report from MongoDB');
  }
  return successResponse(res, null, 'No ingestion report found in database');
});
