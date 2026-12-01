const express = require("express");
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getPharmacyOrders,
  getOrderById,
  updateOrderStatus,
  updateOrderTracking,
  getTransferCandidates,
  transferOrder,
  verifyPrescription,
  cancelOrder,
  downloadOrderBillingPdf
} = require("../controllers/pharmacyOrderController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect); // All pharmacy order endpoints require authentication

// Patient routes
router.post("/", createOrder);
router.get("/my-orders", getMyOrders);

// Pharmacy admin routes
router.get("/pharmacy/:pharmacyId", authorize("pharmacy_owner", "pharmacist", "super_admin"), getPharmacyOrders);
router.patch("/:id/status", authorize("pharmacy_owner", "pharmacist", "super_admin"), updateOrderStatus);
router.patch("/:id/tracking", authorize("pharmacy_owner", "pharmacist", "super_admin"), updateOrderTracking);
router.get("/:id/transfer-candidates", authorize("pharmacy_owner", "pharmacist", "super_admin"), getTransferCandidates);
router.post("/:id/transfer", authorize("pharmacy_owner", "pharmacist", "super_admin"), transferOrder);
router.patch("/:id/verify-prescription", authorize("pharmacy_owner", "pharmacist", "super_admin"), verifyPrescription);

// Shared
router.get("/:id/pdf", downloadOrderBillingPdf);
router.get("/:id", getOrderById);
router.patch("/:id/cancel", cancelOrder);

module.exports = router;
