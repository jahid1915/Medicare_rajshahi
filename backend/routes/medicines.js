const express = require("express");
const router = express.Router();
const {
  getMedicines,
  getMedicineById,
  getCategories,
  createMedicine,
  getAlternatives,
  serveMedicineImage,
  checkMedicineSafety
} = require("../controllers/medicineController");
const {
  upload,
  uploadAndAnalyzePrescription,
  rematchMedicines,
  getClinicalAlternatives
} = require("../controllers/prescriptionOcrController");
const { protect, authorize, optionalAuth } = require("../middleware/auth");

// Public permanent image storage retrieval
router.get("/storage/*", serveMedicineImage);
router.get("/images/:categorySlug/:medicineSlug/:filename", serveMedicineImage);

// Smart Prescription Upload, OCR and matching routes
router.post("/prescription/upload-scan", optionalAuth, upload.single("prescription"), uploadAndAnalyzePrescription);
router.post("/prescription/rematch", optionalAuth, rematchMedicines);

// Public catalog routes
router.post("/safety-check", checkMedicineSafety);
router.get("/", getMedicines);
router.get('/search', getMedicines);
router.get(["/meta/categories", "/categories"], getCategories);
router.get("/:id", getMedicineById);
router.get('/:id/alternatives', getAlternatives);
router.get('/:id/clinical-alternatives', getClinicalAlternatives);

// Protected (super_admin, pharmacy_owner, pharmacist)
router.post("/", protect, authorize("super_admin"), createMedicine);

module.exports = router;
