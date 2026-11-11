// Phase 3 Database Integrity & Concurrency Test Suite
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');

const User = require('../models/User');
const Doctor = require('../models/Doctor');
const DoctorBranch = require('../models/DoctorBranch');
const Appointment = require('../models/Appointment');
const AnalyticsEvent = require('../models/AnalyticsEvent');
const { protect } = require('../middleware/auth');
const appointmentController = require('../controllers/appointmentController');

let repl, app;
let patient1, patient2, doctor, doctorBranch;
let patient1Token, patient2Token;

before(async () => {
  repl = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: '7.0.14' }
  });
  await mongoose.connect(repl.getUri(), { dbName: 'niramoy-concurrency-test' });

  // Ensure all schema indexes are built
  await Appointment.init();
  await AnalyticsEvent.init();

  patient1 = await User.create({
    name: 'Patient One',
    email: 'p1@niramoy.test',
    phone: '01711111111',
    role: 'patient',
    is_active: true,
    is_verified: true
  });

  patient2 = await User.create({
    name: 'Patient Two',
    email: 'p2@niramoy.test',
    phone: '01722222222',
    role: 'patient',
    is_active: true,
    is_verified: true
  });

  doctor = await Doctor.create({
    name: 'Dr. Test Specialist',
    slug: 'dr-test-specialist',
    specialty: 'Cardiology',
    designation: 'Associate Professor',
    consultation_fee: 1000,
    is_verified: true,
    is_active: true
  });

  doctorBranch = await DoctorBranch.create({
    doctorId: doctor._id,
    name: 'Rajshahi Central Chamber',
    address: 'Laxmipur, Rajshahi',
    consultationFee: 1000,
    active: true
  });

  patient1Token = jwt.sign({ id: String(patient1._id), role: 'patient' }, process.env.JWT_SECRET, { expiresIn: '1d' });
  patient2Token = jwt.sign({ id: String(patient2._id), role: 'patient' }, process.env.JWT_SECRET, { expiresIn: '1d' });

  app = express();
  app.use(express.json());
  app.post('/api/appointments', protect, appointmentController.createAppointment);
});

after(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

test('1. Concurrency: Two concurrent booking requests for the exact same slot result in exactly 1 booking and 1 409 rejection', async () => {
  const targetDate = '2026-12-15';
  const targetSlot = '10:00 AM';

  const bookingPayload1 = {
    doctorId: String(doctor._id),
    branchId: String(doctorBranch._id),
    appointmentDate: targetDate,
    timeSlot: targetSlot,
    patientName: 'Patient One',
    patientPhone: '01711111111'
  };

  const bookingPayload2 = {
    doctorId: String(doctor._id),
    branchId: String(doctorBranch._id),
    appointmentDate: targetDate,
    timeSlot: targetSlot,
    patientName: 'Patient Two',
    patientPhone: '01722222222'
  };

  // Dispatch both requests simultaneously to test the race condition
  const [res1, res2] = await Promise.all([
    request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send(bookingPayload1),
    request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient2Token}`)
      .send(bookingPayload2)
  ]);

  const statuses = [res1.status, res2.status].sort();
  assert.deepEqual(statuses, [201, 409], `Expected exactly one 201 and one 409, got ${res1.status} and ${res2.status}`);

  // Confirm in MongoDB that exactly ONE appointment was created for that slot
  const count = await Appointment.countDocuments({
    doctorId: doctor._id,
    time_slot: targetSlot,
    status: { $in: ['CONFIRMED', 'confirmed', 'PENDING_PAYMENT', 'awaiting_payment'] }
  });
  assert.equal(count, 1, 'Database must have exactly 1 active appointment for this slot');
});

test('2. Idempotency: Retrying the same booking with Idempotency-Key returns the existing appointment without duplicates', async () => {
  const idempotencyKey = 'client-idemp-' + crypto.randomUUID();
  const targetDate = '2026-12-16';
  const targetSlot = '11:00 AM';

  const bookingPayload = {
    doctorId: String(doctor._id),
    branchId: String(doctorBranch._id),
    appointmentDate: targetDate,
    timeSlot: targetSlot,
    patientName: 'Patient One',
    patientPhone: '01711111111'
  };

  // First request
  const firstRes = await request(app)
    .post('/api/appointments')
    .set('Authorization', `Bearer ${patient1Token}`)
    .set('Idempotency-Key', idempotencyKey)
    .send(bookingPayload);

  assert.equal(firstRes.status, 201);
  const appointmentId = firstRes.body.data.appointment._id;

  // Immediate retry with the identical idempotency key
  const retryRes = await request(app)
    .post('/api/appointments')
    .set('Authorization', `Bearer ${patient1Token}`)
    .set('Idempotency-Key', idempotencyKey)
    .send(bookingPayload);

  assert.equal(retryRes.status, 200);
  assert.equal(retryRes.body.data.appointment._id, appointmentId, 'Must return the same appointment ID');

  // Verify only 1 document in DB
  const count = await Appointment.countDocuments({ clientRequestKey: idempotencyKey });
  assert.equal(count, 1, 'Only one record should exist for this idempotency key');
});

test('3. Database Schema Cleanliness: AnalyticsEvent schema builds indexes without duplicate index warning', async () => {
  const indexes = AnalyticsEvent.schema.indexes();
  const timestampIndexes = indexes.filter(idx => idx[0] && idx[0].timestamp === 1 && Object.keys(idx[0]).length === 1);
  assert.equal(timestampIndexes.length, 1, 'Should have exactly 1 index on { timestamp: 1 } (the TTL index)');
});
