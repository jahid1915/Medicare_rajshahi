const mongoose = require('mongoose');

const HomeCollectionRequestSchema = new mongoose.Schema({
  trackingCode: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  donorName: {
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
    required: true
  },
  address: {
    type: String,
    required: true,
    trim: true
  },
  area: {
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
    coordinates: [Number]
  },
  requestedDate: {
    type: Date,
    required: true
  },
  requestedTime: {
    type: String,
    required: true
  },
  preferredOrganizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BloodOrganization'
  },
  assignedOrganizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BloodOrganization'
  },
  assignedPersonnel: {
    name: String,
    phone: String,
    role: String,
    staffId: String
  },
  approvalStatus: {
    type: String,
    enum: ['SUBMITTED', 'AWAITING_APPROVAL', 'ACCEPTED', 'REJECTED', 'CANCELLED'],
    default: 'SUBMITTED'
  },
  collectionStatus: {
    type: String,
    enum: ['PERSONNEL_ASSIGNED', 'SCHEDULED', 'ON_THE_WAY', 'SCREENING_IN_PROGRESS', 'COLLECTION_COMPLETED', 'NOT_ELIGIBLE', 'CANCELLED'],
    default: 'SCHEDULED'
  },
  consent: {
    type: Boolean,
    default: true
  },
  instructions: String
}, {
  timestamps: true
});

module.exports = mongoose.model('HomeCollectionRequest', HomeCollectionRequestSchema);

