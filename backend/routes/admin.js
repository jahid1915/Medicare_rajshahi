const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiter");

// Admin Auth Controller
const {
  adminLogin,
  adminGetMe,
  adminLogout,
  adminChangePassword,
  adminRefresh
} = require("../controllers/adminAuthController");

// Admin CRUD Controller
const admin = require("../controllers/adminController");
const { adminSession, passwordChanged, reauthenticate } = require('../middleware/adminSecurity');

// ═══════════════════════════════════════════════════════════════════════════
// ADMIN AUTH ROUTES (no auth required for login or token refresh)
// ═══════════════════════════════════════════════════════════════════════════
router.post("/auth/login", authLimiter, adminLogin);
router.post("/auth/refresh", authLimiter, adminRefresh);

// ═══════════════════════════════════════════════════════════════════════════
// ALL ROUTES BELOW REQUIRE: protect + super_admin role
// ═══════════════════════════════════════════════════════════════════════════
router.use(protect);
router.use(authorize("super_admin", "compliance_auditor"));
router.use(adminSession);

// Admin profile
router.get("/auth/me", adminGetMe);
router.post("/auth/logout", adminLogout);
router.put("/auth/change-password", authLimiter, adminChangePassword);
router.use(passwordChanged);
router.use('/catalog', require('./catalogAdmin'));
router.get('/vehicle-documents/:vehicleId', require('../controllers/healthController').adminVehicleDocuments);
router.get('/vehicle-documents/:vehicleId/:recordId/file', require('../controllers/healthController').adminVehicleFile);
const consoleController = require('../controllers/adminConsoleController');
const accountInventoryController = require('../controllers/accountInventoryController');

// ── Secure Account Inventory (RBAC: super_admin & compliance_auditor) ─────────
router.get('/account-inventory', accountInventoryController.getInventory);
router.get('/account-inventory/export', accountInventoryController.exportInventory);
router.post('/account-inventory/sync', authorize('super_admin'), accountInventoryController.syncInventory);

router.get('/overview', consoleController.overview);
router.get('/fee-policies', consoleController.policies);
router.post('/fee-policies/preview', authorize('super_admin'), consoleController.preview);
router.post('/fee-policies', authorize('super_admin'), authLimiter, reauthenticate, consoleController.createPolicy);
router.get('/platform-account', consoleController.account);
router.get('/video-consultations/analytics', require('../controllers/videoConsultationController').getAdminVideoAnalytics);
router.get('/exports/:collection', consoleController.export);
router.get('/records/:collection', consoleController.list);
router.get('/records/:collection/:id', consoleController.detail);
router.patch('/records/:collection/:id/status', authorize('super_admin'), authLimiter, reauthenticate, consoleController.setStatus);
router.patch('/records/:collection/:id/verification', authorize('super_admin'), authLimiter, reauthenticate, consoleController.verifyListing);
// Existing mutation routes retain compatibility but cannot bypass reauthentication.
router.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.body.role !== undefined) return res.status(422).json({ success: false, message: 'Role elevation is not supported by general account editing' });
  return authLimiter(req, res, () => reauthenticate(req, res, next));
});

// ── Dashboard ──────────────────────────────────────────────────────────────
router.get("/dashboard/stats", admin.getDashboardStats);

// ── User Management ────────────────────────────────────────────────────────
router.get("/users", admin.getUsers);
router.get("/users/:id", admin.getUserById);
router.put("/users/:id", authorize("super_admin"), admin.updateUser);
router.patch("/users/:id/toggle-status", authorize("super_admin"), admin.toggleUserStatus);

// ── Doctor Management ──────────────────────────────────────────────────────
router.get("/doctors", admin.getDoctors);
router.get("/doctors/:id", admin.getDoctorById);
router.post("/doctors", authorize("super_admin"), admin.createDoctor);
router.put("/doctors/:id", authorize("super_admin"), admin.updateDoctor);
router.patch("/doctors/:id/toggle-status", authorize("super_admin"), admin.toggleDoctorStatus);

// ── Hospital Management ────────────────────────────────────────────────────
router.get("/hospitals", admin.getHospitals);
router.get("/hospitals/:id", admin.getHospitalById);
router.post("/hospitals", authorize("super_admin"), admin.createHospital);
router.put("/hospitals/:id", authorize("super_admin"), admin.updateHospital);

// ── Pharmacy Management ────────────────────────────────────────────────────
router.get("/pharmacies", admin.getPharmacies);
router.get("/pharmacies/:id", admin.getPharmacyById);
router.post("/pharmacies", authorize("super_admin"), admin.createPharmacy);
router.put("/pharmacies/:id", authorize("super_admin"), admin.updatePharmacy);

// ── Medicine Management ────────────────────────────────────────────────────
router.get("/medicines", admin.getMedicines);
router.post("/medicines", authorize("super_admin"), admin.createMedicine);
router.put("/medicines/:id", authorize("super_admin"), admin.updateMedicine);

// ── Appointment Management ─────────────────────────────────────────────────
router.get("/appointments", admin.getAppointments);
router.get("/appointments/:id", admin.getAppointmentById);

// ── Payment Management ─────────────────────────────────────────────────────
router.get("/payments", admin.getPayments);
router.get("/payments/stats", admin.getPaymentStats);
router.get("/payments/:id", admin.getPaymentById);

// ── Audit Logs ─────────────────────────────────────────────────────────────
router.get("/audit-logs", admin.getAuditLogs);

// ── Notifications & OTP Logs ───────────────────────────────────────────────
router.get("/notifications", admin.getNotifications);
router.get("/otp-logs", admin.getOtpLogs);

module.exports = router;
