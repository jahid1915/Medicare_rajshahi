const mongoose = require('mongoose');
const nullable = { type: String, default: null };
const sub = (fields) => new mongoose.Schema(fields, { _id: false });
const overview = sub({ about: nullable, uses: [String], common_side_effects: [String], how_to_use: nullable, how_it_works: nullable, missed_dose: nullable, quick_tips: [String] });
const medical = sub(Object.fromEntries(['indication','administration','adult_dose','contraindication','mode_of_action','precaution','side_effects','interaction'].map(k => [k, nullable])));
const advice = sub({ status: nullable, advice: nullable });
const safety = sub(Object.fromEntries(['alcohol','pregnancy','breastfeeding','driving','kidney','liver'].map(k => [k, { type: advice, default: () => ({}) }])));
module.exports = {
  full_name: nullable, source_form: nullable, categories: { type: [String], default: [] },
  base_unit: nullable, sales_unit: nullable, source_discount: nullable,
  currency: { type: String, default: null }, release_characteristics: nullable,
  overview: { type: overview, default: () => ({}), select: false },
  medical_description: { type: medical, default: () => ({}), select: false },
  safety_advices: { type: safety, default: () => ({}), select: false },
  verification: { type: sub({ status: { type: String, enum: ['imported','verified'], default: 'imported' }, reviewed_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, reviewed_at: { type: Date, default: null }, reference: nullable }), default: () => ({}) },
  alternative_brands: { type: [sub({ name: { type: String, required: true }, manufacturer: nullable, price_per_unit: { type: Number, min: 0, default: null }, savings: nullable, generic_name: nullable, strength: nullable, form: nullable, release_characteristics: nullable, verified_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, verified_at: Date, reference: nullable })], default: [] },
  source_raw: { type: mongoose.Schema.Types.Mixed, select: false },
  source_hash: { type: String, select: false },
  source_file_hash: { type: String, select: false },
  last_updated: Date,
};
