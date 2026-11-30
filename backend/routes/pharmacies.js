const express = require("express");
const router = express.Router();
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const {
  getPharmacies,
  getPharmacyAreas,
  getDirectoryReport,
  getPharmacyById,
  getMyPharmacy,
  createPharmacy,
  updatePharmacy,
  getPharmacyInventory,
  addInventoryItem,
  deleteInventoryItem,
  importExcelPreview,
  confirmExcelImport,
  exportExcel,
  bulkUpdateStock,
  getPharmacyAnalytics,
  checkPrescriptionAvailability,
  getPharmacyReviews,
  createPharmacyReview
} = require("../controllers/pharmacyController");
const invCtrl = require("../controllers/pharmacyInventoryController");
const { protect, authorize, ownPharmacyOnly } = require("../middleware/auth");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (allowed.includes((file.mimetype || "").toLowerCase())) {
      cb(null, true);
    } else {
      const err = new Error("Only JPEG, PNG, and WebP medicine images are supported.");
      err.statusCode = 422;
      cb(err);
    }
  }
});

const spreadsheetUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/\.(xlsx|xls|csv)$/i.test(file.originalname || "")) {
      cb(null, true);
    } else {
      const err = new Error("Only .xlsx, .xls, and .csv files are supported.");
      err.statusCode = 422;
      cb(err);
    }
  }
});

const aiScanLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyGenerator: (req) => String(req.user?._id || req.ip || "anon"),
  validate: { trustProxy: false, xForwardedForHeader: false },
  message: { success: false, message: "Too many AI scan requests. Please wait a few minutes.", code: "RATE_LIMITED" }
});

const pharmacyStaff = [protect, authorize("pharmacy_owner", "pharmacist", "super_admin")];

// ─── Public Routes ───
router.get("/", getPharmacies);
router.get("/areas", getPharmacyAreas);
router.get("/availability/by-prescription/:id", protect, checkPrescriptionAvailability);

// ─── Protected Routes (Staff / Pharmacy Owner) ───
router.get("/admin/directory-report", protect, authorize("super_admin"), getDirectoryReport);
router.get("/my-pharmacy",  protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), getMyPharmacy);
router.get("/analytics",    protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), getPharmacyAnalytics);
router.get("/export",       protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), exportExcel);

// Excel Import
router.post("/import/preview", protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), upload.single("file"), importExcelPreview);
router.post("/import/confirm", protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), confirmExcelImport);
router.post("/import",         protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), upload.single("file"), importExcelPreview);

// Bulk updates
router.post("/inventory/bulk-update", protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), bulkUpdateStock);

// ─── Medicine Corner: Batch-Aware Inventory, Excel Bulk Import, AI Scanner, Expiry & Notifications ───
router.get("/inventory/import/template", ...pharmacyStaff, invCtrl.downloadImportTemplate);
router.post("/inventory/import/preview", ...pharmacyStaff, spreadsheetUpload.single("file"), invCtrl.previewInventoryImport);
router.post("/inventory/import/confirm", ...pharmacyStaff, invCtrl.confirmInventoryImport);

router.post("/inventory/scan", ...pharmacyStaff, aiScanLimiter, imageUpload.array("images", 5), invCtrl.scanMedicinePackage);
router.post("/inventory/scan/confirm", ...pharmacyStaff, invCtrl.confirmScannedMedicine);

router.get("/inventory/expiry/summary", ...pharmacyStaff, invCtrl.getExpirySummary);
router.get("/inventory/expiry", ...pharmacyStaff, invCtrl.getExpiryWarnings);
router.post("/inventory/expiry/check-now", ...pharmacyStaff, invCtrl.runExpiryCheckNow);

router.get("/inventory", ...pharmacyStaff, invCtrl.getInventory);
router.post("/inventory", ...pharmacyStaff, imageUpload.single("image"), invCtrl.createInventory);
router.get("/inventory/:id", ...pharmacyStaff, invCtrl.getInventoryById);
router.put("/inventory/:id", ...pharmacyStaff, imageUpload.single("image"), invCtrl.updateInventory);
router.delete("/inventory/:id", ...pharmacyStaff, invCtrl.deleteInventory);

router.get("/notifications/unread-count", ...pharmacyStaff, invCtrl.getUnreadNotificationCount);
router.patch("/notifications/read-all", ...pharmacyStaff, invCtrl.markAllPharmacyNotificationsRead);
router.get("/notifications/preferences", ...pharmacyStaff, invCtrl.getNotificationPreferences);
router.put("/notifications/preferences", ...pharmacyStaff, invCtrl.saveNotificationPreferences);
router.patch("/notifications/:id/read", ...pharmacyStaff, invCtrl.markPharmacyNotificationRead);
router.get("/notifications", ...pharmacyStaff, invCtrl.getPharmacyNotifications);

// Specific Pharmacy Endpoints
router.get("/:id", getPharmacyById);
router.get("/:id/inventory", getPharmacyInventory);
router.get("/:id/reviews", getPharmacyReviews);
router.post("/:id/reviews", protect, createPharmacyReview);

router.post("/",            protect, authorize("pharmacy_owner", "super_admin"), createPharmacy);
router.patch("/:id",        protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), ownPharmacyOnly, updatePharmacy);
router.put("/:id",          protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), ownPharmacyOnly, updatePharmacy);
router.post("/:id/inventory", protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), ownPharmacyOnly, addInventoryItem);
router.delete("/:id/inventory/:itemId", protect, authorize("pharmacy_owner", "pharmacist", "super_admin"), ownPharmacyOnly, deleteInventoryItem);

module.exports = router;
