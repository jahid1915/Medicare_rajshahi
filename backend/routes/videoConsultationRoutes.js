const express = require("express");
const router = express.Router();
const {
  getPatientBenefitStatus,
  getDoctorVideoConfig,
  bookVideoConsultationHandler,
  getMyVideoConsultations,
  getDoctorVideoConsultations,
  getVideoConsultationById,
  getRoomTokenHandler,
  completeConsultationHandler,
  cancelConsultationHandler,
  updateDoctorVideoSettings,
  getAdminVideoAnalytics,
  downloadVideoConsultationPdf
} = require("../controllers/videoConsultationController");
const { protect, authorize } = require("../middleware/auth");

// Public endpoints
router.get("/doctor/:doctorId", getDoctorVideoConfig);

// Authenticated endpoints
router.use(protect);

router.get("/benefit", getPatientBenefitStatus);
router.post("/book", bookVideoConsultationHandler);
router.get("/my", getMyVideoConsultations);
router.get("/doctor-schedule", getDoctorVideoConsultations);
router.patch("/doctor/settings", updateDoctorVideoSettings);

// Admin analytics
router.get("/admin/analytics", authorize("super_admin", "compliance_auditor"), getAdminVideoAnalytics);

// Specific consultation actions
router.get("/:id/pdf", downloadVideoConsultationPdf);
router.get("/:id", getVideoConsultationById);
router.post("/:id/room-token", getRoomTokenHandler);
router.post("/:id/complete", completeConsultationHandler);
router.post("/:id/cancel", cancelConsultationHandler);

module.exports = router;
