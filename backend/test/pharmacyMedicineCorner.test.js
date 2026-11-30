// Automated test suite for Niramoy Medicine Corner (Batch Inventory, Excel Bulk Import, AI Scanner, Asia/Dhaka Expiry & Notifications)
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const XLSX = require("xlsx");
const sharp = require("sharp");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
process.env.DISABLE_EXPIRY_SCHEDULER = "true";

const User = require("../models/User");
const Pharmacy = require("../models/Pharmacy");
const PharmacyInventory = require("../models/PharmacyInventory");
const ExpiryNotification = require("../models/ExpiryNotification");
const InventoryAudit = require("../models/InventoryAudit");
const pharmacyRoutes = require("../routes/pharmacies");
const medicineRoutes = require("../routes/medicines");
const errorHandler = require("../middleware/errorHandler");
const { classifyExpiryStatus, toDhakaCalendarDate } = require("../utils/expiryUtils");
const { parseOcrTextConservatively } = require("../services/medicineScannerService");
const { runExpiryMonitorSweep } = require("../services/expiryMonitorService");
const { triggerLockedExpirySweep } = require("../jobs/expiryMonitorScheduler");

let mongoServer;
let app;
let ownerA;
let ownerB;
let pharmacyA;
let pharmacyB;

function authHeader(user) {
  const token = jwt.sign(
    { id: String(user._id), role: user.role, sessionVersion: 0 },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );
  return { Authorization: `Bearer ${token}` };
}

function dhakaOffsetDateString(daysFromNow) {
  const today = toDhakaCalendarDate(new Date());
  const d = new Date(today.getTime() + daysFromNow * 86400000);
  return d.toISOString().slice(0, 10);
}

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await PharmacyInventory.ensureBatchIndex();

  app = express();
  app.use(express.json({ limit: "5mb" }));
  app.use("/api/pharmacy", pharmacyRoutes);
  app.use("/api/medicines", medicineRoutes);
  app.use(errorHandler);

  const hash = "synthetic_test_hash";
  ownerA = await User.create({
    name: "Owner Alpha",
    email: "alpha-pharmacy@test.niramoy",
    password_hash: hash,
    role: "pharmacy_owner",
    phone: "01711111111"
  });
  ownerB = await User.create({
    name: "Owner Beta",
    email: "beta-pharmacy@test.niramoy",
    password_hash: hash,
    role: "pharmacy_owner",
    phone: "01722222222"
  });

  pharmacyA = await Pharmacy.create({
    name: "Alpha Pharmacy Rajshahi",
    address: "Laxmipur, Rajshahi",
    area: "Laxmipur",
    owner_id: ownerA._id,
    email: "alpha-pharmacy@test.niramoy",
    phone: "01711111111"
  });
  pharmacyB = await Pharmacy.create({
    name: "Beta Pharmacy Rajshahi",
    address: "Shaheb Bazar, Rajshahi",
    area: "Shaheb Bazar",
    owner_id: ownerB._id,
    email: "beta-pharmacy@test.niramoy",
    phone: "01722222222"
  });
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

test("1. Manual add validation & multi-batch separation + duplicate batch merge", async () => {
  // Reject expiry earlier than manufacturing date
  const badDates = await request(app)
    .post("/api/pharmacy/inventory")
    .set(authHeader(ownerA))
    .send({
      medicineName: "Napa 500mg",
      genericName: "Paracetamol",
      manufacturer: "Beximco Pharmaceuticals",
      batchNumber: "NP-BAD",
      quantity: 50,
      manufacturingDate: "2027-05-01",
      expiryDate: "2026-05-01",
      sellingPrice: 1.5
    });
  assert.equal(badDates.status, 422);

  // Add batch NP101
  const create1 = await request(app)
    .post("/api/pharmacy/inventory")
    .set(authHeader(ownerA))
    .send({
      medicineName: "Napa 500mg",
      genericName: "Paracetamol",
      manufacturer: "Beximco Pharmaceuticals",
      category: "Analgesic & Antipyretic",
      dosageForm: "Tablet",
      strength: "500mg",
      batchNumber: "NP101",
      quantity: 100,
      purchaseDate: "2026-01-05",
      manufacturingDate: "2026-01-01",
      expiryDate: dhakaOffsetDateString(180),
      purchasePrice: 0.9,
      sellingPrice: 1.2,
      supplierName: "Beximco Depot",
      supplierContact: "01700000001"
    });
  assert.equal(create1.status, 201, create1.text);
  const batch1 = create1.body.data.batch;
  assert.equal(batch1.batchNumber, "NP101");
  assert.equal(batch1.quantity, 100);

  // Add second batch NP102 for the SAME medicine (must stay independent!)
  const create2 = await request(app)
    .post("/api/pharmacy/inventory")
    .set(authHeader(ownerA))
    .send({
      medicineName: "Napa 500mg",
      genericName: "Paracetamol",
      manufacturer: "Beximco Pharmaceuticals",
      category: "Analgesic & Antipyretic",
      dosageForm: "Tablet",
      strength: "500mg",
      batchNumber: "NP102",
      quantity: 60,
      manufacturingDate: "2026-02-01",
      expiryDate: dhakaOffsetDateString(90),
      purchasePrice: 0.95,
      sellingPrice: 1.25
    });
  assert.equal(create2.status, 201, create2.text);
  assert.notEqual(create2.body.data.batch._id, batch1._id);

  // Duplicate batch NP101 defaults to 409 DUPLICATE_BATCH with prompt details
  const dupPrompt = await request(app)
    .post("/api/pharmacy/inventory")
    .set(authHeader(ownerA))
    .send({
      medicineName: "Napa 500mg",
      batchNumber: "NP101",
      quantity: 40,
      expiryDate: dhakaOffsetDateString(180),
      sellingPrice: 1.2
    });
  assert.equal(dupPrompt.status, 409);
  assert.equal(dupPrompt.body.code, "DUPLICATE_BATCH");

  // Confirm duplicate merge -> 100 + 40 = 140
  const dupMerge = await request(app)
    .post("/api/pharmacy/inventory")
    .set(authHeader(ownerA))
    .send({
      medicineName: "Napa 500mg",
      batchNumber: "NP101",
      quantity: 40,
      expiryDate: dhakaOffsetDateString(180),
      sellingPrice: 1.2,
      duplicateResolution: "merge_quantity"
    });
  assert.equal(dupMerge.status, 200);
  assert.equal(dupMerge.body.data.merged, true);
  assert.equal(dupMerge.body.data.batch.quantity, 140);
});

test("2. Excel template download, valid import, invalid row rejection & inline correction", async () => {
  // Template download
  const tplRes = await request(app)
    .get("/api/pharmacy/inventory/import/template")
    .set(authHeader(ownerA))
    .buffer(true)
    .parse((res, cb) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => cb(null, Buffer.concat(chunks)));
    });
  assert.equal(tplRes.status, 200);
  assert.ok(Buffer.isBuffer(tplRes.body) && tplRes.body.length > 500);

  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.json_to_sheet([
    {
      "Medicine Name": "Seclo 20mg",
      Batch: "SC201",
      Quantity: 150,
      "MFG Date": "2026-03-01",
      "EXP Date": dhakaOffsetDateString(240),
      Manufacturer: "Square",
      "Selling Price": 6.0
    },
    {
      "Medicine Name": "Histacin",
      Batch: "HT301",
      Quantity: -5,
      "MFG Date": "2026-02-01",
      "EXP Date": "bad-date",
      Manufacturer: "Jayson",
      "Selling Price": 0.6
    }
  ]);
  XLSX.utils.book_append_sheet(wb, sheet, "Stock");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  // Preview reports 1 valid + 1 invalid cleanly
  const preview = await request(app)
    .post("/api/pharmacy/inventory/import/preview")
    .set(authHeader(ownerA))
    .attach("file", buffer, "bulk.xlsx");
  assert.equal(preview.status, 200, preview.text);
  assert.equal(preview.body.data.validCount, 1);
  assert.equal(preview.body.data.invalidCount, 1);

  // Confirming without fixing invalid row is blocked (422) — never imported silently
  const blocked = await request(app)
    .post("/api/pharmacy/inventory/import/confirm")
    .set(authHeader(ownerA))
    .send({ previewId: preview.body.data.previewId });
  assert.equal(blocked.status, 422);

  // Fix invalid row and confirm both rows
  const fixedRows = preview.body.data.rows.map((r) =>
    r.batchNumber === "HT301"
      ? { ...r, quantity: 100, expiryDate: dhakaOffsetDateString(200) }
      : r
  );
  const confirmed = await request(app)
    .post("/api/pharmacy/inventory/import/confirm")
    .set(authHeader(ownerA))
    .send({ rows: fixedRows, duplicateMode: "merge_quantity" });
  assert.equal(confirmed.status, 200, confirmed.text);
  assert.equal(confirmed.body.data.insertedCount, 2);
});

test("3. AI Medicine Scanner extracts conservatively (no hallucination) & requires owner confirmation", async () => {
  // Deterministic OCR parser unit check (Bangladeshi package formats + blank anti-hallucination)
  const parsedBD = parseOcrTextConservatively(
    "Napa 500mg Tablet\nBeximco Pharmaceuticals Ltd.\nBatch No: NP999\nMFG: 01/2026\nEXP: DEC 2027\nMRP: BDT 15"
  );
  assert.equal(parsedBD.manufacturer, "Beximco Pharmaceuticals Ltd.");
  assert.equal(parsedBD.batchNumber, "NP999");
  assert.equal(parsedBD.expiryDate, "2027-12-31");
  assert.equal(parsedBD.mrp, 15);

  const blankParsed = parseOcrTextConservatively("");
  assert.equal(blankParsed.batchNumber, "Not detected");
  assert.equal(blankParsed.expiryDate, "Not detected");

  // Upload synthetic PNG packaging image without GEMINI_API_KEY
  delete process.env.GEMINI_API_KEY;
  const pngBuffer = await sharp({
    create: { width: 320, height: 180, channels: 3, background: { r: 245, g: 248, b: 250 } }
  })
    .png()
    .toBuffer();

  const scanRes = await request(app)
    .post("/api/pharmacy/inventory/scan")
    .set(authHeader(ownerA))
    .attach("images", pngBuffer, "package-front.png");
  assert.equal(scanRes.status, 200, scanRes.text);
  assert.equal(scanRes.body.data.requiresOwnerVerification, true);
  assert.ok(scanRes.body.data.imageUrl.startsWith("/api/medicines/storage/"));

  // Confirm after owner correction
  const confirmScan = await request(app)
    .post("/api/pharmacy/inventory/scan/confirm")
    .set(authHeader(ownerA))
    .send({
      medicineName: "Monas 10mg",
      genericName: "Montelukast",
      manufacturer: "The ACME Laboratories Ltd.",
      category: "Respiratory",
      dosageForm: "Tablet",
      strength: "10mg",
      batchNumber: "MN-SCAN-1",
      quantity: 30,
      manufacturingDate: "2026-01-01",
      expiryDate: dhakaOffsetDateString(365),
      sellingPrice: 17.5,
      imageUrl: scanRes.body.data.imageUrl
    });
  assert.equal(confirmScan.status, 201, confirmScan.text);
  assert.equal(confirmScan.body.data.batch.source, "ai_scan");
  assert.equal(confirmScan.body.data.batch.verificationStatus, "owner_verified");
});

test("4. Calendar-date expiry milestones (30d, 15d, expired), Email/WhatsApp split status, Bell & Duplicate Prevention", async () => {
  // Exact boundary classification checks
  assert.equal(classifyExpiryStatus(dhakaOffsetDateString(31)).code, "safe");
  assert.equal(classifyExpiryStatus(dhakaOffsetDateString(30)).code, "warning_30");
  assert.equal(classifyExpiryStatus(dhakaOffsetDateString(20)).code, "expiring_soon");
  assert.equal(classifyExpiryStatus(dhakaOffsetDateString(15)).code, "critical_15");
  assert.equal(classifyExpiryStatus(dhakaOffsetDateString(5)).code, "urgent");
  assert.equal(classifyExpiryStatus(dhakaOffsetDateString(0)).code, "expired");

  // Create 3 milestone batches for Pharmacy A
  const addBatch = (batchNumber, daysOffset) =>
    request(app)
      .post("/api/pharmacy/inventory")
      .set(authHeader(ownerA))
      .send({
        medicineName: `AlertMed ${batchNumber}`,
        genericName: "Test Generic",
        manufacturer: "Square",
        batchNumber,
        quantity: 25,
        expiryDate: dhakaOffsetDateString(daysOffset),
        sellingPrice: 5.0
      });

  const b30 = (await addBatch("EXP-30", 30)).body.data.batch;
  const b15 = (await addBatch("EXP-15", 15)).body.data.batch;
  const b0 = (await addBatch("EXP-00", -2)).body.data.batch;

  assert.equal(b30.expiryStatus, "warning_30");
  assert.equal(b15.expiryStatus, "critical_15");
  assert.equal(b0.expiryStatus, "expired");
  assert.equal(b0.isSellable, false);

  let emailCalls = 0;
  let waCalls = 0;

  // Inject test senders: Gmail succeeds, WhatsApp fails -> delivery statuses MUST stay independent
  const sweep1 = await runExpiryMonitorSweep({
    pharmacyId: pharmacyA._id,
    sendEmailFn: async () => {
      emailCalls++;
      return { success: true, status: "sent", messageId: `msg_${emailCalls}` };
    },
    sendWhatsAppFn: async () => {
      waCalls++;
      return { success: false, status: "failed", error: "Simulated WhatsApp API timeout" };
    }
  });

  // 30_day + 15_day + expired dashboard alert created (email/WA only sent for 30_day & 15_day, not expired)
  assert.equal(sweep1.createdNotifications, 3);
  assert.equal(emailCalls, 2);
  assert.equal(waCalls, 2);

  // Verify independent channel delivery status in DB
  const alert30 = await ExpiryNotification.findOne({ inventoryId: b30._id, warningType: "30_day" }).lean();
  assert.equal(alert30.deliveryStatus.dashboard.status, "sent");
  assert.equal(alert30.deliveryStatus.email.status, "sent");
  assert.equal(alert30.deliveryStatus.whatsapp.status, "failed"); // NOT falsely marked delivered!

  // Second sweep: WhatsApp retries failed channels, NO duplicate notification documents created!
  const sweep2 = await triggerLockedExpirySweep({
    pharmacyId: pharmacyA._id,
    sendEmailFn: async () => ({ success: true, status: "sent" }),
    sendWhatsAppFn: async () => ({ success: true, status: "sent", gateway: "META_CLOUD_API", messageId: "wamid_ok" })
  });
  assert.equal(sweep2.summary.createdNotifications, 0);
  assert.ok(sweep2.summary.duplicatesSkipped >= 3);

  const countForB30 = await ExpiryNotification.countDocuments({ inventoryId: b30._id, warningType: "30_day" });
  assert.equal(countForB30, 1);

  // Bell notifications endpoint + unread count + mark single & all read
  const unreadRes = await request(app)
    .get("/api/pharmacy/notifications/unread-count")
    .set(authHeader(ownerA));
  assert.equal(unreadRes.status, 200);
  assert.equal(unreadRes.body.data.unreadCount, 3);

  const markOne = await request(app)
    .patch(`/api/pharmacy/notifications/${alert30._id}/read`)
    .set(authHeader(ownerA));
  assert.equal(markOne.status, 200);
  assert.equal(markOne.body.data.unreadCount, 2);

  const markAll = await request(app)
    .patch("/api/pharmacy/notifications/read-all")
    .set(authHeader(ownerA));
  assert.equal(markAll.status, 200);
  assert.equal(markAll.body.data.unreadCount, 0);
});

test("5. Pharmacy-level data isolation & negative stock protection + audit history", async () => {
  const listA = await request(app)
    .get("/api/pharmacy/inventory")
    .set(authHeader(ownerA));
  const listB = await request(app)
    .get("/api/pharmacy/inventory")
    .set(authHeader(ownerB));
  assert.ok(listA.body.data.items.length > 0);
  assert.equal(listB.body.data.items.length, 0);

  const targetId = listA.body.data.items[0]._id;

  // Owner B cannot view, edit, or delete Owner A's batch or notifications
  const crossGet = await request(app)
    .get(`/api/pharmacy/inventory/${targetId}`)
    .set(authHeader(ownerB));
  assert.equal(crossGet.status, 404);

  const crossPut = await request(app)
    .put(`/api/pharmacy/inventory/${targetId}`)
    .set(authHeader(ownerB))
    .send({ quantity: 5 });
  assert.equal(crossPut.status, 404);

  const crossDelete = await request(app)
    .delete(`/api/pharmacy/inventory/${targetId}`)
    .set(authHeader(ownerB));
  assert.equal(crossDelete.status, 404);

  // Reject negative stock update
  const negUpdate = await request(app)
    .put(`/api/pharmacy/inventory/${targetId}`)
    .set(authHeader(ownerA))
    .send({ quantity: -10 });
  assert.equal(negUpdate.status, 422);

  // Valid edit + audit log + delete
  const validEdit = await request(app)
    .put(`/api/pharmacy/inventory/${targetId}`)
    .set(authHeader(ownerA))
    .send({ quantity: 75, sellingPrice: 2.0 });
  assert.equal(validEdit.status, 200);
  assert.equal(validEdit.body.data.batch.quantity, 75);

  const audits = await InventoryAudit.find({ inventoryId: targetId }).lean();
  assert.ok(audits.length >= 1);

  const delRes = await request(app)
    .delete(`/api/pharmacy/inventory/${targetId}`)
    .set(authHeader(ownerA));
  assert.equal(delRes.status, 200);
});
