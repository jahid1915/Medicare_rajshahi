const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.AI_RATE_LIMIT = '1000';
const User = require('../models/User'), Doctor = require('../models/Doctor'), Branch = require('../models/DoctorBranch'), Schedule = require('../models/DoctorSchedule'), Appointment = require('../models/Appointment'), Medicine = require('../models/Medicine'), Pharmacy = require('../models/Pharmacy'), Inventory = require('../models/PharmacyInventory'), Hospital = require('../models/Hospital'), Resource = require('../models/HospitalResource');
const { execute } = require('../services/aiAgent/registry');
const safety = require('../services/aiAgent/safety');
const { getDoctorSlots } = require('../services/aiAgent/slots');
const { upload } = require('../services/aiAgent/prescriptions');
let db, user, other, doctor, branch, medicine, pharmacy, app;
const date = '2030-10-30';
const ctx = () => ({ user, source: 'ui', cart: [] });
before(async () => {
  db = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  await mongoose.connect(db.getUri('agent_test'));
  user = await User.create({ name: 'Patient', phone: '01712345678', email: 'one@test.invalid' });
  other = await User.create({ name: 'Other', email: 'two@test.invalid' });
  doctor = await Doctor.create({ name: 'Verified doctor', slug: 'verified', specialty: 'Cardiology', verified: true, rating: 4.7, reviewCount: 100 });
  await Doctor.create({ name: 'Unverified doctor', slug: 'unverified', specialty: 'Cardiology', verified: false, rating: 5, reviewCount: 100000 });
  branch = await Branch.create({ doctorId: doctor._id, name: 'Real branch', address: 'Test address', consultationFee: 731 });
  await Schedule.create({ doctorId: doctor._id, branchId: branch._id, dayOfWeek: new Date(date).getUTCDay(), startTime: '10:00', endTime: '11:00', slotDuration: 20 });
  medicine = await Medicine.create({ brand_name: 'ExactBrand', generic_name: 'ExactGeneric', category: 'Other', dosage_form: 'Tablet', strength: '500mg', requires_prescription: false, unit_price: 999 });
  pharmacy = await Pharmacy.create({ name: 'Verified pharmacy', address: 'Test', area: 'Test', is_verified: true });
  await Inventory.create({ medicine_id: medicine._id, pharmacy_id: pharmacy._id, stock_quantity: 5, reserved_quantity: 2, unit_price: 13 });
  await Appointment.init();
  app = express(); app.use(express.json()); app.use('/api/ai', require('../routes/aiAgent'));
}, { timeout: 180000 });
after(async () => { await mongoose.disconnect(); await db?.stop(); });
test('tool userId tampering returns 403 over HTTP', async () => {
  const token = jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET);
  const r = await request(app).post('/api/ai/tools').set('Authorization', `Bearer ${token}`).send({ name: 'manageUserAppointment', args: { userId: String(other._id), appointmentId: String(new mongoose.Types.ObjectId()), operation: 'STATUS' } });
  assert.equal(r.status, 403);
});
test('cross-owner status and cancellation rejected even without userId argument', async () => {
  const appt = await Appointment.create({ patientId: other._id, doctorId: doctor._id, branchId: branch._id, appointmentDate: new Date('2031-01-01'), time_slot: '01:00 PM' });
  for (const operation of ['STATUS', 'CANCEL']) await assert.rejects(execute('manageUserAppointment', { appointmentId: String(appt._id), operation, confirmed: true }, ctx()), e => e.statusCode === 403);
});
test('doctor ranking uses verified ratings and exact database branch fees', async () => {
  const r = await execute('searchDoctors', { specialty: 'Cardiology', date }, ctx());
  assert.equal(String(r.data[0]._id), String(doctor._id)); assert.equal(r.data[0].branches[0].consultationFee, 731); assert.equal(r.data[0].slots.length, 3);
});
test('missing schedules and invalid calendar dates never produce invented slots', async () => {
  assert.equal((await getDoctorSlots({ doctorId: String(doctor._id), date: '2030-10-31' })).slots.length, 0);
  await assert.rejects(getDoctorSlots({ doctorId: String(doctor._id), date: '2030-02-31' }));
});
test('medicine results use partner inventory price and stock; cart merges and rejects overflow', async () => {
  const r = await execute('searchMedicines', { query: 'ExactBrand' }, ctx());
  assert.equal(r.data[0].brand_name, 'ExactBrand'); assert.equal(r.data[0].offers[0].unitPrice, 13); assert.equal(r.data[0].offers[0].quantity, 3);
  const args = { operation: 'ADD', medicineId: String(medicine._id), pharmacyId: String(pharmacy._id), quantity: 2 };
  const first = await execute('mutateCart', args, ctx()); assert.equal(first.data.total, 26);
  await assert.rejects(execute('mutateCart', args, { ...ctx(), cart: first.data.items }), e => e.statusCode === 409);
  const second = await execute('mutateCart', { ...args, quantity: 1 }, { ...ctx(), cart: first.data.items }); assert.equal(second.data.items.length, 1); assert.equal(second.data.items[0].quantity, 3);
});
test('unknown prescription status blocks cart insertion', async () => {
  await Medicine.updateOne({ _id: medicine._id }, { requires_prescription: null });
  await assert.rejects(execute('mutateCart', { operation: 'ADD', medicineId: String(medicine._id), pharmacyId: String(pharmacy._id), quantity: 1 }, ctx()), e => e.statusCode === 403);
  await Medicine.updateOne({ _id: medicine._id }, { requires_prescription: false });
});
test('stale, unverified, future and missing bed telemetry cannot imply live availability', async () => {
  const hospital = await Hospital.create({ name: 'Hospital', type: 'private', has_icu: true });
  const resource = await Resource.create({ hospital_id: hospital._id, resource_type: 'icu', resource_name: 'ICU', available_count: 4, status: 'available', verification_status: 'verified', last_updated: new Date(Date.now() - 3600000) });
  assert.equal((await execute('queryHospitalsAndBeds', { facility: 'ICU' }, ctx())).data[0].availability, 'FACILITY_EXISTS_CALL_TO_CONFIRM');
  for (const r of [null, { ...resource.toObject(), last_updated: new Date(Date.now() + 10000) }, { ...resource.toObject(), verification_status: 'unverified' }]) assert.equal(safety.bedState(r), 'FACILITY_EXISTS_CALL_TO_CONFIRM');
  assert.equal(safety.bedState({ ...resource.toObject(), last_updated: new Date() }), 'CONFIRMED_AVAILABLE');
  assert.equal(safety.bedState({ ...resource.toObject(), last_updated: new Date(), available_count: 0 }), 'UNAVAILABLE');
});
test('signed drafts require matching session and UI confirmation; retries create one appointment', async () => {
  const args = { doctorId: String(doctor._id), branchId: String(branch._id), date, time: '10:00 AM', mode: 'chamber' };
  const staged = await execute('stageAppointmentBooking', args, ctx());
  const count = await Appointment.countDocuments({ agentRequestKey: { $exists: true } }); assert.equal(count, 0);
  const confirm = { bookingDraftToken: staged.data.bookingDraftToken, confirmed: true };
  await assert.rejects(execute('confirmAndCreateAppointment', confirm, { ...ctx(), source: 'model' }), e => e.statusCode === 403);
  await assert.rejects(execute('confirmAndCreateAppointment', confirm, { ...ctx(), user: other }), e => e.statusCode === 403);
  const results = await Promise.all([execute('confirmAndCreateAppointment', confirm, ctx()), execute('confirmAndCreateAppointment', confirm, ctx())]);
  assert.equal(String(results[0].data.appointmentId), String(results[1].data.appointmentId));
  assert.equal(await Appointment.countDocuments({ agentRequestKey: { $exists: true } }), 1);
  assert.equal((await getDoctorSlots(args)).slots.some(s => s.time === '10:00 AM'), false);
});
test('fee changed after staging requires new review', async () => {
  const staged = await execute('stageAppointmentBooking', { doctorId: String(doctor._id), branchId: String(branch._id), date, time: '10:20 AM', mode: 'chamber' }, ctx());
  await Branch.updateOne({ _id: branch._id }, { consultationFee: 732 });
  await assert.rejects(execute('confirmAndCreateAppointment', { bookingDraftToken: staged.data.bookingDraftToken, confirmed: true }, ctx()), e => e.statusCode === 409);
});
test('low-confidence OCR is flagged and blocked until manual verification; upload is single-use', async () => {
  const buffer = Buffer.from([137,80,78,71,13,10,26,10]);
  const ref = upload({ buffer, mimetype: 'image/png', size: buffer.length }, user);
  const r = await execute('analyzeUploadedPrescription', ref.fileReference ? { fileReference: ref.fileReference } : {}, { ...ctx(), provider: { extract: async () => [{ detectedText: 'ExactBrand 500mg', brandName: 'ExactBrand', strength: '500mg', confidence: .84 }] } });
  assert.equal(r.data.rows[0].confidenceScore, 'LOW'); assert.equal(r.data.rows[0].requiresManualVerification, true); assert.equal(r.data.rows[0].dosageInstruction, '');
  const args = { operation: 'ADD', medicineId: String(medicine._id), pharmacyId: String(pharmacy._id), quantity: 1, reviewToken: r.data.reviewToken };
  await assert.rejects(execute('mutateCart', args, ctx()), e => e.statusCode === 403);
  assert.equal((await execute('mutateCart', { ...args, manuallyVerified: true }, ctx())).data.items.length, 1);
  await assert.rejects(execute('analyzeUploadedPrescription', { fileReference: ref.fileReference }, ctx()), e => e.statusCode === 410);
});
test('magic bytes and MIME mismatch rejected', () => {
  assert.throws(() => safety.magicMime(Buffer.from('not a picture')));
  assert.throws(() => upload({ buffer: Buffer.from('%PDF-1.7'), mimetype: 'image/png', size: 8 }, user));
});
test('multilingual routing and references cover major intents', () => {
  for (const [intent, samples] of Object.entries({ doctor: ['find doctor', 'daktar lagbe', 'ডাক্তার চাই'], medicine: ['search medicine', 'medicine chai', 'ওষুধ'], hospital: ['hospital beds', 'ICU lagbe', 'হাসপাতাল'], diagnostic: ['CBC test', 'test chai', 'টেস্ট'], ambulance: ['ambulance', 'ambulance lagbe', 'অ্যাম্বুলেন্স'], prescription: ['prescription', 'prescription chai', 'প্রেসক্রিপশন'] })) for (const text of samples) assert.equal(safety.intentOf(text), intent);
  for (const text of ['crushing chest pain', 'shash nite parchi na', 'শ্বাস নিতে পারছি না', 'I want to kill myself', 'বিষ খেয়েছি']) assert.equal(safety.intentOf(text), 'emergency');
  assert.equal(safety.languageOf('amar daktar lagbe'), 'banglish'); assert.ok(safety.specialtyOf('kidney er daktar').clarification);
  assert.deepEqual(safety.resolveOrdinal('প্রথম doctor', { doctorIds: ['a', 'b'] }), { doctorId: 'a' });
});
test('SSE emergency banner precedes resource lookup and never invokes model', async () => {
  const events = [];
  await require('../services/aiAgent/orchestrator').run({ message: 'crushing chest pain', session: { entities: {} }, emit: e => events.push(e), signal: new AbortController().signal, provider: { turn: () => assert.fail('Emergency must bypass provider') } });
  assert.equal(events[0].widget, 'EMERGENCY_TRIAGE_CARD');
});
test('chat SSE endpoint emits structured frames and rejects unexpected identity input', async () => {
  const denied = await request(app).post('/api/ai/chat/stream').send({ message: 'hello', userId: String(other._id) }); assert.equal(denied.status, 422);
  const r = await request(app).post('/api/ai/chat/stream').send({ message: 'crushing chest pain' }); assert.equal(r.status, 200); assert.match(r.headers['content-type'], /text\/event-stream/); assert.match(r.text, /EMERGENCY_TRIAGE_CARD/); assert.match(r.text, /"type":"done"/);
});
test('diagnostic catalog requires facility ownership and returns exact verified fees', async () => {
  const hospital = await Hospital.create({ name: 'Diagnostic test center', type: 'private', facility_type: 'diagnostic_center' });
  const admin = await User.create({ name: 'Facility admin', email: 'facility@test.invalid', role: 'hospital_admin', hospital_id: hospital._id });
  const token = jwt.sign({ id: String(admin._id) }, process.env.JWT_SECRET);
  const body = { tests: [{ name: 'Complete Blood Count', synonyms: ['CBC'], fee: 417, preparation: 'Center-specific preparation' }] };
  const denied = await request(app).put(`/api/ai/diagnostic-catalog/${new mongoose.Types.ObjectId()}`).set('Authorization', `Bearer ${token}`).send(body); assert.equal(denied.status, 403);
  const updated = await request(app).put(`/api/ai/diagnostic-catalog/${hospital._id}`).set('Authorization', `Bearer ${token}`).send(body); assert.equal(updated.status, 200);
  const r = await execute('compareDiagnosticTests', { query: 'CBC' }, ctx()); assert.equal(r.data[0].fee, 417); assert.equal(r.data[0].preparation, 'Center-specific preparation');
});
test('ordinary medicine similarities are not advertised as verified substitutions', async () => {
  const r = await execute('searchMedicines', { alternativeTo: String(medicine._id) }, ctx()); assert.deepEqual(r.data, []);
});
test('expired draft and model-initiated cancellation cannot mutate appointments', async () => {
  const expired = jwt.sign({ kind: 'appointment', data: {} }, process.env.JWT_SECRET, { subject: String(user._id), audience: 'niramoy-agent', expiresIn: -1 });
  await assert.rejects(execute('confirmAndCreateAppointment', { bookingDraftToken: expired, confirmed: true }, ctx()), e => e.statusCode === 403);
  const appt = await Appointment.findOne({ patientId: user._id, agentRequestKey: { $exists: true } });
  await assert.rejects(execute('manageUserAppointment', { appointmentId: String(appt._id), operation: 'CANCEL', confirmed: true }, { ...ctx(), source: 'model' }), e => e.statusCode === 403);
});
