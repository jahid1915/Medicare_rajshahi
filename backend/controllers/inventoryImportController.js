const mongoose = require("mongoose"),
  crypto = require("crypto");
const Import = require("../models/InventoryImport"),
  Inventory = require("../models/PharmacyInventory"),
  Medicine = require("../models/Medicine"),
  Audit = require("../models/AuditLog");
const { csv } = require("../services/catalogImportService"),
  { fail, id, text, number, pharmaciesFor } = require("../utils/portal"),
  { minor, csvCell } = require("../utils/finance"),
  { successResponse } = require("../utils/responseHelper");
const FIELDS = [
  "medicine_id",
  "stock_quantity",
  "unit_price",
  "batch_number",
  "expiry_date",
  "reorder_level",
];
const wrap = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (e) {
    next(e);
  }
};
exports.preview = wrap(async (req, res) => {
  const pharmacies = await pharmaciesFor(req.user),
    pharmacy = id(req.body.pharmacyId);
  if (!pharmacies.some((p) => String(p._id) === String(pharmacy)))
    throw fail("Pharmacy access denied", 403);
  if (
    !req.file ||
    !req.file.originalname.toLowerCase().endsWith(".csv") ||
    req.file.size > 2 * 1024 * 1024
  )
    throw fail("Upload a CSV of at most 2 MB");
  const raw = csv(req.file.buffer.toString("utf8"), FIELDS, "medicine_id");
  if (raw.length > 500)
    throw fail("Stock imports support at most 500 rows per reviewed batch");
  const seen = new Set(),
    rows = [];
  for (const row of raw) {
    const medicine_id = id(row.medicine_id);
    if (seen.has(row.medicine_id))
      throw fail("Duplicate medicine in stock import");
    seen.add(row.medicine_id);
    if (!(await Medicine.exists({ _id: medicine_id, is_active: true })))
      throw fail("Import references an unknown medicine");
    const stock_quantity = number(Number(row.stock_quantity), 0, 1000000, true),
      unit_price = minor(Number(row.unit_price)) / 100,
      reorder_level = number(Number(row.reorder_level || 20), 0, 100000, true);
    const expiry_date = row.expiry_date ? new Date(row.expiry_date) : null;
    if (expiry_date && !Number.isFinite(expiry_date.getTime()))
      throw fail("Invalid expiry date");
    const old = await Inventory.findOne({
      pharmacy_id: pharmacy,
      medicine_id,
    }).lean();
    if (stock_quantity < (old?.reserved_quantity || 0))
      throw fail("Stock cannot be lower than reserved quantity");
    rows.push({
      medicine_id,
      stock_quantity,
      unit_price,
      reorder_level,
      batch_number: text(row.batch_number, 100),
      expiry_date,
      previousUpdatedAt: old?.updatedAt || null,
    });
  }
  const job = await Import.create({
    publicId: crypto.randomUUID(),
    owner: req.user._id,
    pharmacy,
    rows,
    expiresAt: new Date(Date.now() + 30 * 60000),
  });
  successResponse(
    res,
    { publicId: job.publicId, total: rows.length, rows: rows.slice(0, 20) },
    "Review stock changes before confirmation",
    201,
  );
});
exports.confirm = wrap(async (req, res) => {
  const reason = text(req.body.reason, 500, true);
  if (reason.length < 10)
    throw fail("A reason of at least 10 characters is required");
  const pharmacies = await pharmaciesFor(req.user),
    session = await mongoose.startSession();
  let count;
  try {
    await session.withTransaction(async () => {
      const job = await Import.findOne({
        publicId: req.params.jobId,
        owner: req.user._id,
        pharmacy: { $in: pharmacies.map((p) => p._id) },
        consumedAt: null,
        expiresAt: { $gt: new Date() },
      }).session(session);
      if (!job) throw fail("Import expired, consumed or unavailable", 409);
      for (const row of job.rows) {
        let item = await Inventory.findOne({
          pharmacy_id: job.pharmacy,
          medicine_id: row.medicine_id,
        }).session(session);
        if (
          String(item?.updatedAt?.toISOString() || "") !==
          String(
            row.previousUpdatedAt
              ? new Date(row.previousUpdatedAt).toISOString()
              : "",
          )
        )
          throw fail(
            "Inventory changed after preview; export and preview again",
            409,
          );
        if (!item)
          item = new Inventory({
            pharmacy_id: job.pharmacy,
            medicine_id: row.medicine_id,
          });
        Object.assign(item, {
          stock_quantity: row.stock_quantity,
          unit_price: row.unit_price,
          reorder_level: row.reorder_level,
          batch_number: row.batch_number,
          expiry_date: row.expiry_date,
          is_active: true,
          last_updated_by: req.user._id,
        });
        await item.save({ session });
      }
      job.consumedAt = new Date();
      await job.save({ session });
      count = job.rows.length;
      await Audit.create(
        [
          {
            actor_id: req.user._id,
            actor_role: req.user.role,
            action: "PHARMACY_STOCK_IMPORTED",
            resource_type: "Pharmacy",
            resource_id: job.pharmacy,
            detail: `${count} records: ${reason}`,
          },
        ],
        { session },
      );
    });
  } finally {
    await session.endSession();
  }
  successResponse(res, { updated: count });
});
exports.export = wrap(async (req, res) => {
  const pharmacies = await pharmaciesFor(req.user),
    rows = await Inventory.find({
      pharmacy_id: { $in: pharmacies.map((p) => p._id) },
      is_active: true,
    })
      .limit(5001)
      .lean();
  if (rows.length > 5000) throw fail("Export is limited to 5000 rows");
  if (pharmacies.length !== 1)
    throw fail("Select a single linked pharmacy for CSV export");
  res
    .set({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="niramoy-stock.csv"',
    })
    .send(
      [
        FIELDS,
        ...rows.map((row) =>
          FIELDS.map((f) =>
            f === "expiry_date"
              ? row[f]
                ? row[f].toISOString().slice(0, 10)
                : ""
              : row[f],
          ),
        ),
      ]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n"),
    );
});
