const crypto = require("crypto");
const mongoose = require("mongoose");
const sharp = require("sharp");
const Pharmacy = require("../models/Pharmacy");
const PharmacyInventory = require("../models/PharmacyInventory");
const Medicine = require("../models/Medicine");
const InventoryAudit = require("../models/InventoryAudit");
const ExpiryNotification = require("../models/ExpiryNotification");
const { getDefaultStorage } = require("./storage");
const {
  classifyExpiryStatus,
  formatDhakaDate,
  parseFlexibleMedicineDate,
  toDhakaCalendarDate
} = require("../utils/expiryUtils");
const { escaped } = require("../utils/portal");

const VALID_CATEGORIES = Medicine.schema.path("category").enumValues || [];
const VALID_DOSAGE_FORMS = Medicine.schema.path("dosage_form").enumValues || [];

function normalizeCategory(raw) {
  if (!raw) return "Other";
  const str = String(raw).trim();
  const exact = VALID_CATEGORIES.find((c) => c.toLowerCase() === str.toLowerCase());
  if (exact) return exact;
  const lower = str.toLowerCase();
  if (lower.includes("pain") || lower.includes("analgesic") || lower.includes("fever") || lower.includes("antipyretic")) {
    return "Analgesic & Antipyretic";
  }
  if (lower.includes("gastro") || lower.includes("ppi") || lower.includes("ulcer") || lower.includes("antacid")) {
    return "Gastrointestinal";
  }
  if (lower.includes("antibiotic") || lower.includes("anti-infective")) return "Antibiotic";
  if (lower.includes("antihist") || lower.includes("allergy")) return "Antihistamine";
  if (lower.includes("cardio") || lower.includes("heart") || lower.includes("hypertens")) return "Cardiovascular";
  if (lower.includes("diabet") || lower.includes("insulin")) return "Antidiabetic";
  if (lower.includes("vitamin") || lower.includes("mineral") || lower.includes("calcium")) return "Vitamin & Mineral";
  if (lower.includes("respir") || lower.includes("asthma") || lower.includes("cough")) return "Respiratory";
  if (lower.includes("derm") || lower.includes("skin") || lower.includes("topical")) return "Dermatological";
  if (lower.includes("neuro") || lower.includes("psych")) return "Neurological & Psychiatric";
  if (lower.includes("eye") || lower.includes("ophth")) return "Ophthalmic";
  if (lower.includes("emerg") || lower.includes("critical")) return "Emergency & Critical";
  return "Other";
}

function normalizeDosageForm(raw) {
  if (!raw) return "Tablet";
  const str = String(raw).trim();
  const exact = VALID_DOSAGE_FORMS.find((f) => f.toLowerCase() === str.toLowerCase());
  if (exact) return exact;
  const lower = str.toLowerCase();
  if (lower.startsWith("tab")) return "Tablet";
  if (lower.startsWith("cap")) return "Capsule";
  if (lower.startsWith("syr") || lower.startsWith("syp")) return "Syrup";
  if (lower.startsWith("susp")) return "Suspension";
  if (lower.startsWith("inj")) return "Injection";
  if (lower.includes("oint")) return "Ointment";
  if (lower.includes("eye")) return "Eye Drops";
  if (lower.includes("inhal")) return "Inhaler";
  if (lower.includes("sach")) return "Sachet";
  if (lower.includes("powd")) return "Powder";
  if (lower.includes("cream")) return "Cream";
  if (lower.includes("gel")) return "Gel";
  if (lower.includes("drop")) return "Drops";
  if (lower.includes("spray")) return "Spray";
  if (lower.includes("supp")) return "Suppository";
  if (lower.includes("vial")) return "Vial";
  if (lower.includes("amp")) return "Ampoule";
  return "Other";
}

/**
 * Resolve the pharmacy strictly owned by or assigned to the authenticated user.
 */
async function resolveOwnerPharmacy(user, requestedPharmacyId = null) {
  if (!user) return null;
  const userId = user._id || user.id;

  if (user.role === "super_admin" && requestedPharmacyId) {
    return Pharmacy.findById(requestedPharmacyId);
  }

  const orConditions = [
    { owner_id: userId },
    { owner_user_id: userId },
    { ownerUserId: userId }
  ];
  if (user.pharmacy_id) {
    orConditions.push({ _id: user.pharmacy_id._id || user.pharmacy_id });
  }

  if (requestedPharmacyId) {
    return Pharmacy.findOne({
      _id: requestedPharmacyId,
      $or: orConditions
    });
  }

  return Pharmacy.findOne({ $or: orConditions });
}

/**
 * Persist an uploaded medicine/packaging image to GridFS/Local storage provider.
 */
async function storeMedicinePackagingImage(buffer, mimeType = "image/jpeg", prefix = "pharmacy-batch") {
  if (!buffer || !Buffer.isBuffer(buffer)) return "";
  let outputBuffer = buffer;
  let outputMime = mimeType;
  let ext = "jpg";

  try {
    outputBuffer = await sharp(buffer)
      .rotate()
      .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();
    outputMime = "image/webp";
    ext = "webp";
  } catch (_) {
    ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
  }

  const key = `medicines/pharmacy-uploads/${prefix}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const storage = getDefaultStorage();
  await storage.upload(key, outputBuffer, outputMime);
  return `/api/medicines/storage/${key}`;
}

/**
 * Run callback inside a MongoDB transaction if supported, or gracefully execute without session on standalone Mongo.
 */
async function runWithOptionalTransaction(fn) {
  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || "");
    if (msg.includes("Transaction numbers are only allowed on a replica set") || msg.includes("does not support retryable writes")) {
      return fn(null);
    }
    throw err;
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }
}

function serializeInventoryBatch(item) {
  const med = item.medicine_id && typeof item.medicine_id === "object" ? item.medicine_id : {};
  const available = Math.max(0, (item.stock_quantity || 0) - (item.reserved_quantity || 0));
  const expiryMeta = classifyExpiryStatus(item.expiry_date);

  let stockStatusLabel = "In Stock";
  let normalizedStockStatus = item.stock_status;
  if (expiryMeta.isExpired) {
    stockStatusLabel = "Out of Stock (Expired)";
    normalizedStockStatus = "EXPIRED";
  } else if (available <= 0) {
    stockStatusLabel = "Out of Stock";
    normalizedStockStatus = "OUT_OF_STOCK";
  } else if (available <= (item.reorder_level || 20)) {
    stockStatusLabel = "Low Stock";
    normalizedStockStatus = "LOW_STOCK";
  } else {
    stockStatusLabel = "In Stock";
    normalizedStockStatus = "IN_STOCK";
  }

  return {
    _id: item._id,
    pharmacyId: item.pharmacy_id?._id || item.pharmacy_id,
    medicineId: med._id || item.medicine_id,
    medicineName: med.brand_name || "Unknown Medicine",
    genericName: med.generic_name || "",
    manufacturer: med.manufacturer || "",
    category: med.category || "Other",
    dosageForm: med.dosage_form || "Tablet",
    strength: med.strength || "",
    unit: med.unit || "piece",
    batchNumber: item.batch_number || "",
    quantity: item.stock_quantity || 0,
    reservedQuantity: item.reserved_quantity || 0,
    availableQuantity: expiryMeta.isExpired ? 0 : available,
    initialQuantity: item.initial_quantity ?? item.stock_quantity ?? 0,
    purchaseDate: item.purchase_date || null,
    manufacturingDate: item.manufacturing_date || null,
    expiryDate: item.expiry_date || null,
    expiryFormatted: formatDhakaDate(item.expiry_date),
    purchasePrice: Number(item.purchase_price || 0),
    sellingPrice: Number(item.discounted_price ?? item.unit_price ?? 0),
    unitPrice: Number(item.unit_price || 0),
    discountedPrice: item.discounted_price ?? null,
    supplierName: item.supplier_name || "",
    supplierContact: item.supplier_contact || "",
    imageUrl: item.image_url || med.image_url || "",
    barcode: item.barcode || "",
    notes: item.notes || "",
    reorderLevel: item.reorder_level ?? 20,
    source: item.source || "manual",
    verificationStatus: item.verification_status || "verified",
    stockStatus: normalizedStockStatus,
    stockStatusLabel,
    expiryStatus: expiryMeta.code,
    expiryLabel: expiryMeta.label,
    expirySeverity: expiryMeta.severity,
    remainingDays: expiryMeta.remainingDays,
    isExpired: expiryMeta.isExpired,
    isSellable: !expiryMeta.isExpired && available > 0,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    // Keep snake_case aliases for backwards compatibility with existing components
    medicine_id: med._id ? med : item.medicine_id,
    stock_quantity: item.stock_quantity,
    available_quantity: expiryMeta.isExpired ? 0 : available,
    unit_price: item.unit_price,
    batch_number: item.batch_number,
    expiry_date: item.expiry_date,
    stock_status: normalizedStockStatus
  };
}

async function findOrCreateMedicine({
  medicineId,
  medicineName,
  genericName,
  manufacturer,
  category,
  dosageForm,
  strength,
  unit,
  sellingPrice,
  imageUrl,
  requiresPrescription,
  session = null
}) {
  if (medicineId) {
    const query = Medicine.findById(medicineId);
    if (session) query.session(session);
    const existing = await query;
    if (existing) return existing;
  }

  const cleanName = String(medicineName || "").trim();
  if (!cleanName) {
    const err = new Error("Medicine Name is required");
    err.statusCode = 422;
    throw err;
  }

  const cleanStrength = String(strength || "").trim();
  const findFilter = { brand_name: new RegExp(`^${escaped(cleanName)}$`, "i") };
  if (cleanStrength) {
    findFilter.strength = new RegExp(`^${escaped(cleanStrength)}$`, "i");
  }

  const lookup = Medicine.findOne(findFilter);
  if (session) lookup.session(session);
  let med = await lookup;

  if (!med) {
    const doc = {
      brand_name: cleanName,
      generic_name: String(genericName || cleanName).trim(),
      manufacturer: String(manufacturer || "Unspecified Manufacturer").trim(),
      category: normalizeCategory(category),
      dosage_form: normalizeDosageForm(dosageForm),
      strength: cleanStrength,
      unit: String(unit || "piece").trim(),
      unit_price: Math.max(0, Number(sellingPrice) || 0),
      requires_prescription: typeof requiresPrescription === "boolean" ? requiresPrescription : false,
      is_otc: typeof requiresPrescription === "boolean" ? !requiresPrescription : true,
      image_url: imageUrl || null,
      is_active: true
    };
    const created = await Medicine.create([doc], session ? { session } : {});
    med = created[0];
  } else {
    let dirty = false;
    if (genericName && !med.generic_name) {
      med.generic_name = String(genericName).trim();
      dirty = true;
    }
    if (manufacturer && (!med.manufacturer || med.manufacturer === "General Pharma")) {
      med.manufacturer = String(manufacturer).trim();
      dirty = true;
    }
    if (imageUrl && !med.image_url) {
      med.image_url = imageUrl;
      dirty = true;
    }
    if (dirty) {
      await med.save(session ? { session } : {});
    }
  }

  return med;
}

function validateBatchPayload(payload, { isUpdate = false } = {}) {
  const errors = [];
  const medicineName = String(payload.medicineName || payload.brand_name || "").trim();
  let batchNumber = String(payload.batchNumber ?? payload.batch_number ?? "").trim();

  if (!isUpdate && !payload.medicineId && !payload.medicine_id && !medicineName) {
    errors.push("Medicine Name is required.");
  }
  if (!isUpdate && !batchNumber) {
    batchNumber = `BCH-${Date.now().toString(36).toUpperCase()}`;
  }

  const rawQty = payload.quantity ?? payload.stock_quantity ?? (isUpdate ? undefined : 1);
  if (!isUpdate || rawQty !== undefined) {
    const qty = Number(rawQty);
    if (!Number.isFinite(qty) || qty < 0 || (!isUpdate && qty <= 0)) {
      errors.push(isUpdate ? "Quantity must be zero or positive." : "Quantity must be a positive number.");
    }
  }

  const rawSelling = payload.sellingPrice ?? payload.unit_price ?? payload.unitPrice;
  if (!isUpdate || rawSelling !== undefined) {
    const sell = Number(rawSelling);
    if (!Number.isFinite(sell) || sell < 0) {
      errors.push("Selling Price must be zero or a positive number.");
    }
  }

  if (payload.purchasePrice !== undefined || payload.purchase_price !== undefined) {
    const pur = Number(payload.purchasePrice ?? payload.purchase_price);
    if (Number.isNaN(pur) || pur < 0) {
      errors.push("Purchase Price cannot be negative.");
    }
  }

  const rawMfg = payload.manufacturingDate ?? payload.manufacturing_date;
  const rawExp = payload.expiryDate ?? payload.expiry_date;
  const rawPurchase = payload.purchaseDate ?? payload.purchase_date;

  const mfgDate = rawMfg ? parseFlexibleMedicineDate(rawMfg, { asEndOfMonth: false }) : null;
  const expDate = rawExp ? parseFlexibleMedicineDate(rawExp, { asEndOfMonth: true }) : null;
  const purchaseDate = rawPurchase ? parseFlexibleMedicineDate(rawPurchase, { asEndOfMonth: false }) : null;

  if (rawMfg && !mfgDate) errors.push("Manufacturing Date is invalid.");
  if (rawExp && !expDate) errors.push("Expiry Date is invalid.");
  if (rawPurchase && !purchaseDate) errors.push("Purchase Date is invalid.");
  if (!isUpdate && !expDate) {
    errors.push("Expiry Date is required.");
  }
  if (mfgDate && expDate) {
    const mfgCal = toDhakaCalendarDate(mfgDate);
    const expCal = toDhakaCalendarDate(expDate);
    if (expCal < mfgCal) {
      errors.push("Expiry Date cannot be earlier than Manufacturing Date.");
    }
  }

  if (errors.length > 0) {
    const err = new Error(errors.join(" "));
    err.statusCode = 422;
    err.validationErrors = errors;
    throw err;
  }

  return { mfgDate, expDate, purchaseDate, batchNumber };
}

/**
 * List batch-aware inventory with search, filters, sorting, pagination, and overview stats.
 */
async function listInventory(pharmacyId, query = {}) {
  await PharmacyInventory.ensureBatchIndex();

  const {
    search = "",
    category = "all",
    batchNumber = "",
    expiryStatus = "all",
    stockStatus = "all",
    sortBy = "expiryDate",
    sortOrder = "asc",
    page = 1,
    limit = 20
  } = query;

  const docs = await PharmacyInventory.find({
    pharmacy_id: pharmacyId,
    is_active: true
  })
    .populate("medicine_id")
    .lean();

  const allSerialized = docs.map(serializeInventoryBatch);

  // Compute real-time summary stats across ALL active batches for this pharmacy
  const distinctMedicineIds = new Set();
  let totalStockPieces = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let expiredCount = 0;
  let warning30Count = 0;
  let critical15Count = 0;
  let expiringSoonCount = 0;
  let safeCount = 0;

  for (const b of allSerialized) {
    if (b.medicineId) distinctMedicineIds.add(String(b.medicineId));
    totalStockPieces += b.quantity || 0;
    if (b.expiryStatus === "expired") {
      expiredCount++;
    } else {
      if (b.stockStatus === "LOW_STOCK") lowStockCount++;
      if (b.stockStatus === "OUT_OF_STOCK") outOfStockCount++;
    }
    if (b.expiryStatus === "warning_30") warning30Count++;
    if (b.expiryStatus === "critical_15") critical15Count++;
    if (["warning_30", "expiring_soon", "critical_15", "urgent"].includes(b.expiryStatus)) {
      expiringSoonCount++;
    }
    if (b.expiryStatus === "safe") safeCount++;
  }

  const s = String(search || "").trim().toLowerCase();
  const catFilter = String(category || "all").trim().toLowerCase();
  const batchFilter = String(batchNumber || "").trim().toLowerCase();
  const expFilter = String(expiryStatus || "all").trim().toLowerCase();
  const stkFilter = String(stockStatus || "all").trim().toUpperCase();

  let filtered = allSerialized.filter((b) => {
    if (s) {
      const hay = `${b.medicineName} ${b.genericName} ${b.manufacturer} ${b.batchNumber} ${b.supplierName}`.toLowerCase();
      if (!hay.includes(s)) return false;
    }
    if (catFilter && catFilter !== "all") {
      if ((b.category || "").toLowerCase() !== catFilter) return false;
    }
    if (batchFilter) {
      if (!(b.batchNumber || "").toLowerCase().includes(batchFilter)) return false;
    }
    if (expFilter && expFilter !== "all") {
      if (expFilter === "expiring_or_expired") {
        if (!["warning_30", "expiring_soon", "critical_15", "urgent", "expired"].includes(b.expiryStatus)) {
          return false;
        }
      } else if (expFilter === "expiring_soon_all") {
        if (!["warning_30", "expiring_soon", "critical_15", "urgent"].includes(b.expiryStatus)) {
          return false;
        }
      } else if (b.expiryStatus !== expFilter) {
        return false;
      }
    }
    if (stkFilter && stkFilter !== "ALL") {
      if (b.stockStatus !== stkFilter) return false;
    }
    return true;
  });

  // Sort
  const dir = String(sortOrder).toLowerCase() === "desc" ? -1 : 1;
  filtered.sort((a, b) => {
    if (sortBy === "medicineName" || sortBy === "name") {
      return dir * a.medicineName.localeCompare(b.medicineName);
    }
    if (sortBy === "quantity") {
      return dir * ((a.quantity || 0) - (b.quantity || 0));
    }
    if (sortBy === "purchaseDate") {
      const ta = a.purchaseDate ? new Date(a.purchaseDate).getTime() : 0;
      const tb = b.purchaseDate ? new Date(b.purchaseDate).getTime() : 0;
      return dir * (ta - tb);
    }
    if (sortBy === "expiryDate") {
      const ta = a.expiryDate ? new Date(a.expiryDate).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.expiryDate ? new Date(b.expiryDate).getTime() : Number.MAX_SAFE_INTEGER;
      return dir * (ta - tb);
    }
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return dir * (ta - tb);
  });

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 20));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limitNum));
  const offset = (pageNum - 1) * limitNum;
  const rows = filtered.slice(offset, offset + limitNum);

  const categories = [...new Set(allSerialized.map((b) => b.category).filter(Boolean))].sort();
  const batches = [...new Set(allSerialized.map((b) => b.batchNumber).filter(Boolean))].sort();

  return {
    items: rows,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages
    },
    facets: {
      categories,
      batches
    },
    summary: {
      totalMedicineTypes: distinctMedicineIds.size,
      totalBatches: allSerialized.length,
      totalStockPieces,
      lowStockCount,
      outOfStockCount,
      expiredCount,
      warning30Count,
      critical15Count,
      expiringSoonCount,
      safeCount
    }
  };
}

/**
 * Create a new batch record or intelligently merge/update when same pharmacy + medicine + batch exists.
 */
async function createOrMergeBatch(pharmacyId, userId, payload) {
  await PharmacyInventory.ensureBatchIndex();
  const { mfgDate, expDate, purchaseDate, batchNumber } = validateBatchPayload(payload, { isUpdate: false });
  const quantity = Math.round(Number(payload.quantity ?? payload.stock_quantity));
  const sellingPrice = Number(payload.sellingPrice ?? payload.unit_price ?? payload.unitPrice ?? 0);
  const purchasePrice = Number(payload.purchasePrice ?? payload.purchase_price ?? 0);
  const duplicateResolution = String(payload.duplicateResolution || "ask").toLowerCase();
  const source = ["manual", "excel", "ai_scan"].includes(payload.source) ? payload.source : "manual";
  const verificationStatus = payload.verificationStatus || (source === "ai_scan" ? "owner_verified" : "verified");

  const result = await runWithOptionalTransaction(async (session) => {
    const med = await findOrCreateMedicine({
      medicineId: payload.medicineId || payload.medicine_id,
      medicineName: payload.medicineName || payload.brand_name,
      genericName: payload.genericName || payload.generic_name,
      manufacturer: payload.manufacturer,
      category: payload.category,
      dosageForm: payload.dosageForm || payload.dosage_form,
      strength: payload.strength,
      unit: payload.unit,
      sellingPrice,
      imageUrl: payload.imageUrl || payload.image_url,
      requiresPrescription: payload.requiresPrescription,
      session
    });

    const existingQuery = PharmacyInventory.findOne({
      pharmacy_id: pharmacyId,
      medicine_id: med._id,
      batch_number: batchNumber
    });
    if (session) existingQuery.session(session);
    const existing = await existingQuery;

    if (existing && existing.is_active) {
      if (duplicateResolution === "ask" || duplicateResolution === "reject") {
        const populated = await PharmacyInventory.findById(existing._id).populate("medicine_id").lean();
        const err = new Error(
          `Batch '${batchNumber}' for '${med.brand_name}' already exists (${existing.stock_quantity} pieces). Confirm to add quantity to this batch.`
        );
        err.statusCode = 409;
        err.code = "DUPLICATE_BATCH";
        err.existingBatch = serializeInventoryBatch(populated);
        throw err;
      }

      const prevQty = existing.stock_quantity || 0;
      const newQty = duplicateResolution === "replace" ? quantity : prevQty + quantity;
      if (newQty < (existing.reserved_quantity || 0)) {
        const err = new Error("Updated quantity cannot be less than reserved order quantity.");
        err.statusCode = 409;
        throw err;
      }

      existing.stock_quantity = newQty;
      if (sellingPrice >= 0) existing.unit_price = sellingPrice;
      if (purchasePrice > 0) existing.purchase_price = purchasePrice;
      if (purchaseDate) existing.purchase_date = purchaseDate;
      if (mfgDate) existing.manufacturing_date = mfgDate;
      if (expDate) existing.expiry_date = expDate;
      if (payload.supplierName) existing.supplier_name = String(payload.supplierName).trim();
      if (payload.supplierContact) existing.supplier_contact = String(payload.supplierContact).trim();
      if (payload.imageUrl || payload.image_url) existing.image_url = payload.imageUrl || payload.image_url;
      if (payload.barcode) existing.barcode = String(payload.barcode).trim();
      if (payload.notes) existing.notes = String(payload.notes).trim();
      if (payload.reorderLevel !== undefined) existing.reorder_level = Math.max(0, Number(payload.reorderLevel) || 20);
      existing.last_updated_by = userId;
      existing.source = source;
      existing.verification_status = verificationStatus;
      if (payload.aiScanMeta) existing.ai_scan_meta = payload.aiScanMeta;

      await existing.save(session ? { session } : {});

      await InventoryAudit.create(
        [
          {
            pharmacyId,
            inventoryId: existing._id,
            medicineId: med._id,
            userId,
            action: duplicateResolution === "replace" ? "STOCK_UPDATED" : "BATCH_MERGED",
            previousQuantity: prevQty,
            newQuantity: newQty,
            batchNumber,
            reason:
              payload.reason ||
              (duplicateResolution === "replace"
                ? `Replaced quantity for existing batch ${batchNumber}`
                : `Merged +${quantity} pieces into existing batch ${batchNumber}`)
          }
        ],
        session ? { session } : {}
      );

      return { id: existing._id, merged: true };
    }

    // Create fresh batch or reactivate previously soft-deleted batch
    let batchDoc = existing;
    const prevQty = batchDoc ? batchDoc.stock_quantity || 0 : 0;
    if (!batchDoc) {
      batchDoc = new PharmacyInventory({
        pharmacy_id: pharmacyId,
        medicine_id: med._id,
        batch_number: batchNumber
      });
    }

    Object.assign(batchDoc, {
      stock_quantity: quantity,
      initial_quantity: quantity,
      unit_price: sellingPrice,
      purchase_price: purchasePrice,
      purchase_date: purchaseDate || new Date(),
      manufacturing_date: mfgDate,
      expiry_date: expDate,
      supplier_name: String(payload.supplierName || "").trim(),
      supplier_contact: String(payload.supplierContact || "").trim(),
      image_url: String(payload.imageUrl || payload.image_url || "").trim(),
      barcode: String(payload.barcode || "").trim(),
      notes: String(payload.notes || "").trim(),
      reorder_level: payload.reorderLevel !== undefined ? Math.max(0, Number(payload.reorderLevel) || 20) : 20,
      source,
      verification_status: verificationStatus,
      ai_scan_meta: payload.aiScanMeta || null,
      last_updated_by: userId,
      is_active: true
    });

    await batchDoc.save(session ? { session } : {});

    await InventoryAudit.create(
      [
        {
          pharmacyId,
          inventoryId: batchDoc._id,
          medicineId: med._id,
          userId,
          action: source === "ai_scan" ? "AI_SCAN_ADDED" : "STOCK_ADDED",
          previousQuantity: prevQty,
          newQuantity: quantity,
          batchNumber,
          reason:
            payload.reason ||
            (source === "ai_scan"
              ? `Added verified batch ${batchNumber} from AI Medicine Scanner`
              : `Added new batch ${batchNumber}`)
        }
      ],
      session ? { session } : {}
    );

    return { id: batchDoc._id, merged: false };
  });

  const populated = await PharmacyInventory.findById(result.id).populate("medicine_id").lean();
  return {
    merged: result.merged,
    batch: serializeInventoryBatch(populated)
  };
}

/**
 * Update an existing batch scoped strictly to pharmacyId.
 */
async function updateInventoryBatch(pharmacyId, inventoryId, userId, payload) {
  await PharmacyInventory.ensureBatchIndex();
  const { mfgDate, expDate, purchaseDate } = validateBatchPayload(payload, { isUpdate: true });

  const item = await PharmacyInventory.findOne({
    _id: inventoryId,
    pharmacy_id: pharmacyId,
    is_active: true
  }).populate("medicine_id");

  if (!item) {
    const err = new Error("Inventory batch not found for your pharmacy");
    err.statusCode = 404;
    throw err;
  }

  const prevQty = item.stock_quantity || 0;

  if (payload.quantity !== undefined || payload.stock_quantity !== undefined) {
    const newQty = Math.round(Number(payload.quantity ?? payload.stock_quantity));
    if (newQty < (item.reserved_quantity || 0)) {
      const err = new Error("Stock quantity cannot be less than reserved order quantity.");
      err.statusCode = 409;
      throw err;
    }
    item.stock_quantity = newQty;
  }

  const newSelling = payload.sellingPrice ?? payload.unit_price ?? payload.unitPrice;
  if (newSelling !== undefined) item.unit_price = Number(newSelling);

  const newPurchase = payload.purchasePrice ?? payload.purchase_price;
  if (newPurchase !== undefined) item.purchase_price = Number(newPurchase);

  if (payload.batchNumber !== undefined || payload.batch_number !== undefined) {
    const nextBatch = String(payload.batchNumber ?? payload.batch_number ?? "").trim();
    if (!nextBatch) {
      const err = new Error("Batch Number cannot be empty.");
      err.statusCode = 422;
      throw err;
    }
    item.batch_number = nextBatch;
  }

  if (mfgDate !== null || payload.manufacturingDate === null || payload.manufacturingDate === "") {
    item.manufacturing_date = mfgDate;
  }
  if (expDate !== null) {
    item.expiry_date = expDate;
  }
  if (purchaseDate !== null) {
    item.purchase_date = purchaseDate;
  }

  // Re-validate date order against combined old/new values
  if (item.manufacturing_date && item.expiry_date) {
    if (toDhakaCalendarDate(item.expiry_date) < toDhakaCalendarDate(item.manufacturing_date)) {
      const err = new Error("Expiry Date cannot be earlier than Manufacturing Date.");
      err.statusCode = 422;
      throw err;
    }
  }

  if (payload.supplierName !== undefined) item.supplier_name = String(payload.supplierName).trim();
  if (payload.supplierContact !== undefined) item.supplier_contact = String(payload.supplierContact).trim();
  if (payload.imageUrl !== undefined || payload.image_url !== undefined) {
    item.image_url = String(payload.imageUrl ?? payload.image_url ?? "").trim();
  }
  if (payload.barcode !== undefined) item.barcode = String(payload.barcode).trim();
  if (payload.notes !== undefined) item.notes = String(payload.notes).trim();
  if (payload.reorderLevel !== undefined) item.reorder_level = Math.max(0, Number(payload.reorderLevel) || 20);
  item.last_updated_by = userId;

  // Update linked medicine metadata if edited & non-empty
  const med = item.medicine_id;
  if (med && typeof med.save === "function") {
    let medDirty = false;
    if (payload.medicineName && payload.medicineName.trim()) {
      med.brand_name = payload.medicineName.trim();
      medDirty = true;
    }
    if (payload.genericName !== undefined) {
      med.generic_name = String(payload.genericName).trim() || med.generic_name;
      medDirty = true;
    }
    if (payload.manufacturer !== undefined && String(payload.manufacturer).trim()) {
      med.manufacturer = String(payload.manufacturer).trim();
      medDirty = true;
    }
    if (payload.category) {
      med.category = normalizeCategory(payload.category);
      medDirty = true;
    }
    if (payload.dosageForm) {
      med.dosage_form = normalizeDosageForm(payload.dosageForm);
      medDirty = true;
    }
    if (payload.strength !== undefined) {
      med.strength = String(payload.strength).trim();
      medDirty = true;
    }
    if (medDirty) await med.save();
  }

  await item.save();

  await InventoryAudit.create({
    pharmacyId,
    inventoryId: item._id,
    medicineId: item.medicine_id?._id || item.medicine_id,
    userId,
    action: item.stock_quantity !== prevQty ? "STOCK_UPDATED" : "MEDICINE_UPDATED",
    previousQuantity: prevQty,
    newQuantity: item.stock_quantity,
    batchNumber: item.batch_number,
    reason: payload.reason || "Batch inventory details updated"
  });

  const refreshed = await PharmacyInventory.findById(item._id).populate("medicine_id").lean();
  return serializeInventoryBatch(refreshed);
}

/**
 * Remove a batch safely with audit record and ownership check.
 */
async function deleteInventoryBatch(pharmacyId, inventoryId, userId) {
  const item = await PharmacyInventory.findOne({
    _id: inventoryId,
    pharmacy_id: pharmacyId,
    is_active: true
  });
  if (!item) {
    const err = new Error("Inventory batch not found for your pharmacy");
    err.statusCode = 404;
    throw err;
  }

  if ((item.reserved_quantity || 0) > 0) {
    const err = new Error("Cannot delete a batch that has active reserved customer orders.");
    err.statusCode = 409;
    throw err;
  }

  const prevQty = item.stock_quantity || 0;
  item.is_active = false;
  item.in_stock = false;
  item.stock_quantity = 0;
  item.last_updated_by = userId;
  await item.save();

  await InventoryAudit.create({
    pharmacyId,
    inventoryId: item._id,
    medicineId: item.medicine_id,
    userId,
    action: "STOCK_REMOVED",
    previousQuantity: prevQty,
    newQuantity: 0,
    batchNumber: item.batch_number,
    reason: "Batch removed by pharmacy owner"
  });

  // Mark pending expiry notifications for removed batch as read so dashboard bell doesn't show stale items
  await ExpiryNotification.updateMany(
    { inventoryId: item._id, readStatus: false },
    { $set: { readStatus: true, readAt: new Date() } }
  );

  return true;
}

/**
 * Get dedicated expiry warning summary and actionable batches for Medicine Corner.
 */
async function getExpiryOverview(pharmacyId) {
  const docs = await PharmacyInventory.find({
    pharmacy_id: pharmacyId,
    is_active: true,
    expiry_date: { $ne: null }
  })
    .populate("medicine_id")
    .lean();

  const serialized = docs.map(serializeInventoryBatch);

  const summary = {
    safeCount: 0,
    warning30Count: 0,
    expiringSoonCount: 0,
    critical15Count: 0,
    urgentCount: 0,
    expiredCount: 0,
    warningBatchesCount: 0
  };

  const warningBatches = [];

  for (const b of serialized) {
    switch (b.expiryStatus) {
      case "safe":
        summary.safeCount++;
        break;
      case "warning_30":
        summary.warning30Count++;
        warningBatches.push(b);
        break;
      case "expiring_soon":
        summary.expiringSoonCount++;
        warningBatches.push(b);
        break;
      case "critical_15":
        summary.critical15Count++;
        warningBatches.push(b);
        break;
      case "urgent":
        summary.urgentCount++;
        warningBatches.push(b);
        break;
      case "expired":
        summary.expiredCount++;
        warningBatches.push(b);
        break;
      default:
        break;
    }
  }

  warningBatches.sort((a, b) => (a.remainingDays ?? 9999) - (b.remainingDays ?? 9999));
  summary.warningBatchesCount = warningBatches.length;

  return {
    summary,
    warnings: warningBatches
  };
}

module.exports = {
  normalizeCategory,
  normalizeDosageForm,
  resolveOwnerPharmacy,
  storeMedicinePackagingImage,
  serializeInventoryBatch,
  findOrCreateMedicine,
  validateBatchPayload,
  listInventory,
  createOrMergeBatch,
  updateInventoryBatch,
  deleteInventoryBatch,
  getExpiryOverview
};
