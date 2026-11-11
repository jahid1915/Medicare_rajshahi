const mongoose = require("mongoose");

const symptomMappingSchema = new mongoose.Schema({
  symptom_key: { type: String, required: true, unique: true, trim: true, lowercase: true },
  canonical_name: { type: String, required: true, trim: true },
  name_bn: { type: String, required: true, trim: true },
  synonyms: [{ type: String, trim: true, lowercase: true }],
  category: { type: String, default: "General" },
  emergency_level: { type: Number, min: 0, max: 10, default: 0 }, // 8-10 indicates emergency red flag
  red_flag_alert: { type: String, default: "" },
  associated_conditions: [{ type: String, trim: true }]
}, { timestamps: true });

symptomMappingSchema.index({ synonyms: 1 });
symptomMappingSchema.index({ canonical_name: "text", name_bn: "text", synonyms: "text" });

module.exports = mongoose.model("SymptomMapping", symptomMappingSchema);

