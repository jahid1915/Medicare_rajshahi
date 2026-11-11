const crypto = require('crypto');
const Medicine = require('../../models/Medicine');
const { fail, magicMime, confidence, signDraft, readDraft } = require('./safety');
const { GeminiAdapter } = require('./provider');
const files = new Map();
function cleanup() { for (const [id, file] of files) if (file.expires < Date.now()) { file.buffer.fill(0); files.delete(id); } }
const timer = setInterval(cleanup, 60000); timer.unref();
function upload(file, user) {
  cleanup();
  if (!file || file.size > Math.min(Number(process.env.AI_UPLOAD_MAX_BYTES) || 5242880, 5242880)) throw fail('File must be at most 5 MB');
  const mime = magicMime(file.buffer);
  if (mime !== file.mimetype) throw fail('File contents do not match its MIME type', 415);
  if (files.size >= 20) throw fail('Upload capacity reached. Try again shortly.', 503);
  const id = crypto.randomUUID();
  files.set(id, { buffer: file.buffer, mime, owner: String(user._id), expires: Date.now() + 600000 });
  return { fileReference: signDraft('upload', { id }, user), expiresInSeconds: 600 };
}
async function analyzeUploadedPrescription({ fileReference }, ctx) {
  const draft = readDraft(fileReference, 'upload', ctx.user);
  cleanup();
  const file = files.get(draft.data.id);
  if (!file || file.owner !== String(ctx.user._id)) throw fail('Upload expired. Please attach the file again.', 410);
  try {
    const extracted = await (ctx.provider || new GeminiAdapter()).extract(file.buffer, file.mime);
    const rows = [];
    for (const item of extracted) {
      const brandName = String(item.brandName || '').slice(0, 150), strength = String(item.strength || '').slice(0, 80);
      const matches = brandName && strength ? await Medicine.find({ brand_name: brandName, strength, is_active: true, publication_status: 'published' }).select('brand_name generic_name strength').limit(2).lean() : [];
      const m = matches.length === 1 ? matches[0] : null;
      rows.push({ detectedText: String(item.detectedText || '').slice(0, 500), matchedMedicineId: m ? String(m._id) : null, brandName: m?.brand_name || brandName, genericName: m?.generic_name || '', strength: m?.strength || strength, dosageInstruction: String(item.dosageInstruction || '').slice(0, 500), ...confidence(item.confidence, m) });
    }
    return { rows, reviewToken: signDraft('prescription-review', { rows }, ctx.user), disclaimer: 'Confirm medicine names and strengths with a pharmacist. This extraction is not a prescription and does not authorize dispensing.' };
  } finally { file.buffer.fill(0); files.delete(draft.data.id); }
}
module.exports = { upload, analyzeUploadedPrescription };
