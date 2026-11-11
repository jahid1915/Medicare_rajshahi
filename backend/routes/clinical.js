const express = require("express");
const router = express.Router();
const clinicalIntelligenceService = require("../services/clinicalIntelligenceService");
const PrescriptionDraft = require("../models/PrescriptionDraft");
const Prescription = require("../models/Prescription");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const User = require("../models/User");
const HealthRecord = require("../models/HealthRecord");
const HealthMeasurement = require("../models/HealthMeasurement");
const { protect } = require("../middleware/auth");
const { successResponse, errorResponse } = require("../utils/responseHelper");

/**
 * Feature B & H: Normalize symptoms and check for emergency red-flags
 * Public / Protected
 */
router.post("/normalize-symptoms", async (req, res, next) => {
  try {
    const { text } = req.body;
    const result = await clinicalIntelligenceService.normalizeSymptoms(text);
    return successResponse(res, result, "Symptoms normalized successfully");
  } catch (err) {
    next(err);
  }
});

/**
 * Feature B: Full differential diagnosis analysis
 */
router.post("/analyze-symptoms", async (req, res, next) => {
  try {
    const { symptoms, patientContext } = req.body;
    if (!symptoms) {
      return errorResponse(res, "Symptoms input is required", 400);
    }
    const analysis = await clinicalIntelligenceService.analyzeDifferentialDiagnosis(symptoms, patientContext || {});
    return successResponse(res, analysis, "Clinical analysis generated");
  } catch (err) {
    next(err);
  }
});

/**
 * Feature C: Retrieve clinical guidelines for a specific condition
 */
router.get("/guidelines/:conditionName", async (req, res, next) => {
  try {
    const { conditionName } = req.params;
    const guidelines = await clinicalIntelligenceService.getConditionGuidelines(conditionName);
    return successResponse(res, guidelines, "Clinical guidelines retrieved");
  } catch (err) {
    next(err);
  }
});

/**
 * Feature D & E: Retrieve matching Bangladeshi pharmaceutical brands for a generic
 */
router.get("/generics/:genericName/brands", async (req, res, next) => {
  try {
    const { genericName } = req.params;
    const { dosage_form, strength, manufacturer } = req.query;
    const brands = await clinicalIntelligenceService.getMatchingBrandsForGeneric(genericName, {
      dosage_form,
      strength,
      manufacturer
    });
    return successResponse(res, brands, `Found ${brands.length} verified pharmaceutical brands`);
  } catch (err) {
    next(err);
  }
});

/**
 * Feature G: Real-time medication safety check
 */
router.post("/safety-check", async (req, res, next) => {
  try {
    const { prescribedMedicines, patientContext } = req.body;
    if (!Array.isArray(prescribedMedicines)) {
      return errorResponse(res, "prescribedMedicines must be an array", 400);
    }
    const safetyReport = await clinicalIntelligenceService.checkMedicationSafety(
      prescribedMedicines,
      patientContext || {}
    );
    return successResponse(res, safetyReport, "Medication safety check completed");
  } catch (err) {
    next(err);
  }
});

const axios = require("axios");
const PYTHON_AI_URL = process.env.PYTHON_AI_SERVICE_URL || "http://127.0.0.1:8000";

/**
 * Track 5 & Module C: Early CKD Risk Screening via Python AI Service
 */
router.post("/ckd-screening", async (req, res, next) => {
  try {
    const response = await axios.post(`${PYTHON_AI_URL}/ai/v1/clinical/risk-screening`, req.body, { timeout: 5000 });
    return successResponse(res, response.data, "CKD risk screening completed via Python AI");
  } catch (err) {
    // Graceful fallback heuristic if microservice is offline
    const bp = Number(req.body.systolic_bp || 120);
    const alb = Number(req.body.urine_albumin_dipstick || 0);
    const prob = alb > 0 || bp >= 140 ? 0.45 : 0.08;
    return successResponse(res, {
      model_version: "fallback-heuristic-1.0.0",
      ckd_risk_probability: prob,
      percentage: `${prob * 100}%`,
      risk_tier: prob >= 0.4 ? "MODERATE_TO_HIGH_RISK" : "LOW_RISK",
      clinical_action: "Standard laboratory testing advised (microservice fallback)",
      key_contributing_factors: bp >= 140 ? ["Hypertension"] : [],
      disclaimer: "⚠️ Screening indicator (Offline Fallback)"
    }, "CKD screening processed via gateway fallback");
  }
});

/**
 * Module C: Patient Deterioration Early Warning Score (NEWS2) via Python AI Service
 */
router.post("/deterioration-risk", async (req, res, next) => {
  try {
    const response = await axios.post(`${PYTHON_AI_URL}/ai/v1/clinical/deterioration-risk`, req.body, { timeout: 5000 });
    return successResponse(res, response.data, "Patient deterioration evaluated via Python AI");
  } catch (err) {
    next(err);
  }
});

/**
 * Track 2 & Module D: Biomedical ECG DSP & Rhythm Analysis via Python AI Service
 */
router.post("/ecg-analysis", async (req, res, next) => {
  try {
    const response = await axios.post(`${PYTHON_AI_URL}/ai/v1/signal/ecg/analyze`, req.body, { timeout: 8000 });
    return successResponse(res, response.data, "ECG waveform evaluated via Python AI DSP & 1D-CNN");
  } catch (err) {
    next(err);
  }
});

/**
 * Track 4 & Module G: Hospital Bed & ICU Capacity Forecasting via Python AI Service
 */
router.post("/hospital-forecast", async (req, res, next) => {
  try {
    const response = await axios.post(`${PYTHON_AI_URL}/ai/v1/ops/forecast-capacity`, req.body, { timeout: 5000 });
    return successResponse(res, response.data, "Hospital bed forecast generated via Python AI");
  } catch (err) {
    next(err);
  }
});

/**
 * Module H: Pharmacy 30-Day Demand & Stock-Out Prediction via Python AI Service
 */
router.post("/pharmacy-demand-forecast", async (req, res, next) => {
  try {
    const response = await axios.post(`${PYTHON_AI_URL}/ai/v1/pharmacy/forecast-demand`, req.body, { timeout: 5000 });
    return successResponse(res, response.data, "Pharmacy demand forecasted via Python AI");
  } catch (err) {
    next(err);
  }
});

// Authentication required for clinical workspace actions below
router.use(protect);

/**
 * Feature A: Get aggregated patient clinical context from MongoDB
 */
router.get("/patient-context/:appointmentId", async (req, res, next) => {
  try {
    const { appointmentId } = req.params;

    const appt = await Appointment.findById(appointmentId).lean();
    if (!appt) {
      return errorResponse(res, "Appointment not found", 404);
    }

    const patientId = appt.patientId || appt.patient_id;
    let patientUser = null;
    let pastPrescriptions = [];
    let healthMeasurements = [];

    if (patientId) {
      patientUser = await User.findById(patientId).select("name email phone gender dateOfBirth age bloodGroup allergies chronicConditions medicalHistory address").lean();
      
      pastPrescriptions = await Prescription.find({ patient_id: patientId })
        .sort({ createdAt: -1 })
        .limit(5)
        .select("prescription_number diagnosis medicines createdAt doctor_name hospital_name")
        .lean();

      healthMeasurements = await HealthMeasurement.find({ patient: patientId })
        .sort({ recordedAt: -1 })
        .limit(5)
        .lean();
    }

    // Build comprehensive context
    const context = {
      appointment_id: appt._id,
      serial_number: appt.serialNumber || appt.appointmentId || "",
      consultation_type: appt.consultation_type || appt.appointmentType || "in_person",
      patient: {
        id: patientId,
        name: patientUser?.name || appt.patientName || appt.patient_name || "Patient",
        gender: patientUser?.gender || appt.gender || "Not specified",
        age: patientUser?.age || appt.age || "Not specified",
        phone: patientUser?.phone || appt.patientPhone || appt.patient_phone || "",
        blood_group: patientUser?.bloodGroup || appt.bloodGroup || "Unknown",
        allergies: patientUser?.allergies || "None documented",
        chronic_conditions: patientUser?.chronicConditions || "None documented",
        medical_history: patientUser?.medicalHistory || appt.consultationReason || ""
      },
      current_complaints: appt.consultationReason || appt.symptoms || "",
      vitals: {
        blood_pressure: healthMeasurements.find(m => m.type === "blood_pressure")?.value || "",
        pulse: healthMeasurements.find(m => m.type === "heart_rate")?.value || "",
        temperature: healthMeasurements.find(m => m.type === "temperature")?.value || "",
        weight: healthMeasurements.find(m => m.type === "weight")?.value || ""
      },
      past_prescriptions: pastPrescriptions.map(p => ({
        id: p._id,
        prescription_number: p.prescription_number,
        diagnosis: p.diagnosis,
        doctor_name: p.doctor_name,
        date: p.createdAt,
        medicines: (p.medicines || []).map(m => m.medicine_name).join(", ")
      }))
    };

    return successResponse(res, context, "Patient clinical context loaded");
  } catch (err) {
    next(err);
  }
});

/**
 * Feature F: Fetch prescription draft
 */
router.get("/draft/:appointmentId", async (req, res, next) => {
  try {
    const { appointmentId } = req.params;
    const draft = await PrescriptionDraft.findOne({
      appointment_id: appointmentId,
      status: "draft"
    }).sort({ updatedAt: -1 }).lean();

    return successResponse(res, draft || null, draft ? "Draft retrieved" : "No active draft found");
  } catch (err) {
    next(err);
  }
});

/**
 * Feature F: Save or update prescription draft
 */
router.post("/draft", async (req, res, next) => {
  try {
    const {
      appointment_id,
      patient_id,
      chief_complaints,
      symptoms_input,
      normalized_symptoms,
      clinical_context,
      ai_differential_suggestions,
      selected_diagnoses,
      confirmed_diagnosis,
      vitals,
      medicines,
      tests_advised,
      advice,
      safety_warnings,
      safety_acknowledged
    } = req.body;

    let doctorUserId = req.user._id;

    let draft = null;
    if (appointment_id) {
      draft = await PrescriptionDraft.findOne({
        appointment_id,
        status: "draft"
      });
    }

    if (draft) {
      // Update existing draft
      draft.chief_complaints = chief_complaints ?? draft.chief_complaints;
      draft.symptoms_input = symptoms_input ?? draft.symptoms_input;
      draft.normalized_symptoms = normalized_symptoms ?? draft.normalized_symptoms;
      draft.clinical_context = clinical_context ?? draft.clinical_context;
      draft.ai_differential_suggestions = ai_differential_suggestions ?? draft.ai_differential_suggestions;
      draft.selected_diagnoses = selected_diagnoses ?? draft.selected_diagnoses;
      draft.confirmed_diagnosis = confirmed_diagnosis ?? draft.confirmed_diagnosis;
      draft.vitals = vitals ?? draft.vitals;
      draft.medicines = medicines ?? draft.medicines;
      draft.tests_advised = tests_advised ?? draft.tests_advised;
      draft.advice = advice ?? draft.advice;
      draft.safety_warnings = safety_warnings ?? draft.safety_warnings;
      draft.safety_acknowledged = safety_acknowledged ?? draft.safety_acknowledged;
      await draft.save();
    } else {
      // Create new draft
      draft = await PrescriptionDraft.create({
        doctor_id: doctorUserId,
        patient_id: patient_id || req.user._id,
        appointment_id: appointment_id || null,
        chief_complaints: chief_complaints || "",
        symptoms_input: symptoms_input || [],
        normalized_symptoms: normalized_symptoms || [],
        clinical_context: clinical_context || {},
        ai_differential_suggestions: ai_differential_suggestions || [],
        selected_diagnoses: selected_diagnoses || [],
        confirmed_diagnosis: confirmed_diagnosis || "",
        vitals: vitals || {},
        medicines: medicines || [],
        tests_advised: tests_advised || [],
        advice: advice || "",
        safety_warnings: safety_warnings || [],
        safety_acknowledged: Boolean(safety_acknowledged),
        status: "draft"
      });
    }

    return successResponse(res, draft, "Prescription draft saved successfully");
  } catch (err) {
    next(err);
  }
});

/**
 * Feature F & I: Authorize, approve, and digitally sign prescription
 */
router.post("/sign-prescription", async (req, res, next) => {
  try {
    const {
      appointment_id,
      patient_id,
      diagnosis,
      chief_complaints,
      vitals,
      medicines,
      tests_advised,
      advice,
      follow_up_date,
      safety_warnings,
      safety_acknowledged
    } = req.body;

    if (!["doctor", "specialist_doctor", "admin"].includes(req.user.role)) {
      return errorResponse(res, "Only authorized clinical practitioners can sign prescriptions", 403);
    }

    if (!diagnosis || !diagnosis.trim()) {
      return errorResponse(res, "A confirmed clinical diagnosis is required to sign the prescription", 400);
    }

    if (!Array.isArray(medicines) || medicines.length === 0) {
      return errorResponse(res, "At least one medication is required", 400);
    }

    // Critical safety block: if critical interactions exist and not acknowledged
    if (Array.isArray(safety_warnings) && safety_warnings.some(w => w.severity === "critical") && !safety_acknowledged) {
      return errorResponse(res, "Critical drug safety risk detected. Doctor must review and explicitly acknowledge the safety alert before signing.", 400);
    }

    // Find doctor profile
    const doctorProfile = await Doctor.findOne({
      $or: [{ user_id: req.user._id }, { email: req.user.email }]
    }).lean();

    let appointment = null;
    if (appointment_id) {
      appointment = await Appointment.findById(appointment_id);
    }

    // Format medicines for authoritative Prescription model
    const formattedMedicines = medicines.map(m => ({
      medicine_name: m.brand_name || m.medicine_name,
      generic_name: m.generic_name || "",
      dosage: m.dosage || "1+0+1",
      duration: m.duration || "7 days",
      timing: m.timing || "After meal",
      instructions: m.instructions || ""
    }));

    // Generate authoritative Prescription document
    const prescriptionDoc = await Prescription.create({
      patient_id: patient_id || appointment?.patientId || appointment?.patient_id || req.user._id,
      doctor_id: doctorProfile?._id || null,
      appointment_id: appointment?._id || null,
      appointment_number: appointment?.serialNumber || appointment?.appointmentId || "",
      doctor_name: doctorProfile?.name || req.user.name || "Attending Specialist",
      doctor_specialization: doctorProfile?.specialty || req.user.specialization || "General Medicine",
      doctor_bmdc_reg: doctorProfile?.bmdcRegistration || doctorProfile?.bmdc_reg || "BMDC-VERIFIED",
      hospital_name: doctorProfile?.chamberHospital || "Rajshahi Medical Center",
      diagnosis: diagnosis.trim(),
      chief_complaints: chief_complaints || "",
      vitals: vitals || {},
      medicines: formattedMedicines,
      tests_advised: Array.isArray(tests_advised) ? tests_advised : [],
      advice: advice || "Follow medication schedule strictly. Maintain adequate hydration.",
      follow_up_date: follow_up_date ? new Date(follow_up_date) : null,
      source_type: appointment?.consultation_type === "online" ? "teleconsultation" : "in_person",
      is_verified: true,
      verified_by: req.user._id
    });

    // Update appointment status to COMPLETED if linked
    if (appointment) {
      appointment.status = "COMPLETED";
      appointment.completed_at = new Date();
      await appointment.save();
    }

    // Mark any corresponding draft as finalized
    if (appointment_id) {
      await PrescriptionDraft.updateMany(
        { appointment_id, status: "draft" },
        { status: "finalized" }
      );
    }

    return successResponse(res, {
      prescription: prescriptionDoc,
      prescription_id: prescriptionDoc._id,
      prescription_number: prescriptionDoc.prescription_number,
      download_url: `/api/prescriptions/${prescriptionDoc._id}/pdf`
    }, "Prescription digitally signed and finalized successfully", 201);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

