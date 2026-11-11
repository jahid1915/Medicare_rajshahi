const mongoose = require('mongoose');

const DonationAppointmentSchema = new mongoose.Schema({
  trackingCode: {
    type: String,
    required: true,
    unique: true
  },
  donorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BloodDonor',
    required: true,
    index: true
  },
  donorName: {
    type: String,
    required: true
  },
  contact: {
    type: String,
    required: true
  },
  bloodGroup: {
    type: String,
    required: true
  },
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BloodOrganization',
    required: true,
    index: true
  },
  donationType: {
    type: String,
    enum: ['FACILITY', 'HOME_COLLECTION'],
    default: 'FACILITY'
  },
  scheduledAt: {
    type: Date,
    required: true
  },
  appointmentStatus: {
    type: String,
    enum: ['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
    default: 'SCHEDULED'
  },
  screeningStatus: {
    type: String,
    enum: ['PENDING', 'PASSED', 'DEFERRED'],
    default: 'PENDING'
  },
  collectionStatus: {
    type: String,
    enum: ['PENDING', 'COMPLETED', 'FAILED'],
    default: 'PENDING'
  },
  notes: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('DonationAppointment', DonationAppointmentSchema);

