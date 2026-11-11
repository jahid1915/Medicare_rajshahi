const mongoose = require('mongoose');

const medicineIngestionJobSchema = new mongoose.Schema({
  job_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  category: {
    type: String,
    required: true,
    index: true
  },
  category_slug: {
    type: String,
    required: true,
    index: true
  },
  source_folder: {
    type: String,
    required: true
  },
  mode: {
    type: String,
    enum: ['dry-run', 'apply'],
    default: 'dry-run'
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed', 'paused'],
    default: 'pending',
    index: true
  },
  total_screenshots: {
    type: Number,
    default: 0
  },
  processed_count: {
    type: Number,
    default: 0
  },
  inserted_count: {
    type: Number,
    default: 0
  },
  updated_count: {
    type: Number,
    default: 0
  },
  skipped_count: {
    type: Number,
    default: 0
  },
  duplicate_count: {
    type: Number,
    default: 0
  },
  review_count: {
    type: Number,
    default: 0
  },
  failed_count: {
    type: Number,
    default: 0
  },
  error_log: [{
    file: String,
    medicine: String,
    message: String,
    timestamp: { type: Date, default: Date.now }
  }],
  checkpoints: {
    last_processed_index: { type: Number, default: 0 },
    last_processed_file: { type: String, default: null },
    resumed_at: Date
  },
  report: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({})
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

medicineIngestionJobSchema.index({ status: 1, created_at: -1 });

module.exports = mongoose.model('MedicineIngestionJob', medicineIngestionJobSchema);
