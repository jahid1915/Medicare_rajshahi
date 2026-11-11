const crypto = require("crypto");
const Medicine = require("../models/Medicine"),
  Source = require("../models/CatalogSource"),
  Job = require("../models/CatalogImport"),
  Row = require("../models/CatalogImportRow");
const { fail, text, number } = require("../utils/portal");
const { minor } = require("../utils/finance");
const axios = require("axios");
const mongoose = require("mongoose");
const CATEGORIES = Medicine.schema.path("category").enumValues,
  FORMS = Medicine.schema.path("dosage_form").enumValues;
const HEADERS = [
  "source_id",
  "brand_name",
  "generic_name",
  "strength",
  "dosage_form",
  "manufacturer",
  "pack_size",
  "category",
  "source_category",
  "mrp",
  "selling_price",
  "discount_percent",
  "requires_prescription",
  "availability",
  "source_url",
  "image_url",
  "description",
  "description_status",
  "indications",
  "verified_indication_reference",
  "updated_at",
];
function csv(input, allowedHeaders = HEADERS, requiredHeader = "source_id") {
  if (typeof input !== "string" || Buffer.byteLength(input) > 10 * 1024 * 1024)
    throw fail("CSV must be at most 10 MB");
  const rows = [];
  let row = [],
    cell = "",
    quoted = false;
  input = input.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c === '"') {
      if (quoted && input[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (quoted || cell === "") quoted = !quoted;
      else throw fail("Malformed CSV quote");
    } else if (c === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
    if (
      cell.length > 12000 ||
      row.length > HEADERS.length ||
      rows.length > 50001
    )
      throw fail("CSV field/row limit exceeded");
  }
  if (quoted) throw fail("Unclosed CSV quote");
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  const headers = rows.shift()?.map((v) => v.trim());
  if (
    !headers ||
    new Set(headers).size !== headers.length ||
    headers.some((h) => !allowedHeaders.includes(h)) ||
    !headers.includes(requiredHeader)
  )
    throw fail("Use the documented CSV headers, including " + requiredHeader);
  if (!rows.length || rows.length > 50000)
    throw fail("CSV must contain 1–50,000 records");
  return rows.map((values, i) => {
    if (values.length !== headers.length)
      throw fail(`CSV row ${i + 2} has the wrong number of columns`);
    return Object.fromEntries(headers.map((h, j) => [h, values[j]]));
  });
}
function https(value) {
  if (!value) return "";
  const u = new URL(text(value, 2000, true));
  if (u.protocol !== "https:" || u.username || u.password)
    throw fail("Catalog links must use HTTPS without credentials");
  return u.href;
}
function validate(row, source) {
  row = { ...row };
  for (const field of [
    "generic_name",
    "strength",
    "manufacturer",
    "source_category",
    "pack_size",
    "source_url",
    "image_url",
    "description",
    "indications",
    "verified_indication_reference",
  ])
    if (row[field] == null) row[field] = "";
  if (!source.authorized || !source.licenseReference)
    throw fail("A documented source authorization is required", 403);
  const required = (f) => text(row[f], f === "source_id" ? 200 : 300, true);
  const bool = row.requires_prescription;
  if (![true, false, "true", "false", null, undefined, ""].includes(bool))
    throw fail("requires_prescription must be true, false or unknown");
  const category = required("category"),
    form = required("dosage_form");
  if (!CATEGORIES.includes(category) || !FORMS.includes(form))
    throw fail("Unsupported normalized category or dosage form");
  const data = {
    source_key: source.key,
    source_id: required("source_id"),
    brand_name: required("brand_name"),
    generic_name: text(row.generic_name, 300),
    strength: text(row.strength, 300),
    dosage_form: form,
    manufacturer: text(row.manufacturer, 300),
    category,
    source_category: text(row.source_category, 300),
    pack_size: text(row.pack_size, 300),
    unit: text(row.pack_size || "pack unspecified", 300),
    requires_prescription: [true, false, "true", "false"].includes(bool)
      ? bool === true || bool === "true"
      : null,
    is_otc: bool === false || bool === "false",
    source_url: https(row.source_url),
    source_imported_at: new Date(),
    external_availability: text(row.availability || "unknown", 100),
  };
  for (const [input, field] of [
    ["mrp", "external_mrp"],
    ["selling_price", "external_selling_price"],
  ])
    data[field] =
      row[input] == null || row[input] === ""
        ? null
        : minor(Number(row[input])) / 100;
  data.external_discount_percent =
    row.discount_percent == null || row.discount_percent === ""
      ? null
      : number(Number(row.discount_percent), 0, 100);
  if (
    data.external_mrp !== null &&
    data.external_selling_price !== null &&
    data.external_selling_price > data.external_mrp
  )
    throw fail("Selling price cannot exceed MRP");
  if (row.image_url && !source.imageRights)
    throw fail("This source has no documented image rights");
  data.image_url = row.image_url ? https(row.image_url) : null;
  data.image_rights_reference = row.image_url ? source.licenseReference : "";
  if ((row.description || row.indications) && !source.descriptionRights)
    throw fail("This source has no documented description rights");
  data.description = text(row.description, 10000);
  data.indications = text(row.indications, 10000);
  data.description_status = row.description_status || "unverified";
  if (
    !["unverified", "educational", "verified_indication"].includes(
      data.description_status,
    )
  )
    throw fail("Invalid description status");
  if (data.indications && data.description_status !== "verified_indication")
    throw fail("Indications require verified source status and reference");
  if (
    data.description_status === "verified_indication" &&
    !row.verified_indication_reference
  )
    throw fail("Verified indications require a reference");
  data.content_rights_reference = text(
    row.verified_indication_reference || source.licenseReference,
    2000,
  );
  if (row.updated_at) {
    data.source_updated_at = new Date(row.updated_at);
    if (!Number.isFinite(data.source_updated_at.getTime()))
      throw fail("Invalid source update timestamp");
  }
  return data;
}
async function stage(rows, source, actor, indexReport = null) {
  const normalized = [],
    seen = new Set();
  for (let i = 0; i < rows.length; i++) {
    try {
      const d = indexReport ? rows[i] : validate(rows[i], source);
      if (seen.has(d.source_id)) throw fail("Duplicate source_id in file");
      seen.add(d.source_id);
      normalized.push(d);
    } catch (e) {
      throw fail(`Row ${i + 2}: ${e.message}`);
    }
  }
  const job = await Job.create({
    publicId: crypto.randomUUID(),
    sourceKey: source.key,
    actor,
    total: normalized.length,
    status: "staging",
    format: indexReport ? 'arogga-index' : 'standard',
    validation_report: indexReport,
  });
  try {
    for (let i = 0; i < normalized.length; i += 200)
      await Row.insertMany(
        normalized
          .slice(i, i + 200)
          .map((data, j) => ({ job: job._id, index: i + j, data })),
      );
  } catch (e) {
    await Row.deleteMany({ job: job._id });
    await Job.deleteOne({ _id: job._id });
    throw e;
  }
  job.status = "preview";
  await job.save();
  return job;
}
async function fetchPage(source, cursor) {
  if (!source.authorized || !source.syncAllowed)
    throw fail("Scheduled/feed synchronization is not authorized", 403);
  const raw = process.env.CATALOG_FEED_URL;
  if (process.env.CATALOG_SOURCE_KEY !== source.key)
    throw fail("Feed credentials are not configured for this source", 503);
  if (!raw) throw fail("Licensed feed endpoint is not configured", 503);
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password)
    throw fail("Configured feed must be an HTTPS endpoint", 503);
  // Only an operator-configured endpoint is used; callers cannot supply arbitrary URLs.
  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await axios.get(url.href, {
        params: { cursor: cursor || undefined, limit: 200 },
        headers: process.env.CATALOG_FEED_TOKEN
          ? { Authorization: `Bearer ${process.env.CATALOG_FEED_TOKEN}` }
          : {},
        timeout: 15000,
        maxRedirects: 0,
        maxContentLength: 2 * 1024 * 1024,
      });
      break;
    } catch (error) {
      const status = error.response?.status;
      if (attempt === 2 || (status && status !== 429 && status < 500))
        throw fail(
          "Licensed feed request failed; review configuration and retry",
          502,
        );
      await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
    }
  }
  if (!Array.isArray(response.data?.items) || response.data.items.length > 200)
    throw fail("Invalid feed response: expected up to 200 items");
  const nextCursor =
    response.data.nextCursor == null
      ? ""
      : text(response.data.nextCursor, 1000);
  if (nextCursor && nextCursor === cursor)
    throw fail("Feed returned a repeated cursor");
  return {
    items: response.data.items.map((r) => validate(r, source)),
    nextCursor,
    total: response.data.total,
  };
}
async function run(publicId) {
  const leaseToken = crypto.randomUUID(),
    now = new Date(),
    job = await Job.findOneAndUpdate(
      {
        publicId,
        status: { $in: ["preview", "paused", "running", "failed"] },
        $or: [{ leaseExpiresAt: null }, { leaseExpiresAt: { $lt: now } }],
      },
      {
        $set: {
          leaseExpiresAt: new Date(Date.now() + 120000),
          leaseToken,
          status: "running",
          error: "",
        },
      },
      { new: true },
    );
  if (!job) throw fail("Import is completed or already being processed", 409);
  try {
    const source = await Source.findOne({
      key: job.sourceKey,
      authorized: true,
    });
    if (!source) throw fail("Source authorization was removed", 403);
    let rows,
      nextCursor = "",
      end = false;
    if (job.mode === "file") {
      rows = await Row.find({ job: job._id, index: { $gte: job.processed } })
        .sort({ index: 1 })
        .limit(200)
        .lean();
      rows = rows.map((r) => r.data);
      if (!rows.length && job.processed < job.total)
        throw fail(
          "Staged input is incomplete. Upload a new reviewed file.",
          409,
        );
      end = job.processed + rows.length >= job.total;
    } else {
      const page = await fetchPage(source, job.cursor);
      rows = page.items;
      nextCursor = page.nextCursor;
      end = !nextCursor;
      if (Number.isSafeInteger(page.total) && page.total >= 0)
        job.total = page.total;
      else job.total = Math.max(job.total, job.processed + rows.length);
    }
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        let inserted = 0, updated = 0, skipped = 0;
        if (job.format === 'arogga-index') {
          ({ inserted, updated, skipped } = await require('./aroggaCsvService').applyBatch(rows, session));
        } else {
          const operations = [];
          for (const row of rows) {
            if (
              (row.image_url && !source.imageRights) ||
              (row.description && !source.descriptionRights) ||
              (row.indications && !source.descriptionRights)
            )
              throw fail("Source content rights were removed", 403);
            const invalid = new Medicine(row).validateSync();
            if (invalid) throw invalid;
            operations.push({ updateOne: { filter: { source_key: row.source_key, source_id: row.source_id }, update: { $set: row, $setOnInsert: { is_active: true, unit_price: 0 } }, upsert: true } });
          }
          if (operations.length) {
            const result = await Medicine.bulkWrite(operations, { session, ordered: true });
            inserted = result.upsertedCount;
            updated = result.modifiedCount;
            skipped = result.matchedCount - result.modifiedCount;
          }
        }
        const changed = await Job.findOneAndUpdate(
          {
            _id: job._id,
            status: "running",
            processed: job.processed,
            leaseToken,
          },
          {
            $inc: { inserted, updated, skipped, processed: rows.length },
            $set: {
              cursor: nextCursor,
              status: end ? "completed" : "paused",
              leaseExpiresAt: null,
              leaseToken: null,
              total: job.total,
            },
          },
          { session, new: true },
        );
        if (!changed) throw fail("Import lease changed; retry", 409);
      });
    } finally {
      await session.endSession();
    }
    return Job.findById(job._id);
  } catch (e) {
    await Job.updateOne(
      { _id: job._id, leaseToken },
      {
        $set: {
          status: "failed",
          error:
            "Import paused after validation, database or feed failure; retry is safe. Check source configuration.",
          leaseExpiresAt: null,
          leaseToken: null,
        },
      },
    );
    throw e;
  }
}
module.exports = {
  csv,
  validate,
  stage,
  run,
  fetchPage,
  HEADERS,
  CATEGORIES,
  FORMS,
};
