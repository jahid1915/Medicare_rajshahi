const mongoose = require('mongoose');

const BloodInventorySchema = new mongoose.Schema({
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BloodOrganization',
    required: true,
    index: true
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
    default: 'Whole Blood',
    index: true
  },
  availableUnits: {
    type: Number,
    required: true,
    default: 0,
    min: 0
  },
  reservedUnits: {
    type: Number,
    default: 0,
    min: 0
  },
  unitBatchCode: {
    type: String,
    trim: true
  },
  collectionDate: {
    type: Date,
    default: Date.now
  },
  expiryDate: {
    type: Date
  },
  testingStatus: {
    type: String,
    enum: ['TESTED_SAFE', 'QUARANTINED', 'UNDER_TESTING'],
    default: 'TESTED_SAFE'
  },
  inventoryStatus: {
    type: String,
    enum: ['AVAILABLE', 'LIMITED', 'OUT_OF_STOCK', 'RESERVED', 'EXPIRED'],
    default: 'AVAILABLE',
    index: true
  },
  lastUpdatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

BloodInventorySchema.index({ organizationId: 1, bloodGroup: 1, component: 1 }, { unique: true });

module.exports = mongoose.model('BloodInventory', BloodInventorySchema);

