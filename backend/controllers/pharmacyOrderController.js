const PharmacyOrder = require("../models/PharmacyOrder");
const Pharmacy = require("../models/Pharmacy");
const PharmacyInventory = require("../models/PharmacyInventory");
const Medicine = require("../models/Medicine");
const { successResponse, errorResponse, paginatedResponse } = require("../utils/responseHelper");

const isPharmacyOperator = (pharmacy, user) => Boolean(pharmacy && user && (
  user.role === "super_admin" ||
  String(pharmacy.owner_id || "") === String(user._id) ||
  String(pharmacy.owner_user_id || "") === String(user._id) ||
  String(pharmacy.ownerUserId || "") === String(user._id) ||
  String(pharmacy._id) === String(user.pharmacy_id || "")
));

const requireOrderPharmacyAccess = async (order, user, res) => {
  const pharmacy = await Pharmacy.findById(order.pharmacy_id)
    .select("owner_id owner_user_id ownerUserId")
    .lean();
  if (!isPharmacyOperator(pharmacy && { ...pharmacy, _id: order.pharmacy_id }, user)) {
    errorResponse(res, "Not authorized to manage this pharmacy order", 403, "FORBIDDEN");
    return false;
  }
  return true;
};

// POST /api/pharmacy-orders
exports.createOrder = require('../services/pharmacyOrderLifecycle').createOrder;

// GET /api/pharmacy-orders/my-orders
exports.getMyOrders = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = { patient_id: req.user._id };
    if (status && status !== "all") filter.status = status;

    const { attachInventoryAvailability, buildDefaultTracking } = require("../services/pharmacyOrderLifecycle");
    const total = await PharmacyOrder.countDocuments(filter);
    const rawOrders = await PharmacyOrder.find(filter)
      .populate("pharmacy_id", "name address phone area city")
      .populate("original_pharmacy_id", "name area phone")
      .populate("prescription_id", "prescription_number doctor_name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .lean();

    const orders = rawOrders.map((o) => ({
      ...o,
      tracking: buildDefaultTracking(o)
    }));

    return paginatedResponse(res, orders, total, page, limit, "Your orders fetched");
  } catch (err) {
    next(err);
  }
};

// GET /api/pharmacy-orders/pharmacy/:pharmacyId
exports.getPharmacyOrders = async (req, res, next) => {
  try {
    const { pharmacyId } = req.params;
    const { status, page = 1, limit = 20 } = req.query;

    const pharmacy = await Pharmacy.findById(pharmacyId);
    if (!pharmacy) return errorResponse(res, "Pharmacy not found", 404);

    const isOwner = (
      String(pharmacy.owner_id) === String(req.user._id) ||
      String(pharmacy.owner_user_id) === String(req.user._id) ||
      String(pharmacy.ownerUserId) === String(req.user._id) ||
      String(pharmacy._id) === String(req.user.pharmacy_id)
    );

    if (req.user.role !== "super_admin" && !isOwner) {
      return errorResponse(res, "Not authorized to view these orders", 403, "FORBIDDEN");
    }

    const filter = { pharmacy_id: pharmacyId };
    if (status && status !== "all") filter.status = status;

    const { attachInventoryAvailability } = require("../services/pharmacyOrderLifecycle");
    const total = await PharmacyOrder.countDocuments(filter);
    const rawOrders = await PharmacyOrder.find(filter)
      .populate("patient_id", "name email mobile phone")
      .populate("pharmacy_id", "name address phone area city")
      .populate("original_pharmacy_id", "name area phone")
      .populate("prescription_id", "prescription_number doctor_name file_url")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .lean();

    const orders = await attachInventoryAvailability(rawOrders);

    return paginatedResponse(res, orders, total, page, limit, "Pharmacy orders retrieved");
  } catch (err) {
    next(err);
  }
};

// GET /api/pharmacy-orders/:id
exports.getOrderById = async (req, res, next) => {
  try {
    const order = await PharmacyOrder.findById(req.params.id)
      .populate("pharmacy_id", "name address phone area city rating is_24_7 owner_id owner_user_id ownerUserId")
      .populate("patient_id", "name email mobile phone")
      .populate("prescription_id");

    if (!order) return errorResponse(res, "Order not found", 404);

    // Permission check
    const isPatient = String(order.patient_id?._id || order.patient_id) === String(req.user._id);
    const pharmacy = order.pharmacy_id;
    const isPharmacyOwner = pharmacy && (
      String(pharmacy.owner_id) === String(req.user._id) ||
      String(pharmacy.owner_user_id) === String(req.user._id) ||
      String(pharmacy.ownerUserId) === String(req.user._id) ||
      String(pharmacy._id) === String(req.user.pharmacy_id)
    );
    const isAdmin = req.user.role === 'super_admin';

    if (!isPatient && !isPharmacyOwner && !isAdmin) {
      return errorResponse(res, "Access denied. You are not authorized to view this order.", 403, "FORBIDDEN");
    }

    return successResponse(res, order, "Order retrieved successfully");
  } catch (err) {
    next(err);
  }
};

// PATCH /api/pharmacy-orders/:id/status
exports.updateOrderStatus = require('../services/pharmacyOrderLifecycle').updateOrderStatus;

// PATCH /api/pharmacy-orders/:id/tracking
exports.updateOrderTracking = require('../services/pharmacyOrderLifecycle').updateOrderTracking;

// GET /api/pharmacy-orders/:id/transfer-candidates
exports.getTransferCandidates = require('../services/pharmacyOrderLifecycle').getTransferCandidates;

// POST /api/pharmacy-orders/:id/transfer
exports.transferOrder = require('../services/pharmacyOrderLifecycle').transferOrder;

// PATCH /api/pharmacy-orders/:id/verify-prescription
exports.verifyPrescription = async (req, res, next) => {
  try {
    const order = await PharmacyOrder.findById(req.params.id);
    if (!order) return errorResponse(res, "Order not found", 404);
    if (!(await requireOrderPharmacyAccess(order, req.user, res))) return;
    if (!order.prescription_required) {
      return errorResponse(res, "This order does not require prescription verification", 409);
    }

    order.prescription_verified = true;
    order.verified_by = req.user._id;
    order.timeline.push({
      status: order.status,
      timestamp: new Date(),
      note: "Prescription verified by registered pharmacist"
    });

    await order.save();
    return successResponse(res, order, "Prescription verified successfully");
  } catch (err) {
    next(err);
  }
};

// PATCH /api/pharmacy-orders/:id/cancel
exports.cancelOrder = require('../services/pharmacyOrderLifecycle').cancelOrder;

// GET /api/pharmacy-orders/:id/pdf
exports.downloadOrderBillingPdf = async (req, res, next) => {
  try {
    const order = await PharmacyOrder.findById(req.params.id)
      .populate("pharmacy_id", "name address phone area city license_number pharmacist_name owner_id owner_user_id ownerUserId")
      .populate("patient_id", "name email mobile phone gender date_of_birth blood_group patient_id")
      .lean();

    if (!order) return errorResponse(res, "Order not found", 404);

    const isPatient = String(order.patient_id?._id || order.patient_id) === String(req.user._id);
    const pharmacy = order.pharmacy_id;
    const isPharmacyOwner = pharmacy && (
      String(pharmacy.owner_id) === String(req.user._id) ||
      String(pharmacy.owner_user_id) === String(req.user._id) ||
      String(pharmacy.ownerUserId) === String(req.user._id) ||
      String(pharmacy._id) === String(req.user.pharmacy_id)
    );
    const isAdmin = req.user.role === "super_admin";

    if (!isPatient && !isPharmacyOwner && !isAdmin) {
      return errorResponse(res, "Access denied. You are not authorized to download this billing report.", 403, "FORBIDDEN");
    }

    const { generateMedicineBillingPdf } = require("../services/pdfService");
    const pdfBuffer = await generateMedicineBillingPdf(order, pharmacy, order.patient_id);
    const fileName = `Medicine-Billing-${order.order_number || order._id}.pdf`;

    res.set({
      "Cache-Control": "no-store",
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Content-Length": pdfBuffer.length,
      "X-Content-Type-Options": "nosniff"
    });
    return res.end(pdfBuffer);
  } catch (err) {
    next(err);
  }
};
