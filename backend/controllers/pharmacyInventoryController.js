const mongoose = require("mongoose");
const crypto = require("crypto");
const InventoryAudit = require("../models/InventoryAudit");
const ExpiryNotification = require("../models/ExpiryNotification");
const {
  resolveOwnerPharmacy,
  storeMedicinePackagingImage,
  listInventory,
  createOrMergeBatch,
  updateInventoryBatch,
  deleteInventoryBatch,
  getExpiryOverview,
  serializeInventoryBatch
} = require("../services/pharmacyInventoryService");
const pharmacyExcelService = require("../services/pharmacyExcelService");
const { scanMedicineImages } = require("../services/medicineScannerService");
const {
  getOrCreatePreferences,
  runExpiryMonitorSweep,
  updatePharmacyPreferences
} = require("../services/expiryMonitorService");
const PharmacyInventory = require("../models/PharmacyInventory");
const { successResponse, errorResponse } = require("../utils/responseHelper");

// Bounded in-memory cache of staged Excel previews (TTL 20 mins, max 100 previews)
const batchImportCache = new Map();

function ensureValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

async function requirePharmacy(req, res) {
  const requestedId = req.query.pharmacyId || req.body?.pharmacyId || null;
  const pharmacy = await resolveOwnerPharmacy(req.user, requestedId);
  if (!pharmacy) {
    errorResponse(res, "No authorized pharmacy is linked to your account.", 403, "PHARMACY_ACCESS_DENIED");
    return null;
  }
  return pharmacy;
}

// ─── Inventory CRUD (Batch-Aware) ────────────────────────────────────────────

exports.getInventory = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;
    const data = await listInventory(pharmacy._id, req.query);
    return successResponse(res, { ...data, pharmacy: { _id: pharmacy._id, name: pharmacy.name } }, "Inventory retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getInventoryById = async (req, res, next) => {
  try {
    if (!ensureValidObjectId(req.params.id)) {
      return errorResponse(res, "Invalid inventory batch ID", 400, "INVALID_ID");
    }
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;

    const item = await PharmacyInventory.findOne({
      _id: req.params.id,
      pharmacy_id: pharmacy._id,
      is_active: true
    })
      .populate("medicine_id")
      .lean();

    if (!item) {
      return errorResponse(res, "Inventory batch not found", 404, "NOT_FOUND");
    }

    const history = await InventoryAudit.find({
      pharmacyId: pharmacy._id,
      $or: [{ inventoryId: item._id }, { medicineId: item.medicine_id?._id || item.medicine_id, batchNumber: item.batch_number }]
    })
      .sort({ timestamp: -1 })
      .limit(30)
      .lean();

    return successResponse(
      res,
      { batch: serializeInventoryBatch(item), history },
      "Batch details retrieved"
    );
  } catch (err) {
    next(err);
  }
};

exports.createInventory = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;

    const payload = { ...req.body };
    if (req.file && req.file.buffer) {
      payload.imageUrl = await storeMedicinePackagingImage(req.file.buffer, req.file.mimetype, "manual");
    }

    const userId = req.user._id || req.user.id;
    const result = await createOrMergeBatch(pharmacy._id, userId, payload);
    return successResponse(
      res,
      result,
      result.merged ? "Existing batch quantity updated" : "Medicine batch added to inventory",
      result.merged ? 200 : 201
    );
  } catch (err) {
    if (err.code === "DUPLICATE_BATCH") {
      return res.status(409).json({
        success: false,
        code: "DUPLICATE_BATCH",
        message: err.message,
        existingBatch: err.existingBatch
      });
    }
    next(err);
  }
};

exports.updateInventory = async (req, res, next) => {
  try {
    if (!ensureValidObjectId(req.params.id)) {
      return errorResponse(res, "Invalid inventory batch ID", 400, "INVALID_ID");
    }
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;

    const payload = { ...req.body };
    if (req.file && req.file.buffer) {
      payload.imageUrl = await storeMedicinePackagingImage(req.file.buffer, req.file.mimetype, "manual-edit");
    }

    const userId = req.user._id || req.user.id;
    const batch = await updateInventoryBatch(pharmacy._id, req.params.id, userId, payload);
    return successResponse(res, { batch }, "Inventory batch updated");
  } catch (err) {
    next(err);
  }
};

exports.deleteInventory = async (req, res, next) => {
  try {
    if (!ensureValidObjectId(req.params.id)) {
      return errorResponse(res, "Invalid inventory batch ID", 400, "INVALID_ID");
    }
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;

    const userId = req.user._id || req.user.id;
    await deleteInventoryBatch(pharmacy._id, req.params.id, userId);
    return successResponse(res, null, "Inventory batch deleted");
  } catch (err) {
    next(err);
  }
};

// ─── Excel / CSV Bulk Import (Preview, Inline Edit Validation, Confirm, Template) ─

exports.downloadImportTemplate = async (req, res, next) => {
  try {
    const buffer = pharmacyExcelService.buildInventoryTemplateWorkbook();
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", 'attachment; filename="niramoy-medicine-inventory-template.xlsx"');
    res.setHeader("Content-Length", buffer.length);
    return res.end(buffer);
  } catch (err) {
    next(err);
  }
};

exports.previewInventoryImport = async (req, res, next) => {
  try {
    if (!req.file || !req.file.buffer) {
      return errorResponse(res, "Please attach an .xlsx, .xls, or .csv file.", 422, "MISSING_FILE");
    }
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;

    const parsed = await pharmacyExcelService.parseBatchImportFile(
      req.file.buffer,
      req.file.originalname,
      pharmacy._id
    );

    const previewId = `invimp_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    const now = Date.now();
    for (const [k, v] of batchImportCache) {
      if (v.expiresAt < now) batchImportCache.delete(k);
    }
    if (batchImportCache.size >= 100) {
      const oldestKey = batchImportCache.keys().next().value;
      if (oldestKey) batchImportCache.delete(oldestKey);
    }

    const userId = String(req.user._id || req.user.id);
    batchImportCache.set(previewId, {
      ownerId: userId,
      pharmacyId: String(pharmacy._id),
      rows: parsed.rows,
      expiresAt: now + 20 * 60 * 1000
    });

    return successResponse(
      res,
      {
        previewId,
        ...parsed
      },
      "Spreadsheet parsed. Review valid rows and fix any flagged errors before importing."
    );
  } catch (err) {
    next(err);
  }
};

exports.confirmInventoryImport = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;
    const userId = req.user._id || req.user.id;

    const { previewId, rows: submittedRows, duplicateMode = "merge_quantity", importValidOnly = false } = req.body;

    let candidateRows = null;
    if (Array.isArray(submittedRows) && submittedRows.length > 0) {
      candidateRows = submittedRows;
    } else if (previewId && batchImportCache.has(previewId)) {
      const cached = batchImportCache.get(previewId);
      if (cached.ownerId !== String(userId) || cached.pharmacyId !== String(pharmacy._id) || cached.expiresAt < Date.now()) {
        return errorResponse(res, "Import preview expired or belongs to another account.", 409, "INVALID_PREVIEW");
      }
      candidateRows = cached.rows;
    } else {
      return errorResponse(res, "No validated import rows or previewId provided.", 422, "MISSING_ROWS");
    }

    const revalidated = await pharmacyExcelService.revalidateBatchRows(candidateRows, pharmacy._id);

    if (revalidated.invalidCount > 0 && !importValidOnly) {
      return res.status(422).json({
        success: false,
        code: "INVALID_IMPORT_ROWS",
        message: `${revalidated.invalidCount} row(s) contain validation errors. Correct them or choose to import only valid rows.`,
        data: revalidated
      });
    }

    if (revalidated.validCount === 0) {
      return errorResponse(res, "No valid rows available to import.", 422, "NO_VALID_ROWS");
    }

    let insertedCount = 0;
    let mergedCount = 0;
    let skippedDuplicateCount = 0;
    const importedBatches = [];

    for (const row of revalidated.validRows) {
      if (row.duplicateInDb && duplicateMode === "skip") {
        skippedDuplicateCount++;
        continue;
      }

      const resBatch = await createOrMergeBatch(pharmacy._id, userId, {
        ...row,
        source: "excel",
        verificationStatus: "verified",
        duplicateResolution: duplicateMode === "replace" ? "replace" : "merge_quantity",
        reason: "Bulk Excel/CSV inventory import"
      });
      if (resBatch.merged) mergedCount++;
      else insertedCount++;
      importedBatches.push(resBatch.batch);
    }

    if (previewId) batchImportCache.delete(previewId);

    return successResponse(
      res,
      {
        totalSubmitted: revalidated.totalRows,
        validProcessed: revalidated.validCount,
        invalidSkipped: revalidated.invalidCount,
        insertedCount,
        mergedCount,
        skippedDuplicateCount,
        importedBatches
      },
      `Import completed: ${insertedCount} new batch(es) added, ${mergedCount} batch(es) updated.`
    );
  } catch (err) {
    next(err);
  }
};

// ─── AI Medicine Package Scanner ─────────────────────────────────────────────

exports.scanMedicinePackage = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;

    const files = Array.isArray(req.files) ? req.files : req.file ? [req.file] : [];
    if (files.length === 0) {
      return errorResponse(res, "Please capture or upload at least one medicine image.", 422, "NO_IMAGE");
    }

    const result = await scanMedicineImages(files);
    return successResponse(
      res,
      result,
      "Package analyzed. Please verify or correct all fields before adding to inventory."
    );
  } catch (err) {
    next(err);
  }
};

exports.confirmScannedMedicine = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;
    const userId = req.user._id || req.user.id;

    const payload = {
      ...req.body,
      source: "ai_scan",
      verificationStatus: "owner_verified",
      reason: req.body.reason || "Confirmed from AI Medicine Scanner"
    };

    const result = await createOrMergeBatch(pharmacy._id, userId, payload);
    return successResponse(
      res,
      result,
      result.merged
        ? "Verified AI scan merged into existing batch"
        : "Verified medicine batch saved to inventory",
      result.merged ? 200 : 201
    );
  } catch (err) {
    if (err.code === "DUPLICATE_BATCH") {
      return res.status(409).json({
        success: false,
        code: "DUPLICATE_BATCH",
        message: err.message,
        existingBatch: err.existingBatch
      });
    }
    next(err);
  }
};

// ─── Expiry Monitoring Endpoints ───────────────────────────────────────────────

exports.getExpiryWarnings = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;
    const overview = await getExpiryOverview(pharmacy._id);
    return successResponse(res, overview, "Expiry overview retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getExpirySummary = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;
    const overview = await getExpiryOverview(pharmacy._id);
    return successResponse(res, overview.summary, "Expiry summary retrieved");
  } catch (err) {
    next(err);
  }
};

exports.runExpiryCheckNow = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;
    const sweep = await runExpiryMonitorSweep({ pharmacyId: pharmacy._id });
    const overview = await getExpiryOverview(pharmacy._id);
    return successResponse(res, { sweep, ...overview }, "Expiry check completed");
  } catch (err) {
    next(err);
  }
};

// ─── Pharmacy Owner Notifications & Preferences ────────────────────────────────

exports.getPharmacyNotifications = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;

    const { unreadOnly, warningType, page = 1, limit = 25 } = req.query;
    const filter = { pharmacyId: pharmacy._id };
    if (unreadOnly === "true") filter.readStatus = false;
    if (warningType && ["30_day", "15_day", "expired"].includes(warningType)) {
      filter.warningType = warningType;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));

    const [total, unreadCount, notifications] = await Promise.all([
      ExpiryNotification.countDocuments(filter),
      ExpiryNotification.countDocuments({ pharmacyId: pharmacy._id, readStatus: false }),
      ExpiryNotification.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean()
    ]);

    return successResponse(
      res,
      {
        notifications,
        unreadCount,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.max(1, Math.ceil(total / limitNum))
        }
      },
      "Pharmacy notifications retrieved"
    );
  } catch (err) {
    next(err);
  }
};

exports.getUnreadNotificationCount = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;
    const unreadCount = await ExpiryNotification.countDocuments({
      pharmacyId: pharmacy._id,
      readStatus: false
    });
    return successResponse(res, { unreadCount }, "Unread count retrieved");
  } catch (err) {
    next(err);
  }
};

exports.markPharmacyNotificationRead = async (req, res, next) => {
  try {
    if (!ensureValidObjectId(req.params.id)) {
      return errorResponse(res, "Invalid notification ID", 400, "INVALID_ID");
    }
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;

    const notif = await ExpiryNotification.findOneAndUpdate(
      { _id: req.params.id, pharmacyId: pharmacy._id },
      { $set: { readStatus: true, readAt: new Date() } },
      { new: true }
    );

    if (!notif) {
      return errorResponse(res, "Notification not found for your pharmacy", 404, "NOT_FOUND");
    }

    const unreadCount = await ExpiryNotification.countDocuments({
      pharmacyId: pharmacy._id,
      readStatus: false
    });

    return successResponse(res, { notification: notif, unreadCount }, "Notification marked as read");
  } catch (err) {
    next(err);
  }
};

exports.markAllPharmacyNotificationsRead = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;

    await ExpiryNotification.updateMany(
      { pharmacyId: pharmacy._id, readStatus: false },
      { $set: { readStatus: true, readAt: new Date() } }
    );

    return successResponse(res, { unreadCount: 0 }, "All notifications marked as read");
  } catch (err) {
    next(err);
  }
};

exports.getNotificationPreferences = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;
    const preferences = await getOrCreatePreferences(pharmacy);
    return successResponse(res, {
      preferences,
      gatewayStatus: {
        emailConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
        whatsappConfigured: Boolean(
          (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) ||
            (process.env.WHATSAPP_INSTANCE_ID && process.env.WHATSAPP_API_KEY) ||
            (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN)
        )
      }
    }, "Notification preferences retrieved");
  } catch (err) {
    next(err);
  }
};

exports.saveNotificationPreferences = async (req, res, next) => {
  try {
    const pharmacy = await requirePharmacy(req, res);
    if (!pharmacy) return;
    const userId = req.user._id || req.user.id;
    const preferences = await updatePharmacyPreferences(pharmacy, userId, req.body);
    return successResponse(res, { preferences }, "Notification preferences saved");
  } catch (err) {
    next(err);
  }
};
