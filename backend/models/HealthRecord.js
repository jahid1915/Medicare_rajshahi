const mongoose = require("mongoose");

const DOCUMENT_CATEGORIES = [
  "prescription",
  "blood_test",
  "cbc",
  "lft",
  "kft",
  "lipid_profile",
  "thyroid",
  "diabetes",
  "ecg",
  "xray",
  "ultrasound",
  "ct_scan",
  "mri",
  "discharge_summary",
  "medical_certificate",
  "vaccination",
  "clinical_note",
  "medical_history",
  "lab_report",
  "diagnostic",
  "document",
  "other"
];

const schema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    publicId: { type: String, required: true, unique: true },
    title: { type: String, required: true, maxlength: 150 },
    kind: {
      type: String,
      enum: DOCUMENT_CATEGORIES,
      default: "document",
      required: true,
      index: true
    },
    categoryLabel: { type: String, maxlength: 100, default: "" },
    hospitalOrLabName: { type: String, maxlength: 150, default: "", trim: true },
    reportDate: { type: Date, default: Date.now, index: true },
    eventDate: { type: Date, required: true },
    notes: { type: String, maxlength: 4000, default: "" },
    tags: [{ type: String, trim: true }],
    verification: {
      type: String,
      enum: ["patient_reported", "doctor_approved", "lab_verified"],
      default: "patient_reported",
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    fileId: { type: mongoose.Schema.Types.ObjectId, select: false },
    fileName: { type: String, default: "" },
    mime: { type: String, default: "" },
    size: { type: Number, default: 0 },
    iv: { type: String, select: false },
    tag: { type: String, select: false },
    ocrStatus: {
      type: String,
      enum: ["none", "pending", "processed", "failed"],
      default: "none"
    },
    ocrData: { type: mongoose.Schema.Types.Mixed, default: null },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

schema.index({ patient: 1, deletedAt: 1, eventDate: -1 });
schema.index({ patient: 1, kind: 1, deletedAt: 1 });
schema.index({ patient: 1, reportDate: -1, deletedAt: 1 });

module.exports = mongoose.model("HealthRecord", schema);
module.exports.DOCUMENT_CATEGORIES = DOCUMENT_CATEGORIES;
