const mongoose = require('mongoose');

const medicineImageSchema = new mongoose.Schema({
  medicine_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    required: true,
    index: true
  },
  category_slug: {
    type: String,
    required: true,
    index: true
  },
  medicine_slug: {
    type: String,
    required: true,
    index: true
  },
  image_role: {
    type: String,
    enum: ['primary', 'detail', 'thumbnail', 'packaging', 'gallery'],
    default: 'primary',
    index: true
  },
  storage_provider: {
    type: String,
    enum: ['gridfs', 's3', 'local'],
    required: true
  },
  storage_key: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  url: {
    type: String,
    required: true
  },
  mime_type: {
    type: String,
    default: 'image/webp'
  },
  width: {
    type: Number,
    default: null
  },
  height: {
    type: Number,
    default: null
  },
  file_size: {
    type: Number,
    default: null
  },
  checksum_sha256: {
    type: String,
    required: true,
    index: true
  },
  source_screenshot_checksum: {
    type: String,
    default: null
  },
  source_url: {
    type: String,
    default: null
  },
  acquisition_method: {
    type: String,
    enum: ['screenshot_crop', 'manufacturer_source', 'asset_match', 'upload'],
    default: 'screenshot_crop'
  },
  verification_status: {
    type: String,
    enum: ['verified', 'pending', 'rejected'],
    default: 'verified',
    index: true
  },
  verified_at: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

medicineImageSchema.index({ medicine_id: 1, image_role: 1 });
medicineImageSchema.index({ category_slug: 1, medicine_slug: 1 });

module.exports = mongoose.model('MedicineImage', medicineImageSchema);

