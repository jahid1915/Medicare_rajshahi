const mongoose = require("mongoose");

const diagnosticSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, trim: true, lowercase: true },
  short_name: { type: String, trim: true },
  
  // Location
  address: { type: String, default: "" },
  area: { type: String, default: "Laxmipur", trim: true },
  city: { type: String, default: "Rajshahi", trim: true },
  district: { type: String, default: "Rajshahi", trim: true },
  division: { type: String, default: "Rajshahi", trim: true },
  latitude: { type: Number, default: null, min: -90, max: 90 },
  longitude: { type: Number, default: null, min: -180, max: 180 },

  // Contact
  phone: { type: String, default: null, trim: true },
  hotline: { type: String, default: null, trim: true },
  email: { type: String, default: null, trim: true },
  
  // Google / External Data
  google_maps_url: { type: String, default: null },
  google_place_id: { type: String, default: null, index: true },
  rating: { type: Number, default: 4.5, min: 0, max: 5 },
  review_count: { type: Number, default: 0 },
  open_status: { type: String, default: "Open 24 hours" },
  
  // Classification & Verification
  category: { type: String, default: "Diagnostic Center" },
  facility_type: { type: String, default: "diagnostic_center" },
  is_verified: { type: Boolean, default: true },
  verification_level: { type: String, default: "verified" },
  has_home_sampling: { type: Boolean, default: false },

  // Embedded tests summary for fast access
  available_tests: [{
    name: { type: String, trim: true },
    fee: { type: Number, default: 0 },
    preparation: { type: String, default: "" }
  }],
  test_count: { type: Number, default: 0 },

  // Unified RAG fields for n8n Vector Search / Context
  summary: { type: String, trim: true },
  search_text: { type: String, trim: true },

  is_active: { type: Boolean, default: true }
}, { 
  timestamps: true,
  collection: "diagnostics"
});

// Indexes for high performance querying & text search
diagnosticSchema.index({ is_active: 1, name: 1 });
diagnosticSchema.index({ is_active: 1, area: 1 });
diagnosticSchema.index({ city: 1, is_verified: 1 });
diagnosticSchema.index({
  name: "text",
  area: "text",
  search_text: "text",
  summary: "text"
});

module.exports = mongoose.model("Diagnostic", diagnosticSchema);

