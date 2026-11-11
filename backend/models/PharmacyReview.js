const mongoose = require('mongoose');

const pharmacyReviewSchema = new mongoose.Schema({
  pharmacy_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pharmacy',
    required: true,
    index: true
  },
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  order_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PharmacyOrder',
    default: null,
    index: true
  },
  patient_name: {
    type: String,
    required: true,
    trim: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  review_text: {
    type: String,
    trim: true,
    default: '',
    maxlength: 1000
  },
  delivery_rating: {
    type: Number,
    min: 1,
    max: 5,
    default: 5
  },
  product_availability_rating: {
    type: Number,
    min: 1,
    max: 5,
    default: 5
  },
  is_verified_purchase: {
    type: Boolean,
    default: true
  },
  status: {
    type: String,
    enum: ['approved', 'pending_moderation', 'rejected'],
    default: 'approved',
    index: true
  }
}, { timestamps: true });

pharmacyReviewSchema.index({ pharmacy_id: 1, order_id: 1 }, { unique: true, sparse: true });
pharmacyReviewSchema.index({ pharmacy_id: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('PharmacyReview', pharmacyReviewSchema);

