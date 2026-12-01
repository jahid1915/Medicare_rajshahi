const mongoose = require("mongoose");
const crypto = require("crypto");
const Order = require("../models/PharmacyOrder"),
  Pharmacy = require("../models/Pharmacy"),
  Inventory = require("../models/PharmacyInventory"),
  Medicine = require("../models/Medicine"),
  Prescription = require("../models/Prescription");
const { fail, id, text, number, pharmaciesFor } = require("../utils/portal");
const { minor } = require("../utils/finance");
const { classifyExpiryStatus } = require("../utils/expiryUtils");
const { successResponse } = require("../utils/responseHelper");
const wrap = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (e) {
    next(e);
  }
};
async function transaction(fn) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
async function stockFlags(item, session) {
  await item.save({ session });
}
exports.createOrder = wrap(async (req, res) => {
  if (req.user.role !== "patient")
    throw fail("Patient account required to place an order", 403);
  const requestKey = text(
    req.get("Idempotency-Key") || req.body.request_key,
    100,
    true,
  );
  if (!/^[\w-]{16,100}$/.test(requestKey))
    throw fail("A random order idempotency key is required");
  const old = await Order.findOne({
    patient_id: req.user._id,
    request_key: requestKey,
  });
  if (old) return successResponse(res, old);
  const pharmacyId = id(req.body.pharmacy_id),
    items = req.body.items;
  if (!Array.isArray(items) || !items.length || items.length > 50)
    throw fail("Choose 1–50 distinct medicines");
  const unique = new Set();
  for (const item of items) {
    id(item.medicine_id);
    number(item.quantity, 1, 1000, true);
    if (unique.has(item.medicine_id))
      throw fail("Combine duplicate medicine quantities");
    unique.add(item.medicine_id);
  }
  const address = req.body.delivery_address || {},
    delivery_address = {
      recipient_name: text(address.recipient_name, 100, true),
      phone: text(address.phone, 30, true),
      street: text(address.street, 500, true),
      area: text(address.area, 100, true),
      city: text(address.city || "Rajshahi", 100, true),
      additional_notes: text(address.additional_notes, 500),
    };
  const delivery_type = req.body.delivery_type || "home_delivery";
  if (!["home_delivery", "pickup"].includes(delivery_type))
    throw fail("Invalid delivery option");
  const payment_method = req.body.payment_method || "cash_on_delivery";
  if (!["cash_on_delivery", "sslcommerz", "card", "bkash", "nagad"].includes(payment_method))
    throw fail(
      "Invalid payment method. Supported methods: cash_on_delivery, sslcommerz, card, bkash, nagad",
      400
    );
  try {
    const order = await transaction(async (session) => {
      const duplicate = await Order.findOne({
        patient_id: req.user._id,
        request_key: requestKey,
      }).session(session);
      if (duplicate) return duplicate;
      const pharmacy = await Pharmacy.findOne({
        _id: pharmacyId,
        is_active: true,
        active: { $ne: false },
      }).session(session);
      if (!pharmacy) throw fail("Pharmacy is unavailable", 409);
      if (delivery_type === "home_delivery" && !pharmacy.delivery_available)
        throw fail("This pharmacy offers pickup only", 409);
      const orderItems = [];
      let subtotalMinor = 0,
        requiresPrescription = false;
      for (const line of items) {
        const medicine = await Medicine.findOne({
          _id: line.medicine_id,
          is_active: true,
        }).session(session);
        if (!medicine) throw fail("Medicine is unavailable", 409);
        const batches = await Inventory.find({
          pharmacy_id: pharmacyId,
          medicine_id: medicine._id,
          is_active: true,
        })
          .sort({ expiry_date: 1, stock_quantity: -1 })
          .session(session);
        const inventory = batches.find(
          (b) =>
            b.stock_quantity - (b.reserved_quantity || 0) >= line.quantity &&
            (!b.expiry_date || classifyExpiryStatus(b.expiry_date).remainingDays > 0),
        );
        if (!inventory)
          throw fail("Stock changed or expired; review the cart", 409);
        const priceMinor = minor(
            inventory.discounted_price ?? inventory.unit_price,
          ),
          totalMinor = priceMinor * line.quantity;
        subtotalMinor += totalMinor;
        requiresPrescription =
          requiresPrescription || medicine.requires_prescription === true;
        orderItems.push({
          medicine_id: medicine._id,
          brand_name: medicine.brand_name,
          generic_name: medicine.generic_name,
          dosage_form: medicine.dosage_form,
          strength: medicine.strength,
          image_url: medicine.image_url,
          quantity: line.quantity,
          unit_price: priceMinor / 100,
          total_price: totalMinor / 100,
        });
        inventory.stock_quantity -= line.quantity;
        await stockFlags(inventory, session);
      }
      let prescriptionId = null;
      if (req.body.prescription_id) {
        prescriptionId = id(req.body.prescription_id);
        if (
          !(await Prescription.findOne({
            _id: prescriptionId,
            patient_id: req.user._id,
          }).session(session))
        )
          throw fail("Prescription does not belong to this patient", 403);
      }
      let deliveryMinor =
        delivery_type === "pickup" ? 0 : minor(pharmacy.delivery_fee ?? 40);
      if (subtotalMinor >= minor(pharmacy.free_delivery_above ?? 500))
        deliveryMinor = 0;
      const [created] = await Order.create(
        [
          {
            order_number: "ORD-RX-" + crypto.randomUUID(),
            request_key: requestKey,
            patient_id: req.user._id,
            pharmacy_id: pharmacyId,
            pharmacy_name: pharmacy.name,
            items: orderItems,
            prescription_id: prescriptionId,
            prescription_required: requiresPrescription,
            subtotal: subtotalMinor / 100,
            delivery_fee: deliveryMinor / 100,
            total_amount: (subtotalMinor + deliveryMinor) / 100,
            delivery_address,
            delivery_type,
            payment_method,
            notes: text(req.body.notes, 1000),
            timeline: [
              {
                status: "pending",
                note: "Patient placed order; historical prices saved",
              },
            ],
          },
        ],
        { session },
      );
      return created;
    });
    // For Cash on Delivery orders, dispatch Email PDF Receipt & WhatsApp confirmation immediately
    if (order.payment_method === "cash_on_delivery") {
      try {
        const { dispatchBookingConfirmation } = require("./bookingConfirmationService");
        await dispatchBookingConfirmation({
          bookingTypeLabel: "Pharmacy Medicine Order",
          referenceId: order.order_number || String(order._id),
          customerName: order.delivery_address?.recipient_name || req.user.name,
          customerPhone: order.delivery_address?.phone || req.user.phone,
          customerEmail: req.user.email,
          facilityName: order.pharmacy_name || "Niramoy Partner Pharmacy",
          scheduleText: order.delivery_type === "pickup" ? "Store Pickup" : "Home Delivery",
          address: order.delivery_address?.street || "Rajshahi",
          items: (order.items || []).map((it) => ({
            name: `${it.brand_name || it.medicine_name} x${it.quantity}`,
            fee: it.total_price ?? (it.unit_price * it.quantity)
          })),
          totalAmount: order.total_amount,
          paymentStatus: "Cash on Delivery",
          paymentMethod: "cash_on_delivery"
        });
      } catch (_) {}
    }
    successResponse(res, order, "Order placed", 201);
  } catch (e) {
    if (e.code === 11000) {
      const duplicate = await Order.findOne({
        patient_id: req.user._id,
        request_key: requestKey,
      });
      if (duplicate) return successResponse(res, duplicate);
    }
    throw e;
  }
});
async function transition(req, nextStatus) {
  const pharmacyIds = ["pharmacy_owner", "pharmacist"].includes(req.user.role)
    ? (await pharmaciesFor(req.user)).map((p) => String(p._id))
    : [];
  return transaction(async (session) => {
    const order = await Order.findById(id(req.params.id)).session(session);
    if (!order) throw fail("Order not found", 404);
    const owner =
        pharmacyIds.includes(String(order.pharmacy_id)) ||
        req.user.role === "super_admin",
      patient = String(order.patient_id) === String(req.user._id);
    if (!owner && !(patient && nextStatus === "cancelled"))
      throw fail("Order access denied", 403);
    const allowed = {
      pending: ["confirmed", "cancelled"],
      confirmed: ["preparing", "cancelled"],
      preparing: ["out_for_delivery", "delivered", "cancelled"],
      out_for_delivery: ["delivered"],
    };
    if (!allowed[order.status]?.includes(nextStatus))
      throw fail("Order transition is not allowed", 409);
    if (!owner && patient && !["pending", "confirmed"].includes(order.status))
      throw fail("This order can no longer be cancelled by the patient", 409);
    if (
      nextStatus !== "cancelled" &&
      order.prescription_required &&
      !order.prescription_verified
    )
      throw fail("Verify the prescription before fulfilment", 409);
    order.status = nextStatus;
    order.timeline.push({
      status: nextStatus,
      note: text(
        req.body.note || req.body.reason || "Order status changed",
        500,
      ),
    });
    if (
      nextStatus === "delivered" &&
      order.payment_method === "cash_on_delivery"
    )
      order.payment_status = "paid";
    if (nextStatus === "cancelled") {
      order.cancel_reason = text(
        req.body.reason || "Cancelled by authorized user",
        500,
      );
      for (const line of order.items) {
        const item = await Inventory.findOne({
          pharmacy_id: order.pharmacy_id,
          medicine_id: line.medicine_id,
        }).session(session);
        if (item) {
          item.stock_quantity += line.quantity;
          await stockFlags(item, session);
        }
      }
    }
    await order.save({ session });
    return order;
  });
}
exports.updateOrderStatus = wrap(async (req, res) => {
  successResponse(res, await transition(req, text(req.body.status, 40, true)));
});
exports.cancelOrder = wrap(async (req, res) => {
  successResponse(res, await transition(req, "cancelled"));
});
