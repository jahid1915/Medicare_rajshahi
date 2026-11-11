// Synthetic records only. Always uses a disposable localhost replica set, never the host .env URI.
const { test, before, after } = require("node:test"),
  assert = require("node:assert/strict"),
  crypto = require("crypto");
const mongoose = require("mongoose"),
  { MongoMemoryReplSet } = require("mongodb-memory-server"),
  express = require("express"),
  request = require("supertest"),
  jwt = require("jsonwebtoken");
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
process.env.HEALTH_RECORD_ENCRYPTION_KEY = crypto
  .randomBytes(32)
  .toString("hex");
const User = require("../models/User"),
  Doctor = require("../models/Doctor"),
  Appointment = require("../models/Appointment"),
  Medicine = require("../models/Medicine"),
  Pharmacy = require("../models/Pharmacy"),
  Inventory = require("../models/PharmacyInventory"),
  Order = require("../models/PharmacyOrder"),
  Prescription = require("../models/Prescription");
const Record = require("../models/HealthRecord"),
  Share = require("../models/HealthShare"),
  Access = require("../models/HealthAccess"),
  Trip = require("../models/AmbulanceTrip"),
  Tracking = require("../models/AmbulanceTracking");
const Source = require("../models/CatalogSource"),
  Job = require("../models/CatalogImport"),
  ImportRow = require("../models/CatalogImportRow"),
  catalog = require("../services/catalogImportService");
const password = crypto.randomBytes(20).toString("base64");
const adminHeaders = () => ({
  Authorization:
    "Bearer " +
    jwt.sign(
      { id: String(admin._id), isAdmin: true, sessionVersion: 0 },
      process.env.JWT_SECRET,
      { expiresIn: "10m" },
    ),
});
let repl,
  app,
  patient,
  other,
  doctorUser,
  otherDoctorUser,
  doctor,
  otherDoctor,
  owner,
  otherOwner,
  driver,
  otherDriver,
  admin,
  pharmacy,
  otherPharmacy,
  medicine,
  stock,
  appointment,
  recordId,
  shareToken,
  shareId;
const headers = (user) => ({
  Authorization:
    "Bearer " +
    jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, {
      expiresIn: "10m",
    }),
});
const get = (path, user = patient) =>
  request(app)
    .get("/api" + path)
    .set(headers(user));
const post = (path, body, user = patient) =>
  request(app)
    .post("/api" + path)
    .set(headers(user))
    .send(body);
const patch = (path, body, user = patient) =>
  request(app)
    .patch("/api" + path)
    .set(headers(user))
    .send(body);
before(
  async () => {
    repl = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
      binary: { version: "7.0.14" },
    });
    process.env.MONGO_URI = repl.getUri("niramoy_portal_test");
    await mongoose.connect(process.env.MONGO_URI);
    app = express();
    app.use(express.json());
    for (const [path, file] of [
      ["health", "health"],
      ["portal", "portal"],
      ["medicines", "medicines"],
      ["prescriptions", "prescriptions"],
      ["pharmacy-orders", "pharmacyOrders"],
      ["ambulance", "ambulance"],
      ["appointments", "appointments"],
      ["admin", "admin"],
    ])
      app.use("/api/" + path, require("../routes/" + file));
    app.use(require("../middleware/errorHandler"));
    const user = async (role, suffix, name) =>
      User.create({
        role,
        email: `${suffix}@test.invalid`,
        name: name || suffix,
        is_active: true,
      });
    [
      patient,
      other,
      doctorUser,
      otherDoctorUser,
      owner,
      otherOwner,
      driver,
      otherDriver,
      admin,
    ] = await Promise.all([
      user("patient", "patient"),
      user("patient", "other"),
      user("doctor", "doctor", "Same Doctor Name"),
      user("doctor", "other-doctor", "Same Doctor Name"),
      user("pharmacy_owner", "owner"),
      user("pharmacy_owner", "other-owner"),
      user("ambulance_op", "driver"),
      user("ambulance_op", "other-driver"),
      user("super_admin", "admin"),
    ]);
    admin.password = password;
    await admin.save();
    await User.updateOne(
      { _id: patient._id },
      {
        $set: {
          allergies: "SYNTHETIC_ALLERGY",
          medical_history: "SYNTHETIC_PRIVATE_HISTORY",
        },
      },
    );
    doctor = await Doctor.create({
      name: "Same Doctor Name",
      slug: "synthetic-doctor",
      user_id: doctorUser._id,
    });
    otherDoctor = await Doctor.create({
      name: "Same Doctor Name",
      slug: "synthetic-other-doctor",
      user_id: otherDoctorUser._id,
    });
    pharmacy = await Pharmacy.create({
      name: "Synthetic Pharmacy",
      owner_id: owner._id,
      address: "Synthetic street",
      area: "Test area",
      phone: "00000000000",
      delivery_fee: 0,
    });
    otherPharmacy = await Pharmacy.create({
      name: "Other Pharmacy",
      owner_id: otherOwner._id,
      address: "Other street",
      area: "Test",
      phone: "00000000001",
    });
    medicine = await Medicine.create({
      brand_name: "Synthetic medicine",
      requires_prescription: false,
      generic_name: "Synthetic ingredient",
      strength: "1mg",
      dosage_form: "Tablet",
      manufacturer: "Test manufacturer",
      category: "Other",
      unit_price: 999,
    });
    stock = await Inventory.create({
      pharmacy_id: pharmacy._id,
      medicine_id: medicine._id,
      stock_quantity: 10,
      unit_price: 10.25,
    });
    appointment = await Appointment.create({
      patientId: patient._id,
      doctorId: doctor._id,
      appointmentDate: new Date(Date.now() + 86400000),
      time_slot: "10:00 AM",
      consultationFee: 100,
      status: "CONFIRMED",
    });
    await Tracking.create({
      ambulanceId: "synthetic-vehicle",
      driverId: driver._id,
      vehicleNumber: "TEST-ONLY",
      status: "available",
      isTrackingActive: true,
      currentLocation: { latitude: 24.3, longitude: 88.6 },
      lastUpdatedAt: new Date(),
    });
    await Promise.all([
      User.init(),
      Doctor.init(),
      Medicine.init(),
      Inventory.init(),
      Order.init(),
      Share.init(),
      Record.init(),
      Trip.init(),
      Tracking.init(),
      Source.init(),
      Job.init(),
      ImportRow.init(),
    ]);
  },
  { timeout: 180000 },
);
after(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});
test("role portals reject anonymous and cross-role reads", async () => {
  assert.equal(
    (await request(app).get("/api/portal/patient/summary")).status,
    401,
  );
  for (const [path, user] of [
    ["/portal/patient/summary", doctorUser],
    ["/portal/doctor/summary", patient],
    ["/portal/pharmacy/summary", driver],
    ["/portal/ambulance/summary", owner],
  ])
    assert.equal((await get(path, user)).status, 403);
  for (const [path, user] of [
    ["/portal/patient/summary", patient],
    ["/portal/doctor/summary", doctorUser],
    ["/portal/pharmacy/summary", owner],
    ["/portal/ambulance/summary", driver],
  ])
    assert.equal((await get(path, user)).status, 200);
});
test("patient lists remain owned, bounded, and safe to regex search", async () => {
  assert.equal((await get("/portal/patient/appointments")).body.data.total, 1);
  assert.equal(
    (await get("/portal/patient/appointments", other)).body.data.total,
    0,
  );
  assert.equal(
    (await get("/portal/patient/appointments?limit=1000")).status,
    422,
  );
  assert.equal(
    (await get("/portal/patient/appointments?search=%5B")).status,
    200,
  );
});
test("doctor names never grant another doctor appointments or prescriptions", async () => {
  await Prescription.create({
    patient_id: patient._id,
    doctor_id: doctor._id,
    doctor_name: doctor.name,
    medicines: [],
  });
  assert.equal(
    (await get("/portal/doctor/appointments", otherDoctorUser)).body.data.total,
    0,
  );
  assert.equal(
    (await get("/prescriptions/my-prescriptions", otherDoctorUser)).body
      .pagination.total,
    0,
  );
  assert.equal(
    (await get("/appointments", otherDoctorUser)).body.pagination.total,
    0,
  );
});
test("private uploads validate file content and encrypt storage", async () => {
  const invalid = await request(app)
    .post("/api/health/records")
    .set(headers(patient))
    .field("title", "Invalid")
    .field("kind", "document")
    .attach("file", Buffer.from("<script>bad</script>"), {
      filename: "fake.pdf",
      contentType: "application/pdf",
    });
  assert.equal(invalid.status, 422);
  const bytes = Buffer.from("%PDF-1.4\nSYNTHETIC_DOCUMENT_ONLY\n%%EOF");
  const saved = await request(app)
    .post("/api/health/records")
    .set(headers(patient))
    .field("title", "Synthetic lab report")
    .field("kind", "lab_report")
    .field("notes", "SYNTHETIC_RECORD_NOTE")
    .attach("file", bytes, {
      filename: "test.pdf",
      contentType: "application/pdf",
    });
  assert.equal(saved.status, 201, saved.text);
  recordId = saved.body.data.publicId;
  assert.equal(
    (await get(`/health/records/${recordId}/file`, other)).status,
    404,
  );
  const download = await get(`/health/records/${recordId}/file`);
  assert.equal(download.status, 200);
  assert.deepEqual(download.body, bytes);
  assert.match(download.headers["cache-control"], /no-store/);
  const record = await Record.findOne({ publicId: recordId }).select("+fileId");
  let stored = Buffer.alloc(0);
  for await (const chunk of new mongoose.mongo.GridFSBucket(
    mongoose.connection.db,
    { bucketName: "privateHealth" },
  ).openDownloadStream(record.fileId))
    stored = Buffer.concat([stored, chunk]);
  assert.ok(!stored.includes("SYNTHETIC_DOCUMENT_ONLY"));
  const list = await get("/health/records");
  assert.equal(list.body.data.rows[0].fileId, undefined);
  assert.equal(list.body.data.rows[0].verification, "patient_reported");
});
test("health shares require explicit consent and owned selected records", async () => {
  assert.equal(
    (await post("/health/shares", { expiryHours: 24, recordIds: [recordId] }))
      .status,
    422,
  );
  assert.equal(
    (
      await post(
        "/health/shares",
        { consent: true, expiryHours: 24, recordIds: [recordId] },
        other,
      )
    ).status,
    422,
  );
  const result = await post("/health/shares", {
    consent: true,
    expiryHours: 24,
    recordIds: [recordId],
    fields: ["allergies"],
    allowEmergencyRequests: true,
  });
  assert.equal(result.status, 201);
  shareToken = result.body.data.token;
  shareId = result.body.data.publicId;
  assert.match(shareToken, /^[A-Za-z0-9_-]{43}$/);
  assert.ok(!shareToken.includes(String(patient._id)));
  const stored = await Share.findOne({ publicId: shareId }).select(
    "+tokenHash",
  );
  assert.notEqual(stored.tokenHash, shareToken);
});
test("public QR landing hides medical data and requires provider approval", async () => {
  const landing = await request(app)
    .post("/api/health/pass/landing")
    .send({ token: shareToken });
  assert.equal(landing.status, 200);
  assert.ok(!JSON.stringify(landing.body).includes("SYNTHETIC"));
  assert.equal(landing.body.data.patient, undefined);
  assert.equal(
    (await post("/health/pass/read", { token: shareToken }, doctorUser)).status,
    403,
  );
  assert.equal(
    (
      await post(
        "/health/pass/request",
        {
          token: shareToken,
          reason: "Emergency synthetic access request",
          emergency: true,
        },
        doctorUser,
      )
    ).status,
    200,
  );
  const log = await Access.findOne({
    action: "request",
    viewer: doctorUser._id,
  });
  assert.ok(log);
  assert.equal(log.emergency, true);
  assert.equal(
    (await patch(`/health/requests/${log.publicId}`, { approve: true }, other))
      .status,
    404,
  );
  assert.equal(
    (await patch(`/health/requests/${log.publicId}`, { approve: true })).status,
    200,
  );
  const allowed = await post(
    "/health/pass/read",
    { token: shareToken },
    doctorUser,
  );
  assert.equal(allowed.status, 200);
  assert.equal(allowed.body.data.fields.allergies, "SYNTHETIC_ALLERGY");
  assert.equal(allowed.body.data.fields.medical_history, undefined);
  assert.equal(allowed.body.data.records[0]._id, undefined);
  assert.equal(
    (await post("/health/pass/read", { token: shareToken }, otherDoctorUser))
      .status,
    403,
  );
  assert.equal(
    (
      await post(
        `/health/pass/files/${recordId}`,
        { token: shareToken },
        doctorUser,
      )
    ).status,
    200,
  );
});
test("revocation and expiry immediately block subsequent reads and downloads", async () => {
  assert.equal(
    (
      await request(app)
        .delete("/api/health/shares/" + shareId)
        .set(headers(patient))
    ).status,
    200,
  );
  assert.equal(
    (await post("/health/pass/read", { token: shareToken }, doctorUser)).status,
    404,
  );
  assert.equal(
    (
      await post(
        `/health/pass/files/${recordId}`,
        { token: shareToken },
        doctorUser,
      )
    ).status,
    404,
  );
  const p = await post("/health/shares", { consent: true, expiryHours: 1 });
  await Share.updateOne(
    { publicId: p.body.data.publicId },
    { $set: { expiresAt: new Date(Date.now() - 1000) } },
  );
  assert.equal(
    (
      await request(app)
        .post("/api/health/pass/landing")
        .send({ token: p.body.data.token })
    ).status,
    404,
  );
});
test("self-reported measurements are owned and never fabricated", async () => {
  assert.equal((await get("/health/measurements")).body.data.total, 0);
  assert.equal(
    (await post("/health/measurements", { kind: "weight", value: 65 })).status,
    201,
  );
  assert.equal(
    (await post("/health/measurements", { kind: "weight", value: -1 })).status,
    422,
  );
  const rows = (await get("/health/measurements")).body.data.rows;
  assert.equal(rows[0].source, "patient_reported");
  assert.equal((await get("/health/measurements", other)).body.data.total, 0);
});
const payload = () => ({
  pharmacy_id: String(pharmacy._id),
  items: [{ medicine_id: String(medicine._id), quantity: 2, unit_price: 0.01 }],
  delivery_address: {
    recipient_name: "Synthetic patient",
    phone: "00000000000",
    street: "Test street",
    area: "Test",
  },
  delivery_type: "pickup",
});
test("order retries preserve one order, exact pharmacy prices and one stock decrement", async () => {
  const requestKey = crypto.randomUUID(),
    responses = await Promise.all(
      Array.from({ length: 3 }, () =>
        post("/pharmacy-orders", { ...payload(), request_key: requestKey }),
      ),
    );
  for (const r of responses) assert.ok([200, 201].includes(r.status), r.text);
  assert.equal(await Order.countDocuments({ request_key: requestKey }), 1);
  const order = await Order.findOne({ request_key: requestKey });
  assert.equal(order.total_amount, 20.5);
  assert.equal(order.items[0].unit_price, 10.25);
  assert.equal((await Inventory.findById(stock._id)).stock_quantity, 8);
  await Medicine.updateOne(
    { _id: medicine._id },
    { $set: { unit_price: 1, external_selling_price: 2 } },
  );
  assert.equal((await Order.findById(order._id)).items[0].unit_price, 10.25);
  assert.equal(
    (await get(`/portal/pharmacy/orders?pharmacy=${pharmacy._id}`, otherOwner))
      .status,
    403,
  );
});
test("concurrent order cancellation restores stock once", async () => {
  const order = await Order.findOne({ patient_id: patient._id });
  const replies = await Promise.all([
    patch(`/pharmacy-orders/${order._id}/cancel`, {
      reason: "Synthetic cancellation",
    }),
    patch(`/pharmacy-orders/${order._id}/cancel`, {
      reason: "Synthetic cancellation",
    }),
  ]);
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await Inventory.findById(stock._id)).stock_quantity, 10);
});
test("cross-pharmacy stock writes and prescriptions from another patient are rejected", async () => {
  const result = await request(app)
    .put("/api/portal/pharmacy/inventory")
    .set(headers(otherOwner))
    .send({
      pharmacyId: String(pharmacy._id),
      medicineId: String(medicine._id),
      stockQuantity: 100,
      unitPrice: 10,
      reorderLevel: 20,
      reason: "Synthetic unauthorized adjustment",
    });
  assert.equal(result.status, 403);
  const rx = await Prescription.create({
    patient_id: other._id,
    medicines: [],
  });
  assert.equal(
    (
      await post("/pharmacy-orders", {
        ...payload(),
        request_key: crypto.randomUUID(),
        prescription_id: String(rx._id),
      })
    ).status,
    403,
  );
  assert.equal((await Inventory.findById(stock._id)).stock_quantity, 10);
});
test("expired inventory is blocked and failed orders roll back all stock changes", async () => {
  await Inventory.updateOne(
    { _id: stock._id },
    { $set: { expiry_date: new Date(Date.now() - 86400000) } },
  );
  assert.equal(
    (
      await post("/pharmacy-orders", {
        ...payload(),
        request_key: crypto.randomUUID(),
      })
    ).status,
    409,
  );
  assert.equal((await Inventory.findById(stock._id)).stock_quantity, 10);
  await Inventory.updateOne(
    { _id: stock._id },
    { $set: { expiry_date: null } },
  );
});
test("ambulance live locations require assigned active trips; stopping is owner-only", async () => {
  const publicList = await request(app).get("/api/ambulance/live");
  assert.equal(publicList.status, 200);
  assert.equal(publicList.body.data.ambulances[0].currentLocation, null);
  assert.equal(
    (await get("/ambulance/tracking/synthetic-vehicle", patient)).status,
    403,
  );
  assert.equal(
    (
      await post(
        "/ambulance/location/stop",
        { ambulanceId: "synthetic-vehicle" },
        otherDriver,
      )
    ).status,
    404,
  );
  const result = await post("/portal/patient/trips", {
    ambulanceId: "synthetic-vehicle",
    pickup: "Synthetic pickup",
    destination: "Synthetic destination",
    contactName: "Synthetic contact",
    contactPhone: "00000000000",
  });
  assert.equal(result.status, 422);
  const create = await request(app)
    .post("/api/portal/patient/trips")
    .set(headers(patient))
    .set("Idempotency-Key", crypto.randomUUID())
    .send({
      ambulanceId: "synthetic-vehicle",
      pickup: "Synthetic pickup",
      destination: "Synthetic destination",
      contactName: "Synthetic contact",
      contactPhone: "00000000000",
    });
  assert.equal(create.status, 201);
  const trip = create.body.data;
  assert.equal(
    (
      await patch(
        `/portal/trips/${trip._id}`,
        { status: "accepted" },
        otherDriver,
      )
    ).status,
    403,
  );
  assert.equal(
    (await patch(`/portal/trips/${trip._id}`, { status: "accepted" }, driver))
      .status,
    200,
  );
  assert.equal(
    (await get("/ambulance/tracking/synthetic-vehicle", patient)).status,
    200,
  );
  assert.equal(
    (await get("/ambulance/tracking/synthetic-vehicle", other)).status,
    403,
  );
  assert.equal(
    (await patch(`/portal/trips/${trip._id}`, { status: "completed" }, driver))
      .status,
    409,
  );
  for (const status of ["arriving", "picked_up", "completed"])
    assert.equal(
      (await patch(`/portal/trips/${trip._id}`, { status }, driver)).status,
      200,
    );
  assert.equal(
    (await get("/ambulance/tracking/synthetic-vehicle", patient)).status,
    403,
  );
});
const product = {
  source_id: "test-product",
  brand_name: "Authorized synthetic product",
  generic_name: "Test ingredient",
  strength: "2mg",
  dosage_form: "Tablet",
  manufacturer: "Synthetic manufacturer",
  category: "Other",
  requires_prescription: "true",
  mrp: "100.00",
  selling_price: "95.00",
};
test("catalog rejects malformed CSV, incomplete identity, missing rights and invented claims", async () => {
  assert.throws(
    () => catalog.csv('source_id,brand_name\n"unterminated'),
    /Unclosed/,
  );
  assert.throws(
    () => catalog.validate(product, { key: "test", authorized: false }),
    /authorization/,
  );
  const source = {
    key: "test",
    authorized: true,
    licenseReference: "Synthetic written authorization",
  };
  assert.throws(
    () =>
      catalog.validate(
        { ...product, image_url: "https://example.test/image.png" },
        source,
      ),
    /image rights/,
  );
  assert.equal(
    catalog.validate({ ...product, generic_name: "" }, source).generic_name,
    "",
  );
  assert.throws(
    () =>
      catalog.validate(
        { ...product, description: "An unsupported claim" },
        source,
      ),
    /description rights/,
  );
  assert.equal(
    catalog.validate({ ...product, requires_prescription: "" }, source)
      .requires_prescription,
    null,
  );
});
test("licensed catalog imports resume in chunks and deduplicate without changing pharmacy stock or prices", async () => {
  const source = await Source.create({
    key: "synthetic-license",
    name: "Synthetic licensed test source",
    authorized: true,
    licenseReference: "Synthetic written permission for automated tests",
    createdBy: admin._id,
  });
  const products = Array.from({ length: 201 }, (_, i) => ({
    ...product,
    source_id: "test-" + i,
  }));
  const job = await catalog.stage(products, source, admin._id);
  const first = await catalog.run(job.publicId);
  assert.equal(first.processed, 200);
  assert.equal(first.status, "paused");
  const last = await catalog.run(job.publicId);
  assert.equal(last.status, "completed");
  assert.equal(last.processed, 201);
  assert.equal(last.inserted, 201);
  assert.equal(await Medicine.countDocuments({ source_key: source.key }), 201);
  const retry = await catalog.stage(products, source, admin._id);
  await catalog.run(retry.publicId);
  const done = await catalog.run(retry.publicId);
  assert.equal(done.inserted, 0);
  assert.equal(done.updated, 201);
  assert.equal(await Medicine.countDocuments({ source_key: source.key }), 201);
  assert.equal((await Inventory.findById(stock._id)).unit_price, 10.25);
  assert.equal((await Inventory.findById(stock._id)).stock_quantity, 10);
  assert.equal(await Inventory.countDocuments(), 1);
});
test("licensed import failures roll back a complete chunk and retries do not inflate counters", async (t) => {
  const source = await Source.findOne({ key: "synthetic-license" }),
    job = await catalog.stage(
      [
        { ...product, source_id: "rollback-test-a" },
        { ...product, source_id: "rollback-test-b" },
      ],
      source,
      admin._id,
    );
  const real = Medicine.bulkWrite.bind(Medicine);
  const mock = t.mock.method(Medicine, "bulkWrite", async function (...args) {
    await real(...args);
    throw Error("Synthetic failure");
  });
  await assert.rejects(catalog.run(job.publicId), /Synthetic failure/);
  mock.mock.restore();
  assert.equal(
    await Medicine.countDocuments({
      source_key: source.key,
      source_id: /rollback-test/,
    }),
    0,
  );
  const complete = await catalog.run(job.publicId);
  assert.equal(complete.processed, 2);
  assert.equal(complete.inserted, 2);
  assert.equal(complete.updated, 0);
});
test("inventory CSV preview is owner-bound and rejects stale or repeated confirmation", async () => {
  const input = `medicine_id,stock_quantity,unit_price,batch_number,expiry_date,reorder_level\n${medicine._id},15,10.25,TEST-BATCH,,5`;
  const staged = await request(app)
    .post("/api/portal/pharmacy/import/preview")
    .set(headers(owner))
    .field("pharmacyId", String(pharmacy._id))
    .attach("file", Buffer.from(input), {
      filename: "stock.csv",
      contentType: "text/csv",
    });
  assert.equal(staged.status, 201, staged.text);
  const jobId = staged.body.data.publicId;
  assert.equal(
    (
      await post(
        `/portal/pharmacy/import/${jobId}/confirm`,
        { reason: "Synthetic stock import review" },
        otherOwner,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await post(
        `/portal/pharmacy/import/${jobId}/confirm`,
        { reason: "Synthetic stock import review" },
        owner,
      )
    ).status,
    200,
  );
  assert.equal((await Inventory.findById(stock._id)).stock_quantity, 15);
  assert.equal(
    (
      await post(
        `/portal/pharmacy/import/${jobId}/confirm`,
        { reason: "Synthetic stock import review" },
        owner,
      )
    ).status,
    409,
  );
});
test("doctor prescriptions require assignment and roll back appointment changes on failure", async (t) => {
  const body = {
    appointment_id: String(appointment._id),
    medicines: [
      {
        medicine_name: "Synthetic medicine",
        dosage: "Test-only dosage",
        duration: "Test-only duration",
      },
    ],
    follow_up_date: new Date(Date.now() + 7 * 86400000).toISOString(),
  };
  assert.equal(
    (await post("/prescriptions", body, otherDoctorUser)).status,
    403,
  );
  const mock = t.mock.method(Prescription, "create", async () => {
    throw Error("Synthetic prescription persistence failure");
  });
  assert.equal((await post("/prescriptions", body, doctorUser)).status, 500);
  mock.mock.restore();
  assert.equal(
    (await Appointment.findById(appointment._id)).status,
    "CONFIRMED",
  );
  const result = await post("/prescriptions", body, doctorUser);
  assert.equal(result.status, 201, result.text);
  assert.equal(result.body.data.is_verified, true);
  assert.equal(String(result.body.data.patient_id), String(patient._id));
  assert.equal(
    (await Appointment.findById(appointment._id)).status,
    "COMPLETED",
  );
});
test("only a dedicated administrator can register catalog sources or inspect vehicle documents", async () => {
  assert.equal(
    (await request(app).get("/api/admin/catalog/sources")).status,
    401,
  );
  assert.equal((await get("/admin/catalog/sources", owner)).status, 403);
  const source = await request(app)
    .post("/api/admin/catalog/sources")
    .set(adminHeaders())
    .send({
      key: "endpoint-license",
      name: "Synthetic endpoint source",
      licenseReference: "Synthetic written data license",
      authorized: true,
      currentPassword: password,
      reason: "Synthetic authorization review",
    });
  assert.equal(source.status, 201, source.text);
  const data =
    "source_id,brand_name,category,dosage_form,requires_prescription\nendpoint-item,Synthetic imported item,Other,Other,";
  const staged = await request(app)
    .post("/api/admin/catalog/preview")
    .set(adminHeaders())
    .field("sourceKey", "endpoint-license")
    .attach("file", Buffer.from(data), {
      filename: "licensed.csv",
      contentType: "text/csv",
    });
  assert.equal(staged.status, 201, staged.text);
  assert.equal(
    (
      await request(app)
        .post(`/api/admin/catalog/jobs/${staged.body.data.job.publicId}/run`)
        .set(adminHeaders())
        .send({})
    ).status,
    200,
  );
  const saved = await Medicine.findOne({ source_key: "endpoint-license" });
  assert.equal(saved.requires_prescription, null);
  assert.equal(saved.strength, "");
  const document = await request(app)
    .post("/api/health/vehicle-documents")
    .set(headers(driver))
    .field("title", "Synthetic vehicle registration")
    .field("kind", "document")
    .attach("file", Buffer.from("%PDF-1.4\nSYNTHETIC_VEHICLE_ONLY\n%%EOF"), {
      filename: "registration.pdf",
      contentType: "application/pdf",
    });
  assert.equal(document.status, 201);
  const vehicle = await Tracking.findOne({ driverId: driver._id }),
    listed = await request(app)
      .get(`/api/admin/vehicle-documents/${vehicle._id}`)
      .set(adminHeaders());
  assert.equal(listed.status, 200);
  assert.equal(listed.body.data.rows.length, 1);
  assert.equal(
    (
      await request(app)
        .get(`/api/admin/vehicle-documents/${vehicle._id}/${recordId}/file`)
        .set(adminHeaders())
    ).status,
    404,
  );
  assert.equal(
    (
      await request(app)
        .get(
          `/api/admin/vehicle-documents/${vehicle._id}/${document.body.data.publicId}/file`,
        )
        .set(adminHeaders())
    ).status,
    200,
  );
});
test("medicine listing validates pagination and never treats catalog price as inventory", async () => {
  assert.equal((await get("/medicines?search=%5B")).status, 200);
  assert.equal((await get("/medicines?limit=999")).status, 422);
  const external = await Medicine.findOne({ source_key: "endpoint-license" }),
    details = await get(`/medicines/${external._id}`);
  assert.equal(details.status, 200);
  assert.equal(details.body.data.availablePharmacies.length, 0);
  assert.equal(details.body.data.medicine.unit_price, 0);
});
test("removed records disappear from active passes and downloads", async () => {
  const share = await post("/health/shares", {
    consent: true,
    expiryHours: 1,
    recordIds: [recordId],
  });
  assert.equal(share.status, 201);
  assert.equal(
    (
      await request(app)
        .delete(`/api/health/records/${recordId}`)
        .set(headers(patient))
    ).status,
    200,
  );
  const read = await post("/health/pass/read", {
    token: share.body.data.token,
  });
  assert.equal(read.status, 200);
  assert.equal(read.body.data.records.length, 0);
  assert.equal((await get(`/health/records/${recordId}/file`)).status, 404);
});
test("calendar counts and day filters use only the linked doctor appointments", async () => {
  const day = new Date(appointment.appointmentDate.getTime() + 21600000)
      .toISOString()
      .slice(0, 10),
    month = day.slice(0, 7);
  const mine = await get("/portal/doctor/calendar?month=" + month, doctorUser);
  assert.equal(mine.status, 200);
  assert.equal(mine.body.data.rows.find((r) => r._id === day).count, 1);
  assert.equal(
    (await get("/portal/doctor/calendar?month=" + month, otherDoctorUser)).body
      .data.rows.length,
    0,
  );
  assert.equal(
    (await get("/portal/doctor/appointments?date=" + day, doctorUser)).body.data
      .total,
    1,
  );
  assert.equal(
    (await get("/portal/doctor/appointments?date=2026-02-30", doctorUser))
      .status,
    422,
  );
});
test("licensed feeds retry transient errors and resume verified source pagination", async (t) => {
  const source = await Source.create({
    key: "synthetic-feed",
    name: "Synthetic licensed feed",
    authorized: true,
    syncAllowed: true,
    licenseReference: "Synthetic feed license",
    createdBy: admin._id,
  });
  const oldUrl = process.env.CATALOG_FEED_URL,
    oldKey = process.env.CATALOG_SOURCE_KEY;
  process.env.CATALOG_FEED_URL = "https://licensed-feed.test/catalog";
  process.env.CATALOG_SOURCE_KEY = source.key;
  t.after(() => {
    if (oldUrl === undefined) delete process.env.CATALOG_FEED_URL;
    else process.env.CATALOG_FEED_URL = oldUrl;
    if (oldKey === undefined) delete process.env.CATALOG_SOURCE_KEY;
    else process.env.CATALOG_SOURCE_KEY = oldKey;
  });
  let calls = 0;
  t.mock.method(require("axios"), "get", async (url, options) => {
    calls++;
    if (calls === 1)
      throw Object.assign(Error("Synthetic transient error"), {
        response: { status: 503 },
      });
    return {
      data: {
        items: [
          {
            ...product,
            source_id: options.params.cursor ? "feed-b" : "feed-a",
          },
        ],
        nextCursor: options.params.cursor ? null : "next-page",
        total: 2,
      },
    };
  });
  const job = await Job.create({
      publicId: crypto.randomUUID(),
      sourceKey: source.key,
      actor: admin._id,
      mode: "feed",
    }),
    first = await catalog.run(job.publicId);
  assert.equal(first.processed, 1);
  assert.equal(first.status, "paused");
  const complete = await catalog.run(job.publicId);
  assert.equal(complete.processed, 2);
  assert.equal(complete.inserted, 2);
  assert.equal(complete.status, "completed");
  assert.equal(calls, 3);
});
test("patched XLSX import validates clinical identity and binds confirmation to the preview owner", async () => {
  const XLSX = require("xlsx"),
    service = require("../services/pharmacyExcelService");
  const make = (rows) => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Stock");
    return XLSX.write(book, { type: "buffer", bookType: "xlsx" });
  };
  const missing = await service.parseAndValidate(
    make([{ "Brand Name": "Incomplete", Quantity: 2, "Unit Price": 10 }]),
    "stock.xlsx",
  );
  assert.equal(missing.validCount, 0);
  assert.equal(missing.invalidCount, 1);
  const bytes = make([
    {
      "Brand Name": medicine.brand_name,
      "Generic Name": medicine.generic_name,
      Manufacturer: medicine.manufacturer,
      Category: "Other",
      Strength: "1mg",
      "Dosage Form": "Tablet",
      Quantity: 17,
      "Unit Price": 10.25,
      "Batch Number": "SYNTHETIC",
      "Prescription Required": "No",
    },
  ]);
  const parsed = await service.parseAndValidate(bytes, "stock.xlsx");
  assert.equal(parsed.validCount, 1);
  assert.equal(parsed.validRows[0].strength, "1mg");
  const pharmacyRoutes = require("../routes/pharmacies"),
    legacy = express();
  legacy.use(express.json());
  legacy.use("/api/pharmacies", pharmacyRoutes);
  legacy.use(require("../middleware/errorHandler"));
  const preview = await request(legacy)
    .post("/api/pharmacies/import/preview")
    .set(headers(owner))
    .attach("file", bytes, {
      filename: "stock.xlsx",
      contentType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  assert.equal(preview.status, 200, preview.text);
  const batchId = preview.body.data.importBatchId;
  assert.equal(
    (
      await request(legacy)
        .post("/api/pharmacies/import/confirm")
        .set(headers(otherOwner))
        .send({ importBatchId: batchId })
    ).status,
    409,
  );
  assert.equal(
    (
      await request(legacy)
        .post("/api/pharmacies/import/confirm")
        .set(headers(owner))
        .send({ rows: parsed.validRows })
    ).status,
    409,
  );
  const confirmed = await request(legacy)
    .post("/api/pharmacies/import/confirm")
    .set(headers(owner))
    .send({ importBatchId: batchId });
  assert.equal(confirmed.status, 200, confirmed.text);
  assert.equal((await Inventory.findById(stock._id)).stock_quantity, 17);
  assert.equal(
    (
      await request(legacy)
        .post("/api/pharmacies/import/confirm")
        .set(headers(owner))
        .send({ importBatchId: batchId })
    ).status,
    409,
  );
});
test("public health-pass endpoints enforce abuse limits", async () => {
  let response;
  for (let i = 0; i < 105; i++) {
    response = await request(app)
      .post("/api/health/pass/landing")
      .send({ token: "invalid" });
    if (response.status === 429) break;
  }
  assert.equal(response.status, 429);
});
