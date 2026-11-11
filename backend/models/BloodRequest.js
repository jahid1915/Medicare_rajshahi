const mongoose = require('mongoose');

const BloodRequestSchema = new mongoose.Schema({
  trackingCode: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  patientName: {
    type: String,
    required: true,
    trim: true
  },
  contact: {
    type: String,
    required: true,
    trim: true
  },
  bloodGroup: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
    required: true,
    index: true
  },
  component: {
    type: String,
    enum: ['Whole Blood', 'PRBC', 'Platelets', 'FFP', 'Cryoprecipitate'],
    default: 'Whole Blood'
  },
  unitsRequired: {
    type: Number,
    required: true,
    min: 1,
    default: 1
  },
  hospital: {
    type: String,
    required: true,
    trim: true
  },
  hospitalLocation: {
    type: String,
    default: 'Rajshahi, Bangladesh',
    trim: true
  },
  requiredDate: {
    type: Date,
    default: () => new Date(Date.now() + 24 * 3600 * 1000)
  },
  urgency: {
    type: String,
    enum: ['CRITICAL_EMERGENCY', 'CRITICAL', 'URGENT', 'STANDARD', 'ROUTINE'],
    default: 'URGENT',
    index: true
  },
  medicalContact: {
    type: String,
    trim: true
  },
  additionalInstructions: {
    type: String,
    trim: true
  },
  reason: {
    type: String,
    trim: true
  },
  notes: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['PENDING', 'UNDER_REVIEW', 'AVAILABILITY_FOUND', 'ACCEPTED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'REJECTED', 'CANCELLED', 'EXPIRED'],
    default: 'PENDING'
  },
  timeline: [{
    status: String,
    updatedAt: {
      type: Date,
      default: Date.now
    },
    comment: String
  }],
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  assignedOrganizations: [{
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodOrganization'
    },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'PARTIAL'],
      default: 'PENDING'
    },
    unitsAllocated: {
      type: Number,
      default: 0
    },
    notes: String,
    respondedAt: Date
  }],
  requestStatus: {
    type: String,
    enum: ['PENDING', 'UNDER_REVIEW', 'AVAILABILITY_FOUND', 'ACCEPTED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'REJECTED', 'CANCELLED', 'EXPIRED'],
    default: 'PENDING',
    index: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('BloodRequest', BloodRequestSchema);
