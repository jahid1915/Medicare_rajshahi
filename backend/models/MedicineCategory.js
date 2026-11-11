const mongoose = require('mongoose');

const medicineCategorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    index: true
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    index: true
  },
  parent_category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MedicineCategory',
    default: null
  },
  description: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active',
    index: true
  },
  sort_order: {
    type: Number,
    default: 0
  },
  source_folder: {
    type: String,
    default: ''
  },
  source_url: {
    type: String,
    default: ''
  },
  medicine_count: {
    type: Number,
    default: 0
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

medicineCategorySchema.index({ status: 1, sort_order: 1, name: 1 });

module.exports = mongoose.model('MedicineCategory', medicineCategorySchema);

