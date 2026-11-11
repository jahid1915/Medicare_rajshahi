const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, unique: true },
    sourceKey: { type: String, required: true },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["staging", "preview", "running", "paused", "completed", "failed"],
      default: "preview",
    },
    total: { type: Number, default: 0 },
    format: { type: String, enum: ['standard','arogga-index'], default: 'standard' },
    validation_report: mongoose.Schema.Types.Mixed,
    skipped: { type: Number, default: 0 },
    processed: { type: Number, default: 0 },
    inserted: { type: Number, default: 0 },
    updated: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    cursor: { type: String, default: "" },
    mode: { type: String, enum: ["file", "feed"], default: "file" },
    leaseExpiresAt: { type: Date, default: null },
    leaseToken: { type: String, default: null, select: false },
    error: { type: String, default: "" },
  },
  { timestamps: true },
);
schema.index({ sourceKey: 1, createdAt: -1 });
module.exports = mongoose.model("CatalogImport", schema);
