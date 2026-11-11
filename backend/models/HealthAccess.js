const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    share: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "HealthShare",
      required: true,
      index: true
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    viewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    action: {
      type: String,
      enum: [
        "landing",
        "read",
        "download",
        "request",
        "approved",
        "denied",
        "revoked",
        "emergency_view"
      ],
      required: true,
    },
    accessMode: {
      type: String,
      enum: ["personal_owner", "doctor_authorized", "emergency_responder"],
      default: "doctor_authorized"
    },
    publicId: { type: String, required: true },
    reason: { type: String, maxlength: 500, default: "" },
    emergency: { type: Boolean, default: false },
    ipAddress: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    recordsAccessedCount: { type: Number, default: 0 },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

schema.index({ patient: 1, createdAt: -1 });
schema.index({ share: 1, createdAt: -1 });

module.exports = mongoose.model("HealthAccess", schema);
