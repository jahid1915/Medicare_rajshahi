#!/usr/bin/env node
// Explicit provisioning command; never runs at application startup.
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { recordAccount } = require('../services/accountInventoryService');
async function bootstrap() {
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL;
  const username = process.env.ADMIN_BOOTSTRAP_USERNAME;
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  const localTemporary = process.env.NODE_ENV === 'development' && process.env.ADMIN_ALLOW_TEMPORARY_PASSWORD === 'true';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !username || !/^[A-Za-z0-9_-]{3,40}$/.test(username)) throw new Error('Configure valid bootstrap email and username');
  if (!password || Buffer.byteLength(password) > 72 || password.length < (localTemporary ? 8 : 16)) throw new Error('Configure a strong bootstrap password: 16+ characters, at most 72 UTF-8 bytes');
  if (!localTemporary && !(/[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password))) throw new Error('Production bootstrap requires upper/lower case and numeric characters');
  await mongoose.connect(process.env.MONGO_URI, { autoIndex: false });
  const exists = await User.exists({ $or: [{ email: email.toLowerCase() }, { admin_username: username.toUpperCase() }] });
  if (exists) { console.log('Account exists; no changes made.'); return; }
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const [user] = await User.create([{ email, admin_username: username, name: process.env.ADMIN_BOOTSTRAP_NAME || 'Platform Administrator', password, role: 'super_admin', is_active: true, is_verified: true, is_email_verified: true, must_change_password: true }], { session });
      await AuditLog.create([{ actor_id: user._id, actor_role: 'super_admin', action: 'ADMIN_BOOTSTRAP_CREATE', resource_type: 'User', resource_id: user._id, detail: 'Initial administrator provisioned; password change mandatory' }], { session });
      await recordAccount({ user, event: 'ADMIN_BOOTSTRAP_PROVISIONED', actorRole: 'super_admin', detail: 'Initial administrator provisioned; password change mandatory', session });
    });
    console.log('Administrator provisioned. Change password at first login and remove bootstrap credentials from the environment.');
  } finally { await session.endSession(); }
}
if (require.main === module) bootstrap().catch(() => { console.error('Bootstrap failed. Check configuration, account uniqueness and replica-set connectivity. No credentials logged.'); process.exitCode = 1; }).finally(() => mongoose.disconnect());
module.exports = bootstrap;
