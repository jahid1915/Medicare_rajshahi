const mongoose = require('mongoose');

const BloodVolunteerSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  contact: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    trim: true,
    lowercase: true
  },
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BloodOrganization'
  },
  role: {
    type: String,
    enum: [
      'donor_coordinator',
      'blood_request_coordinator',
      'community_outreach',
      'emergency_communication',
      'logistics_assistant'
    ],
    default: 'donor_coordinator'
  },
  location: {
    type: String,
    required: true,
    trim: true
  },
  availability: {
    type: String,
    default: 'Part-time / On Call'
  },
  skills: [{
    type: String,
    trim: true
  }],
  consent: {
    type: Boolean,
    default: true
  },
  verificationStatus: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'SUSPENDED'],
    default: 'PENDING'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('BloodVolunteer', BloodVolunteerSchema);

