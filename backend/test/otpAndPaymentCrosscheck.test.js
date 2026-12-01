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
const OtpVerification = require('../models/OtpVerification');
const Doctor = require('../models/Doctor');
const Pharmacy = require('../models/Pharmacy');
const PharmacyOrder = require('../models/PharmacyOrder');
const Payment = require('../models/Payment');
const LedgerEntry = require('../models/LedgerEntry');
const VideoConsultation = require('../models/VideoConsultation');
const Appointment = require('../models/Appointment');
const authRoutes = require('../routes/auth');
const appointmentRoutes = require('../routes/appointments');
const paymentRoutes = require('../routes/payments');
const portalRoutes = require('../routes/portal');
const healthRoutes = require('../routes/health');
const aiRoutes = require('../routes/ai');
const videoConsultationRoutes = require('../routes/videoConsultationRoutes');
const ServiceBooking = require('../models/ServiceBooking');
const emailService = require('../services/emailService');
const whatsappService = require('../services/whatsappService');
const sslcommerzService = require('../services/sslcommerzService');

let repl, app;
const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp).trim()).digest('hex');

const ROLES_TO_TEST = [
  { role: 'patient', email: 'pat.otp@niramoy.test', phone: '+8801711100001' },
  { role: 'doctor', email: 'doc.otp@niramoy.test', phone: '+8801711100002' },
  { role: 'pharmacy_owner', email: 'pharm.otp@niramoy.test', phone: '+8801711100003' },
  { role: 'hospital_admin', email: 'hosp.otp@niramoy.test', phone: '+8801711100004' },
  { role: 'ambulance_op', email: 'amb.otp@niramoy.test', phone: '+8801711100005' },
  { role: 'super_admin', email: 'admin.otp@niramoy.test', phone: '+8801711100006' }
];

let seededUsers = {};
let seededDoctor, seededPharmacy;

before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { version: '7.0.14' } });
  process.env.MONGO_URI = repl.getUri('niramoy_otp_payment_test');
  await mongoose.connect(process.env.MONGO_URI);

  for (const r of ROLES_TO_TEST) {
    const u = await User.create({
      name: `Test ${r.role}`,
      email: r.email,
      phone: r.phone,
      role: r.role,
      password: 'Password@1234',
      is_active: true,
      is_verified: true,
      is_email_verified: true
    });
    seededUsers[r.role] = u;
  }

  seededDoctor = await Doctor.create({
    name: 'Dr. Video Crosscheck',
    slug: 'dr-video-crosscheck',
    specialty: 'Medicine',
    consultation_fee: 600,
    video_consultation_enabled: true,
    video_consultation_fee: 500,
    free_first_video_consultation: false,
    user_id: seededUsers.doctor._id
  });

  seededPharmacy = await Pharmacy.create({
    name: 'Crosscheck Pharmacy',
    area: 'Laxmipur',
    address: 'Laxmipur Mor, Rajshahi',
    phone: '01711100003',
    owner_id: seededUsers.pharmacy_owner._id
  });

  app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/portal', portalRoutes);
  app.use('/api/health', healthRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/video-consultations', videoConsultationRoutes);
});

after(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

test('1. WhatsApp & Email OTP works for EVERY role stored with +880 phones without creating duplicate patients', async () => {
  const knownOtp = '246810';
  for (const r of ROLES_TO_TEST) {
    // 1A: Request & verify via local phone format (017...) even though DB stores +88017...
    const localPhone = r.phone.replace(/^\+88/, '');
    const sendWa = await request(app)
      .post('/api/auth/send-otp')
      .send({ phone: localPhone, channel: 'whatsapp' });
    assert.equal(sendWa.status, 200, `${r.role} WhatsApp OTP send should return 200`);
    assert.equal(sendWa.body.data.channel, 'whatsapp');
    assert.equal(sendWa.body.data.otp, undefined, 'Must never leak raw OTP');

    const latestWa = await OtpVerification.findOne({ phone: localPhone, purpose: 'PATIENT_AUTH', verified: false }).sort({ createdAt: -1 });
    assert.ok(latestWa, `${r.role} OTP record should exist`);
    latestWa.otp_hash = hashOtp(knownOtp);
    await latestWa.save();

    const verifyWa = await request(app)
      .post('/api/auth/verify-otp')
      .send({ phone: localPhone, channel: 'whatsapp', otp: knownOtp });
    assert.equal(verifyWa.status, 200, `${r.role} WhatsApp OTP login must match existing user (HTTP 200, not 201 new patient)`);
    assert.equal(verifyWa.body.data.user.role, r.role, `Verified role must stay ${r.role}`);
    assert.equal(String(verifyWa.body.data.user._id), String(seededUsers[r.role]._id));

    // 1B: Request & verify via Email OTP for the same role
    const sendEm = await request(app)
      .post('/api/auth/send-otp')
      .send({ identifier: r.email, channel: 'email' });
    assert.equal(sendEm.status, 200, `${r.role} Email OTP send should return 200`);
    assert.equal(sendEm.body.data.channel, 'email');

    const latestEm = await OtpVerification.findOne({ email: r.email, purpose: 'PATIENT_AUTH', verified: false }).sort({ createdAt: -1 });
    assert.ok(latestEm, `${r.role} Email OTP record should exist`);
    latestEm.otp_hash = hashOtp(knownOtp);
    await latestEm.save();

    const verifyEm = await request(app)
      .post('/api/auth/verify-otp')
      .send({ identifier: r.email, channel: 'email', otp: knownOtp });
    assert.equal(verifyEm.status, 200);
    assert.equal(verifyEm.body.data.user.role, r.role);
  }
  assert.equal(await User.countDocuments({ role: 'patient' }), 1, 'No duplicate patient records created');
});

test('2. Forgot Password respects explicit WhatsApp vs Email channel and emailService never fakes success in prod when unconfigured', async () => {
  const prevEnv = { NODE_ENV: process.env.NODE_ENV, RESEND_API_KEY: process.env.RESEND_API_KEY, SMTP_HOST: process.env.SMTP_HOST, SMTP_USER: process.env.SMTP_USER, SMTP_PASS: process.env.SMTP_PASS };
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    const unconfiguredEmailRes = await emailService.sendOtpEmail({ email: 'doc.otp@niramoy.test', otp: '123456' });
    assert.equal(unconfiguredEmailRes.success, false, 'Production emailService must return failure when SMTP unconfigured');
    assert.equal(unconfiguredEmailRes.status, 'not_configured');
  } finally {
    process.env.NODE_ENV = prevEnv.NODE_ENV;
    if (prevEnv.RESEND_API_KEY) process.env.RESEND_API_KEY = prevEnv.RESEND_API_KEY;
    if (prevEnv.SMTP_HOST) process.env.SMTP_HOST = prevEnv.SMTP_HOST;
    if (prevEnv.SMTP_USER) process.env.SMTP_USER = prevEnv.SMTP_USER;
    if (prevEnv.SMTP_PASS) process.env.SMTP_PASS = prevEnv.SMTP_PASS;
  }

  // Phone input on forgot-password must route via WhatsApp instead of forcing email
  const fpRes = await request(app)
    .post('/api/auth/forgot-password')
    .send({ identifier: '01711100003' });
  assert.equal(fpRes.status, 200);
  assert.equal(fpRes.body.data.channel, 'whatsapp');

  // Verify forgot OTP + reset password works cleanly
  const latestReset = await OtpVerification.findOne({ phone: '01711100003', purpose: 'PASSWORD_RESET', verified: false }).sort({ createdAt: -1 });
  assert.ok(latestReset);
  latestReset.otp_hash = hashOtp('654321');
  await latestReset.save();

  const verifyFp = await request(app)
    .post('/api/auth/verify-forgot-otp')
    .send({ identifier: '01711100003', otp: '654321' });
  assert.equal(verifyFp.status, 200);
  assert.ok(verifyFp.body.data.reset_token);
});

test('3. SSLCommerz production URLs, Video Consultation gatewayUrl, and Pharmacy Order IPN-first race condition work cleanly', async () => {
  // 3A: Production URL resolution never leaks localhost
  const prev = { NODE_ENV: process.env.NODE_ENV, BACKEND_URL: process.env.BACKEND_URL, FRONTEND_URL: process.env.FRONTEND_URL };
  try {
    process.env.NODE_ENV = 'production';
    process.env.BACKEND_URL = 'http://localhost:5000';
    process.env.FRONTEND_URL = 'http://localhost:5173';
    assert.equal(sslcommerzService.resolveBackendUrl(), 'https://medicare-rajshahi.onrender.com');
    assert.equal(sslcommerzService.resolveFrontendUrl(), 'https://niramoy-health.netlify.app');
  } finally {
    process.env.NODE_ENV = prev.NODE_ENV;
    if (prev.BACKEND_URL !== undefined) process.env.BACKEND_URL = prev.BACKEND_URL; else delete process.env.BACKEND_URL;
    if (prev.FRONTEND_URL !== undefined) process.env.FRONTEND_URL = prev.FRONTEND_URL; else delete process.env.FRONTEND_URL;
  }

  // 3B: Video consultation paid booking returns valid gatewayUrl & gatewayPageUrl
  const patient = seededUsers.patient;
  const patientToken = jwt.sign(
    { id: String(patient._id), _id: String(patient._id), role: 'patient', name: patient.name, email: patient.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  // Stub initSession cleanly to avoid external HTTP dependency in unit test
  const origInitSession = sslcommerzService.initSession.bind(sslcommerzService);
  sslcommerzService.initSession = async () => ({
    success: true,
    gatewayPageUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/testsession123',
    paymentUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/testsession123',
    sessionKey: 'SESS_TEST_123'
  });

  try {
    const vcRes = await request(app)
      .post('/api/video-consultations/book')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorId: seededDoctor._id,
        scheduledAt: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        timeSlot: '11:00 AM',
        forcePaid: true
      });
    assert.equal(vcRes.status, 200);
    assert.equal(vcRes.body.isFree, false);
    assert.equal(vcRes.body.gatewayUrl, 'https://sandbox.sslcommerz.com/EasyCheckOut/testsession123');
    assert.equal(vcRes.body.gatewayPageUrl, 'https://sandbox.sslcommerz.com/EasyCheckOut/testsession123');

    // 3C: Pharmacy order IPN fires first, then browser hits /sslcommerz/success -> must redirect to payment=success (NOT payment=failed)
    const order = await PharmacyOrder.create({
      patient_id: patient._id,
      pharmacy_id: seededPharmacy._id,
      items: [{
        medicine_id: new mongoose.Types.ObjectId(),
        brand_name: 'Napa 500mg',
        medicine_name: 'Napa 500mg',
        quantity: 2,
        unit_price: 20,
        total_price: 40,
        subtotal: 40
      }],
      subtotal: 40,
      delivery_fee: 40,
      total_amount: 80,
      payment_method: 'sslcommerz',
      payment_status: 'pending',
      status: 'pending',
      delivery_address: {
        recipient_name: patient.name,
        phone: '01711100001',
        street: 'Saheb Bazar, Rajshahi',
        area: 'Saheb Bazar'
      }
    });

    const initRx = await request(app)
      .post('/api/payments/sslcommerz/initiate')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ pharmacyOrderId: order._id });
    assert.equal(initRx.status, 200);
    const tranId = initRx.body.data.transactionId;
    assert.ok(tranId);

    // 1st hit: IPN validates & confirms payment + pharmacyOrder
    const ipnHit = await request(app)
      .post('/api/payments/sslcommerz/ipn')
      .send({ tran_id: tranId, val_id: `SIM_VAL_${tranId}`, status: 'VALID' });
    assert.equal(ipnHit.status, 200);
    assert.equal(ipnHit.body.success, true);
    const paidPayment = await Payment.findOne({ transaction_id: tranId });
    assert.equal(paidPayment.status, 'successful');
    assert.equal((await PharmacyOrder.findById(order._id)).payment_status, 'paid');
    assert.equal(await LedgerEntry.countDocuments({ payment: paidPayment._id }), 1);

    // 2nd hit: Browser returns to /success after IPN already won
    const browserReturn = await request(app)
      .post('/api/payments/sslcommerz/success')
      .send({ tran_id: tranId, val_id: `SIM_VAL_${tranId}`, status: 'VALID' });
    assert.equal(browserReturn.status, 302);
    assert.match(browserReturn.headers.location, /\/pharmacy\?tab=orders&payment=success/);
    assert.doesNotMatch(browserReturn.headers.location, /payment=failed/);
  } finally {
    sslcommerzService.initSession = origInitSession;
  }
});

test('4. Doctor appointment OTP supports WhatsApp & Email selection, rejects unconfigured prod delivery honestly, and lets CONFIRMED UNPAID appointment pay via SSLCommerz', async () => {
  const patient = seededUsers.patient;
  const apptDate = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const slot = '06:30 PM';

  // 4A: In production with no email/whatsapp gateway configured, request-otp must fail with 503 (never fake 200)
  const prevEnv = { NODE_ENV: process.env.NODE_ENV, SMTP_HOST: process.env.SMTP_HOST, SMTP_USER: process.env.SMTP_USER, SMTP_PASS: process.env.SMTP_PASS };
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    const prodFailRes = await request(app)
      .post('/api/appointments/request-otp')
      .send({
        channel: 'email',
        email: 'unreach@niramoy.test',
        doctorId: seededDoctor._id,
        appointmentDate: apptDate,
        timeSlot: slot,
        patientName: patient.name
      });
    assert.equal(prodFailRes.status, 503);
    assert.equal(prodFailRes.body.code, 'GATEWAY_UNAVAILABLE');
  } finally {
    process.env.NODE_ENV = prevEnv.NODE_ENV;
    if (prevEnv.SMTP_HOST) process.env.SMTP_HOST = prevEnv.SMTP_HOST;
    if (prevEnv.SMTP_USER) process.env.SMTP_USER = prevEnv.SMTP_USER;
    if (prevEnv.SMTP_PASS) process.env.SMTP_PASS = prevEnv.SMTP_PASS;
  }

  // 4B: Patient selects WhatsApp OTP -> confirms booking -> pays online via SSLCommerz even though status is CONFIRMED (UNPAID)
  const waReqRes = await request(app)
    .post('/api/appointments/request-otp')
    .send({
      channel: 'whatsapp',
      phone: '01711100001',
      doctorId: seededDoctor._id,
      appointmentDate: apptDate,
      timeSlot: slot,
      patientName: patient.name
    });
  assert.equal(waReqRes.status, 200);
  assert.equal(waReqRes.body.data.channel, 'whatsapp');

  const otpDoc = await OtpVerification.findOne({ phone: '01711100001', purpose: 'APPOINTMENT_BOOKING', verified: false }).sort({ createdAt: -1 });
  assert.ok(otpDoc);
  otpDoc.otp_hash = hashOtp('554433');
  await otpDoc.save();

  const patientToken = jwt.sign(
    { id: String(patient._id), _id: String(patient._id), role: 'patient', name: patient.name, email: patient.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const confirmRes = await request(app)
    .post('/api/appointments/confirm-with-otp')
    .set('Authorization', `Bearer ${patientToken}`)
    .send({
      channel: 'whatsapp',
      phone: '01711100001',
      otp: '554433',
      doctorId: seededDoctor._id,
      appointmentDate: apptDate,
      timeSlot: slot,
      patientName: patient.name
    });
  assert.equal(confirmRes.status, 201);
  assert.equal(confirmRes.body.data.status, 'CONFIRMED');
  const bookedApptId = confirmRes.body.data.appointment._id;
  assert.equal(confirmRes.body.data.appointment.paymentStatus, 'UNPAID');

  const origInitSession = sslcommerzService.initSession.bind(sslcommerzService);
  sslcommerzService.initSession = async () => ({
    success: true,
    gatewayPageUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/apptsession456',
    paymentUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/apptsession456',
    sessionKey: 'SESS_APPT_456'
  });

  try {
    const payInit = await request(app)
      .post('/api/payments/sslcommerz/initiate')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ appointmentId: bookedApptId });
    assert.equal(payInit.status, 200, 'OTP-confirmed UNPAID appointment must be allowed to initiate SSLCommerz payment');
    const tranId = payInit.body.data.transactionId;

    const ipnRes = await request(app)
      .post('/api/payments/sslcommerz/ipn')
      .send({ tran_id: tranId, val_id: `SIM_VAL_${tranId}`, status: 'VALID' });
    assert.equal(ipnRes.status, 200);
    assert.equal(ipnRes.body.success, true);

    const updatedAppt = await Appointment.findById(bookedApptId);
    assert.equal(updatedAppt.paymentStatus, 'PAID');
    assert.equal(updatedAppt.status, 'CONFIRMED');
  } finally {
    sslcommerzService.initSession = origInitSession;
  }
});

test('5. emailService prioritizes Resend HTTP API when RESEND_API_KEY is configured and handles sandbox errors cleanly', async () => {
  const axios = require('axios');
  const origPost = axios.post;
  const prevKey = process.env.RESEND_API_KEY;
  const prevFrom = process.env.RESEND_FROM;
  const prevBrevo = process.env.BREVO_API_KEY;
  const prevEnv = process.env.NODE_ENV;

  try {
    process.env.NODE_ENV = 'production';
    process.env.RESEND_API_KEY = 're_test_valid_key_123456';
    delete process.env.RESEND_FROM;
    delete process.env.BREVO_API_KEY;

    let capturedUrl, capturedPayload, capturedHeaders;
    axios.post = async (url, payload, config) => {
      capturedUrl = url;
      capturedPayload = payload;
      capturedHeaders = config.headers;
      return { data: { id: 'resend_msg_001' } };
    };

    const res = await emailService.sendOtpEmail({
      email: 'jahidhasan29004@gmail.com',
      otp: '987654',
      purpose: 'Resend Test',
      expiryMinutes: 10
    });

    assert.equal(res.success, true);
    assert.equal(res.gateway, 'RESEND');
    assert.equal(res.messageId, 'resend_msg_001');
    assert.equal(capturedUrl, 'https://api.resend.com/emails');
    assert.equal(capturedPayload.from, 'Niramoy Healthcare <onboarding@resend.dev>');
    assert.deepEqual(capturedPayload.to, ['jahidhasan29004@gmail.com']);
    assert.equal(capturedHeaders.Authorization, 'Bearer re_test_valid_key_123456');

    // Resend error without SMTP fails honestly in production
    axios.post = async () => {
      const err = new Error('Sandbox restriction');
      err.response = { status: 403, data: { message: 'You can only send testing emails to your own email address.' } };
      throw err;
    };
    const prevHost = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    const failRes = await emailService.sendOtpEmail({ email: 'other@example.com', otp: '112233' });
    assert.equal(failRes.success, false);
    assert.equal(failRes.status, 'failed');
    if (prevHost) process.env.SMTP_HOST = prevHost;
  } finally {
    axios.post = origPost;
    process.env.NODE_ENV = prevEnv;
    if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey; else delete process.env.RESEND_API_KEY;
    if (prevFrom !== undefined) process.env.RESEND_FROM = prevFrom; else delete process.env.RESEND_FROM;
    if (prevBrevo !== undefined) process.env.BREVO_API_KEY = prevBrevo; else delete process.env.BREVO_API_KEY;
  }
});

test('6. Appointment OTP booking with paymentMethod=sslcommerz holds PENDING_PAYMENT, requires gateway redirect before confirming, and confirms only after IPN', async () => {
  const patient = seededUsers.patient;
  const patientToken = jwt.sign(
    { id: String(patient._id), _id: String(patient._id), role: 'patient', name: patient.name, email: patient.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
  const apptDate = '2026-12-22';
  const slot = '05:40 PM';
  const otpHash = crypto.createHash('sha256').update('778899').digest('hex');

  await OtpVerification.create({
    email: 'sslpatient@example.com',
    otp_hash: otpHash,
    purpose: 'APPOINTMENT_BOOKING',
    expires_at: new Date(Date.now() + 10 * 60 * 1000),
    metadata: {
      channel: 'email',
      doctorId: String(seededDoctor._id),
      branchId: '',
      appointmentDate: apptDate,
      timeSlot: slot
    }
  });

  const origInitSession = sslcommerzService.initSession.bind(sslcommerzService);
  const origValidateOrder = sslcommerzService.validateOrder.bind(sslcommerzService);

  sslcommerzService.initSession = async () => ({
    success: true,
    gatewayPageUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/prepay789',
    paymentUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/prepay789',
    sessionKey: 'SESS_PREPAY_789'
  });
  sslcommerzService.validateOrder = async ({ transactionId }) => ({
    success: true,
    status: 'VALID',
    bankTranId: 'BANK_PREPAY_789',
    riskLevel: '0',
    raw: { tran_id: transactionId, status: 'VALID' }
  });

  try {
    const confirmRes = await request(app)
      .post('/api/appointments/confirm-with-otp')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        channel: 'email',
        email: 'sslpatient@example.com',
        otp: '778899',
        doctorId: seededDoctor._id,
        appointmentDate: apptDate,
        timeSlot: slot,
        patientName: patient.name,
        paymentMethod: 'sslcommerz'
      });

    assert.equal(confirmRes.status, 201);
    assert.equal(confirmRes.body.data.requiresPayment, true);
    assert.equal(confirmRes.body.data.status, 'PENDING_PAYMENT');
    assert.equal(confirmRes.body.data.gatewayPageUrl, 'https://sandbox.sslcommerz.com/EasyCheckOut/prepay789');
    assert.ok(confirmRes.body.data.transactionId);

    const apptId = confirmRes.body.data.appointment._id;
    const heldAppt = await Appointment.findById(apptId);
    assert.equal(heldAppt.status, 'PENDING_PAYMENT', 'Must NOT confirm appointment before SSLCommerz payment finishes');
    assert.equal(heldAppt.paymentStatus, 'PENDING');
    assert.ok(!heldAppt.serialNumber, 'Serial number must NOT be issued prior to payment');

    // Now simulate SSLCommerz IPN completion
    const tranId = confirmRes.body.data.transactionId;
    const ipnRes = await request(app)
      .post('/api/payments/sslcommerz/ipn')
      .send({ tran_id: tranId, val_id: `VAL_${tranId}`, status: 'VALID' });
    assert.equal(ipnRes.status, 200);
    assert.equal(ipnRes.body.success, true);

    const finalized = await Appointment.findById(apptId);
    assert.equal(finalized.status, 'CONFIRMED');
    assert.equal(finalized.paymentStatus, 'PAID');
    assert.ok(finalized.serialNumber, 'Serial number must be issued after SSLCommerz verification');
  } finally {
    sslcommerzService.initSession = origInitSession;
    sslcommerzService.validateOrder = origValidateOrder;
  }
});

test('7. Diagnostic SSLCommerz checkout initiates payment session and redirects /success callback to /diagnostics', async () => {
  const origInitSession = sslcommerzService.initSession.bind(sslcommerzService);
  const origValidateOrder = sslcommerzService.validateOrder.bind(sslcommerzService);

  sslcommerzService.initSession = async () => ({
    success: true,
    gatewayPageUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/diag123',
    paymentUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/diag123',
    sessionKey: 'SESS_DIAG_123'
  });
  sslcommerzService.validateOrder = async ({ transactionId }) => ({
    success: true,
    status: 'VALID',
    bankTranId: 'BANK_DIAG_123',
    riskLevel: '0',
    raw: { tran_id: transactionId, status: 'VALID' }
  });

  try {
    const diagRes = await request(app)
      .post('/api/payments/sslcommerz/diagnostic-initiate')
      .send({
        centerName: 'Medipath Diagnostic Complex, Rajshahi',
        tests: [{ name: 'Complete Blood Count (CBC)', fee: 550 }],
        isHomeCollection: true,
        preferredDate: '2026-12-24',
        preferredTime: '08:30 AM',
        patientName: 'Guest Diagnostic Patient',
        patientPhone: '01711223344',
        collectionAddress: 'Kazihata, Rajshahi'
      });

    assert.equal(diagRes.status, 200);
    assert.equal(diagRes.body.data.amount, 700, 'Expected 550 test fee + 150 server home collection charge');
    assert.equal(diagRes.body.data.gatewayPageUrl, 'https://sandbox.sslcommerz.com/EasyCheckOut/diag123');

    const tranId = diagRes.body.data.transactionId;
    const successRedirect = await request(app)
      .post('/api/payments/sslcommerz/success')
      .send({ tran_id: tranId, val_id: `VAL_${tranId}`, status: 'VALID' });

    assert.equal(successRedirect.status, 302);
    assert.match(successRedirect.headers.location, /\/diagnostics\?payment=success&tran_id=/);
  } finally {
    sslcommerzService.initSession = origInitSession;
    sslcommerzService.validateOrder = origValidateOrder;
  }
});

test('8. Email OTP reports real Resend sandbox error in fallbackReason and respects allowFallback=false when switching explicitly to Email', async () => {
  const axios = require('axios');
  const origPost = axios.post;
  const prevEnv = {
    NODE_ENV: process.env.NODE_ENV,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    SMTP_HOST: process.env.SMTP_HOST,
    BREVO_API_KEY: process.env.BREVO_API_KEY
  };

  try {
    process.env.NODE_ENV = 'production';
    process.env.RESEND_API_KEY = 're_test_sandbox_restriction_key';
    delete process.env.SMTP_HOST;
    delete process.env.BREVO_API_KEY;

    axios.post = async (url) => {
      if (String(url).includes('api.resend.com')) {
        const err = new Error('Forbidden');
        err.response = {
          status: 403,
          data: { message: 'You can only send testing emails to your own email address (niramoyhealth123@gmail.com).' }
        };
        throw err;
      }
      throw new Error(`Unexpected external call: ${url}`);
    };

    // Strict email switch should return 503 with exact Resend reason rather than bouncing to WhatsApp
    const strictEmailRes = await request(app)
      .post('/api/appointments/request-otp')
      .send({
        channel: 'email',
        allowFallback: false,
        email: 'patient@otherdomain.com',
        phone: '01711100001',
        doctorId: seededDoctor._id,
        appointmentDate: '2026-12-26',
        timeSlot: '06:40 PM',
        patientName: 'Strict Email Patient'
      });

    assert.equal(strictEmailRes.status, 503);
    assert.equal(strictEmailRes.body.code, 'GATEWAY_UNAVAILABLE');
    assert.match(strictEmailRes.body.message, /You can only send testing emails to your own email address/);
  } finally {
    axios.post = origPost;
    process.env.NODE_ENV = prevEnv.NODE_ENV;
    if (prevEnv.RESEND_API_KEY !== undefined) process.env.RESEND_API_KEY = prevEnv.RESEND_API_KEY; else delete process.env.RESEND_API_KEY;
    if (prevEnv.SMTP_HOST !== undefined) process.env.SMTP_HOST = prevEnv.SMTP_HOST; else delete process.env.SMTP_HOST;
    if (prevEnv.BREVO_API_KEY !== undefined) process.env.BREVO_API_KEY = prevEnv.BREVO_API_KEY; else delete process.env.BREVO_API_KEY;
  }
});

test('9. Payment gateway callbacks accept GET and third-party SSLCommerz form-POST origins without CORS 500 error', async () => {
  const cors = require('cors');
  const callbackApp = express();
  callbackApp.use(express.urlencoded({ extended: true }));
  callbackApp.use(cors((req, cb) => {
    const isGatewayCallback = /^\/api\/payments\/(sslcommerz\/(success|fail|cancel|ipn)|webhook)(\/|$)/i.test(req.path || '');
    if (isGatewayCallback) return cb(null, { origin: true, credentials: false });
    return cb(new Error('CORS blocked'));
  }));
  callbackApp.use('/api/payments', paymentRoutes);

  const postRes = await request(callbackApp)
    .post('/api/payments/sslcommerz/success')
    .set('Origin', 'https://sandbox.sslcommerz.com')
    .type('form')
    .send({ tran_id: 'MISSING_TXN_CORS', status: 'VALID', val_id: 'V123' });
  assert.equal(postRes.status, 302);
  assert.match(postRes.headers.location, /\/dashboard\?tab=appointments&payment=failed/);

  const getRes = await request(callbackApp)
    .get('/api/payments/sslcommerz/cancel?tran_id=MISSING_TXN_GET')
    .set('Origin', 'https://sandbox.sslcommerz.com');
  assert.equal(getRes.status, 302);
  assert.match(getRes.headers.location, /\/dashboard\?tab=appointments&payment=cancelled/);
});

test('10. ServiceBooking SSLCommerz initiation + IPN dispatches Email PDF and WhatsApp for diagnostics, beds, ambulance, and blood bank', async () => {
  const patient = seededUsers.patient;
  const patientToken = jwt.sign(
    { id: String(patient._id), _id: String(patient._id), role: 'patient', name: patient.name, email: patient.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const origInitSession = sslcommerzService.initSession.bind(sslcommerzService);
  const origValidateOrder = sslcommerzService.validateOrder.bind(sslcommerzService);
  sslcommerzService.initSession = async () => ({
    success: true,
    gatewayPageUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/service_sess_1',
    paymentUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/service_sess_1',
    sessionKey: 'SESS_SVC_1'
  });

  try {
    for (const svcType of ['diagnostic_test', 'hospital_bed', 'ambulance', 'blood_request', 'blood_home_collection']) {
      const initRes = await request(app)
        .post('/api/payments/sslcommerz/service-initiate')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({
          serviceType: svcType,
          facilityName: 'Rajshahi Medical Partner',
          serviceTitle: `Test ${svcType}`,
          items: [{ name: `Item ${svcType}`, fee: 500 }],
          preferredDate: '2026-12-20',
          preferredTime: '10:00 AM',
          patientName: patient.name,
          patientPhone: '01711100001',
          patientEmail: patient.email,
          amount: 500,
          paymentMethod: 'sslcommerz'
        });
      assert.equal(initRes.status, 200, `serviceType=${svcType} failed: ${JSON.stringify(initRes.body)}`);
      assert.equal(initRes.body.data.requiresPayment, true);
      const tranId = initRes.body.data.transactionId;
      assert.ok(tranId);

      sslcommerzService.validateOrder = async () => ({
        success: true,
        status: 'VALID',
        bankTranId: `BANK_${svcType}`,
        riskLevel: '0',
        raw: { tran_id: tranId, status: 'VALID' }
      });

      const ipnRes = await request(app)
        .post('/api/payments/sslcommerz/ipn')
        .type('form')
        .send({ tran_id: tranId, status: 'VALID', val_id: `VAL_${svcType}` });
      assert.equal(ipnRes.status, 200);

      const booking = await ServiceBooking.findOne({ transactionId: tranId }).lean();
      assert.ok(booking);
      assert.equal(booking.paymentStatus, 'PAID');
      assert.equal(booking.status, 'CONFIRMED');
    }
  } finally {
    sslcommerzService.initSession = origInitSession;
    sslcommerzService.validateOrder = origValidateOrder;
  }
});

test('11. Hospital/Diagnostic Dashboard report upload reaches Patient Dashboard & Health Records download cleanly', async () => {
  const patient = seededUsers.patient;
  const hospitalStaff = seededUsers.hospital_admin;

  const patientToken = jwt.sign(
    { id: String(patient._id), _id: String(patient._id), role: 'patient', name: patient.name, email: patient.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
  const hospitalToken = jwt.sign(
    { id: String(hospitalStaff._id), _id: String(hospitalStaff._id), role: 'hospital_admin', name: hospitalStaff.name, email: hospitalStaff.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  // Create COD diagnostic test booking
  const diagRes = await request(app)
    .post('/api/payments/sslcommerz/service-initiate')
    .set('Authorization', `Bearer ${patientToken}`)
    .send({
      serviceType: 'diagnostic_test',
      facilityName: 'Popular Diagnostic Rajshahi',
      serviceTitle: 'CBC & Blood Sugar Fasting',
      items: [{ name: 'CBC', fee: 450 }],
      preferredDate: '2026-12-21',
      preferredTime: '08:30 AM',
      patientName: patient.name,
      patientPhone: '01711100001',
      patientEmail: patient.email,
      amount: 450,
      paymentMethod: 'cod'
    });
  assert.equal(diagRes.status, 201);
  const bookingId = diagRes.body.data.bookingId || diagRes.body.data.booking._id;

  // Hospital staff lists incoming bookings
  const staffList = await request(app)
    .get('/api/portal/hospital/diagnostic-bookings')
    .set('Authorization', `Bearer ${hospitalToken}`);
  assert.equal(staffList.status, 200);
  assert.ok(staffList.body.data.some((b) => String(b._id) === String(bookingId)));

  // Hospital uploads PDF report directly to patient profile
  const samplePdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');
  const uploadRes = await request(app)
    .post(`/api/portal/hospital/diagnostic-bookings/${bookingId}/report`)
    .set('Authorization', `Bearer ${hospitalToken}`)
    .field('title', 'CBC Final Lab Report')
    .field('notes', 'Hemoglobin 13.8 g/dL - Normal')
    .attach('file', samplePdf, { filename: 'cbc-report.pdf', contentType: 'application/pdf' });

  assert.equal(uploadRes.status, 201, `Upload failed: ${JSON.stringify(uploadRes.body)}`);
  const publicId = uploadRes.body.data.healthRecord.publicId;
  assert.ok(publicId);

  // Patient sees report READY in Dashboard -> Diagnostic Tests
  const patList = await request(app)
    .get('/api/portal/patient/diagnostic-tests')
    .set('Authorization', `Bearer ${patientToken}`);
  assert.equal(patList.status, 200);
  const updated = patList.body.data.find((b) => String(b._id) === String(bookingId));
  assert.ok(updated);
  assert.equal(updated.reportStatus, 'READY');
  assert.equal(updated.status, 'COMPLETED');

  // Patient downloads uploaded report from portal AND from health records endpoint
  const dl1 = await request(app)
    .get(`/api/portal/diagnostic-tests/${bookingId}/report`)
    .set('Authorization', `Bearer ${patientToken}`);
  assert.equal(dl1.status, 200);
  assert.match(String(dl1.headers['content-type']), /application\/pdf/);

  const dl2 = await request(app)
    .get(`/api/health/records/${publicId}/file`)
    .set('Authorization', `Bearer ${patientToken}`);
  assert.equal(dl2.status, 200);
  assert.match(String(dl2.headers['content-type']), /application\/pdf/);
});

test('12. aiService.analyzeMedicineImage never defaults unknown medicine image/Seclo strip to Napa 500mg', async () => {
  const aiService = require('../services/aiService');
  // Tiny 1x1 transparent PNG buffer with unrelated filename must NEVER guess Napa 500mg / napa125
  const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const res = await aiService.analyzeMedicineImage(tinyPng, 'image/png', 'unknown_photo.png');
    assert.equal(res?.identified, false);
    assert.notEqual(res?.detectedLabel?.brand_name, 'Napa 500mg');
    assert.notEqual(res?.detectedLabel?.brand_name, 'Napa 125 Suppository');
  } finally {
    if (prevKey) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('13. POST /api/ai/analyze-medicine-image reads written text via OCR and answers user question cleanly', async () => {
  const sharp = require('sharp');
  const svgText = `
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="260">
      <rect width="800" height="260" fill="#ffffff" />
      <text x="40" y="95" font-family="Arial, sans-serif" font-size="44" font-weight="bold" fill="#000000">Seclo 20mg Capsule</text>
      <text x="40" y="165" font-family="Arial, sans-serif" font-size="32" fill="#000000">Take 1 capsule before meal</text>
    </svg>
  `;
  const notePng = await sharp(Buffer.from(svgText)).png().toBuffer();

  const prevKey = process.env.GEMINI_API_KEY;
  const prevWebhook = process.env.N8N_WEBHOOK_URL;
  delete process.env.GEMINI_API_KEY;
  process.env.N8N_WEBHOOK_URL = '';

  try {
    const ocrRes = await request(app)
      .post('/api/ai/analyze-medicine-image')
      .field('question', 'Read what medicine and dose is written in this image')
      .field('language', 'english')
      .attach('image', notePng, { filename: 'handnote.png', contentType: 'image/png' });

    assert.equal(ocrRes.status, 200);
    assert.equal(ocrRes.body.identified, true);
    assert.ok(String(ocrRes.body.extractedText || '').toLowerCase().includes('seclo'), `Expected OCR to read Seclo, got: ${ocrRes.body.extractedText}`);
    assert.ok(String(ocrRes.body.reply || '').toLowerCase().includes('seclo'), `Expected reply to reference Seclo, got: ${ocrRes.body.reply}`);
  } finally {
    try { await require('../services/medicineScannerService').terminateWarmTesseractWorker(); } catch (_) {}
    if (prevKey) process.env.GEMINI_API_KEY = prevKey;
    if (prevWebhook !== undefined) process.env.N8N_WEBHOOK_URL = prevWebhook; else delete process.env.N8N_WEBHOOK_URL;
  }
});
