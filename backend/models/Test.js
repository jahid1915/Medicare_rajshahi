const mongoose = require("mongoose");

const testSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, trim: true, lowercase: true },
  category: { 
    type: String, 
    default: "Pathology",
    enum: [
      "Pathology", 
      "Radiology & Imaging", 
      "Biochemistry", 
      "Hematology", 
      "Cardiology", 
      "Microbiology", 
      "Hormone & Immunology", 
      "Ultrasonography", 
      "X-Ray", 
      "CT Scan & MRI", 
      "General Diagnostics"
    ],
    index: true 
  },
  synonyms: [{ type: String, trim: true }],

  // Diagnostic Center / Hospital provider
  diagnostic_id: { type: mongoose.Schema.Types.ObjectId, ref: "Diagnostic", default: null },
  hospital_id: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", default: null },
  center_name: { type: String, required: true, trim: true },
  center_address: { type: String, default: "", trim: true },
  center_area: { type: String, default: "Rajshahi", trim: true },
  center_phone: { type: String, default: "", trim: true },
  city: { type: String, default: "Rajshahi", trim: true },

  // Pricing & Instructions
  fee: { type: Number, required: true, min: 0 },
  currency: { type: String, default: "BDT" },
  discounted_fee: { type: Number, default: null },
  preparation: { type: String, default: "No special fasting needed." },
  report_delivery_time: { type: String, default: "Same Day (Evening)" },
  home_sample_collection: { type: Boolean, default: false },

  // Unified RAG fields for n8n Vector Search / Context
  summary: { type: String, trim: true },
  search_text: { type: String, trim: true },

  is_active: { type: Boolean, default: true }
}, {
  timestamps: true,
  collection: "tests"
});

testSchema.index({ is_active: 1, name: 1, fee: 1 });
testSchema.index({ is_active: 1, category: 1 });
testSchema.index({ center_name: 1 });
testSchema.index({
  name: "text",
  synonyms: "text",
  center_name: "text",
  search_text: "text",
  summary: "text"
});

module.exports = mongoose.model("Test", testSchema);

