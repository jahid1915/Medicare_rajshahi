// Self-contained test suite for Secure Credential Management & Account Inventory
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { execSync } = require('node:child_process');
const path = require('node:path');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');

const User = require('../models/User');
const AccountInventory = require('../models/AccountInventory');
const OtpVerification = require('../models/OtpVerification');
const {
  recordAccount,
  recordPasswordChange,
  recordStatusChange,
  syncExistingAccounts
} = require('../services/accountInventoryService');

let repl, app, adminUser, patientUser, auditorUser, adminToken, patientToken, auditorToken;
const testRawPassword = 'SecurePassword123!';

const makeToken = (user, extra = {}) =>
  jwt.sign(
    {
      id: String(user._id),
      _id: String(user._id),
      role: user.role,
      name: user.name,
      email: user.email,
      isAdmin: ['super_admin', 'compliance_auditor'].includes(user.role),
      sessionVersion: 0,
      ...extra
    },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );

before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { version: '7.0.14' } });
  process.env.MONGO_URI = repl.getUri('niramoy_inventory_test');
  await mongoose.connect(process.env.MONGO_URI);

  app = express();
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  app.use('/api/admin', require('../routes/admin'));
  app.use(require('../middleware/errorHandler'));

  adminUser = await User.create({
    name: 'Inventory Admin',
    email: 'inventory_admin@test.invalid',
    admin_username: 'INVADMIN',
    password: testRawPassword,
    role: 'super_admin',
    is_active: true,
    is_verified: true
  });

  patientUser = await User.create({
    name: 'Existing Patient',
    email: 'existing_patient@test.invalid',
    phone: '01711000000',
    password: testRawPassword,
    role: 'patient',
    is_active: true
  });

  auditorUser = await User.create({
    name: 'Compliance Auditor',
    email: 'auditor@test.invalid',
    admin_username: 'AUDITOR1',
    password: testRawPassword,
    role: 'compliance_auditor',
    is_active: true
  });

  adminToken = makeToken(adminUser);
  patientToken = makeToken(patientUser, { isAdmin: false });
  auditorToken = makeToken(auditorUser);

  await Promise.all([User.init(), AccountInventory.init(), OtpVerification.init()]);
}, { timeout: 180000 });

after(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

test('1. Passwords are securely hashed with bcrypt in the database and never stored plaintext', async () => {
  const user = await User.findById(adminUser._id).select('+password');
  assert.ok(user.password, 'User must have a password hash');
  assert.notEqual(user.password, testRawPassword, 'Password must not be stored in plaintext');
  assert.ok(user.password.startsWith('$2'), 'Password must use bcrypt ($2a$ or $2b$) algorithm');
  const isMatch = await bcrypt.compare(testRawPassword, user.password);
  assert.equal(isMatch, true, 'bcrypt.compare must validate the plain candidate against hash');

  const jsonUser = user.toJSON();
  assert.equal(jsonUser.password, undefined, 'toJSON must delete the password attribute');
});

test('2. New user registration via /api/auth/register automatically creates an AccountInventory record', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Registered Patient',
      email: 'new_patient_reg@test.invalid',
      password: 'AnotherSecretPass456!',
      phone: '01811223344'
    });

  assert.equal(res.status, 201, 'Registration should succeed');
  assert.ok(res.body.data.user, 'Should return user object');
  assert.equal(res.body.data.user.password, undefined, 'Returned user must not include password');

  const registeredId = res.body.data.user._id;
  const inventoryRecord = await AccountInventory.findOne({ user_id: registeredId }).lean();
  assert.ok(inventoryRecord, 'Account inventory record must be automatically created');
  assert.equal(inventoryRecord.email, 'new_patient_reg@test.invalid');
  assert.equal(inventoryRecord.role, 'patient');
  assert.equal(inventoryRecord.status, 'active');
  assert.equal(inventoryRecord.password, undefined, 'Inventory record must never contain password');
  assert.equal(inventoryRecord.password_hash, undefined, 'Inventory record must never contain password hash');
});

test('3. Phone OTP verification creates a patient and automatically records them in AccountInventory', async () => {
  const phone = '01799887766';
  const rawOtp = '654321';
  const otpHash = crypto.createHash('sha256').update(rawOtp).digest('hex');

  await OtpVerification.create({
    phone,
    otp_hash: otpHash,
    purpose: 'PATIENT_AUTH',
    expires_at: new Date(Date.now() + 5 * 60 * 1000),
    attempt_count: 0,
    verified: false
  });

  const res = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: rawOtp, name: 'OTP Verified Patient' });

  assert.equal(res.status, 201, 'Should create new patient via OTP');
  const userId = res.body.data.user._id;

  const inventoryRecord = await AccountInventory.findOne({ user_id: userId }).lean();
  assert.ok(inventoryRecord, 'AccountInventory must record OTP-registered patient');
  assert.equal(inventoryRecord.phone, phone);
  assert.equal(inventoryRecord.last_event, 'PATIENT_SIGNUP_PHONE_OTP');
});

test('4. Password change updates last_password_change in AccountInventory without recording credentials', async () => {
  const newPassword = 'NewlyChangedPass789!';
  const res = await request(app)
    .put('/api/auth/change-password')
    .set('Authorization', `Bearer ${patientToken}`)
    .send({
      current_password: testRawPassword,
      new_password: newPassword,
      confirm_password: newPassword
    });

  assert.equal(res.status, 200, 'Password change must succeed');

  const inventoryRecord = await AccountInventory.findOne({ user_id: patientUser._id }).lean();
  assert.ok(inventoryRecord, 'Inventory record must exist');
  assert.ok(inventoryRecord.last_password_change, 'last_password_change must be populated');
  assert.equal(inventoryRecord.last_event, 'PASSWORD_CHANGED');
  assert.equal(inventoryRecord.password, undefined);

  // Check event history
  const history = inventoryRecord.event_history || [];
  const pwEvent = history.find(e => e.event === 'PASSWORD_CHANGED');
  assert.ok(pwEvent, 'History must contain PASSWORD_CHANGED event');
  assert.ok(!JSON.stringify(pwEvent).includes(newPassword), 'History must never contain new password');
});

test('5. Unauthorized and patient users cannot access administrative account inventory', async () => {
  const unauth = await request(app).get('/api/admin/account-inventory');
  assert.equal(unauth.status, 401, 'Unauthenticated access must be rejected (401)');

  const patientReq = await request(app)
    .get('/api/admin/account-inventory')
    .set('Authorization', `Bearer ${patientToken}`);
  assert.equal(patientReq.status, 403, 'Patient access to admin inventory must be forbidden (403)');
});

test('6. Super Admin & Compliance Auditor can retrieve account inventory with non-sensitive fields only', async () => {
  const res = await request(app)
    .get('/api/admin/account-inventory')
    .set('Authorization', `Bearer ${adminToken}`);

  assert.equal(res.status, 200, 'Admin should retrieve inventory');
  assert.ok(Array.isArray(res.body.data), 'Data should be an array of accounts');
  assert.ok(res.body.data.length > 0, 'Data array should contain registered accounts');

  for (const account of res.body.data) {
    assert.ok(account.account_identifier, 'Account must have an identifier');
    assert.ok(account.role, 'Account must have a role');
    assert.equal(account.password, undefined, 'Account in response must NEVER contain password');
    assert.equal(account.password_hash, undefined, 'Account in response must NEVER contain password hash');
    assert.equal(account.otp, undefined, 'Account in response must NEVER contain OTP');
    assert.equal(account.token, undefined, 'Account in response must NEVER contain token');
  }

  // Verify compliance auditor access
  const auditRes = await request(app)
    .get('/api/admin/account-inventory')
    .set('Authorization', `Bearer ${auditorToken}`);
  assert.equal(auditRes.status, 200, 'Auditor should also retrieve inventory');
});

test('7. POST /api/admin/account-inventory/sync discovers all existing database users', async () => {
  // Sync on demand
  const syncRes = await request(app)
    .post('/api/admin/account-inventory/sync')
    .set('Authorization', `Bearer ${adminToken}`);

  assert.equal(syncRes.status, 200, 'Sync should complete successfully');
  assert.ok(syncRes.body.data.syncedCount >= 3, 'Should discover existing accounts from actual User collection');

  // Verify all 3 initial users now have inventory records
  const adminInv = await AccountInventory.findOne({ user_id: adminUser._id });
  const patientInv = await AccountInventory.findOne({ user_id: patientUser._id });
  const auditorInv = await AccountInventory.findOne({ user_id: auditorUser._id });

  assert.ok(adminInv, 'Admin must be discovered and present in inventory');
  assert.ok(patientInv, 'Patient must be discovered and present in inventory');
  assert.ok(auditorInv, 'Auditor must be discovered and present in inventory');
});

test('8. GET /api/admin/account-inventory/export generates safe CSV metadata without secrets', async () => {
  const exportRes = await request(app)
    .get('/api/admin/account-inventory/export')
    .set('Authorization', `Bearer ${adminToken}`);

  assert.equal(exportRes.status, 200, 'Export should succeed');
  assert.equal(exportRes.headers['content-type'], 'text/csv; charset=utf-8');

  const csvText = exportRes.text;
  assert.ok(csvText.includes('Niramoy_Account_Inventory'), 'CSV must include header metadata');
  assert.ok(csvText.includes('account_identifier'), 'CSV must contain account_identifier header');
  assert.ok(!csvText.includes('password_hash'), 'CSV must not contain password hashes');
  assert.ok(!csvText.includes(testRawPassword), 'CSV must never contain actual passwords');
});

test('9. Git ignore verification confirms passwords.md is ignored and not tracked', async () => {
  const rootDir = path.resolve(__dirname, '../..');

  // 1. Check ignore rule
  const checkIgnore = execSync('git check-ignore -v passwords.md', { cwd: rootDir, encoding: 'utf8' }).trim();
  assert.ok(checkIgnore.includes('passwords.md'), 'git check-ignore must confirm passwords.md is ignored');

  // 2. Check tracked status (must fail with exit code 1)
  let isTracked = false;
  try {
    execSync('git ls-files --error-unmatch passwords.md', { cwd: rootDir, stdio: 'pipe' });
    isTracked = true;
  } catch {
    isTracked = false;
  }
  assert.equal(isTracked, false, 'passwords.md must NOT be tracked by Git');
});
