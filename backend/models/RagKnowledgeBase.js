const mongoose = require("mongoose");

const ragKnowledgeBaseSchema = new mongoose.Schema({
  entity_type: {
    type: String,
    required: true,
    enum: [
      "hospital",
      "doctor",
      "diagnostic",
      "test",
      "ambulance",
      "pharmacy",
      "medicine",
      "faq_policy"
    ],
    index: true
  },
  entity_id: { type: String, required: true, index: true },
  title: { type: String, required: true, trim: true },
  category: { type: String, trim: true, default: "General" },
  
  // Natural language content specifically formatted for n8n Vector Search / LLM Context
  summary: { type: String, required: true, trim: true },
  search_text: { type: String, required: true, trim: true },
  
  // Structured metadata for direct retrieval filters
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },

  // City & area scoping
  city: { type: String, default: "Rajshahi", index: true },
  area: { type: String, default: "Rajshahi" },
  
  // Timestamps & Active status
  is_active: { type: Boolean, default: true, index: true },
  last_synced_at: { type: Date, default: Date.now }
}, {
  timestamps: true,
  collection: "rag_knowledge_base"
});

ragKnowledgeBaseSchema.index({ entity_type: 1, is_active: 1 });
ragKnowledgeBaseSchema.index({
  title: "text",
  summary: "text",
  search_text: "text"
});

module.exports = mongoose.model("RagKnowledgeBase", ragKnowledgeBaseSchema);

