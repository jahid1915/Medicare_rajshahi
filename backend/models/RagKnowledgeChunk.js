const mongoose = require('mongoose');

const RagKnowledgeChunkSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      required: true,
      enum: [
        'doctor',
        'hospital',
        'diagnostic_center',
        'diagnostic_test',
        'medicine',
        'pharmacy',
        'ambulance',
        'faq_policy',
        'service_guide'
      ],
      index: true
    },
    entityId: {
      type: String,
      index: true,
      default: null
    },
    branchId: {
      type: String,
      default: null
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    content: {
      type: String,
      required: true
    },
    summary: {
      type: String,
      default: ''
    },
    embedding: {
      type: [Number],
      default: []
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    tags: {
      type: [String],
      default: [],
      index: true
    },
    source: {
      type: String,
      required: true
    },
    hash: {
      type: String,
      required: true,
      index: true
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

// Compound indexes for fast retrieval and duplicate elimination
RagKnowledgeChunkSchema.index({ entityType: 1, entityId: 1 });
RagKnowledgeChunkSchema.index({ entityType: 1, hash: 1 });
RagKnowledgeChunkSchema.index({ title: 'text', content: 'text', tags: 'text' });

module.exports = mongoose.model('RagKnowledgeChunk', RagKnowledgeChunkSchema);

