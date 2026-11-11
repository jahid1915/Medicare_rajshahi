const mongoose = require("mongoose");

const draftMedicineItemSchema = new mongoose.Schema({
  medicine_id: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", default: null },
  brand_name: { type: String, required: true },
  generic_name: { type: String, default: "" },
  dosage_form: { type: String, default: "Tablet" },
  strength: { type: String, default: "" },
  manufacturer: { type: String, default: "" },
  unit_price: { type: Number, default: 0 },
  dosage: { type: String, default: "1+0+1" },
  frequency: { type: String, default: "Twice daily after food" },
  duration: { type: String, default: "7 days" },
  timing: { type: String, default: "After meal" },
  instructions: { type: String, default: "" },
  is_verified_brand: { type: Boolean, default: true }
}, { _id: false });

const prescriptionDraftSchema = new mongoose.Schema({
  doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  patient_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  appointment_id: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null, index: true },
  chief_complaints: { type: String, default: "" },
  symptoms_input: [{ type: String }],
  normalized_symptoms: [{ type: String }],
  clinical_context: {
    age: { type: Number },
    gender: { type: String },
    allergies: { type: String },
    existing_conditions: { type: String },
    current_medications: { type: String }
  },
  ai_differential_suggestions: [{ type: mongoose.Schema.Types.Mixed }],
  selected_diagnoses: [{ type: String }],
  confirmed_diagnosis: { type: String, default: "" },
  vitals: {
    blood_pressure: { type: String, default: "" },
    pulse: { type: String, default: "" },
    temperature: { type: String, default: "" },
    weight: { type: String, default: "" }
  },
  medicines: [draftMedicineItemSchema],
  tests_advised: [{ type: String }],
  advice: { type: String, default: "" },
  safety_warnings: [{ type: mongoose.Schema.Types.Mixed }],
  safety_acknowledged: { type: Boolean, default: false },
  status: { type: String, enum: ["draft", "finalized", "discarded"], default: "draft" }
}, { timestamps: true });

prescriptionDraftSchema.index({ doctor_id: 1, appointment_id: 1 });

module.exports = mongoose.model("PrescriptionDraft", prescriptionDraftSchema);

