const dotenv = require("dotenv");
const path = require("path");
const mongoose = require("mongoose");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const Pharmacy = require("../models/Pharmacy");
const PharmacyInventory = require("../models/PharmacyInventory");
const PharmacyOrder = require("../models/PharmacyOrder");
const Medicine = require("../models/Medicine");
const User = require("../models/User");

const TARGET_BRAND_PATTERNS = [
  { key: "napa_rapid", regex: /^Napa Rapid/i, fallback: /Paracetamol/i, form: /Tablet/i, qtyLax: 240, qtyPartner: 180, pur: 0.9, sell: 1.2, expDays: 420 },
  { key: "napa_supp", regex: /^Napa 125 Suppository/i, fallback: /Napa/i, qtyLax: 85, qtyPartner: 110, pur: 2.6, sell: 3.5, expDays: 360 },
  { key: "napa_one", regex: /^Napa One/i, fallback: /Napa/i, qtyLax: 95, qtyPartner: 130, pur: 1.7, sell: 2.3, expDays: 25 }, // 30-day warning batch!
  { key: "ace_500", regex: /^Ace 500\b/i, fallback: /Ace/i, form: /Tablet/i, qtyLax: 320, qtyPartner: 260, pur: 0.95, sell: 1.25, expDays: 500 },
  { key: "ace_syrup", regex: /^Ace \(Mango/i, fallback: /Ace.*Syrup/i, qtyLax: 42, qtyPartner: 65, pur: 38, sell: 50, expDays: 11 }, // 15-day critical batch!
  { key: "seclo_20", regex: /Seclo|Losectil 20/i, fallback: /Omeprazole/i, qtyLax: 0, qtyPartner: 160, pur: 4.5, sell: 6.0, expDays: 450 }, // 0 at Laxmipur (lets owner pass order!), 160 at partners!
  { key: "maxpro_20", regex: /^Maxpro 20\b/i, fallback: /Esomeprazole/i, qtyLax: 150, qtyPartner: 210, pur: 5.5, sell: 7.0, expDays: 390 },
  { key: "maxpro_40", regex: /^Maxpro 40 Capsule/i, fallback: /Esomeprazole/i, qtyLax: 110, qtyPartner: 140, pur: 8.0, sell: 10.0, expDays: 480 },
  { key: "alatrol_10", regex: /^Alatrol 10\b/i, fallback: /Cetirizine/i, qtyLax: 14, qtyPartner: 175, pur: 2.1, sell: 3.0, expDays: 330 }, // Low stock (14 < 20) at Laxmipur!
  { key: "fexo_180", regex: /^Fexo 180\b/i, fallback: /Fexofenadine/i, qtyLax: 90, qtyPartner: 125, pur: 7.2, sell: 10.0, expDays: 410 },
  { key: "fexo_60", regex: /^Fexo 60\b/i, fallback: /Fexofenadine/i, qtyLax: 16, qtyPartner: 95, pur: 4.0, sell: 5.5, expDays: 290 }, // Low stock alert
  { key: "monas_10", regex: /^Monas 10\b/i, fallback: /Montelukast/i, qtyLax: 130, qtyPartner: 160, pur: 12.0, sell: 16.0, expDays: 540 },
  { key: "monas_5", regex: /^Monas 5\b/i, fallback: /Montelukast/i, qtyLax: 75, qtyPartner: 100, pur: 8.5, sell: 11.5, expDays: -12 }, // 1 expired blocked batch so Expiry Monitor highlights it!
  { key: "atoz_prem", regex: /^ATOZ Premium/i, fallback: /Multivitamin/i, qtyLax: 115, qtyPartner: 90, pur: 82.0, sell: 105.3, expDays: 490 },
  { key: "iracet_500", regex: /^Iracet 500/i, fallback: /Piracetam|Paracetamol/i, qtyLax: 68, qtyPartner: 85, pur: 14.0, sell: 18.0, expDays: 370 },
  { key: "clinface_gel", regex: /^Clinface Gel/i, fallback: /Clindamycin/i, qtyLax: 35, qtyPartner: 48, pur: 75.0, sell: 98.0, expDays: 320 },
  { key: "anadol_plus", regex: /^Anadol Plus/i, fallback: /Tramadol/i, qtyLax: 60, qtyPartner: 90, pur: 7.0, sell: 9.5, expDays: 410 },
  { key: "caripran_15", regex: /^Caripran 1\.5/i, fallback: /Cariprazine/i, qtyLax: 45, qtyPartner: 60, pur: 16.0, sell: 22.0, expDays: 460 },
];

async function findBestMedicine(spec, usedIds) {
  let doc = await Medicine.findOne({ is_active: true, brand_name: spec.regex }).lean();
  if (!doc && spec.fallback) {
    const q = { is_active: true, generic_name: spec.fallback, _id: { $nin: Array.from(usedIds) } };
    if (spec.form) q.dosage_form = spec.form;
    doc = await Medicine.findOne(q).lean();
  }
  if (!doc) {
    doc = await Medicine.findOne({ is_active: true, _id: { $nin: Array.from(usedIds) } }).lean();
  }
  if (doc) usedIds.add(doc._id);
  return doc;
}

function addDays(baseDate, days) {
  return new Date(baseDate.getTime() + days * 86400000);
}

async function seed() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI missing");
  await mongoose.connect(process.env.MONGO_URI);

  const owner = await User.findOne({ role: "pharmacy_owner", email: "pharmacy.owner@niramoy.health" }).lean()
    || await User.findOne({ role: "pharmacy_owner" }).lean();

  const pharmacies = await Pharmacy.find({
    $or: [
      { _id: { $in: [
        "6ab0205181ff4ec58f3c7301",
        "6ab0205181ff4ec58f3c7302",
        "6ab0205181ff4ec58f3c7303",
        "6ab0205181ff4ec58f3c7304",
        "6ab0205181ff4ec58f3c7305",
        "6ab0205281ff4ec58f3c7306"
      ].map((x) => new mongoose.Types.ObjectId(x)) } },
      { owner_id: { $ne: null } },
      { name: /Medicare Model|Lazz Pharma|Padma Care|Al-Shefa|Barendra Health|Green Life/i }
    ]
  })
    .sort({ _id: 1 })
    .lean();
  if (!pharmacies.length) throw new Error("No pharmacies found");

  const usedIds = new Set();
  const medMap = {};
  for (const spec of TARGET_BRAND_PATTERNS) {
    const med = await findBestMedicine(spec, usedIds);
    if (med) {
      // Clean any messy scraper prefix/suffix on manufacturer if needed
      if (med.manufacturer && (/^(?:wows|ke\})\s+/i.test(med.manufacturer) || /\s*>$/.test(med.manufacturer))) {
        const cleanedMfg = med.manufacturer.replace(/^(?:wows|ke\}|[\}\]>]+)\s+/i, "").replace(/\s*>$/g, "").trim();
        await Medicine.updateOne({ _id: med._id }, { $set: { manufacturer: cleanedMfg } });
        med.manufacturer = cleanedMfg;
      }
      medMap[spec.key] = { spec, med };
    }
  }

  // Repair any Medicine documents with stray `wows ` / trailing ` >`
  const dirtyMeds = await Medicine.find({
    $or: [
      { manufacturer: { $regex: /^(?:wows|ke\})\s+/i } },
      { manufacturer: { $regex: /\s+>$/ } }
    ]
  }).select("_id manufacturer").lean();
  for (const dm of dirtyMeds) {
    const clean = dm.manufacturer.replace(/^(?:wows|ke\}|[\}\]>]+)\s+/i, "").replace(/\s*>$/g, "").trim();
    await Medicine.updateOne({ _id: dm._id }, { $set: { manufacturer: clean } });
  }

  const now = new Date();
  const suppliers = [
    { name: "Rajshahi Square Pharma Depot", contact: "+8801711-334455" },
    { name: "Laxmipur Beximco Distributor", contact: "+8801715-667788" },
    { name: "Padma Healthcare Distributors", contact: "+8801819-223344" }
  ];

  // Clear orphaned/broken PharmacyInventory rows where medicine_id does not exist in Medicine collection
  const validMedIdSet = new Set(
    (await Medicine.find({ is_active: true }).select("_id").lean()).map((m) => String(m._id))
  );

  for (let pIdx = 0; pIdx < pharmacies.length; pIdx++) {
    const pharm = pharmacies[pIdx];
    const isLaxmipurPrimary = String(pharm._id) === "6ab0205181ff4ec58f3c7301" || /Medicare Model Pharmacy/i.test(pharm.name);

    // Delete broken orphan inventory items for this pharmacy so counts and table match cleanly
    const existingRows = await PharmacyInventory.find({ pharmacy_id: pharm._id }).select("_id medicine_id").lean();
    const orphanIds = existingRows.filter((r) => !r.medicine_id || !validMedIdSet.has(String(r.medicine_id))).map((r) => r._id);
    if (orphanIds.length) {
      await PharmacyInventory.deleteMany({ _id: { $in: orphanIds } });
    }

    let inserted = 0;
    let updated = 0;
    let idx = 0;

    for (const [key, { spec, med }] of Object.entries(medMap)) {
      idx++;
      const qty = isLaxmipurPrimary
        ? spec.qtyLax
        : spec.qtyPartner + ((pIdx * 17 + idx * 7) % 45);
      const purDaysAgo = 15 + ((idx * 5) % 45);
      const purchaseDate = addDays(now, -purDaysAgo);
      const mfgDate = addDays(now, -(90 + idx * 10));
      const expiryDate = isLaxmipurPrimary
        ? addDays(now, spec.expDays)
        : addDays(now, Math.max(120, Math.abs(spec.expDays) + pIdx * 30));

      const batchNum = `BCH-${String(pharm._id).slice(-4).toUpperCase()}-${String(idx).padStart(2, "0")}`;
      const sup = suppliers[idx % suppliers.length];
      const reorderLevel = 20;
      const isExpired = expiryDate <= now;
      const stockStatus = isExpired ? "EXPIRED" : qty <= 0 ? "OUT_OF_STOCK" : qty <= reorderLevel ? "LOW_STOCK" : "IN_STOCK";

      const filter = { pharmacy_id: pharm._id, medicine_id: med._id };
      const existing = await PharmacyInventory.findOne(filter);
      if (existing) {
        existing.stock_quantity = qty;
        existing.initial_quantity = Math.max(qty, existing.initial_quantity || qty);
        existing.available_quantity = isExpired ? 0 : qty;
        existing.reserved_quantity = 0;
        existing.unit_price = med.unit_price || spec.sell;
        existing.purchase_price = spec.pur;
        existing.purchase_date = existing.purchase_date || purchaseDate;
        existing.manufacturing_date = existing.manufacturing_date || mfgDate;
        existing.expiry_date = expiryDate;
        existing.batch_number = existing.batch_number || batchNum;
        existing.supplier_name = existing.supplier_name || sup.name;
        existing.supplier_contact = existing.supplier_contact || sup.contact;
        existing.image_url = existing.image_url || med.image_url || "";
        existing.reorder_level = reorderLevel;
        existing.stock_status = stockStatus;
        existing.in_stock = !isExpired && qty > 0;
        existing.is_active = true;
        existing.verification_status = "verified";
        await existing.save();
        updated++;
      } else {
        await PharmacyInventory.create({
          pharmacy_id: pharm._id,
          medicine_id: med._id,
          stock_quantity: qty,
          initial_quantity: qty,
          reserved_quantity: 0,
          available_quantity: isExpired ? 0 : qty,
          unit_price: med.unit_price || spec.sell,
          purchase_price: spec.pur,
          purchase_date: purchaseDate,
          manufacturing_date: mfgDate,
          expiry_date: expiryDate,
          batch_number: batchNum,
          supplier_name: sup.name,
          supplier_contact: sup.contact,
          image_url: med.image_url || "",
          reorder_level: reorderLevel,
          stock_status: stockStatus,
          in_stock: !isExpired && qty > 0,
          is_active: true,
          source: "manual",
          verification_status: "verified",
          last_updated_by: owner?._id || null
        });
        inserted++;
      }
    }

    console.log(`Seeded ${pharm.name}: inserted=${inserted}, updated=${updated}, cleanedOrphans=${orphanIds.length}`);
  }

  // Repair legacy order item medicine_ids on ORD-RX-MUAAIT5O and ORD-RX-MUP5VD2W
  const napaId = medMap.napa_rapid?.med?._id;
  const aceId = medMap.ace_500?.med?._id;
  const secloId = medMap.seclo_20?.med?._id;
  if (napaId && aceId && secloId) {
    const legacyMua = await PharmacyOrder.findOne({ order_number: "ORD-RX-MUAAIT5O" });
    if (legacyMua) {
      legacyMua.pharmacy_name = legacyMua.pharmacy_name || "Medicare Model Pharmacy - Laxmipur";
      legacyMua.items = legacyMua.items.map((it) => {
        if (/napa/i.test(it.brand_name)) it.medicine_id = napaId;
        else if (/ace/i.test(it.brand_name)) it.medicine_id = aceId;
        else if (/seclo/i.test(it.brand_name)) it.medicine_id = secloId;
        return it;
      });
      await legacyMua.save();
      console.log("Repaired item medicine_id links on ORD-RX-MUAAIT5O");
    }
    const legacyMup = await PharmacyOrder.findOne({ order_number: "ORD-RX-MUP5VD2W" });
    if (legacyMup) {
      legacyMup.pharmacy_name = legacyMup.pharmacy_name || "Medicare Model Pharmacy - Laxmipur";
      legacyMup.items = legacyMup.items.map((it) => {
        if (/napa/i.test(it.brand_name)) it.medicine_id = napaId;
        return it;
      });
      await legacyMup.save();
      console.log("Repaired item medicine_id links on ORD-RX-MUP5VD2W");
    }
  }

  console.log("Cleanly seeded pharmacy inventory & fixed manufacturer names:", dirtyMeds.length);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
