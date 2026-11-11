const mongoose = require("mongoose");

const hospitalSchema = new mongoose.Schema({
  diagnostic_tests: [{
    name: { type: String, required: true, trim: true },
    synonyms: [String],
    fee: { type: Number, required: true, min: 0 },
    preparation: { type: String, default: '' },
    active: { type: Boolean, default: true },
    verified_at: { type: Date, default: null }
  }],
  name:       { type: String, required: true, trim: true },
  short_name: { type: String, trim: true },
  type: {
    type: String,
    enum: ["government", "private", "clinic", "ngo"],
    required: true
  },
  // Location — Rajshahi first, then nationwide
  city:       { type: String, default: "Rajshahi" },
  district:   { type: String, default: "Rajshahi" },
  division:   { type: String, default: "Rajshahi" },
  area:       { type: String },
  address:    { type: String },
  latitude:   { type: Number, default: null, min: -90, max: 90 },
  longitude:  { type: Number, default: null, min: -180, max: 180 },

  // Contact
  phone:           { type: String, default: null },
  emergency_phone: { type: String, default: null },
  email:           { type: String, default: null },
  website:         { type: String, default: null },

  // Google Maps & External Verification
  google_place_id:     { type: String, default: null, index: true },
  google_maps_url:     { type: String, default: null },
  google_rating:       { type: Number, default: null },
  google_review_count: { type: Number, default: 0 },
  open_status:         { type: String, default: null },
  reviews: [{
    author_name:   { type: String, default: '' },
    rating:        { type: Number, default: 5 },
    relative_time: { type: String, default: '' },
    text:          { type: String, default: '' },
    source:        { type: String, default: 'Google Maps' }
  }],

  // Verification
  is_verified:        { type: Boolean, default: false },
  verification_level: {
    type: String,
    enum: ["verified", "hospital_verified", "admin_verified", "unverified"],
    default: "unverified"
  },
  verified_at: { type: Date, default: null },
  verified_by: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

  // Key Facilities (top-level flags for quick filtering)
  has_icu:        { type: Boolean, default: false },
  has_ccu:        { type: Boolean, default: false },
  has_nicu:       { type: Boolean, default: false },
  has_picu:       { type: Boolean, default: false },
  has_hdu:        { type: Boolean, default: false },
  has_emergency:  { type: Boolean, default: false },
  has_blood_bank: { type: Boolean, default: false },
  has_pharmacy:   { type: Boolean, default: false },
  has_diagnostic: { type: Boolean, default: false },
  has_ambulance:  { type: Boolean, default: false },
  has_dialysis:   { type: Boolean, default: false },
  has_ot:         { type: Boolean, default: false },
  has_maternity:  { type: Boolean, default: false },

  // Bed Capacities — Total verifiable capacity vs available count
  bed_count_approx:        { type: Number, default: null },
  bed_capacity_total:      { type: Number, default: null },
  bed_capacity_available:  { type: Number, default: null },

  // Wards and Cabins Breakdown
  wards_and_cabins: {
    general_wards:  { type: String, default: null },
    private_cabins: { type: String, default: null },
    vip_cabins:     { type: String, default: null }
  },

  // Imaging & Diagnostic Services (CT, MRI, X-Ray, Ultrasound, etc.)
  imaging_diagnostic_services: [{ type: String }],

  // Data Quality & Provenance
  source_url:          { type: String, default: null },
  last_verified_date:  { type: String, default: null },
  data_quality_status: {
    type: String,
    enum: ["verified", "partially_verified", "needs_review", "unverified"],
    default: "unverified"
  },
  admission_info:      { type: String, default: null },

  // Facility Type (Hospital vs Diagnostic Center vs Clinic)
  facility_type: {
    type: String,
    enum: ["hospital", "diagnostic_center", "clinic", "specialized_center"],
    default: "hospital",
    index: true
  },

  // Associated Doctors practicing at this facility
  doctor_count: { type: Number, default: 0 },
  doctor_ids: [{ type: mongoose.Schema.Types.ObjectId, ref: "Doctor" }],
  specialties: [{ type: String }],
  visiting_hours: { type: String, default: null },

  // Services list
  services: [{ type: String }],

  // Unified RAG fields for n8n Vector Search / Context
  summary: { type: String, trim: true },
  search_text: { type: String, trim: true },

  description: { type: String },
  is_active:   { type: Boolean, default: true },

  // Admin reference
  admin_user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }

}, { timestamps: true });

// Indexes for common queries
hospitalSchema.index({ is_active: 1, is_verified: -1, name: 1 });
hospitalSchema.index({ is_active: 1, type: 1 });
hospitalSchema.index({ is_active: 1, area: 1 });
hospitalSchema.index({ city: 1, district: 1 });
hospitalSchema.index({ type: 1 });
hospitalSchema.index({ is_verified: 1 });
hospitalSchema.index({ has_icu: 1, has_emergency: 1 });
hospitalSchema.index({ name: "text", area: "text" }); // text search

module.exports = mongoose.model("Hospital", hospitalSchema);
