const mongoose = require('mongoose');

const BloodDonorSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  contact: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  email: {
    type: String,
    trim: true,
    lowercase: true
  },
  bloodGroup: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
    required: true,
    index: true
  },
  city: {
    type: String,
    default: 'Rajshahi'
  },
  area: {
    type: String,
    required: true,
    trim: true
  },
  preferredDonationLocation: {
    type: String,
    trim: true
  },
  availability: {
    type: String,
    enum: ['AVAILABLE', 'UNAVAILABLE', 'RECENTLY_DONATED'],
    default: 'AVAILABLE',
    index: true
  },
  preferredContactMethod: {
    type: String,
    enum: ['PHONE', 'SMS', 'WHATSAPP'],
    default: 'PHONE'
  },
  consent: {
    type: Boolean,
    required: true,
    default: true
  },
  lastDonationDate: {
    type: Date
  },
  donationCount: {
    type: Number,
    default: 0
  },
  screeningResponses: {
    type: Object,
    default: {}
  },
  preferredOrganization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BloodOrganization'
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE'],
    default: 'ACTIVE'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('BloodDonor', BloodDonorSchema);

