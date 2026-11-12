const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    publicId: { type: String, unique: true, required: true },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    tokenHash: { type: String, unique: true, required: true, select: false },
    rawToken: { type: String, select: false, default: null },
    label: { type: String, default: "Personal Medical Health Passport", maxlength: 100 },
    isPrimaryPersonalQR: { type: Boolean, default: false, index: true },
    accessModePolicy: {
      type: String,
      enum: ["standard", "emergency_only", "full_with_pin", "doctor_approval_required"],
      default: "doctor_approval_required"
    },
    pinHash: { type: String, select: false, default: null },
    recordIds: [{ type: String }],
    prescriptionIds: [
      { type: mongoose.Schema.Types.ObjectId, ref: "Prescription" },
    ],
    fields: [
      {
        type: String,
        enum: [
          "allergies",
          "existing_conditions",
          "current_medications",
          "medical_history",
          "blood_group",
          "emergency_contact_name",
          "emergency_contact_phone",
          "date_of_birth",
          "gender"
        ],
      },
    ],
    approvedViewers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    allowEmergencyRequests: { type: Boolean, default: true },
    accessCount: { type: Number, default: 0 },
    lastAccessedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

schema.index({ patient: 1, createdAt: -1 });
schema.index({ tokenHash: 1, revokedAt: 1, expiresAt: 1 });
schema.index({ patient: 1, isPrimaryPersonalQR: 1, revokedAt: 1 });

module.exports = mongoose.model("HealthShare", schema);
