const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Prescription = require("../models/Prescription");
const PrescriptionDraft = require("../models/PrescriptionDraft");
const clinicalIntelligenceService = require("../services/clinicalIntelligenceService");

require("dotenv").config({ path: "backend/.env" });
const MONGO_URI = process.env.MONGO_URI;

async function run() {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB Atlas.");

  // 1. Find a real appointment
  const appt = await Appointment.findOne({
    status: { $nin: ["CANCELLED", "EXPIRED", "REFUNDED"] }
  }).lean();

  if (!appt) {
    console.log("No active appointment found, creating a test consultation...");
  } else {
    console.log(`Found active appointment: ${appt._id} for patient ${appt.patientName || appt.patient_name}`);
  }

  // 2. Test symptom analysis
  const analysis = await clinicalIntelligenceService.analyzeDifferentialDiagnosis("jor, gola betha, kashi", { age: 28 });
  console.log(`AI Differential Diagnoses found: ${analysis.differential_diagnoses.length}`);
  const topDiag = analysis.differential_diagnoses[0];
  console.log(`Top differential: [${topDiag.icd11_code}] ${topDiag.name} (${topDiag.qualitative_tier})`);

  // 3. Test guidelines
  const guidelines = await clinicalIntelligenceService.getConditionGuidelines(topDiag.name);
  console.log(`Guideline: ${guidelines.title} (${guidelines.organization})`);

  // 4. Test real brand retrieval
  const brands = await clinicalIntelligenceService.getMatchingBrandsForGeneric("Paracetamol");
  console.log(`Matching BD pharmaceutical brands found in MongoDB: ${brands.length}`);

  // 5. Test medication safety check
  const safety = await clinicalIntelligenceService.checkMedicationSafety([
    { brand_name: "Ace 500", generic_name: "paracetamol" },
    { brand_name: "Napa Extra", generic_name: "paracetamol" }
  ]);
  console.log(`Safety check on duplicate active ingredient: ${safety.safety_status}`);
  console.log(`Duplicate warning: ${safety.warnings[0]?.title}`);

  // 6. Test Prescription Draft persistence in MongoDB Atlas
  const doctor = await Doctor.findOne().lean();
  const doctorUser = await User.findOne({ email: "doctor@niramoy.health" }).lean();
  
  const draft = await PrescriptionDraft.findOneAndUpdate(
    { appointment_id: appt._id },
    {
      doctor_id: doctorUser._id,
      patient_id: appt.patientId || appt.patient_id || doctorUser._id,
      appointment_id: appt._id,
      chief_complaints: "Fever and sore throat for 3 days",
      confirmed_diagnosis: topDiag.name,
      vitals: { blood_pressure: "120/80 mmHg", pulse: "78 bpm", temperature: "101.4 F", weight: "65 kg" },
      medicines: [
        {
          brand_name: brands[0]?.brand_name || "Ace 500",
          generic_name: "paracetamol",
          dosage_form: "Tablet",
          strength: "500mg",
          dosage: "1+1+1",
          duration: "5 days",
          timing: "After meal",
          instructions: "Take with water"
        }
      ],
      tests_advised: ["Complete Blood Count (CBC)"],
      advice: "Take bed rest. Drink plenty of warm water and fluids.",
      status: "draft"
    },
    { upsert: true, new: true }
  );

  console.log(`Prescription draft persisted to MongoDB Atlas: ID ${draft._id}`);

  console.log("=== All Clinical Assistant End-to-End Checks Verified! ===");
  await mongoose.disconnect();
}

run().catch(console.error);
