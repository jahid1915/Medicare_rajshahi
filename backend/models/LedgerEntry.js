const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true },
  eventKey: { type: String, required: true, unique: true },
  kind: { type: String, enum: ['payment_verified', 'refund_reversal'], required: true },
  category: { type: String, required: true },
  currency: { type: String, enum: ['BDT'], default: 'BDT' },
  grossMinor: { type: Number, required: true },
  feeMinor: { type: Number, required: true },
  providerMinor: { type: Number, required: true },
  gatewayFeeMinor: { type: Number, default: null },
  environment: { type: String, enum: ['live', 'sandbox'], required: true },
  policyVersion: { type: String, required: true },
  providerId: { type: mongoose.Schema.Types.ObjectId, default: null },
  occurredAt: { type: Date, required: true },
  settlementStatus: { type: String, enum: ['unverified'], default: 'unverified' }
}, { timestamps: true });
schema.index({ environment: 1, occurredAt: -1, category: 1 });
schema.pre('save', function(next) { next(this.isNew ? null : new Error('Ledger entries cannot be modified')); });
for (const operation of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'deleteOne', 'deleteMany', 'findOneAndDelete']) schema.pre(operation, function(next) { next(new Error('Ledger is append-only')); });
module.exports = mongoose.model('LedgerEntry', schema);
