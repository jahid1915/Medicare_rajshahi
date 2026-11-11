const mongoose = require("mongoose");

const medicineSchema = new mongoose.Schema({
  ...require('./medicineDetails'),
  slug: { type: String, trim: true },
  brand_name: { type: String, required: true, trim: true, index: true },
  generic_name: { type: String, default: '', trim: true, index: true },
  category: {
    type: String,
    required: true,
    enum: [
      "Analgesic & Antipyretic",
      "Gastrointestinal",
      "Antibiotic",
      "Antihistamine",
      "Cardiovascular",
      "Antidiabetic",
      "Vitamin & Mineral",
      "Respiratory",
      "Dermatological",
      "Neurological & Psychiatric",
      "Ophthalmic",
      "Emergency & Critical",
      "Other",
      // Arogga canonical category extensions
      "Cerebrovascular System",
      "Miscellaneous",
      "Anemia & Other Blood Disorders",
      "Anemia Other Blood Disorders",
      "Eye Preparations",
      "ENT Preparations",
      "Ent Preparations",
      "Chemotherapy & Immunosuppressants",
      "Chemotherapy Immunosuppressants",
      "Musculoskeletal Systems",
      "Central Nervous System",
      "Endocrine & Metabolic System",
      "Endocrine Metabolic System",
      "Dermatological Preparations",
      "Analgesic & Antipyretic",
      "Analgesic Antipyretic",
      "Vitamin Mineral & Nutritional Deficiency",
      "Vitamin Mineral Nutritional Deficiency",
      "Gastrointestinal System",
      "Allergy & Immune System",
      "Allergy Immune System",
      "Respiratory System",
      "Bone Formation & Disorders",
      "Bone Formation Disorders",
      "General Anesthesia"
    ],
    index: true
  },
  category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineCategory', default: null },
  subcategory_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineCategory', default: null },
  therapeutic_class: { type: String, default: null },
  manufacturer: { type: String, default: '', trim: true, index: true },
  dosage_form: {
    type: String,
    required: true,
    enum: [
      "Tablet",
      "Capsule",
      "Syrup",
      "Suspension",
      "Injection",
      "Ointment",
      "Eye Drops",
      "Inhaler",
      "Sachet",
      "Powder",
      "Other",
      // Extended dosage forms
      "Eye/Ear Drops",
      "Topical/Ointment",
      "Gel",
      "Lotion",
      "Suppository",
      "IV Infusion",
      "Iv Infusion",
      "Infusion",
      "Drops",
      "Pediatric Drops",
      "Paediatric Drops",
      "Cream",
      "Solution",
      "Spray",
      "Nasal Spray",
      "Vial",
      "Ampoule",
      "Medicine"
    ],
    default: "Tablet"
  },
  strength: { type: String, default: '', trim: true },
  unit: { type: String, default: "strip of 10" },
  unit_price: { type: Number, default: 0 },
  requires_prescription: { type: Boolean, default: null },
  is_otc: { type: Boolean, default: false },
  description: { type: String, default: "" },
  indications: { type: String, default: "" },
  dosage_guidelines: { type: String, default: "" },
  side_effects: { type: String, default: "" },
  precautions: { type: String, default: "" },
  image_url: { type: String, default: null },
  images: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  faqs: [{
    question: { type: String },
    answer: { type: String }
  }],
  related_medicine_ids: [{ type: String }],
  active_ingredients: [{ type: String }],
  is_active: { type: Boolean, default: true },
  publication_status: {
    type: String,
    enum: ['published', 'draft', 'needs_review', 'archived'],
    default: 'published',
    index: true
  },
  source_key: { type: String },
  source_id: { type: String },
  source_url: { type: String },
  source_category: { type: String },
  source_updated_at: Date,
  source_imported_at: Date,
  external_mrp: { type: Number, min: 0, default: null },
  external_selling_price: { type: Number, min: 0, default: null },
  external_discount_percent: { type: Number, min: 0, max: 100, default: null },
  external_availability: { type: String, default: 'unknown' },
  // Unified RAG fields for n8n Vector Search / Context
  summary: { type: String, trim: true },
  search_text: { type: String, trim: true },

  pack_size: { type: String, default: '' },
  description_status: { type: String, enum: ['unverified','educational','verified_indication'], default: 'unverified' },
  content_rights_reference: { type: String, default: '' },
  image_rights_reference: { type: String, default: '' }
}, { timestamps: true });

medicineSchema.index({ slug: 1 }, { unique: true, sparse: true });
medicineSchema.index({ is_active: 1, category: 1 });
medicineSchema.index({ is_active: 1, categories: 1, brand_name: 1 });
medicineSchema.index({ source_key: 1, source_id: 1 }, { unique: true, partialFilterExpression: { source_key: { $type: 'string' }, source_id: { $type: 'string' } } });
medicineSchema.index({ is_active: 1, brand_name: 1 });
medicineSchema.index({ is_active: 1, generic_name: 1 });
medicineSchema.index({
  brand_name: "text",
  generic_name: "text",
  manufacturer: "text",
  category: "text"
});

module.exports = mongoose.model("Medicine", medicineSchema);
