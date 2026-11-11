const mongoose = require("mongoose");

const ambulanceTrackingSchema = new mongoose.Schema({
  ambulanceId: {
    type: String,
    required: true,
    unique: true,
    index: true,
    trim: true
  },
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  vehicleNumber: {
    type: String,
    trim: true,
    default: ""
  },
  providerName: {
    type: String,
    trim: true,
    default: "Rajshahi Emergency Ambulance"
  },
  ambulanceType: {
    type: String,
    enum: ["Basic Ambulance (BLS)", "AC Ambulance", "ICU Ambulance", "Specialized Ambulance", "Freezer Ambulance"],
    default: "Basic Ambulance (BLS)"
  },
  isTrackingActive: {
    type: Boolean,
    default: false,
    index: true
  },
  status: {
    type: String,
    enum: ["available", "on_trip", "offline"],
    default: "offline",
    index: true
  },
  currentLocation: {
    latitude: { type: Number, min: -90, max: 90, default: null },
    longitude: { type: Number, min: -180, max: 180, default: null }
  },
  lastUpdatedAt: {
    type: Date,
    default: null
  },
  activeTripId: {
    type: String,
    default: null
  }
  ,registrationNumber: { type: String, maxlength: 150, default: '' },
  verificationStatus: { type: String, enum: ['unverified','verified'], default: 'unverified' }
}, { timestamps: true });

ambulanceTrackingSchema.index({ isTrackingActive: 1, lastUpdatedAt: -1 });

module.exports = mongoose.model("AmbulanceTracking", ambulanceTrackingSchema);
