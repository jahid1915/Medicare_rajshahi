const crypto = require('crypto');
const Medicine = require('../models/Medicine');
const { csv } = require('./catalogImportService');
const { fail } = require('../utils/portal');
const HEADERS = ['index','id','name','form','strength','manufacturer','generic','stock_status','pack_size','discounted_price','regular_price','discount','url','short_description'];
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
function price(value) {
  if (!value.trim()) return null;
  const number = value.trim().replace(/^(?:৳|BDT\s*)/, '').trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(number)) throw fail('Invalid BDT price');
  const result = Number(number.replaceAll(',',''));
  if (!Number.isFinite(result) || result > 10000000) throw fail('Price out of range');
  return result;
}
function inspect(input) {
  const rows = csv(input, HEADERS, 'id');
  if (HEADERS.some(h => !(h in rows[0]))) throw fail('Missing required CSV headers: ' + HEADERS.filter(h => !(h in rows[0])).join(', '));
  const fileHash = hash(input), seen = new Map(), normalized = [];
  const report = { file_hash: fileHash, total_rows: rows.length, valid_unique: 0, inserted: 0, updated: 0, skipped: 0, errors: [], warnings: [], duplicates: [], missing: Object.fromEntries(HEADERS.map(k => [k,rows.filter(r=>!r[k].trim()).length])) };
  for (const [i,raw] of rows.entries()) {
    try {
      const r = Object.fromEntries(Object.entries(raw).map(([k,v]) => [k,v.trim()]));
      if (!/^\d+$/.test(r.id) || !r.name || r.name.length > 300) throw fail('A numeric source id and product name are required');
      const identityHash = hash(JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k])=>k !== 'index'))));
      if (seen.has(r.id)) {
        report.duplicates.push({ row: i+2, id: r.id });
        if (seen.get(r.id) !== identityHash) throw fail('Conflicting duplicate source id');
        report.skipped++; continue;
      }
      seen.set(r.id,identityHash);
      const url = new URL(r.url);
      if (url.protocol !== 'https:' || url.hostname !== 'www.arogga.com' || url.username || url.password || !/^\/product\/\d+\//.test(url.pathname)) throw fail('Invalid Arogga product URL');
      if (!url.pathname.startsWith(`/product/${r.id}/`)) report.warnings.push({ row: i+2, id: r.id, message: 'URL product ID differs from CSV ID; both source values preserved', url: r.url });
      const mrp = price(r.regular_price), selling = price(r.discounted_price);
      if (mrp !== null && selling !== null && selling > mrp) throw fail('Selling price exceeds MRP');
      const form = Medicine.schema.path('dosage_form').enumValues.find(f => f.toLowerCase() === r.form.toLowerCase()) || 'Other';
      const data = { source_key: 'arogga', source_id: r.id, brand_name: r.name, generic_name: r.generic, manufacturer: r.manufacturer, strength: r.strength, dosage_form: form, source_form: r.form || null, category: 'Other', categories: [], pack_size: r.pack_size, unit: r.pack_size || '', requires_prescription: null, is_otc: false, source_url: url.href, external_availability: r.stock_status || 'unknown', external_mrp: mrp, external_selling_price: selling, source_discount: r.discount || null, currency: 'BDT', source_raw: raw, source_hash: identityHash, source_file_hash: fileHash, description_status: 'unverified', overview: { about: r.short_description || null }, verification: { status: 'imported' } };
      const invalid = new Medicine(data).validateSync();
      if (invalid) throw invalid;
      normalized.push(data);
    } catch (e) { report.errors.push({ row: i+2, id: rows[i].id, message: e.message }); }
  }
  report.valid_unique = normalized.length;
  return { rows: normalized, report };
}
// Called inside the existing import transaction. Safe replay skips identical source hashes.
// A changed existing source record is a conflict: use a reviewed catalog update, never silently overwrite it.
async function applyBatch(rows, session) {
  const existing = await Medicine.find({ source_key: 'arogga', source_id: { $in: rows.map(r=>r.source_id) } }).select('+source_hash').session(session).lean();
  const byId = new Map(existing.map(r=>[r.source_id,r]));
  const operations = []; let skipped = 0;
  for (const data of rows) {
    const old = byId.get(data.source_id);
    if (old) {
      if (old.source_hash !== data.source_hash) throw fail(`Source conflict for ${data.source_id}; existing product was preserved. Review this change through catalog administration.`,409);
      skipped++; continue;
    }
    const now = new Date();
    operations.push({ updateOne: { filter: { source_key: data.source_key, source_id: data.source_id }, update: { $setOnInsert: { ...data, is_active: true, unit_price: 0, source_imported_at: now, last_updated: now } }, upsert: true } });
  }
  const result = operations.length ? await Medicine.bulkWrite(operations, { session, ordered: true }) : null;
  return { inserted: result?.upsertedCount || 0, updated: 0, skipped: skipped + (result?.matchedCount || 0) };
}
module.exports = { inspect, applyBatch, HEADERS, price };
