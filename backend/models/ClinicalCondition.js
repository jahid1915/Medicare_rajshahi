const mongoose = require("mongoose");

const clinicalConditionSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, index: true },
  name_bn: { type: String, trim: true },
  slug: { type: String, trim: true, unique: true },
  icd11_code: { type: String, trim: true, default: "" },
  icd10_code: { type: String, trim: true, default: "" },
  category: { 
    type: String, 
    enum: [
      "Respiratory",
      "Gastrointestinal",
      "Cardiovascular",
      "Infectious & Tropical",
      "Endocrine & Metabolic",
      "Nephrology & Urology",
      "Neurology",
      "Dermatology",
      "Musculoskeletal",
      "ENT (Ear, Nose, Throat)",
      "Pediatrics",
      "Other"
    ],
    default: "Other",
    index: true 
  },
  typical_symptoms: [{ type: String, trim: true }],
  supporting_findings: [{ type: String, trim: true }],
  conflicting_findings: [{ type: String, trim: true }],
  missing_info_checks: [{ type: String, trim: true }],
  red_flags: [{ type: String, trim: true }],
  recommended_investigations: [{ type: String, trim: true }],
  prevalence_tier: { type: String, enum: ["common", "intermediate", "uncommon"], default: "common" },
  evidence_quality: { type: String, default: "DGHS National Guideline 2024 / WHO" },
  source: { type: String, default: "Bangladesh DGHS National Standard Treatment Protocols & WHO" },
  is_active: { type: Boolean, default: true }
}, { timestamps: true });

clinicalConditionSchema.index({ name: "text", name_bn: "text", typical_symptoms: "text" });

module.exports = mongoose.model("ClinicalCondition", clinicalConditionSchema);

