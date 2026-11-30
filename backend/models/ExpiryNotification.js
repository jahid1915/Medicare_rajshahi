const mongoose = require("mongoose");

const channelDeliverySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["pending", "sent", "failed", "skipped", "not_configured"],
      default: "pending"
    },
    attempts: { type: Number, default: 0 },
    lastAttemptAt: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    messageId: { type: String, default: "" },
    gateway: { type: String, default: "" },
    error: { type: String, default: "" }
  },
  { _id: false }
);

const expiryNotificationSchema = new mongoose.Schema(
  {
    pharmacyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      index: true
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true
    },
    inventoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PharmacyInventory",
      required: true,
      index: true
    },
    medicineName: { type: String, required: true, trim: true },
    batchNumber: { type: String, default: "", trim: true },
    expiryDate: { type: Date, required: true },
    remainingQuantity: { type: Number, default: 0, min: 0 },
    remainingDaysAtTrigger: { type: Number, default: null },
    warningType: {
      type: String,
      enum: ["30_day", "15_day", "expired"],
      required: true,
      index: true
    },
    // Alert date key for recurring expired notifications when explicitly enabled
    milestoneKey: {
      type: String,
      required: true
    },
    channels: {
      type: [String],
      enum: ["email", "whatsapp", "dashboard"],
      default: ["dashboard"]
    },
    readStatus: {
      type: Boolean,
      default: false,
      index: true
    },
    readAt: { type: Date, default: null },
    deliveryStatus: {
      dashboard: { type: channelDeliverySchema, default: () => ({ status: "sent", sentAt: new Date() }) },
      email: { type: channelDeliverySchema, default: () => ({ status: "pending" }) },
      whatsapp: { type: channelDeliverySchema, default: () => ({ status: "pending" }) }
    }
  },
  { timestamps: true }
);

// Prevent duplicate alerts for the same batch and milestone key (e.g. "30_day", "15_day", "expired")
expiryNotificationSchema.index({ inventoryId: 1, milestoneKey: 1 }, { unique: true });
expiryNotificationSchema.index({ pharmacyId: 1, readStatus: 1, createdAt: -1 });
expiryNotificationSchema.index({ ownerId: 1, readStatus: 1, createdAt: -1 });

module.exports = mongoose.model("ExpiryNotification", expiryNotificationSchema);
