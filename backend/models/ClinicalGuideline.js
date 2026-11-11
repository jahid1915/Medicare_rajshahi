const mongoose = require("mongoose");

const medicationItemSchema = new mongoose.Schema({
  generic_name: { type: String, required: true, trim: true },
  dosage_form: { type: String, default: "Tablet" },
  strength: { type: String, default: "" },
  standard_dose: { type: String, default: "1 tablet" },
  standard_frequency: { type: String, default: "3 times daily" },
  standard_duration: { type: String, default: "5-7 days" },
  timing: { type: String, default: "After meal" },
  instructions: { type: String, default: "" },
  evidence_level: { type: String, default: "Grade A" },
  indication_note: { type: String, default: "" }
}, { _id: false });

const clinicalGuidelineSchema = new mongoose.Schema({
  condition_name: { type: String, required: true, trim: true, index: true },
  condition_id: { type: mongoose.Schema.Types.ObjectId, ref: "ClinicalCondition", default: null },
  guideline_title: { type: String, required: true, trim: true },
  source_organization: { 
    type: String, 
    required: true,
    enum: ["DGHS Bangladesh", "WHO", "NICE UK", "BMA", "DGDA"],
    default: "DGHS Bangladesh" 
  },
  publication_date: { type: String, default: "2024" },
  version: { type: String, default: "v2.1" },
  first_line_treatment: [medicationItemSchema],
  alternative_treatment: [medicationItemSchema],
  supportive_management: [{ type: String, trim: true }],
  precautions_and_warnings: [{ type: String, trim: true }],
  referral_criteria: [{ type: String, trim: true }],
  monitoring_requirements: [{ type: String, trim: true }],
  source_url: { type: String, default: "https://dghs.gov.bd/guidelines" },
  is_verified: { type: Boolean, default: true }
}, { timestamps: true });

clinicalGuidelineSchema.index({ condition_name: 1, source_organization: 1 });

module.exports = mongoose.model("ClinicalGuideline", clinicalGuidelineSchema);

