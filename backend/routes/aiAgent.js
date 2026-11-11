const express = require('express');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const Ajv = require('ajv');
const { optionalAuth, protect, authorize } = require('../middleware/auth');
const { session } = require('../services/aiAgent/sessions');
const { execute, id } = require('../services/aiAgent/registry');
const { run, remember } = require('../services/aiAgent/orchestrator');
const { upload } = require('../services/aiAgent/prescriptions');
const { fail } = require('../services/aiAgent/safety');
const router = express.Router();
const rateOptions = { windowMs: 60000, max: Number(process.env.AI_RATE_LIMIT) || 20, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many AI requests. Try again shortly.' } };
router.use(rateLimit(rateOptions), optionalAuth, rateLimit({ ...rateOptions, keyGenerator: req => String(req.user?._id || req.ip) }));
const validate = new Ajv().compile({ type: 'object', required: ['message'], additionalProperties: false, properties: { message: { type: 'string', minLength: 1, maxLength: 6000 }, coordinates: { type: 'object', additionalProperties: false, required: ['latitude', 'longitude'], properties: { latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 } } }, sessionId: { type: 'string', pattern: '^[a-f0-9]{64}$' } } });
const validateAction = new Ajv().compile({ type: 'object', required: ['name', 'args'], additionalProperties: false, properties: { name: { type: 'string', maxLength: 80 }, args: { type: 'object' }, sessionId: { type: 'string', pattern: '^[a-f0-9]{64}$' }, cart: { type: 'array', maxItems: 50, items: { type: 'object', additionalProperties: false, required: ['medicineId', 'pharmacyId', 'quantity'], properties: { medicineId: id, pharmacyId: id, quantity: { type: 'integer', minimum: 1, maximum: 100 } } } } } });
router.post('/chat/stream', async (req, res, next) => {
  if (!validate(req.body)) return res.status(422).json({ message: 'Invalid chat request' });
  let current;
  try { current = session(req.body.sessionId, req.user); if (current.busy) throw fail('Wait for the current response', 409); } catch (err) { return next(err); }
  current.busy = true;
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  const emit = event => { if (!res.destroyed && !res.writableEnded) res.write(`data: ${JSON.stringify(event)}\n\n`); };
  const heartbeat = setInterval(() => { if (!res.destroyed) res.write(': keepalive\n\n'); }, 15000);
  const timeout = setTimeout(() => controller.abort(), 90000);
  emit({ type: 'session', sessionId: current.id });
  try { await run({ message: req.body.message, coordinates: req.body.coordinates, session: current, user: req.user, emit, signal: controller.signal }); }
  catch (err) { emit({ type: 'error', message: err.message || 'n8n communication failure' }); }
  finally { current.busy = false; clearInterval(heartbeat); clearTimeout(timeout); emit({ type: 'done' }); res.end(); }
});
router.post('/tools', async (req, res, next) => {
  try {
    if (!validateAction(req.body)) throw fail('Invalid action request');
    const current = session(req.body.sessionId, req.user);
    if (current.busy) throw fail('Wait for the current response', 409);
    current.busy = true;
    try {
      const result = await execute(req.body.name, req.body.args, { source: 'ui', user: req.user, cart: req.body.cart || [] });
      remember(current, result);
      res.json({ ...result, sessionId: current.id, ...(req.body.name === 'mutateCart' ? { action: 'REFRESH_CART' } : {}) });
    } finally { current.busy = false; }
  } catch (err) { next(err); }
});
const multipart = multer({ storage: multer.memoryStorage(), limits: { files: 1, fileSize: Math.min(Number(process.env.AI_UPLOAD_MAX_BYTES) || 5242880, 5242880) } });
const voiceUpload = multer({ storage: multer.memoryStorage(), limits: { files: 1, fields: 1, parts: 2, fieldSize: 20, fileSize: require('../services/aiAgent/voice').MAX_AUDIO_BYTES } });
router.post('/voice/transcribe', rateLimit({ ...rateOptions, max: 6 }), voiceUpload.single('audio'), async (req, res, next) => {
  const controller = new AbortController();
  const cancel = () => { if (!res.writableEnded) controller.abort(); };
  res.on('close', cancel);
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    if (Object.keys(req.body).some(k => k !== 'language')) throw fail('Invalid transcription request');
    const result = await require('../services/aiAgent/voice').transcribeVoice(req.file, req.body.language, new (require('../services/aiAgent/provider').GeminiAdapter)(), controller.signal);
    if (!res.destroyed) res.json(result);
  } catch (err) { next(err); }
  finally { req.file?.buffer?.fill(0); clearTimeout(timeout); res.off('close', cancel); }
});
const validateCatalog = new Ajv().compile({ type: 'object', additionalProperties: false, required: ['tests'], properties: { tests: { type: 'array', maxItems: 300, items: { type: 'object', additionalProperties: false, required: ['name', 'fee'], properties: { name: { type: 'string', minLength: 1, maxLength: 150 }, fee: { type: 'number', minimum: 0, maximum: 1000000 }, synonyms: { type: 'array', maxItems: 20, items: { type: 'string', minLength: 1, maxLength: 150 } }, preparation: { type: 'string', maxLength: 2000 }, active: { type: 'boolean' } } } } } });
router.put('/diagnostic-catalog/:hospitalId', protect, authorize('super_admin', 'hospital_admin', 'hospital_management'), async (req, res, next) => {
  try {
    if (!/^[a-f0-9]{24}$/i.test(req.params.hospitalId) || !validateCatalog(req.body)) throw fail('Invalid diagnostic catalog');
    if (req.user.role !== 'super_admin' && String(req.user.hospital_id) !== req.params.hospitalId) throw fail('You can only maintain your own facility catalog', 403);
    const hospital = await require('../models/Hospital').findOneAndUpdate({ _id: req.params.hospitalId, is_active: true }, { $set: { diagnostic_tests: req.body.tests.map(t => ({ ...t, verified_at: new Date() })) } }, { new: true, runValidators: true }).select('diagnostic_tests').lean();
    if (!hospital) throw fail('Hospital not found', 404);
    res.json({ tests: hospital.diagnostic_tests });
  } catch (err) { next(err); }
});
router.post('/prescriptions/upload', protect, multipart.single('file'), (req, res, next) => { try { res.json(upload(req.file, req.user)); } catch (err) { next(err); } });
router.use((err, req, res, next) => { if (res.headersSent) return next(err); const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : err.statusCode || 503; res.status(status).json({ message: status < 500 ? err.message : 'The service is unavailable. Try again shortly.' }); });
module.exports = router;
