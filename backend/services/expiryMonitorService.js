const Pharmacy = require("../models/Pharmacy");
const User = require("../models/User");
const PharmacyInventory = require("../models/PharmacyInventory");
const ExpiryNotification = require("../models/ExpiryNotification");
const PharmacyNotificationPreference = require("../models/PharmacyNotificationPreference");
const { sendPharmacyExpiryAlertEmail } = require("./emailService");
const { sendPharmacyExpiryAlertWhatsApp, normalizePhoneNumber } = require("./whatsappService");
const {
  classifyExpiryStatus,
  resolveDueMilestones,
  formatDhakaDate,
  toDhakaCalendarDate
} = require("../utils/expiryUtils");

function resolveOwnerId(pharmacy) {
  return pharmacy?.owner_id || pharmacy?.owner_user_id || pharmacy?.ownerUserId || null;
}

async function getOrCreatePreferences(pharmacy) {
  const pharmacyId = pharmacy._id || pharmacy;
  let pref = await PharmacyNotificationPreference.findOne({ pharmacyId });
  if (pref) return pref;

  const pharmDoc = pharmacy.name ? pharmacy : await Pharmacy.findById(pharmacyId).lean();
  const ownerId = resolveOwnerId(pharmDoc);
  const ownerDoc = ownerId ? await User.findById(ownerId).select("email phone mobile").lean() : null;

  try {
    pref = await PharmacyNotificationPreference.create({
      pharmacyId,
      ownerId,
      emailEnabled: true,
      emailAddress: pharmDoc?.email || ownerDoc?.email || "",
      whatsappEnabled: true,
      whatsappNumber: pharmDoc?.phone || ownerDoc?.mobile || ownerDoc?.phone || "",
      whatsappVerified: false,
      dashboardEnabled: true,
      recurringExpiredAlerts: false
    });
  } catch (err) {
    if (err.code === 11000) {
      return PharmacyNotificationPreference.findOne({ pharmacyId });
    }
    throw err;
  }
  return pref;
}

/**
 * Dispatch Email and WhatsApp channels independently for an ExpiryNotification document.
 */
async function dispatchExternalChannels({
  notification,
  pharmacy,
  owner,
  pref,
  remainingDays,
  sendEmailFn = sendPharmacyExpiryAlertEmail,
  sendWhatsAppFn = sendPharmacyExpiryAlertWhatsApp
}) {
  const emailAddr = pref?.emailAddress || pharmacy?.email || owner?.email || "";
  const waPhone = pref?.whatsappNumber || pharmacy?.phone || owner?.mobile || owner?.phone || "";
  const expiryDateFormatted = formatDhakaDate(notification.expiryDate);
  const baseFrontend = (process.env.FRONTEND_URL || "https://niramoy-health.netlify.app").replace(/\/+$/, "");
  const medicineCornerUrl = `${baseFrontend}/pharmacy-portal/inventory?highlight=${notification.inventoryId}`;

  // Do NOT send daily Email/WhatsApp for already-expired batches unless recurringExpiredAlerts is explicitly true
  const allowExternalForWarning =
    notification.warningType !== "expired" || Boolean(pref?.recurringExpiredAlerts);

  const channelsUsed = ["dashboard"];
  let changed = false;

  // 1. Gmail / Email delivery
  if (
    allowExternalForWarning &&
    pref?.emailEnabled !== false &&
    ["pending", "failed"].includes(notification.deliveryStatus?.email?.status || "pending")
  ) {
    if (emailAddr) {
      channelsUsed.push("email");
      const res = await sendEmailFn({
        email: emailAddr,
        pharmacyName: pharmacy?.name || "Your Pharmacy",
        medicineName: notification.medicineName,
        batchNumber: notification.batchNumber,
        quantity: notification.remainingQuantity,
        expiryDateFormatted,
        remainingDays,
        warningType: notification.warningType,
        medicineCornerUrl
      });

      notification.deliveryStatus.email = {
        status: res.status || (res.success ? "sent" : "failed"),
        attempts: (notification.deliveryStatus?.email?.attempts || 0) + 1,
        lastAttemptAt: new Date(),
        sentAt: res.success ? new Date() : notification.deliveryStatus?.email?.sentAt || null,
        messageId: res.messageId || "",
        gateway: "SMTP",
        error: res.success ? "" : res.error || "Email delivery failed"
      };
      changed = true;
    } else {
      notification.deliveryStatus.email = {
        status: "skipped",
        attempts: notification.deliveryStatus?.email?.attempts || 0,
        lastAttemptAt: new Date(),
        error: "No pharmacy owner email configured."
      };
      changed = true;
    }
  } else if (!allowExternalForWarning && notification.deliveryStatus?.email?.status === "pending") {
    notification.deliveryStatus.email.status = "skipped";
    changed = true;
  }

  // 2. WhatsApp Business API delivery
  if (
    allowExternalForWarning &&
    pref?.whatsappEnabled !== false &&
    ["pending", "failed"].includes(notification.deliveryStatus?.whatsapp?.status || "pending")
  ) {
    if (waPhone && (pref?.whatsappVerified || process.env.WHATSAPP_REQUIRE_VERIFIED !== "true")) {
      channelsUsed.push("whatsapp");
      const res = await sendWhatsAppFn({
        phone: waPhone,
        medicineName: notification.medicineName,
        batchNumber: notification.batchNumber,
        quantity: notification.remainingQuantity,
        expiryDateFormatted,
        remainingDays,
        warningType: notification.warningType
      });

      notification.deliveryStatus.whatsapp = {
        status: res.status || (res.success ? "sent" : "failed"),
        attempts: (notification.deliveryStatus?.whatsapp?.attempts || 0) + 1,
        lastAttemptAt: new Date(),
        sentAt: res.success ? new Date() : notification.deliveryStatus?.whatsapp?.sentAt || null,
        messageId: res.messageId || "",
        gateway: res.gateway || "",
        error: res.success ? "" : res.error || "WhatsApp delivery failed"
      };
      changed = true;
    } else {
      notification.deliveryStatus.whatsapp = {
        status: "skipped",
        attempts: notification.deliveryStatus?.whatsapp?.attempts || 0,
        lastAttemptAt: new Date(),
        error: waPhone
          ? "WhatsApp number is not verified in Notification Preferences."
          : "No WhatsApp number configured."
      };
      changed = true;
    }
  } else if (!allowExternalForWarning && notification.deliveryStatus?.whatsapp?.status === "pending") {
    notification.deliveryStatus.whatsapp.status = "skipped";
    changed = true;
  }

  notification.channels = [...new Set(channelsUsed)];
  if (changed) {
    await notification.save();
  }
  return notification;
}

/**
 * Scan active batches for expiry milestones (30-day, 15-day, expired) and dispatch alerts idempotently.
 */
async function runExpiryMonitorSweep({
  referenceDate = new Date(),
  pharmacyId = null,
  sendEmailFn = sendPharmacyExpiryAlertEmail,
  sendWhatsAppFn = sendPharmacyExpiryAlertWhatsApp
} = {}) {
  await PharmacyInventory.ensureBatchIndex();

  const todayCal = toDhakaCalendarDate(referenceDate);
  const todayKey = todayCal.toISOString().slice(0, 10);

  const query = { is_active: true, expiry_date: { $ne: null } };
  if (pharmacyId) query.pharmacy_id = pharmacyId;

  const batches = await PharmacyInventory.find(query)
    .populate("medicine_id", "brand_name strength generic_name")
    .populate("pharmacy_id", "name email phone owner_id owner_user_id ownerUserId");

  const summary = {
    scanned: batches.length,
    updatedStatuses: 0,
    createdNotifications: 0,
    duplicatesSkipped: 0,
    retriesAttempted: 0,
    emailSent: 0,
    whatsappSent: 0
  };

  // Cache preferences and owner lookups per pharmacy within a sweep
  const prefCache = new Map();
  const ownerCache = new Map();

  for (const batch of batches) {
    const expiryMeta = classifyExpiryStatus(batch.expiry_date, referenceDate);

    // Sync cached DB status if calendar day rolled over in Asia/Dhaka
    const expectedStockStatus = expiryMeta.isExpired
      ? "EXPIRED"
      : Math.max(0, (batch.stock_quantity || 0) - (batch.reserved_quantity || 0)) <= 0
        ? "OUT_OF_STOCK"
        : Math.max(0, (batch.stock_quantity || 0) - (batch.reserved_quantity || 0)) <= (batch.reorder_level || 20)
          ? "LOW_STOCK"
          : "IN_STOCK";

    if (batch.expiry_status !== expiryMeta.code || batch.stock_status !== expectedStockStatus) {
      batch.expiry_status = expiryMeta.code;
      batch.stock_status = expectedStockStatus;
      batch.in_stock = !expiryMeta.isExpired && batch.available_quantity > 0;
      await batch.save();
      summary.updatedStatuses++;
    }

    const dueMilestones = resolveDueMilestones(batch.expiry_date, referenceDate);
    if (dueMilestones.length === 0) continue;

    const pharmacy = batch.pharmacy_id;
    if (!pharmacy) continue;
    const pharmIdStr = String(pharmacy._id);

    if (!prefCache.has(pharmIdStr)) {
      prefCache.set(pharmIdStr, await getOrCreatePreferences(pharmacy));
    }
    const pref = prefCache.get(pharmIdStr);

    const ownerId = resolveOwnerId(pharmacy);
    let owner = null;
    if (ownerId) {
      const ownerStr = String(ownerId);
      if (!ownerCache.has(ownerStr)) {
        ownerCache.set(ownerStr, await User.findById(ownerStr).select("name email phone mobile").lean());
      }
      owner = ownerCache.get(ownerStr);
    }

    const med = batch.medicine_id || {};
    const medicineName = `${med.brand_name || "Medicine"}${med.strength ? ` ${med.strength}` : ""}`.trim();

    for (const warningType of dueMilestones) {
      const milestoneKey =
        warningType === "expired" && pref?.recurringExpiredAlerts
          ? `expired:${todayKey}`
          : warningType;

      let notif = null;
      let isNew = false;

      try {
        notif = await ExpiryNotification.create({
          pharmacyId: pharmacy._id,
          ownerId: ownerId || null,
          inventoryId: batch._id,
          medicineName,
          batchNumber: batch.batch_number || "",
          expiryDate: batch.expiry_date,
          remainingQuantity: Math.max(0, (batch.stock_quantity || 0) - (batch.reserved_quantity || 0)),
          remainingDaysAtTrigger: expiryMeta.remainingDays,
          warningType,
          milestoneKey,
          channels: ["dashboard"],
          readStatus: pref?.dashboardEnabled === false,
          deliveryStatus: {
            dashboard: {
              status: pref?.dashboardEnabled === false ? "skipped" : "sent",
              sentAt: new Date()
            },
            email: { status: "pending", attempts: 0 },
            whatsapp: { status: "pending", attempts: 0 }
          }
        });
        isNew = true;
        summary.createdNotifications++;
      } catch (err) {
        if (err.code === 11000) {
          summary.duplicatesSkipped++;
          // Check whether external channels previously failed and need safe retry (< 3 attempts)
          notif = await ExpiryNotification.findOne({ inventoryId: batch._id, milestoneKey });
          const needsEmailRetry =
            notif?.deliveryStatus?.email?.status === "failed" &&
            (notif?.deliveryStatus?.email?.attempts || 0) < 3;
          const needsWaRetry =
            notif?.deliveryStatus?.whatsapp?.status === "failed" &&
            (notif?.deliveryStatus?.whatsapp?.attempts || 0) < 3;
          if (!needsEmailRetry && !needsWaRetry) {
            continue;
          }
          summary.retriesAttempted++;
        } else {
          throw err;
        }
      }

      if (notif) {
        const updated = await dispatchExternalChannels({
          notification: notif,
          pharmacy,
          owner,
          pref,
          remainingDays: expiryMeta.remainingDays,
          sendEmailFn,
          sendWhatsAppFn
        });
        if (isNew && updated.deliveryStatus?.email?.status === "sent") summary.emailSent++;
        if (isNew && updated.deliveryStatus?.whatsapp?.status === "sent") summary.whatsappSent++;
      }
    }
  }

  return summary;
}

/**
 * Verify and save Pharmacy Owner notification preferences (including BD WhatsApp number normalization).
 */
async function updatePharmacyPreferences(pharmacy, userId, payload) {
  const pref = await getOrCreatePreferences(pharmacy);

  if (payload.emailEnabled !== undefined) pref.emailEnabled = Boolean(payload.emailEnabled);
  if (payload.emailAddress !== undefined) pref.emailAddress = String(payload.emailAddress).trim().toLowerCase();
  if (payload.whatsappEnabled !== undefined) pref.whatsappEnabled = Boolean(payload.whatsappEnabled);
  if (payload.dashboardEnabled !== undefined) pref.dashboardEnabled = Boolean(payload.dashboardEnabled);
  if (payload.recurringExpiredAlerts !== undefined) {
    pref.recurringExpiredAlerts = Boolean(payload.recurringExpiredAlerts);
  }

  if (payload.whatsappNumber !== undefined) {
    const rawNum = String(payload.whatsappNumber).trim();
    if (!rawNum) {
      pref.whatsappNumber = "";
      pref.whatsappVerified = false;
      pref.whatsappVerifiedAt = null;
    } else {
      const norm = normalizePhoneNumber(rawNum);
      if (!norm.isValid) {
        const err = new Error("Enter a valid Bangladeshi WhatsApp number (e.g. 017XXXXXXXX).");
        err.statusCode = 422;
        throw err;
      }
      if (pref.whatsappNumber !== norm.local) {
        pref.whatsappNumber = norm.local;
        pref.whatsappVerified = Boolean(payload.verifyWhatsapp);
        pref.whatsappVerifiedAt = payload.verifyWhatsapp ? new Date() : null;
      } else if (payload.verifyWhatsapp) {
        pref.whatsappVerified = true;
        pref.whatsappVerifiedAt = new Date();
      }
    }
  } else if (payload.verifyWhatsapp === true && pref.whatsappNumber) {
    pref.whatsappVerified = true;
    pref.whatsappVerifiedAt = new Date();
  }

  if (!pref.ownerId && userId) pref.ownerId = userId;
  await pref.save();
  return pref;
}

module.exports = {
  getOrCreatePreferences,
  runExpiryMonitorSweep,
  updatePharmacyPreferences
};
