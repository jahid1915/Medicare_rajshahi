const mongoose = require("mongoose");

const pharmacySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, trim: true, lowercase: true },
  license_number: { type: String, trim: true },
  owner_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  owner_user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  phone: { type: String, required: false, default: "", trim: true },
  email: { type: String, trim: true, lowercase: true },
  address: { type: String, required: true },
  area: { type: String, required: true, trim: true },
  category: { type: String, default: "Pharmacy", trim: true },
  source_record_id: { type: String, trim: true },
  source_file: { type: String, trim: true },
  raw_opening_hours: { type: String, trim: true },
  coordinate_status: { 
    type: String, 
    enum: ["verified", "plus_code_resolved", "unverified"], 
    default: "unverified" 
  },
  google_maps_search_url: { type: String, trim: true },
  possible_duplicate_of: { type: String, trim: true, default: null },
  is_duplicate: { type: Boolean, default: false },
  area_verified: { type: Boolean, default: true },
  schedule: {
    saturday: { open: String, close: String, closed: Boolean },
    sunday: { open: String, close: String, closed: Boolean },
    monday: { open: String, close: String, closed: Boolean },
    tuesday: { open: String, close: String, closed: Boolean },
    wednesday: { open: String, close: String, closed: Boolean },
    thursday: { open: String, close: String, closed: Boolean },
    friday: { open: String, close: String, closed: Boolean }
  },
  city: { type: String, default: "Rajshahi", trim: true },
  district: { type: String, default: "Rajshahi", trim: true },
  latitude: { type: Number, default: 24.3745, min: -90, max: 90 },
  longitude: { type: Number, default: 88.6042, min: -180, max: 180 },
  rating: { type: Number, default: 4.8, min: 0, max: 5 },
  review_count: { type: Number, default: 0 },
  is_verified: { type: Boolean, default: true },
  is_active: { type: Boolean, default: true },
  active: { type: Boolean, default: true },
  is_24_7: { type: Boolean, default: false },
  opening_hours: {
    open: { type: String, default: "08:00 AM" },
    close: { type: String, default: "11:00 PM" }
  },
  delivery_available: { type: Boolean, default: true },
  delivery_areas: [{ type: String, maxlength: 100 }],
  delivery_eta_mins: { type: Number, default: 30 },
  delivery_fee: { type: Number, default: 40 },
  free_delivery_above: { type: Number, default: 500 },
  banner_image: { type: String, default: null },
  featured_notice: { type: String, default: null },
  // Unified RAG fields for n8n Vector Search / Context
  summary: { type: String, trim: true },
  search_text: { type: String, trim: true },

  accepted_payment_methods: [{
    type: String,
    enum: ["cash_on_delivery", "bkash", "nagad", "card", "sslcommerz"]
  }]
}, { timestamps: true });

pharmacySchema.index({ is_active: 1, is_verified: -1, name: 1 });
pharmacySchema.index({ is_active: 1, is_24_7: 1 });
pharmacySchema.index({ is_active: 1, delivery_available: 1 });
pharmacySchema.index({ name: "text", address: "text", area: "text" });
pharmacySchema.index({ city: 1, area: 1, is_active: 1 });
pharmacySchema.index({ source_record_id: 1 }, { sparse: true });
pharmacySchema.index({ owner_id: 1 });

module.exports = mongoose.model("Pharmacy", pharmacySchema);
