const express = require("express");
const router = express.Router();
const {
  initiateSslCommerzPayment,
  initiateDiagnosticSslCommerzPayment,
  initiateServiceBookingPayment,
  handleSslCommerzIpn,
  handleSslCommerzSuccess,
  handleSslCommerzFail,
  handleSslCommerzCancel,
  renderSandboxCheckout,
  getPayment,
  getAllTransactions,
  transitionPaymentStatus,
  createPayment,
  handleWebhook
} = require("../controllers/paymentController");
const { protect, optionalAuth, authorize } = require("../middleware/auth");
const { paymentLimiter } = require("../middleware/rateLimiter");
const { adminSession, passwordChanged, reauthenticate } = require('../middleware/adminSecurity');

// ─── SSLCOMMERZ Gateway Callbacks (Public: called by SSLCOMMERZ or browser POST/GET redirects) ───
router.post("/sslcommerz/ipn",     handleSslCommerzIpn);
router.route("/sslcommerz/success").post(handleSslCommerzSuccess).get(handleSslCommerzSuccess);
router.route("/sslcommerz/fail").post(handleSslCommerzFail).get(handleSslCommerzFail);
router.route("/sslcommerz/cancel").post(handleSslCommerzCancel).get(handleSslCommerzCancel);
router.get("/sslcommerz/sandbox-checkout", renderSandboxCheckout);

// Diagnostic & generic healthcare service checkout (Diagnostics, Hospital Beds, Ambulance, Blood Bank)
router.post("/sslcommerz/diagnostic-initiate", paymentLimiter, optionalAuth, initiateDiagnosticSslCommerzPayment);
router.post("/sslcommerz/service-initiate",    paymentLimiter, optionalAuth, initiateServiceBookingPayment);

// Legacy Webhook alias
router.post("/webhook", handleWebhook);

// ─── Protected Routes (JWT required) ─────────────────────────────────────────
router.use(protect);

// Patient initiates SSLCOMMERZ checkout
router.post("/sslcommerz/initiate", paymentLimiter, initiateSslCommerzPayment);

// Standard payment creation & tracking
router.post("/create", paymentLimiter, createPayment);
router.get("/:id", getPayment);

// Admin transaction monitoring
router.get("/", authorize("super_admin", "compliance_auditor"), getAllTransactions);
router.patch("/:id/transition", authorize("super_admin"), adminSession, passwordChanged, paymentLimiter, reauthenticate, transitionPaymentStatus);

module.exports = router;
