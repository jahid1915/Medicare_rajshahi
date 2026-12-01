const router = require("express").Router();
const { protect, authorize } = require("../middleware/auth");
const c = require("../controllers/portalController");
const stockImport = require("../controllers/inventoryImportController");
const upload = require("multer")({
  storage: require("multer").memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 2 },
});
const reportUpload = require("multer")({
  storage: require("multer").memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 10 },
});
router.use(protect, (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.get("/account", c.account);
router.patch("/account", c.updateAccount);
router.get("/patient/summary", authorize("patient"), c.patientSummary);
router.get("/patient/timeline", authorize("patient"), c.timeline);
router.get("/patient/diagnostic-tests", authorize("patient"), c.patientDiagnosticTests);
router.get("/patient/:collection", authorize("patient"), c.patientList);
router.get("/diagnostic-tests/:bookingId/report", c.downloadDiagnosticReport);
router.get(
  "/hospital/diagnostic-bookings",
  authorize("hospital_admin", "hospital_management", "lab_tech", "radiology_tech", "receptionist", "super_admin"),
  c.hospitalDiagnosticBookings
);
router.post(
  "/hospital/diagnostic-bookings/:bookingId/report",
  authorize("hospital_admin", "hospital_management", "lab_tech", "radiology_tech", "receptionist", "super_admin"),
  reportUpload.single("file"),
  c.sendDiagnosticReport
);
router.post("/patient/trips", authorize("patient"), c.requestTrip);
router.patch("/trips/:id", authorize("patient", "ambulance_op"), c.updateTrip);
router.get(
  "/doctor/summary",
  authorize("doctor", "specialist_doctor"),
  c.doctorSummary,
);
router.get(
  "/doctor/calendar",
  authorize("doctor", "specialist_doctor"),
  c.doctorCalendar,
);
router.get(
  "/doctor/:collection",
  authorize("doctor", "specialist_doctor"),
  c.doctorList,
);
router.patch(
  "/doctor/appointments/:id",
  authorize("doctor", "specialist_doctor"),
  c.doctorAppointment,
);
router.post(
  "/doctor/notes",
  authorize("doctor", "specialist_doctor"),
  c.doctorNote,
);
router.patch(
  "/doctor/profile",
  authorize("doctor", "specialist_doctor"),
  c.doctorProfile,
);
router.post(
  "/doctor/schedule",
  authorize("doctor", "specialist_doctor"),
  c.schedule,
);
router.get(
  "/pharmacy/summary",
  authorize("pharmacy_owner", "pharmacist"),
  c.pharmacySummary,
);
router.get(
  "/pharmacy/stock-export",
  authorize("pharmacy_owner", "pharmacist"),
  stockImport.export,
);
router.post(
  "/pharmacy/import/preview",
  authorize("pharmacy_owner", "pharmacist"),
  upload.single("file"),
  stockImport.preview,
);
router.post(
  "/pharmacy/import/:jobId/confirm",
  authorize("pharmacy_owner", "pharmacist"),
  stockImport.confirm,
);
router.get(
  "/pharmacy/:collection",
  authorize("pharmacy_owner", "pharmacist"),
  c.pharmacyList,
);
router.put(
  "/pharmacy/inventory",
  authorize("pharmacy_owner", "pharmacist"),
  c.inventory,
);
router.patch(
  "/pharmacy/profile/:id",
  authorize("pharmacy_owner", "pharmacist"),
  c.pharmacyProfile,
);
router.get("/ambulance/summary", authorize("ambulance_op"), c.ambulanceSummary);
router.get("/ambulance/trips", authorize("ambulance_op"), c.ambulanceTrips);
router.put("/ambulance/vehicle", authorize("ambulance_op"), c.vehicle);
module.exports = router;
