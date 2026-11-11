const express = require("express");
const router = express.Router();
const {
  getHospitals,
  getHospitalById,
  getDepartments,
  getHospitalResources,
  updateResourceAvailability,
  updateHospitalCoordinates,
  getDiagnosticTestCatalog,
  getDiagnosticCategories,
  updateCenterDiagnosticTests
} = require("../controllers/hospitalController");
const { protect, authorize, ownHospitalOnly } = require("../middleware/auth");

router.get("/tests/catalog", getDiagnosticTestCatalog);
router.get("/categories",    getDiagnosticCategories);
router.get("/",              getHospitals);
router.get("/departments",   getDepartments);
router.get("/:id",           getHospitalById);
router.get("/:hospitalId/resources", getHospitalResources);
router.get("/:hospitalId/resources/availability", getHospitalResources);

// Diagnostic Center Test Catalog Management
router.put(
  "/:id/tests",
  protect,
  authorize("hospital_admin", "hospital_management", "super_admin"),
  ownHospitalOnly,
  updateCenterDiagnosticTests
);

// Hospital admin or platform admin can update coordinates
router.patch(
  "/:id/coordinates",
  protect,
  authorize("hospital_admin", "hospital_management", "super_admin"),
  ownHospitalOnly,
  updateHospitalCoordinates
);

// Hospital admin or platform admin can update resources
router.patch(
  "/:hospitalId/resources/:resourceId",
  protect,
  authorize("hospital_admin", "hospital_management", "super_admin"),
  ownHospitalOnly,
  updateResourceAvailability
);

module.exports = router;
