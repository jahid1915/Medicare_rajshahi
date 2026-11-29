const router = require("express").Router();
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const { protect, optionalAuth, authorize } = require("../middleware/auth");
const c = require("../controllers/healthController");
router.use((req, res, next) => {
  res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  next();
});
const publicLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const uploadLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 8, fieldSize: 8000 },
});
router.get("/network-info", c.getNetworkInfo);
router.post("/pass/landing", publicLimit, optionalAuth, c.landing);
router.post("/pass/emergency", publicLimit, c.emergencyView);
router.post(
  "/pass/request",
  publicLimit,
  protect,
  authorize("doctor", "specialist_doctor"),
  c.requestAccess,
);
router.post("/pass/read", publicLimit, protect, c.readShare);
router.all("/pass/files/:recordId", publicLimit, optionalAuth, c.sharedDownload);
router.get(
  "/provider/patients/:patientId/records",
  protect,
  authorize("doctor", "specialist_doctor"),
  c.providerRecords,
);
router.get(
  "/order-prescriptions/:orderId/file",
  protect,
  authorize("pharmacy_owner", "pharmacist"),
  c.orderPrescriptionFile,
);
router.get("/vehicle-documents", protect, authorize("ambulance_op"), c.records);
router.post(
  "/vehicle-documents",
  protect,
  authorize("ambulance_op"),
  uploadLimit,
  upload.single("file"),
  c.createRecord,
);
router.get(
  "/vehicle-documents/:recordId/file",
  protect,
  authorize("ambulance_op"),
  c.download,
);
router.delete(
  "/vehicle-documents/:recordId",
  protect,
  authorize("ambulance_op"),
  c.deleteRecord,
);
router.use(protect, authorize("patient"));
router.get("/passport", c.passport);
router.get("/summary/pdf", c.downloadHealthSummaryPdf);
router.post("/passport/regenerate-qr", c.regenerateQR);
router.patch("/passport/emergency-toggle", c.toggleEmergency);
router.get("/timeline", c.timeline);
router.post("/records/:recordId/ocr", c.ocrExtract);
router.get("/profile", c.profile);
router.patch("/profile", c.updateProfile);
router.get("/records", c.records);
router.post("/records", uploadLimit, upload.single("file"), c.createRecord);
router.delete("/records/:recordId", c.deleteRecord);
router.get("/records/:recordId/file", c.download);
router.get("/measurements", c.measurements);
router.post("/measurements", uploadLimit, c.addMeasurement);
router.delete("/measurements/:id", c.deleteMeasurement);
router.get("/shares", c.shares);
router.post("/shares", uploadLimit, c.createShare);
router.delete("/shares/:shareId", c.revoke);
router.get("/access-logs", c.accessLogs);
router.patch("/requests/:requestId", c.resolveRequest);
module.exports = router;
