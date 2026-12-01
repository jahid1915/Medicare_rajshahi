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
const STAGE_LOCATION_LABELS = {
  pending: "Order received · Awaiting pharmacy verification",
  confirmed: "Confirmed at pharmacy counter",
  preparing: "Preparing & packing medicines at pharmacy",
  out_for_delivery: "Dispatched with delivery rider · In transit",
  delivered: "Delivered to customer",
  cancelled: "Order cancelled"
};

function buildDefaultTracking(order) {
  const pharmName = order.pharmacy_name || order.pharmacy_id?.name || "Niramoy Partner Pharmacy";
  const t = order.tracking && typeof order.tracking === "object" ? order.tracking : {};
  const stage = t.stage || order.status || "pending";
  return {
    stage,
    location: t.location || `${STAGE_LOCATION_LABELS[stage] || stage} (${pharmName})`,
    hub_name: t.hub_name || pharmName,
    rider_name: t.rider_name || "",
    rider_phone: t.rider_phone || "",
    estimated_delivery: t.estimated_delivery || (order.delivery_type === "pickup" ? "Ready at store counter" : "Same-day Rajshahi delivery"),
    note: t.note || "",
    updated_at: t.updated_at || order.updatedAt || order.createdAt || new Date()
  };
}

async function attachInventoryAvailability(orders = []) {
  const list = Array.isArray(orders) ? orders : [];
  if (!list.length) return list;

  const pharmIds = new Set();
  const medIds = new Set();
  for (const o of list) {
    const pid = o.pharmacy_id?._id || o.pharmacy_id;
    if (pid) pharmIds.add(String(pid));
    for (const item of o.items || []) {
      const mid = item.medicine_id?._id || item.medicine_id;
      if (mid) medIds.add(String(mid));
    }
  }

  const now = new Date();
  const batches = await Inventory.find({
    pharmacy_id: { $in: Array.from(pharmIds) },
    medicine_id: { $in: Array.from(medIds) },
    is_active: true
  })
    .select("pharmacy_id medicine_id stock_quantity reserved_quantity expiry_date batch_number")
    .lean();

  const stockMap = new Map();
  for (const b of batches) {
    if (b.expiry_date && new Date(b.expiry_date) <= now) continue;
    const avail = Math.max(0, Number(b.stock_quantity || 0) - Number(b.reserved_quantity || 0));
    const key = `${String(b.pharmacy_id)}:${String(b.medicine_id)}`;
    stockMap.set(key, (stockMap.get(key) || 0) + avail);
  }

  return list.map((raw) => {
    const o = typeof raw.toObject === "function" ? raw.toObject() : { ...raw };
    const pid = String(o.pharmacy_id?._id || o.pharmacy_id || "");
    let inStockCount = 0;
    let outOfStockCount = 0;

    o.items = (o.items || []).map((item) => {
      const mid = String(item.medicine_id?._id || item.medicine_id || "");
      const available = stockMap.get(`${pid}:${mid}`) || 0;
      const required = Number(item.quantity || 1);
      const status = available >= required ? "in_stock" : available > 0 ? "low_stock" : "out_of_stock";
      if (available > 0) inStockCount++;
      else outOfStockCount++;
      return {
        ...item,
        inventory_status: {
          available_quantity: available,
          required_quantity: required,
          in_stock: available > 0,
          fully_available: available >= required,
          shortfall: Math.max(0, required - available),
          status
        }
      };
    });

    o.inventory_check = {
      total_items: o.items.length,
      in_stock_items: inStockCount,
      out_of_stock_items: outOfStockCount,
      all_in_stock: outOfStockCount === 0 && o.items.length > 0,
      checked_at: now
    };
    o.tracking = buildDefaultTracking(o);
    return o;
  });
}

async function authorizeOrderOwner(orderId, user) {
  const order = await Order.findById(id(orderId));
  if (!order) throw fail("Order not found", 404);
  if (user.role === "super_admin") return order;
  const pharmacyIds = ["pharmacy_owner", "pharmacist"].includes(user.role)
    ? (await pharmaciesFor(user)).map((p) => String(p._id))
    : [];
  const ph = await Pharmacy.findById(order.pharmacy_id).select("owner_id owner_user_id ownerUserId").lean();
  const isOwner =
    pharmacyIds.includes(String(order.pharmacy_id)) ||
    (ph && [ph.owner_id, ph.owner_user_id, ph.ownerUserId].some((v) => v && String(v) === String(user._id))) ||
    String(order.pharmacy_id) === String(user.pharmacy_id || "");
  if (!isOwner) throw fail("Order access denied", 403);
  return order;
}

async function stockFlags(item, session) {
  await item.save({ session });
}

exports.buildDefaultTracking = buildDefaultTracking;
exports.attachInventoryAvailability = attachInventoryAvailability;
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
            tracking: {
              stage: "pending",
              location: `Order placed · Awaiting verification at ${pharmacy.name}`,
              hub_name: pharmacy.name,
              estimated_delivery: delivery_type === "pickup" ? "Ready at store counter" : "Same-day Rajshahi delivery",
              updated_at: new Date(),
            },
            timeline: [
              {
                status: "pending",
                note: `Patient placed order at ${pharmacy.name}; historical prices saved`,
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
    const prevTracking = order.tracking || {};
    const nextLocation = req.body.location
      ? text(req.body.location, 200)
      : `${STAGE_LOCATION_LABELS[nextStatus] || nextStatus} (${order.pharmacy_name || "Pharmacy"})`;
    order.tracking = {
      stage: nextStatus,
      location: nextLocation,
      hub_name: text(req.body.hub_name || prevTracking.hub_name || order.pharmacy_name || "", 150),
      rider_name: text(req.body.rider_name || prevTracking.rider_name || "", 100),
      rider_phone: text(req.body.rider_phone || prevTracking.rider_phone || "", 30),
      estimated_delivery: text(req.body.estimated_delivery || prevTracking.estimated_delivery || "", 100),
      note: text(req.body.note || req.body.reason || "", 300),
      updated_at: new Date(),
    };
    order.timeline.push({
      status: nextStatus,
      note: text(
        req.body.note || req.body.reason || `${STAGE_LOCATION_LABELS[nextStatus] || "Order status changed"}`,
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

exports.updateOrderTracking = wrap(async (req, res) => {
  const order = await authorizeOrderOwner(req.params.id, req.user);
  if (order.status === "cancelled") {
    throw fail("Cannot update tracking for a cancelled order", 409);
  }
  const prev = order.tracking || {};
  const nextStage = req.body.status && ["pending", "confirmed", "preparing", "out_for_delivery", "delivered"].includes(req.body.status)
    ? req.body.status
    : order.status;

  if (nextStage !== order.status) {
    order.status = nextStage;
    if (nextStage === "delivered" && order.payment_method === "cash_on_delivery") {
      order.payment_status = "paid";
    }
  }

  const locText = req.body.location !== undefined
    ? text(req.body.location, 200)
    : (prev.location || `${STAGE_LOCATION_LABELS[order.status] || order.status} (${order.pharmacy_name || "Pharmacy"})`);

  order.tracking = {
    stage: order.status,
    location: locText,
    hub_name: req.body.hub_name !== undefined ? text(req.body.hub_name, 150) : (prev.hub_name || order.pharmacy_name || ""),
    rider_name: req.body.rider_name !== undefined ? text(req.body.rider_name, 100) : (prev.rider_name || ""),
    rider_phone: req.body.rider_phone !== undefined ? text(req.body.rider_phone, 30) : (prev.rider_phone || ""),
    estimated_delivery: req.body.estimated_delivery !== undefined ? text(req.body.estimated_delivery, 100) : (prev.estimated_delivery || ""),
    note: req.body.note !== undefined ? text(req.body.note, 300) : (prev.note || ""),
    updated_at: new Date(),
  };

  order.timeline.push({
    status: order.status,
    timestamp: new Date(),
    note: text(
      req.body.note || `Live tracking updated: ${order.tracking.location}${order.tracking.rider_name ? ` (Rider: ${order.tracking.rider_name})` : ""}`,
      500
    ),
  });

  await order.save();
  successResponse(res, { ...order.toObject(), tracking: buildDefaultTracking(order) }, "Order tracking updated");
});

exports.getTransferCandidates = wrap(async (req, res) => {
  const order = await authorizeOrderOwner(req.params.id, req.user);
  const medIds = (order.items || []).map((i) => i.medicine_id).filter(Boolean);

  const otherPharmacies = await Pharmacy.find({
    _id: { $ne: order.pharmacy_id },
    is_active: true,
    active: { $ne: false }
  })
    .select("name area address phone city delivery_available")
    .lean();

  const now = new Date();
  const batches = await Inventory.find({
    pharmacy_id: { $in: otherPharmacies.map((p) => p._id) },
    medicine_id: { $in: medIds },
    is_active: true
  })
    .select("pharmacy_id medicine_id stock_quantity reserved_quantity expiry_date")
    .lean();

  const stockMap = new Map();
  for (const b of batches) {
    if (b.expiry_date && new Date(b.expiry_date) <= now) continue;
    const avail = Math.max(0, Number(b.stock_quantity || 0) - Number(b.reserved_quantity || 0));
    const key = `${String(b.pharmacy_id)}:${String(b.medicine_id)}`;
    stockMap.set(key, (stockMap.get(key) || 0) + avail);
  }

  const candidates = otherPharmacies.map((p) => {
    const pid = String(p._id);
    let matchedCount = 0;
    const itemsStock = (order.items || []).map((item) => {
      const avail = stockMap.get(`${pid}:${String(item.medicine_id)}`) || 0;
      const required = Number(item.quantity || 1);
      const inStock = avail >= required;
      if (inStock) matchedCount++;
      return {
        medicine_id: item.medicine_id,
        brand_name: item.brand_name,
        required_quantity: required,
        available_quantity: avail,
        in_stock: inStock
      };
    });
    return {
      _id: p._id,
      name: p.name,
      area: p.area || "",
      address: p.address || "",
      phone: p.phone || "",
      delivery_available: p.delivery_available !== false,
      matched_items_count: matchedCount,
      total_items: order.items.length,
      all_in_stock: matchedCount === order.items.length && order.items.length > 0,
      items_stock: itemsStock
    };
  });

  candidates.sort((a, b) => {
    if (a.all_in_stock !== b.all_in_stock) return a.all_in_stock ? -1 : 1;
    if (b.matched_items_count !== a.matched_items_count) return b.matched_items_count - a.matched_items_count;
    return String(a.name).localeCompare(String(b.name));
  });

  successResponse(res, candidates, "Transfer candidate pharmacies fetched");
});

exports.transferOrder = wrap(async (req, res) => {
  const order = await authorizeOrderOwner(req.params.id, req.user);
  if (["delivered", "cancelled"].includes(order.status)) {
    throw fail("Delivered or cancelled orders cannot be transferred", 409);
  }

  const targetPharmacyId = id(req.body.target_pharmacy_id);
  if (String(targetPharmacyId) === String(order.pharmacy_id)) {
    throw fail("Order is already assigned to this pharmacy", 400);
  }

  const targetPharmacy = await Pharmacy.findOne({
    _id: targetPharmacyId,
    is_active: true,
    active: { $ne: false }
  }).lean();
  if (!targetPharmacy) {
    throw fail("Target pharmacy not found or inactive", 404);
  }

  const fromPharmacyId = order.pharmacy_id;
  const fromPharmacyDoc = await Pharmacy.findById(fromPharmacyId).select("name").lean();
  const fromPharmacyName = order.pharmacy_name || fromPharmacyDoc?.name || "Previous Pharmacy";
  const reason = text(req.body.reason || "Item out of stock in current pharmacy — forwarded for fulfilment", 300);

  await transaction(async (session) => {
    const freshOrder = await Order.findById(order._id).session(session);
    if (!freshOrder) throw fail("Order not found", 404);

    // Reserve stock at the receiving pharmacy for any items currently stocked there
    const now = new Date();
    for (const line of freshOrder.items || []) {
      const targetBatch = await Inventory.findOne({
        pharmacy_id: targetPharmacy._id,
        medicine_id: line.medicine_id,
        is_active: true,
        stock_quantity: { $gte: line.quantity },
        $or: [{ expiry_date: { $gt: now } }, { expiry_date: null }]
      })
        .sort({ expiry_date: 1, stock_quantity: -1 })
        .session(session);

      if (targetBatch) {
        targetBatch.stock_quantity = Math.max(0, targetBatch.stock_quantity - line.quantity);
        await targetBatch.save({ session });
      }
    }

    if (!freshOrder.original_pharmacy_id) {
      freshOrder.original_pharmacy_id = fromPharmacyId;
      freshOrder.original_pharmacy_name = fromPharmacyName;
    }

    freshOrder.transfer_history = freshOrder.transfer_history || [];
    freshOrder.transfer_history.push({
      from_pharmacy_id: fromPharmacyId,
      from_pharmacy_name: fromPharmacyName,
      to_pharmacy_id: targetPharmacy._id,
      to_pharmacy_name: targetPharmacy.name,
      reason,
      transferred_by: req.user._id,
      transferred_at: new Date()
    });
    freshOrder.transfer_count = (freshOrder.transfer_count || 0) + 1;
    freshOrder.pharmacy_id = targetPharmacy._id;
    freshOrder.pharmacy_name = targetPharmacy.name;
    freshOrder.status = "pending";
    freshOrder.tracking = {
      stage: "pending",
      location: `Passed to ${targetPharmacy.name}${targetPharmacy.area ? ` (${targetPharmacy.area})` : ""}`,
      hub_name: targetPharmacy.name,
      rider_name: "",
      rider_phone: "",
      estimated_delivery: freshOrder.delivery_type === "pickup" ? "Ready upon confirmation at new pharmacy" : "Same-day Rajshahi delivery",
      note: reason,
      updated_at: new Date()
    };
    freshOrder.timeline.push({
      status: "transferred",
      timestamp: new Date(),
      note: `Order passed from ${fromPharmacyName} to ${targetPharmacy.name}: ${reason}`
    });

    await freshOrder.save({ session });
  });

  // Notify Patient and Receiving Pharmacy Owner (best-effort non-blocking)
  try {
    const Notification = require("../models/Notification");
    const notifications = [
      {
        user_id: order.patient_id,
        title: `Order ${order.order_number} Forwarded to ${targetPharmacy.name}`,
        message: `Your order was passed from ${fromPharmacyName} to ${targetPharmacy.name} (${targetPharmacy.area || "Rajshahi"}) so all medicines can be fulfilled promptly.`,
        type: "order_transfer"
      }
    ];
    const targetOwnerId = targetPharmacy.owner_id || targetPharmacy.owner_user_id || targetPharmacy.ownerUserId;
    if (targetOwnerId) {
      notifications.push({
        user_id: targetOwnerId,
        title: `Incoming Passed Order: ${order.order_number}`,
        message: `${fromPharmacyName} passed order ${order.order_number} to your pharmacy (${reason}). Please review & confirm.`,
        type: "order_transfer"
      });
    }
    await Notification.insertMany(notifications).catch(() => {});
  } catch (_) {}

  const updated = await Order.findById(order._id)
    .populate("pharmacy_id", "name address phone area city")
    .populate("original_pharmacy_id", "name area phone")
    .lean();

  successResponse(res, updated, `Order successfully passed to ${targetPharmacy.name}`);
});
