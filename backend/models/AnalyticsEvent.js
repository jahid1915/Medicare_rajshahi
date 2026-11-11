const mongoose = require("mongoose");

/**
 * Privacy-conscious analytics event model.
 * Tracks website visitor activity without storing sensitive clinical information.
 * Never stores OTPs, tokens, or full query strings.
 */
const analyticsEventSchema = new mongoose.Schema({
  event_type: {
    type: String,
    required: true,
    enum: [
      "page_view",
      "session_start",
      "session_end",
      "navigation",
      "doctor_profile_view",
      "hospital_page_view",
      "diagnostic_page_view",
      "pharmacy_page_view",
      "appointment_funnel_start",
      "appointment_funnel_step",
      "booking_success",
      "booking_failed",
      "auth_attempt",
      "auth_success",
      "registration_start",
      "registration_complete",
      "search_performed",
      "contact_form_submit"
    ],
    index: true
  },
  // Anonymous session identifier — NOT a user ID
  session_id: {
    type: String,
    required: true,
    index: true
  },
  // Authenticated user ID — only when legitimately available
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true
  },
  // Page category (sanitized route, not full URL)
  page_category: {
    type: String,
    default: null
  },
  // Referrer category (not full referrer URL)
  referrer_category: {
    type: String,
    enum: ["direct", "search_engine", "social_media", "referral", "email", "campaign", "unknown", null],
    default: "unknown"
  },
  // Campaign attribution
  campaign: {
    source: { type: String, default: null },
    medium: { type: String, default: null },
    name: { type: String, default: null }
  },
  // Device info (category only, not fingerprint)
  device_category: {
    type: String,
    enum: ["desktop", "tablet", "mobile", "unknown", null],
    default: "unknown"
  },
  browser_family: {
    type: String,
    default: null
  },
  // Metadata — generic key-value for event-specific data
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  // Consent state
  consent_given: {
    type: Boolean,
    default: false
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
}, { timestamps: false });

// Compound indexes for common analytics queries
analyticsEventSchema.index({ event_type: 1, timestamp: -1 });
analyticsEventSchema.index({ session_id: 1, timestamp: 1 });
analyticsEventSchema.index({ page_category: 1, timestamp: -1 });
analyticsEventSchema.index({ device_category: 1, timestamp: -1 });

// TTL index — automatically delete events older than 180 days
analyticsEventSchema.index({ timestamp: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

module.exports = mongoose.model("AnalyticsEvent", analyticsEventSchema);
