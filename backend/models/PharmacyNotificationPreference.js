const mongoose = require("mongoose");

const pharmacyNotificationPreferenceSchema = new mongoose.Schema(
  {
    pharmacyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      unique: true,
      index: true
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true
    },
    emailEnabled: { type: Boolean, default: true },
    emailAddress: { type: String, trim: true, lowercase: true, default: "" },
    whatsappEnabled: { type: Boolean, default: true },
    whatsappNumber: { type: String, trim: true, default: "" },
    whatsappVerified: { type: Boolean, default: false },
    whatsappVerifiedAt: { type: Date, default: null },
    dashboardEnabled: { type: Boolean, default: true },
    recurringExpiredAlerts: { type: Boolean, default: false }
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "PharmacyNotificationPreference",
  pharmacyNotificationPreferenceSchema
);
