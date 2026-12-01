const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_advance_pharmacy_orders';

const User = require('../models/User');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const PharmacyInventory = require('../models/PharmacyInventory');
const PharmacyOrder = require('../models/PharmacyOrder');
const portalRoutes = require('../routes/portal');
const pharmacyOrderRoutes = require('../routes/pharmacyOrders');
const aiRoutes = require('../routes/ai');

function makeJwt(user) {
  return jwt.sign(
    { id: String(user._id), _id: String(user._id), role: user.role, name: user.name, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

let repl;
let app;

let ownerA;
let ownerB;
let patientUser;
let pharmA;
let pharmB;
let pharmC;
let medInStock;
let medOutStock;
let orderTest;
let tokenOwnerA;
let tokenPatient;

test.before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(repl.getUri());

  app = express();
  app.use(express.json());
  app.use('/api/portal', portalRoutes);
  app.use('/api/pharmacy-orders', pharmacyOrderRoutes);
  app.use('/api/ai', aiRoutes);
  app.use((err, req, res, next) => {
    res.status(err.statusCode || err.status || 500).json({ success: false, message: err.message });
  });

  ownerA = await User.create({
    name: 'Pharmacy Owner A',
    email: 'owner.a.adv@niramoy.test',
    phone: '+8801711001101',
    password_hash: 'hash_owner_a',
    role: 'pharmacy_owner',
    is_verified: true
  });
  ownerB = await User.create({
    name: 'Pharmacy Owner B',
    email: 'owner.b.adv@niramoy.test',
    phone: '+8801711001102',
    password_hash: 'hash_owner_b',
    role: 'pharmacy_owner',
    is_verified: true
  });
  patientUser = await User.create({
    name: 'Test Patient Advance',
    email: 'patient.adv@niramoy.test',
    phone: '+8801711001109',
    password_hash: 'hash_patient_adv',
    role: 'patient',
    is_verified: true
  });

  pharmA = await Pharmacy.create({
    name: 'Medicare Laxmipur Test',
    area: 'Laxmipur',
    address: 'Laxmipur More, Rajshahi',
    phone: '01711-001101',
    owner_id: ownerA._id,
    is_active: true,
    delivery_available: true
  });
  pharmB = await Pharmacy.create({
    name: 'Lazz Shaheb Bazar Test',
    area: 'Shaheb Bazar',
    address: 'Shaheb Bazar, Rajshahi',
    phone: '01711-001102',
    owner_id: ownerB._id,
    is_active: true,
    delivery_available: true
  });
  pharmC = await Pharmacy.create({
    name: 'Padma Kazihata Test',
    area: 'Kazihata',
    address: 'Kazihata, Rajshahi',
    phone: '01711-001103',
    is_active: true,
    delivery_available: true
  });

  medInStock = await Medicine.create({
    brand_name: 'Napa Rapid 500',
    generic_name: 'Paracetamol',
    category: 'Analgesic & Antipyretic',
    manufacturer: 'Beximco Pharmaceuticals',
    dosage_form: 'Tablet',
    strength: '500mg',
    unit_price: 1.2,
    is_active: true
  });
  medOutStock = await Medicine.create({
    brand_name: 'Seclo 20 Capsule',
    generic_name: 'Omeprazole',
    category: 'Gastrointestinal',
    manufacturer: 'Square Pharmaceuticals',
    dosage_form: 'Capsule',
    strength: '20mg',
    unit_price: 6.0,
    is_active: true
  });

  const futureExp = new Date(Date.now() + 200 * 86400000);
  await PharmacyInventory.create({
    pharmacy_id: pharmA._id,
    medicine_id: medInStock._id,
    stock_quantity: 100,
    unit_price: 1.2,
    batch_number: 'BCH-A1',
    expiry_date: futureExp,
    is_active: true
  });
  await PharmacyInventory.create({
    pharmacy_id: pharmA._id,
    medicine_id: medOutStock._id,
    stock_quantity: 0,
    unit_price: 6.0,
    batch_number: 'BCH-A2',
    expiry_date: futureExp,
    is_active: true
  });

  await PharmacyInventory.create({
    pharmacy_id: pharmB._id,
    medicine_id: medInStock._id,
    stock_quantity: 80,
    unit_price: 1.2,
    batch_number: 'BCH-B1',
    expiry_date: futureExp,
    is_active: true
  });
  await PharmacyInventory.create({
    pharmacy_id: pharmB._id,
    medicine_id: medOutStock._id,
    stock_quantity: 50,
    unit_price: 6.0,
    batch_number: 'BCH-B2',
    expiry_date: futureExp,
    is_active: true
  });

  await PharmacyInventory.create({
    pharmacy_id: pharmC._id,
    medicine_id: medInStock._id,
    stock_quantity: 20,
    unit_price: 1.2,
    batch_number: 'BCH-C1',
    expiry_date: futureExp,
    is_active: true
  });

  orderTest = await PharmacyOrder.create({
    order_number: 'ORD-ADV-1001',
    patient_id: patientUser._id,
    pharmacy_id: pharmA._id,
    pharmacy_name: pharmA.name,
    items: [
      { medicine_id: medInStock._id, brand_name: 'Napa Rapid 500', strength: '500mg', quantity: 2, unit_price: 1.2, total_price: 2.4 },
      { medicine_id: medOutStock._id, brand_name: 'Seclo 20 Capsule', strength: '20mg', quantity: 5, unit_price: 6.0, total_price: 30.0 }
    ],
    subtotal: 32.4,
    delivery_fee: 40,
    total_amount: 72.4,
    delivery_address: {
      recipient_name: 'Test Patient Advance',
      phone: '01711001109',
      street: 'Road 4, Padma Residential',
      area: 'Padma',
      city: 'Rajshahi'
    },
    status: 'pending'
  });

  tokenOwnerA = makeJwt(ownerA);
  tokenPatient = makeJwt(patientUser);
});

test.after(async () => {
  try {
    await require('../services/medicineScannerService').terminateWarmTesseractWorker();
  } catch (_) {}
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

test('1. Pharmacy orders endpoint returns live per-item inventory check showing out-of-stock medicine', async () => {
  const res = await request(app)
    .get('/api/portal/pharmacy/orders')
    .set('Authorization', `Bearer ${tokenOwnerA}`);

  assert.equal(res.status, 200);
  const rows = res.body?.data?.rows || [];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].inventory_check.all_in_stock, false);
  assert.equal(rows[0].inventory_check.out_of_stock_items, 1);
  const secloLine = rows[0].items.find((i) => i.brand_name.includes('Seclo'));
  assert.equal(secloLine.inventory_status.in_stock, false);
  assert.equal(secloLine.inventory_status.available_quantity, 0);
});

test('2. Transfer candidates rank partner pharmacies with all medicines in stock first, and transfer updates pharmacy, stock & patient tracking', async () => {
  const candRes = await request(app)
    .get(`/api/pharmacy-orders/${orderTest._id}/transfer-candidates`)
    .set('Authorization', `Bearer ${tokenOwnerA}`);

  assert.equal(candRes.status, 200);
  const candidates = candRes.body.data;
  assert.equal(candidates[0].name, 'Lazz Shaheb Bazar Test');
  assert.equal(candidates[0].all_in_stock, true);

  const trRes = await request(app)
    .post(`/api/pharmacy-orders/${orderTest._id}/transfer`)
    .set('Authorization', `Bearer ${tokenOwnerA}`)
    .send({
      target_pharmacy_id: pharmB._id,
      reason: 'Seclo 20 out of stock in Laxmipur'
    });

  assert.equal(trRes.status, 200);
  assert.equal(trRes.body.data.pharmacy_name, 'Lazz Shaheb Bazar Test');
  assert.equal(trRes.body.data.original_pharmacy_name, 'Medicare Laxmipur Test');
  assert.equal(trRes.body.data.transfer_count, 1);
  assert.match(trRes.body.data.tracking.location, /Lazz Shaheb Bazar Test/);

  const patRes = await request(app)
    .get('/api/portal/patient/orders')
    .set('Authorization', `Bearer ${tokenPatient}`);
  assert.equal(patRes.status, 200);
  const patOrd = patRes.body.data.rows[0];
  assert.equal(patOrd.pharmacy_name, 'Lazz Shaheb Bazar Test');
  assert.equal(patOrd.original_pharmacy_name, 'Medicare Laxmipur Test');
  assert.equal(patOrd.transfer_history.length, 1);
});

test('3. Pharmacy owner updates live rider location & stage tracking and patient sees updated location', async () => {
  const tokenOwnerB = makeJwt(ownerB);
  const trackRes = await request(app)
    .patch(`/api/pharmacy-orders/${orderTest._id}/tracking`)
    .set('Authorization', `Bearer ${tokenOwnerB}`)
    .send({
      status: 'out_for_delivery',
      location: 'Rider passing Alokar More, Rajshahi',
      rider_name: 'Hasan Ali',
      rider_phone: '01755667788',
      estimated_delivery: 'Arriving in 25 mins'
    });

  assert.equal(trackRes.status, 200);
  assert.equal(trackRes.body.data.status, 'out_for_delivery');
  assert.equal(trackRes.body.data.tracking.rider_name, 'Hasan Ali');
  assert.equal(trackRes.body.data.tracking.location, 'Rider passing Alokar More, Rajshahi');

  const myRes = await request(app)
    .get('/api/pharmacy-orders/my-orders')
    .set('Authorization', `Bearer ${tokenPatient}`);
  assert.equal(myRes.status, 200);
  const ord = myRes.body.data.orders ? myRes.body.data.orders[0] : myRes.body.data[0];
  assert.equal(ord.tracking.location, 'Rider passing Alokar More, Rajshahi');
  assert.equal(ord.tracking.rider_phone, '01755667788');
});

test('4. Niramoy AI responds strictly in Bangla for unrelated query ("alur kg koto?") while answering health context ("diabetes hole alu khawa jabe?")', async () => {
  const chatRes = await request(app)
    .post('/api/ai/chat')
    .send({ message: 'alur kg koto?', language: 'en' });

  assert.equal(chatRes.status, 200);
  assert.match(chatRes.body.reply, /Healthcare AI Assistant/);
  assert.match(chatRes.body.reply, /সঠিক উত্তর দিতে পারছি না/);
  assert.equal(chatRes.body.outOfScope, true);

  const prevWebhook = process.env.N8N_WEBHOOK_URL;
  const prevGem = process.env.GEMINI_API_KEY;
  process.env.N8N_WEBHOOK_URL = '';
  delete process.env.GEMINI_API_KEY;
  try {
    const healthFoodRes = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'diabetes hole alu khawa jabe?', language: 'en' });
    assert.equal(healthFoodRes.status, 200);
    assert.ok(!healthFoodRes.body.outOfScope, 'Health nutrition question must NOT be marked outOfScope');
    assert.match(healthFoodRes.body.reply, /ডায়াবেটিস|Diabetes/i);
  } finally {
    if (prevGem) process.env.GEMINI_API_KEY = prevGem;
    if (prevWebhook !== undefined) process.env.N8N_WEBHOOK_URL = prevWebhook; else delete process.env.N8N_WEBHOOK_URL;
  }
});

test('5. Image upload extracts OCR text first, forwards OCR text to N8N webhook, and returns N8N reply to frontend', async () => {
  const sharp = require('sharp');
  const axios = require('axios');
  const origPost = axios.post;
  const prevKey = process.env.GEMINI_API_KEY;
  const prevWebhook = process.env.N8N_WEBHOOK_URL;
  delete process.env.GEMINI_API_KEY;
  process.env.N8N_WEBHOOK_URL = 'https://mock-n8n.test/webhook/niramoy-ai-chat';

  const capturedPayloads = [];
  axios.post = async (url, payload) => {
    if (String(url).includes('mock-n8n.test')) {
      capturedPayloads.push(payload);
      return {
        status: 200,
        data: {
          success: true,
          reply: 'সেক্লো ২০ (ওমেপ্রাজল ২০ মি.গ্রা.) প্রতিটি ক্যাপসুল আনুমানিক ৬ টাকা। খাবারের ৩০ মিনিট আগে সেবন করা হয়; নিশ্চিত হতে ডাক্তার বা ফার্মাসিস্টের পরামর্শ নিন।'
        }
      };
    }
    return origPost(url, payload);
  };

  try {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="240">
        <rect width="800" height="240" fill="#ffffff" />
        <text x="40" y="95" font-family="Arial, sans-serif" font-size="44" font-weight="bold" fill="#000000">Seclo 20 Capsule</text>
        <text x="40" y="160" font-family="Arial, sans-serif" font-size="30" fill="#000000">Omeprazole 20mg Square</text>
      </svg>`;
    const buf = await sharp(Buffer.from(svg)).png().toBuffer();

    const imgRes = await request(app)
      .post('/api/ai/analyze-medicine-image')
      .field('question', 'ei medicine er dam koto?')
      .attach('image', buf, { filename: 'seclo.png', contentType: 'image/png' });

    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.body.identified, true);
    assert.equal(imgRes.body.provider, 'n8n_ocr');
    assert.ok(capturedPayloads.length === 1, 'Expected OCR text to be forwarded directly to N8N');
    assert.match(String(capturedPayloads[0].message || ''), /Image text read by OCR/i);
    assert.match(String(capturedPayloads[0].message || ''), /seclo/i);
    assert.match(String(imgRes.body.reply || ''), /সেক্লো ২০/);
  } finally {
    axios.post = origPost;
    if (prevKey) process.env.GEMINI_API_KEY = prevKey;
    if (prevWebhook !== undefined) process.env.N8N_WEBHOOK_URL = prevWebhook; else delete process.env.N8N_WEBHOOK_URL;
  }
});

test('6. Banglish medicine price question "napa table er dam koto" returns real medicine price & pharmacy stock (never doctor fallback)', async () => {
  const prevWebhook = process.env.N8N_WEBHOOK_URL;
  const prevGem = process.env.GEMINI_API_KEY;
  process.env.N8N_WEBHOOK_URL = '';
  delete process.env.GEMINI_API_KEY;
  try {
    const res = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'napa table er dam koto', language: 'en' });

    assert.equal(res.status, 200);
    assert.match(res.body.reply, /Napa Rapid 500/i);
    assert.match(res.body.reply, /৳1\.20/);
    assert.ok(res.body.entities.some((e) => e.type === 'medicine' && /Napa Rapid/i.test(e.title)));
  } finally {
    if (prevGem) process.env.GEMINI_API_KEY = prevGem;
    if (prevWebhook !== undefined) process.env.N8N_WEBHOOK_URL = prevWebhook; else delete process.env.N8N_WEBHOOK_URL;
  }
});
