const mongoose = require("mongoose");

const drugInteractionSchema = new mongoose.Schema({
  drug_a: { type: String, required: true, trim: true, lowercase: true, index: true },
  drug_b: { type: String, required: true, trim: true, lowercase: true, index: true },
  severity: { 
    type: String, 
    required: true, 
    enum: ["critical", "high", "moderate", "informational"],
    default: "moderate" 
  },
  clinical_explanation: { type: String, required: true },
  mechanism: { type: String, default: "" },
  recommended_action: { type: String, required: true },
  source: { type: String, default: "BDDrugBank / BNF / DGDA Clinical Pharmacology" }
}, { timestamps: true });

drugInteractionSchema.index({ drug_a: 1, drug_b: 1 }, { unique: true });

module.exports = mongoose.model("DrugInteraction", drugInteractionSchema);

