const mongoose = require('mongoose');

const BloodInventoryTransactionSchema = new mongoose.Schema({
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BloodOrganization',
    required: true,
    index: true
  },
  inventoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BloodInventory',
    required: true
  },
  transactionType: {
    type: String,
    enum: ['STOCK_IN', 'RESERVE', 'RELEASE_RESERVATION', 'DISPATCH_ISSUE', 'EXPIRE', 'QUARANTINE', 'CORRECTION'],
    required: true
  },
  bloodGroup: {
    type: String,
    required: true
  },
  component: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    required: true
  },
  referenceId: {
    type: String,
    trim: true
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  notes: {
    type: String,
    trim: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  }
});

module.exports = mongoose.model('BloodInventoryTransaction', BloodInventoryTransactionSchema);

