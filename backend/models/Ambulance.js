const mongoose = require("mongoose");

const ambulanceSchema = new mongoose.Schema({
  ambulance_id: { type: String, required: true, unique: true, trim: true },
  provider_name: { type: String, required: true, trim: true },
  operator: { type: String, default: "Rajshahi Emergency Transport", trim: true },
  ambulance_type: { 
    type: String, 
    required: true, 
    enum: [
      "Basic Ambulance (BLS)", 
      "ICU Ambulance", 
      "AC Ambulance", 
      "Freezer Ambulance",
      "Neonatal (NICU) Ambulance"
    ],
    default: "Basic Ambulance (BLS)"
  },
  
  // Location
  area: { type: String, default: "Laxmipur, Rajshahi", trim: true },
  city: { type: String, default: "Rajshahi", trim: true },
  district: { type: String, default: "Rajshahi", trim: true },
  latitude: { type: Number, default: 24.3745 },
  longitude: { type: Number, default: 88.6042 },

  // Contact
  phone: { type: String, required: true, trim: true },
  alt_phone: { type: String, default: "16263", trim: true },
  
  // Operational details
  available_24_7: { type: Boolean, default: true },
  status: { type: String, enum: ["available", "on_trip", "maintenance"], default: "available" },
  equipment: { type: String, default: "Oxygen Cylinder, Stretcher, First Aid Kit" },
  base_fare: { type: Number, default: 800 },
  per_km_rate: { type: Number, default: 50 },
  is_verified: { type: Boolean, default: true },

  // Unified RAG fields for n8n Vector Search / Context
  summary: { type: String, trim: true },
  search_text: { type: String, trim: true },

  is_active: { type: Boolean, default: true }
}, {
  timestamps: true,
  collection: "ambulances"
});

ambulanceSchema.index({ is_active: 1, status: 1, ambulance_type: 1 });
ambulanceSchema.index({ area: 1, city: 1 });
ambulanceSchema.index({
  provider_name: "text",
  ambulance_type: "text",
  area: "text",
  search_text: "text",
  summary: "text"
});

module.exports = mongoose.model("Ambulance", ambulanceSchema);

