// Phase 2 Security & Authorization Test Suite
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
const { protect, optionalAuth, authorize, ownHospitalOnly, ownPharmacyOnly } = require('../middleware/auth');
const { setAuthCookie, clearAuthCookie } = require('../utils/cookieHelper');

let repl, app;
let patientUser, hospitalAdmin1, hospitalAdmin2, pharmacyOwner1, pharmacyOwner2;
let patientToken, hospital1Token, hospital2Token, pharmacy1Token;

const hospitalId1 = new mongoose.Types.ObjectId();
const hospitalId2 = new mongoose.Types.ObjectId();
const pharmacyId1 = new mongoose.Types.ObjectId();
const pharmacyId2 = new mongoose.Types.ObjectId();

before(async () => {
  repl = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: '7.0.14' }
  });
  await mongoose.connect(repl.getUri(), { dbName: 'niramoy-security-test' });

  // Seed test users
  patientUser = await User.create({
    name: 'Test Patient',
    email: 'patient@niramoy.test',
    phone: '01711000001',
    role: 'patient',
    is_active: true,
    is_verified: true
  });

  hospitalAdmin1 = await User.create({
    name: 'Hospital Admin 1',
    email: 'hosp1@niramoy.test',
    phone: '01711000002',
    role: 'hospital_admin',
    hospital_id: hospitalId1,
    is_active: true,
    is_verified: true
  });

  hospitalAdmin2 = await User.create({
    name: 'Hospital Admin 2',
    email: 'hosp2@niramoy.test',
    phone: '01711000003',
    role: 'hospital_admin',
    hospital_id: hospitalId2,
    is_active: true,
    is_verified: true
  });

  pharmacyOwner1 = await User.create({
    name: 'Pharmacy Owner 1',
    email: 'pharm1@niramoy.test',
    phone: '01711000004',
    role: 'pharmacy_owner',
    pharmacy_id: pharmacyId1,
    is_active: true,
    is_verified: true
  });

  pharmacyOwner2 = await User.create({
    name: 'Pharmacy Owner 2',
    email: 'pharm2@niramoy.test',
    phone: '01711000005',
    role: 'pharmacy_owner',
    pharmacy_id: pharmacyId2,
    is_active: true,
    is_verified: true
  });

  patientToken = jwt.sign({ id: patientUser._id, role: patientUser.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
  hospital1Token = jwt.sign({ id: hospitalAdmin1._id, role: hospitalAdmin1.role, hospital_id: hospitalId1 }, process.env.JWT_SECRET, { expiresIn: '1d' });
  hospital2Token = jwt.sign({ id: hospitalAdmin2._id, role: hospitalAdmin2.role, hospital_id: hospitalId2 }, process.env.JWT_SECRET, { expiresIn: '1d' });
  pharmacy1Token = jwt.sign({ id: pharmacyOwner1._id, role: pharmacyOwner1.role, pharmacy_id: pharmacyId1 }, process.env.JWT_SECRET, { expiresIn: '1d' });

  // Setup test Express app with cookie parser and security middleware
  app = express();
  app.set('trust proxy', 1);

  // Cookie parser
  app.use((req, res, next) => {
    req.cookies = {};
    const cookieHeader = req.headers.cookie;
    if (cookieHeader) {
      const pairs = cookieHeader.split(';');
      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i].trim();
        const idx = pair.indexOf('=');
        if (idx !== -1) {
          req.cookies[pair.substring(0, idx).trim()] = decodeURIComponent(pair.substring(idx + 1).trim());
        }
      }
    }
    next();
  });

  app.use(express.json());

  // Test routes
  app.get('/test/protected-profile', protect, (req, res) => {
    res.json({ success: true, user: req.user });
  });

  app.post('/test/mutate-data', protect, (req, res) => {
    res.json({ success: true, message: 'Mutated successfully', user: req.user.email });
  });

  app.get('/test/hospital/:hospitalId/patients', protect, ownHospitalOnly, (req, res) => {
    res.json({ success: true, hospital: req.params.hospitalId });
  });

  app.get('/test/pharmacy/:pharmacyId/inventory', protect, ownPharmacyOnly, (req, res) => {
    res.json({ success: true, pharmacy: req.params.pharmacyId });
  });

  app.post('/test/auth/logout', protect, (req, res) => {
    clearAuthCookie(res);
    res.json({ success: true, message: 'Logged out successfully' });
  });
});

after(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

test('1. Backward Compatibility: Bearer token authenticates successfully', async () => {
  const res = await request(app)
    .get('/test/protected-profile')
    .set('Authorization', `Bearer ${patientToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.user.email, 'patient@niramoy.test');
});

test('2. Cookie Auth: HttpOnly niramoy_jwt cookie authenticates GET request', async () => {
  const res = await request(app)
    .get('/test/protected-profile')
    .set('Cookie', `niramoy_jwt=${patientToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.user.email, 'patient@niramoy.test');
});

test('3. CSRF Protection: State-mutating POST with cookie auth fails without anti-CSRF header', async () => {
  const res = await request(app)
    .post('/test/mutate-data')
    .set('Cookie', `niramoy_jwt=${patientToken}`)
    .send({ action: 'transfer' });

  assert.equal(res.status, 403);
  assert.equal(res.body.code, 'CSRF_TOKEN_REQUIRED');
});

test('4. CSRF Protection: State-mutating POST with cookie auth succeeds with X-Requested-With header', async () => {
  const res = await request(app)
    .post('/test/mutate-data')
    .set('Cookie', `niramoy_jwt=${patientToken}`)
    .set('X-Requested-With', 'XMLHttpRequest')
    .send({ action: 'transfer' });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.user, 'patient@niramoy.test');
});

test('5. Non-browser API Clients: Bearer token POST succeeds without CSRF header', async () => {
  const res = await request(app)
    .post('/test/mutate-data')
    .set('Authorization', `Bearer ${patientToken}`)
    .send({ action: 'transfer' });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
});

test('6. Multi-Tenant IDOR Protection: Hospital Admin cannot access other hospital records', async () => {
  // Hospital Admin 1 attempts to access Hospital 2
  const forbiddenRes = await request(app)
    .get(`/test/hospital/${hospitalId2}/patients`)
    .set('Authorization', `Bearer ${hospital1Token}`);

  assert.equal(forbiddenRes.status, 403);
  assert.equal(forbiddenRes.body.code, 'WRONG_HOSPITAL');

  // Hospital Admin 1 accesses their own hospital
  const allowedRes = await request(app)
    .get(`/test/hospital/${hospitalId1}/patients`)
    .set('Authorization', `Bearer ${hospital1Token}`);

  assert.equal(allowedRes.status, 200);
  assert.equal(allowedRes.body.success, true);
});

test('7. Multi-Tenant IDOR Protection: Pharmacy Owner cannot access other pharmacy records', async () => {
  // Pharmacy Owner 1 attempts to access Pharmacy 2
  const forbiddenRes = await request(app)
    .get(`/test/pharmacy/${pharmacyId2}/inventory`)
    .set('Authorization', `Bearer ${pharmacy1Token}`);

  assert.equal(forbiddenRes.status, 403);
  assert.equal(forbiddenRes.body.code, 'WRONG_PHARMACY');

  // Pharmacy Owner 1 accesses their own pharmacy
  const allowedRes = await request(app)
    .get(`/test/pharmacy/${pharmacyId1}/inventory`)
    .set('Authorization', `Bearer ${pharmacy1Token}`);

  assert.equal(allowedRes.status, 200);
  assert.equal(allowedRes.body.success, true);
});

test('8. Logout: Clears niramoy_jwt and token cookies', async () => {
  const res = await request(app)
    .post('/test/auth/logout')
    .set('Authorization', `Bearer ${patientToken}`);

  assert.equal(res.status, 200);
  const setCookies = res.headers['set-cookie'];
  assert.ok(setCookies, 'Set-Cookie header should be present');
  const cookieStr = setCookies.join('; ');
  assert.ok(cookieStr.includes('niramoy_jwt=;'), 'niramoy_jwt should be cleared');
});
