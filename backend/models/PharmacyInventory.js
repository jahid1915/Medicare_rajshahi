const mongoose = require("mongoose");
const { classifyExpiryStatus } = require("../utils/expiryUtils");

const pharmacyInventorySchema = new mongoose.Schema({
  pharmacy_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Pharmacy",
    required: true,
    index: true
  },
  medicine_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Medicine",
    required: true,
    index: true
  },
  stock_quantity: { type: Number, required: true, default: 0, min: 0 },
  initial_quantity: { type: Number, default: null, min: 0 },
  reserved_quantity: { type: Number, default: 0, min: 0 },
  available_quantity: { type: Number, default: 0 },
  purchase_price: { type: Number, default: 0, min: 0 },
  unit_price: { type: Number, required: true, min: 0 },
  discounted_price: { type: Number, default: null },
  batch_number: { type: String, default: "", trim: true },
  purchase_date: { type: Date, default: null },
  manufacturing_date: { type: Date, default: null },
  expiry_date: { type: Date, default: null, index: true },
  expiry_status: {
    type: String,
    enum: ["safe", "warning_30", "expiring_soon", "critical_15", "urgent", "expired", "no_expiry"],
    default: "no_expiry",
    index: true
  },
  supplier_name: { type: String, trim: true, default: "" },
  supplier_contact: { type: String, trim: true, default: "" },
  image_url: { type: String, default: "" },
  barcode: { type: String, trim: true, default: "" },
  notes: { type: String, trim: true, maxlength: 1000, default: "" },
  source: {
    type: String,
    enum: ["manual", "excel", "ai_scan", "seed", "legacy"],
    default: "manual"
  },
  verification_status: {
    type: String,
    enum: ["verified", "owner_verified", "pending_review"],
    default: "verified"
  },
  ai_scan_meta: { type: mongoose.Schema.Types.Mixed, default: null },
  in_stock: { type: Boolean, default: true, index: true },
  reorder_level: { type: Number, default: 20 },
  stock_status: {
    type: String,
    enum: ["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK", "EXPIRED"],
    default: "IN_STOCK",
    index: true
  },
  demand_trend: {
    type: String,
    enum: ["Surging", "High Demand", "Stable", "Low Demand"],
    default: "Stable"
  },
  trend_reason: { type: String, default: "" },
  risk_level: {
    type: String,
    enum: ["Critical Shortage", "Surge Warning", "Normal", "Overstocked"],
    default: "Normal"
  },
  last_updated_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },
  is_active: { type: Boolean, default: true }
}, { timestamps: true });

// Batch-aware uniqueness: same pharmacy + medicine can have multiple distinct batch_number rows
pharmacyInventorySchema.index({ pharmacy_id: 1, medicine_id: 1, batch_number: 1 }, { unique: true });
pharmacyInventorySchema.index({ pharmacy_id: 1, batch_number: 1 });
pharmacyInventorySchema.index({ pharmacy_id: 1, expiry_date: 1, is_active: 1 });
pharmacyInventorySchema.index({ pharmacy_id: 1, stock_status: 1 });
pharmacyInventorySchema.index({ in_stock: 1, stock_quantity: 1 });

// Automatic calculation of available quantity, calendar-date expiry status, and stock status
pharmacyInventorySchema.pre("save", function (next) {
  if (typeof this.batch_number === "string") {
    this.batch_number = this.batch_number.trim();
  } else {
    this.batch_number = "";
  }
  if (this.initial_quantity === null || this.initial_quantity === undefined) {
    this.initial_quantity = this.stock_quantity || 0;
  }

  const stock = this.stock_quantity || 0;
  const reserved = this.reserved_quantity || 0;
  const available = Math.max(0, stock - reserved);
  this.available_quantity = available;

  const expiryMeta = classifyExpiryStatus(this.expiry_date);
  this.expiry_status = expiryMeta.code;

  if (expiryMeta.isExpired) {
    this.stock_status = "EXPIRED";
    this.in_stock = false;
  } else if (available <= 0) {
    this.stock_status = "OUT_OF_STOCK";
    this.in_stock = false;
  } else if (available <= (this.reorder_level || 20)) {
    this.stock_status = "LOW_STOCK";
    this.in_stock = true;
  } else {
    this.stock_status = "IN_STOCK";
    this.in_stock = true;
  }

  next();
});

const PharmacyInventory = mongoose.model("PharmacyInventory", pharmacyInventorySchema);

/**
 * Safely migrate legacy non-batch unique index (pharmacy_id_1_medicine_id_1) to batch-aware index.
 */
let batchIndexSynced = false;
PharmacyInventory.ensureBatchIndex = async function ensureBatchIndex() {
  if (batchIndexSynced || mongoose.connection.readyState !== 1) return;
  batchIndexSynced = true;
  try {
    const indexes = await PharmacyInventory.collection.indexes();
    const legacy = indexes.find((idx) => idx.name === "pharmacy_id_1_medicine_id_1" && idx.unique);
    if (legacy) {
      await PharmacyInventory.collection.dropIndex("pharmacy_id_1_medicine_id_1");
    }
    await PharmacyInventory.syncIndexes();
  } catch (err) {
    // Non-fatal in case collection does not exist yet or test runner initializes lazily
    batchIndexSynced = false;
  }
};

module.exports = PharmacyInventory;
