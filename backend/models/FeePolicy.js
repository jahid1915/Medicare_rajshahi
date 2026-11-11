const mongoose = require('mongoose');
const { CATEGORIES } = require('../utils/finance');
const schema = new mongoose.Schema({
  category: { type: String, enum: CATEGORIES, required: true },
  mode: { type: String, enum: ['percentage', 'fixed', 'combined'], required: true },
  basisPoints: { type: Number, required: true, min: 0, max: 10000 },
  fixedMinor: { type: Number, required: true, min: 0 },
  minimumMinor: { type: Number, required: true, min: 0 },
  maximumMinor: { type: Number, default: null },
  active: { type: Boolean, required: true },
  effectiveAt: { type: Date, required: true },
  reason: { type: String, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  previousPolicy: { type: mongoose.Schema.Types.ObjectId, default: null }
}, { timestamps: true });
schema.index({ category: 1, effectiveAt: -1 }, { unique: true });
schema.pre('save', function(next) { next(this.isNew ? null : new Error('Fee policy versions cannot be modified')); });
for (const operation of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'deleteOne', 'deleteMany', 'findOneAndDelete']) schema.pre(operation, function(next) { next(new Error('Fee policies are append-only')); });
module.exports = mongoose.model('FeePolicy', schema);
