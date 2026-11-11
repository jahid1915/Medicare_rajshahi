// Loopback-only disposable test harness. Never imported by the production server.
const { createRequire } = require("node:module"),
  path = require("node:path"),
  crypto = require("node:crypto");
const backend = createRequire(
  path.resolve(__dirname, "../../../backend/package.json"),
);
const express = backend("express"),
  cors = backend("cors"),
  mongoose = backend("mongoose"),
  jwt = backend("jsonwebtoken"),
  { MongoMemoryReplSet } = backend("mongodb-memory-server");
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
process.env.HEALTH_RECORD_ENCRYPTION_KEY = crypto
  .randomBytes(32)
  .toString("hex");
let repl, server;
async function start() {
  repl = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: "7.0.14" },
  });
  process.env.MONGO_URI = repl.getUri("niramoy_browser_test");
  await mongoose.connect(process.env.MONGO_URI);
  const User = backend("./models/User"),
    Doctor = backend("./models/Doctor"),
    Medicine = backend("./models/Medicine"),
    Pharmacy = backend("./models/Pharmacy"),
    Inventory = backend("./models/PharmacyInventory"),
    Tracking = backend("./models/AmbulanceTracking");
  const users = {};
  for (const role of ["patient", "doctor", "pharmacy_owner", "ambulance_op"])
    users[role] = await User.create({
      role,
      name: `E2E ${role}`,
      email: `${role}@e2e.invalid`,
      is_active: true,
      is_verified: true,
      allergies: role === "patient" ? "E2E consented allergy" : "",
    });
  await Doctor.create({
    name: "E2E Doctor",
    slug: "e2e-doctor",
    user_id: users.doctor._id,
  });
  const pharmacy = await Pharmacy.create({
    name: "E2E Pharmacy",
    owner_id: users.pharmacy_owner._id,
    phone: "00000000000",
    address: "Synthetic pharmacy street",
    area: "Synthetic area",
    delivery_fee: 0,
  });
  const medicine = await Medicine.create({
    brand_name: "E2E Medicine",
    generic_name: "Synthetic ingredient",
    strength: "1mg",
    dosage_form: "Tablet",
    category: "Other",
    manufacturer: "E2E manufacturer",
    requires_prescription: false,
  });
  await Inventory.create({
    pharmacy_id: pharmacy._id,
    medicine_id: medicine._id,
    stock_quantity: 20,
    unit_price: 12.5,
  });
  await Tracking.create({
    ambulanceId: "e2e-vehicle",
    driverId: users.ambulance_op._id,
    vehicleNumber: "E2E-ONLY",
    providerName: "E2E Transport",
    status: "available",
  });
  const app = express();
  app.use(cors({ origin: "http://127.0.0.1:4174" }));
  app.use(express.json());
  app.get("/health", (req, res) => res.json({ testOnly: true }));
  app.get("/__test/session/:role", (req, res) => {
    const user = users[req.params.role];
    if (!user) return res.sendStatus(404);
    res.json({
      user: user.toJSON(),
      token: jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, {
        expiresIn: "10m",
      }),
      pharmacyId: String(pharmacy._id),
      medicineId: String(medicine._id),
    });
  });
  for (const name of [
    "health",
    "portal",
    "medicines",
    "pharmacyOrders",
    "prescriptions",
    "ambulance",
  ])
    app.use(
      "/api/" + (name === "pharmacyOrders" ? "pharmacy-orders" : name),
      backend("./routes/" + name),
    );
  app.use(backend("./middleware/errorHandler"));
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init()),
  );
  server = app.listen(4181, "127.0.0.1", () =>
    console.log("Disposable portal test API ready on loopback port 4181"),
  );
}
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (repl) await repl.stop();
  process.exit(0);
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
start().catch(async () => {
  console.error("Disposable portal API setup failed");
  await stop();
});
