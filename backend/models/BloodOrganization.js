const mongoose = require('mongoose');

const BloodOrganizationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  nameBn: {
    type: String,
    trim: true
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['blood_bank', 'transfusion_center', 'voluntary_org', 'hospital_blood_bank'],
    default: 'blood_bank'
  },
  address: {
    type: String,
    required: true,
    trim: true
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    }
  },
  phone: {
    type: String,
    required: true,
    trim: true
  },
  secondaryPhone: {
    type: String,
    trim: true
  },
  operatingHours: {
    type: String,
    default: 'Open 24 hours'
  },
  services: [{
    type: String,
    trim: true
  }],
  homeCollectionEnabled: {
    type: Boolean,
    default: false
  },
  verificationStatus: {
    type: String,
    enum: ['VERIFIED', 'PENDING_VERIFICATION', 'UNVERIFIED', 'REJECTED'],
    default: 'PENDING_VERIFICATION',
    index: true
  },
  verifiedAt: {
    type: Date
  },
  rating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  reviewsCount: {
    type: Number,
    default: 0
  },
  plusCode: {
    type: String,
    trim: true
  },
  source: {
    type: String,
    default: 'Directory submission'
  },
  city: {
    type: String,
    default: 'Rajshahi'
  },
  division: {
    type: String,
    default: 'Rajshahi'
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

BloodOrganizationSchema.index({ location: '2dsphere' });
BloodOrganizationSchema.index({ name: 'text', address: 'text', phone: 'text' });

module.exports = mongoose.model('BloodOrganization', BloodOrganizationSchema);
