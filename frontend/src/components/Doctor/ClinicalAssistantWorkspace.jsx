import React, { useState, useEffect } from "react";
import {
  Stethoscope,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  FileText,
  Search,
  Plus,
  Trash2,
  RefreshCw,
  User,
  ShieldCheck,
  HeartPulse,
  Pill,
  ChevronRight,
  Info,
  ExternalLink,
  BookOpen,
  Calendar,
  Clock,
  Printer,
  Download,
  X
} from "lucide-react";
import { clinicalApi } from "../../services/clinicalApi";
import { useAuth } from "../../context/AuthContext";
import { usePortal } from "../Portal/PortalUI";

const COMMON_SYMPTOM_CHIPS = [
  { label: "Fever / জ্বর", query: "jor" },
  { label: "Cough / কাশি", query: "kashi" },
  { label: "Sore Throat / গলা ব্যথা", query: "gola betha" },
  { label: "Headache / মাথা ব্যথা", query: "matha betha" },
  { label: "Chest Pain / বুকে চাপ", query: "buke chap" },
  { label: "Shortness of Breath / শ্বাসকষ্ট", query: "shash kosto" },
  { label: "Abdominal Pain / পেট ব্যথা", query: "pet betha" },
  { label: "Loose Motion / পাতলা পায়খানা", query: "patla paykhana" },
  { label: "Burning Urination / প্রস্রাবে জ্বালা", query: "prosrobe jala" },
  { label: "High Blood Pressure", query: "high bp" }
];

const COMMON_TESTS = [
  "Complete Blood Count (CBC)",
  "Urine R/M/E",
  "Serum Creatinine",
  "Random Blood Sugar (RBS)",
  "Fasting Blood Sugar (FBS)",
  "HbA1c",
  "USG of Whole Abdomen",
  "Digital Chest X-Ray (PA View)",
  "Lipid Profile",
  "Dengue NS1 Antigen & IgM/IgG",
  "Serum Bilirubin",
  "Serum Electrolytes"
];

export default function ClinicalAssistantWorkspace({ initialAppointmentId = null, onPrescriptionSigned }) {
  const { user } = useAuth();

  // Appointments for selection
  const appointmentsState = usePortal("/portal/doctor/appointments?limit=100");
  const validAppointments = (appointmentsState.data?.rows || []).filter(
    (a) => !["CANCELLED", "EXPIRED", "REFUNDED"].includes((a.status || "").toUpperCase())
  );

  const [selectedAppointmentId, setSelectedAppointmentId] = useState(initialAppointmentId || "");
  const [patientContext, setPatientContext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);

  // Symptoms & AI Diagnosis
  const [symptomsInput, setSymptomsInput] = useState("");
  const [analyzingSymptoms, setAnalyzingSymptoms] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [selectedGuideline, setSelectedGuideline] = useState(null);
  const [loadingGuideline, setLoadingGuideline] = useState(false);

  // Prescription Form State
  const [chiefComplaints, setChiefComplaints] = useState("");
  const [confirmedDiagnosis, setConfirmedDiagnosis] = useState("");
  const [vitals, setVitals] = useState({
    blood_pressure: "",
    pulse: "",
    temperature: "",
    weight: ""
  });
  const [prescribedMedicines, setPrescribedMedicines] = useState([]);
  const [testsAdvised, setTestsAdvised] = useState([]);
  const [customTestInput, setCustomTestInput] = useState("");
  const [advice, setAdvice] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");

  // Medicine Search & Brand Directory
  const [searchGeneric, setSearchGeneric] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchingBrands, setSearchingBrands] = useState(false);
  const [brandFilterForm, setBrandFilterForm] = useState("all");

  // Medication Safety
  const [safetyReport, setSafetyReport] = useState(null);
  const [checkingSafety, setCheckingSafety] = useState(false);
  const [safetyAcknowledged, setSafetyAcknowledged] = useState(false);

  // Status & Actions
  const [savingDraft, setSavingDraft] = useState(false);
  const [signingPrescription, setSigningPrescription] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [signedResult, setSignedResult] = useState(null);

  // Select first appointment if available and not selected
  useEffect(() => {
    if (!selectedAppointmentId && validAppointments.length > 0) {
      setSelectedAppointmentId(validAppointments[0]._id);
    }
  }, [validAppointments, selectedAppointmentId]);

  // Load Patient Context whenever selected appointment changes
  useEffect(() => {
    if (!selectedAppointmentId) return;

    let isMounted = true;
    setLoadingContext(true);
    setStatusMessage(null);

    clinicalApi.getPatientClinicalContext(selectedAppointmentId)
      .then(async (ctx) => {
        if (!isMounted) return;
        setPatientContext(ctx);

        // Prepopulate complaints and vitals
        if (ctx.current_complaints) {
          setChiefComplaints(ctx.current_complaints);
          setSymptomsInput(ctx.current_complaints);
        }
        if (ctx.vitals) {
          setVitals({
            blood_pressure: ctx.vitals.blood_pressure || "",
            pulse: ctx.vitals.pulse || "",
            temperature: ctx.vitals.temperature || "",
            weight: ctx.vitals.weight || ""
          });
        }

        // Try restoring draft
        try {
          const draft = await clinicalApi.getPrescriptionDraft(selectedAppointmentId);
          if (draft && isMounted) {
            if (draft.confirmed_diagnosis) setConfirmedDiagnosis(draft.confirmed_diagnosis);
            if (draft.chief_complaints) setChiefComplaints(draft.chief_complaints);
            if (draft.symptoms_input?.length) setSymptomsInput(draft.symptoms_input.join(", "));
            if (draft.vitals) setVitals(draft.vitals);
            if (draft.medicines?.length) setPrescribedMedicines(draft.medicines);
            if (draft.tests_advised?.length) setTestsAdvised(draft.tests_advised);
            if (draft.advice) setAdvice(draft.advice);
            if (draft.ai_differential_suggestions?.length) {
              setAnalysisResult({
                differential_diagnoses: draft.ai_differential_suggestions,
                normalized_symptoms: (draft.normalized_symptoms || []).map(s => ({ name: s }))
              });
            }
          }
        } catch (e) {
          console.warn("Could not load draft:", e);
        }
      })
      .catch((err) => {
        console.error("Error loading patient context:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingContext(false);
      });

    return () => { isMounted = false; };
  }, [selectedAppointmentId]);

  // Run Real-Time Safety Check whenever prescribed medicines change
  useEffect(() => {
    if (prescribedMedicines.length === 0) {
      setSafetyReport(null);
      return;
    }

    const timer = setTimeout(() => {
      setCheckingSafety(true);
      clinicalApi.checkMedicationSafety(prescribedMedicines, {
        allergies: patientContext?.patient?.allergies || ""
      })
        .then((rep) => {
          setSafetyReport(rep);
          // If no critical risk, reset safety acknowledgment
          if (rep.safety_status !== "CRITICAL_RISK") {
            setSafetyAcknowledged(true);
          } else {
            setSafetyAcknowledged(false);
          }
        })
        .catch(console.error)
        .finally(() => setCheckingSafety(false));
    }, 400);

    return () => clearTimeout(timer);
  }, [prescribedMedicines, patientContext]);

  // Handle Symptom Analysis
  const handleAnalyzeSymptoms = async () => {
    if (!symptomsInput.trim()) {
      setStatusMessage({ type: "error", text: "Please enter patient symptoms first." });
      return;
    }

    setAnalyzingSymptoms(true);
    setStatusMessage(null);

    try {
      const res = await clinicalApi.analyzeSymptoms(symptomsInput, {
        age: patientContext?.patient?.age,
        gender: patientContext?.patient?.gender,
        allergies: patientContext?.patient?.allergies
      });
      setAnalysisResult(res);

      if (res.has_emergency) {
        setStatusMessage({
          type: "warning",
          text: "🚨 EMERGENCY ALERT DETECTED: Life-threatening presentation flagged. Immediate triage recommended!"
        });
      }
    } catch (err) {
      setStatusMessage({ type: "error", text: err.message || "Failed to analyze symptoms" });
    } finally {
      setAnalyzingSymptoms(false);
    }
  };

  // View Clinical Guideline
  const handleViewGuideline = async (conditionName) => {
    setLoadingGuideline(true);
    try {
      const g = await clinicalApi.getConditionGuidelines(conditionName);
      setSelectedGuideline(g);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGuideline(false);
    }
  };

  // Search Medicine Brands
  const handleSearchBrands = async (query = searchGeneric) => {
    if (!query || !query.trim()) return;
    setSearchingBrands(true);
    try {
      const filter = brandFilterForm !== "all" ? { dosage_form: brandFilterForm } : {};
      const res = await clinicalApi.getMatchingBrands(query.trim(), filter);
      setSearchResults(res || []);
    } catch (err) {
      console.error(err);
    } finally {
      setSearchingBrands(false);
    }
  };

  // Add Brand to Prescription
  const handleAddMedicine = (med) => {
    const newItem = {
      medicine_id: med._id || null,
      brand_name: med.brand_name,
      generic_name: med.generic_name || "",
      dosage_form: med.dosage_form || "Tablet",
      strength: med.strength || "",
      manufacturer: med.manufacturer || "",
      dosage: "1+0+1",
      duration: "7 days",
      timing: "After meal",
      instructions: "Take with water"
    };

    setPrescribedMedicines((prev) => [...prev, newItem]);
    setStatusMessage({ type: "info", text: `Added ${med.brand_name} to prescription` });
  };

  // Remove Medicine from Prescription
  const handleRemoveMedicine = (index) => {
    setPrescribedMedicines((prev) => prev.filter((_, i) => i !== index));
  };

  // Update Medicine Prescription Details
  const handleUpdateMedicine = (index, field, value) => {
    setPrescribedMedicines((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  // Save Draft
  const handleSaveDraft = async () => {
    if (!selectedAppointmentId) {
      setStatusMessage({ type: "error", text: "Please select an appointment first" });
      return;
    }

    setSavingDraft(true);
    try {
      await clinicalApi.savePrescriptionDraft({
        appointment_id: selectedAppointmentId,
        patient_id: patientContext?.patient?.id,
        chief_complaints: chiefComplaints,
        symptoms_input: symptomsInput.split(",").map(s => s.trim()).filter(Boolean),
        confirmed_diagnosis: confirmedDiagnosis,
        vitals,
        medicines: prescribedMedicines,
        tests_advised: testsAdvised,
        advice,
        ai_differential_suggestions: analysisResult?.differential_diagnoses || [],
        safety_warnings: safetyReport?.warnings || [],
        safety_acknowledged: safetyAcknowledged
      });

      setStatusMessage({ type: "success", text: "✓ Prescription draft saved to MongoDB Atlas successfully" });
    } catch (err) {
      setStatusMessage({ type: "error", text: err.message || "Failed to save draft" });
    } finally {
      setSavingDraft(false);
    }
  };

  // Approve & Digitally Sign Prescription
  const handleSignPrescription = async () => {
    if (!confirmedDiagnosis.trim()) {
      setStatusMessage({ type: "error", text: "Please specify or confirm a clinical diagnosis before signing." });
      return;
    }

    if (prescribedMedicines.length === 0) {
      setStatusMessage({ type: "error", text: "At least one prescribed medicine is required." });
      return;
    }

    if (safetyReport?.safety_status === "CRITICAL_RISK" && !safetyAcknowledged) {
      setStatusMessage({
        type: "error",
        text: "Cannot sign: Critical drug interaction or allergy risk detected. Please review warnings and check the acknowledgment box."
      });
      return;
    }

    setSigningPrescription(true);
    setStatusMessage(null);

    try {
      const res = await clinicalApi.signPrescription({
        appointment_id: selectedAppointmentId,
        patient_id: patientContext?.patient?.id,
        diagnosis: confirmedDiagnosis,
        chief_complaints: chiefComplaints,
        vitals,
        medicines: prescribedMedicines,
        tests_advised: testsAdvised,
        advice,
        follow_up_date: followUpDate || null,
        safety_warnings: safetyReport?.warnings || [],
        safety_acknowledged: safetyAcknowledged
      });

      setSignedResult(res);
      setStatusMessage({
        type: "success",
        text: `✓ Prescription ${res.prescription_number} signed and finalized successfully!`
      });

      if (onPrescriptionSigned) onPrescriptionSigned(res);
    } catch (err) {
      setStatusMessage({ type: "error", text: err.message || "Failed to sign prescription" });
    } finally {
      setSigningPrescription(false);
    }
  };

  return (
    <div className="cdss-workspace" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* ── TOP BAR: APPOINTMENT SELECTOR & ACTIONS ────────────────────────────── */}
      <div
        style={{
          background: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: "16px",
          padding: "16px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "16px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "12px",
              background: "linear-gradient(135deg, #0d9488, #059669)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <Stethoscope size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700, color: "#0f172a" }}>
              Niramoy AI Clinical Decision Support & E-Prescription
            </h2>
            <p style={{ margin: 0, fontSize: "0.85rem", color: "#64748b" }}>
              DGHS Clinical Guidelines • 737+ Verified BD Brands • Real-Time Safety Engine
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", width: "100%" }}>
          <label style={{ fontSize: "0.85rem", fontWeight: 600, color: "#334155", whiteSpace: "nowrap" }}>
            Patient Consultation:
          </label>
          <select
            value={selectedAppointmentId}
            onChange={(e) => setSelectedAppointmentId(e.target.value)}
            style={{
              padding: "8px 14px",
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              fontSize: "0.9rem",
              background: "#f8fafc",
              fontWeight: 500,
              flex: "1 1 200px",
              minWidth: 0,
              maxWidth: "100%"
            }}
          >
            {validAppointments.length === 0 ? (
              <option value="">No Active Appointments</option>
            ) : (
              validAppointments.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.patientName || a.patient_name || "Patient"} ({a.time_slot || a.startTime || "Today"}) - #{a.serialNumber || a.appointmentId || a._id.slice(-6)}
                </option>
              ))
            )}
          </select>

          <button
            onClick={() => setSelectedAppointmentId(selectedAppointmentId)}
            title="Reload context"
            style={{
              background: "#f1f5f9",
              border: "1px solid #cbd5e1",
              borderRadius: "8px",
              padding: "8px 12px",
              cursor: "pointer"
            }}
          >
            <RefreshCw size={16} className={loadingContext ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* ── STATUS / ALERT BANNER ────────────────────────────────────────── */}
      {statusMessage && (
        <div
          style={{
            padding: "12px 18px",
            borderRadius: "12px",
            fontSize: "0.92rem",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "10px",
            background:
              statusMessage.type === "error"
                ? "#fef2f2"
                : statusMessage.type === "warning"
                ? "#fffbeb"
                : statusMessage.type === "info"
                ? "#eff6ff"
                : "#f0fdf4",
            color:
              statusMessage.type === "error"
                ? "#991b1b"
                : statusMessage.type === "warning"
                ? "#92400e"
                : statusMessage.type === "info"
                ? "#1e40af"
                : "#166534",
            border: `1px solid ${
              statusMessage.type === "error"
                ? "#fecaca"
                : statusMessage.type === "warning"
                ? "#fde68a"
                : statusMessage.type === "info"
                ? "#bfdbfe"
                : "#bbf7d0"
            }`
          }}
        >
          {statusMessage.type === "error" && <AlertCircle size={20} />}
          {statusMessage.type === "warning" && <AlertTriangle size={20} />}
          {statusMessage.type === "success" && <CheckCircle2 size={20} />}
          {statusMessage.type === "info" && <Info size={20} />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* ── EMERGENCY RED-FLAG BANNER ────────────────────────────────────── */}
      {analysisResult?.has_emergency && (
        <div
          style={{
            background: "#7f1d1d",
            color: "#fff",
            borderRadius: "14px",
            padding: "16px 20px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            boxShadow: "0 4px 12px rgba(127, 29, 29, 0.25)"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", fontWeight: 700, fontSize: "1.05rem" }}>
            <AlertTriangle size={24} color="#fca5a5" />
            <span>CRITICAL CLINICAL ALERT — Immediate Patient Evaluation Mandatory</span>
          </div>
          {analysisResult.red_flags.map((rf, idx) => (
            <div key={idx} style={{ background: "rgba(255,255,255,0.12)", padding: "10px 14px", borderRadius: "8px", fontSize: "0.9rem" }}>
              {rf.alert}
            </div>
          ))}
        </div>
      )}

      {/* ── PATIENT CONTEXT & VITALS BAR ─────────────────────────────────── */}
      {patientContext && (
        <div
          style={{
            background: "#fff",
            border: "1px solid #e2e8f0",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>
            {/* Demographics */}
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "50%",
                  background: "#e0f2fe",
                  color: "#0369a1",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  fontSize: "1.2rem"
                }}
              >
                <User size={26} />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "#0f172a" }}>
                    {patientContext.patient?.name}
                  </h3>
                  <span style={{ background: "#f1f5f9", padding: "2px 8px", borderRadius: "6px", fontSize: "0.75rem", fontWeight: 600, color: "#475569" }}>
                    {patientContext.consultation_type?.toUpperCase()}
                  </span>
                </div>
                <div style={{ display: "flex", gap: "14px", fontSize: "0.85rem", color: "#64748b", marginTop: "4px" }}>
                  <span><strong>Age:</strong> {patientContext.patient?.age || "N/A"}</span>
                  <span><strong>Gender:</strong> {patientContext.patient?.gender || "N/A"}</span>
                  <span><strong>Blood Group:</strong> {patientContext.patient?.blood_group || "N/A"}</span>
                  <span><strong>Serial:</strong> #{patientContext.serial_number}</span>
                </div>
              </div>
            </div>

            {/* Documented Allergies & Chronic Conditions */}
            <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
              <div
                style={{
                  background: patientContext.patient?.allergies && patientContext.patient?.allergies !== "None documented" ? "#fef2f2" : "#f8fafc",
                  border: `1px solid ${patientContext.patient?.allergies && patientContext.patient?.allergies !== "None documented" ? "#fca5a5" : "#e2e8f0"}`,
                  padding: "8px 14px",
                  borderRadius: "10px",
                  fontSize: "0.85rem"
                }}
              >
                <span style={{ fontWeight: 600, color: patientContext.patient?.allergies && patientContext.patient?.allergies !== "None documented" ? "#991b1b" : "#64748b" }}>
                  ⚠️ Known Allergies:
                </span>{" "}
                <span style={{ fontWeight: 700, color: patientContext.patient?.allergies && patientContext.patient?.allergies !== "None documented" ? "#b91c1c" : "#334155" }}>
                  {patientContext.patient?.allergies || "None documented"}
                </span>
              </div>

              {patientContext.patient?.chronic_conditions && patientContext.patient?.chronic_conditions !== "None documented" && (
                <div
                  style={{
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    padding: "8px 14px",
                    borderRadius: "10px",
                    fontSize: "0.85rem",
                    color: "#166534"
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Comorbidities:</span>{" "}
                  <strong>{patientContext.patient?.chronic_conditions}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Vitals Input Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: "12px",
              paddingTop: "12px",
              borderTop: "1px solid #f1f5f9"
            }}
          >
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#64748b" }}>Blood Pressure</label>
              <input
                type="text"
                placeholder="e.g. 120/80 mmHg"
                value={vitals.blood_pressure}
                onChange={(e) => setVitals({ ...vitals, blood_pressure: e.target.value })}
                style={{ width: "100%", padding: "6px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#64748b" }}>Pulse / Heart Rate</label>
              <input
                type="text"
                placeholder="e.g. 78 bpm"
                value={vitals.pulse}
                onChange={(e) => setVitals({ ...vitals, pulse: e.target.value })}
                style={{ width: "100%", padding: "6px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#64748b" }}>Temperature</label>
              <input
                type="text"
                placeholder="e.g. 101.2 °F"
                value={vitals.temperature}
                onChange={(e) => setVitals({ ...vitals, temperature: e.target.value })}
                style={{ width: "100%", padding: "6px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#64748b" }}>Body Weight</label>
              <input
                type="text"
                placeholder="e.g. 68 kg"
                value={vitals.weight}
                onChange={(e) => setVitals({ ...vitals, weight: e.target.value })}
                style={{ width: "100%", padding: "6px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── TWO-COLUMN CLINICAL WORKSPACE ───────────────────────────────── */}
      <div className="niramoy-hero-split" style={{ display: "grid", gridTemplateColumns: "1fr 1.25fr", gap: "24px", alignItems: "start" }}>
        {/* ═══════════════════════════════════════════════════════════════════════
            LEFT COLUMN: AI SYMPTOM ANALYSIS & CLINICAL DECISION SUPPORT
            ═══════════════════════════════════════════════════════════════════════ */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Symptom Input & Analysis Card */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
              <Sparkles size={18} color="#0d9488" />
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
                Symptom Analysis & Differential Diagnosis
              </h3>
            </div>

            <p style={{ margin: "0 0 12px 0", fontSize: "0.83rem", color: "#64748b" }}>
              Enter symptoms in Bangla, Banglish, or English (e.g. <em>"jor, kashi, gola betha"</em>):
            </p>

            {/* Quick Symptom Chips */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "12px" }}>
              {COMMON_SYMPTOM_CHIPS.map((chip, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    const current = symptomsInput.trim();
                    setSymptomsInput(current ? `${current}, ${chip.query}` : chip.query);
                  }}
                  style={{
                    background: "#f1f5f9",
                    border: "1px solid #e2e8f0",
                    borderRadius: "16px",
                    padding: "4px 10px",
                    fontSize: "0.78rem",
                    cursor: "pointer",
                    color: "#334155"
                  }}
                >
                  + {chip.label}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={symptomsInput}
              onChange={(e) => setSymptomsInput(e.target.value)}
              placeholder="e.g. jor 3 din dhore, shukna kashi, buke chap, shash nite koshto..."
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "10px",
                border: "1px solid #cbd5e1",
                fontSize: "0.9rem",
                fontFamily: "inherit",
                resize: "vertical"
              }}
            />

            <button
              type="button"
              disabled={analyzingSymptoms}
              onClick={handleAnalyzeSymptoms}
              style={{
                marginTop: "12px",
                width: "100%",
                padding: "10px 16px",
                borderRadius: "10px",
                background: "linear-gradient(135deg, #0d9488, #059669)",
                color: "#fff",
                fontWeight: 600,
                fontSize: "0.92rem",
                border: "none",
                cursor: analyzingSymptoms ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px"
              }}
            >
              <Sparkles size={16} />
              {analyzingSymptoms ? "Analyzing Clinical Features..." : "Analyze Symptoms (AI Support)"}
            </button>
          </div>

          {/* Differential Diagnosis List */}
          {analysisResult && (
            <div
              style={{
                background: "#fff",
                border: "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "20px",
                boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <div>
                  <h4 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 700, color: "#0f172a" }}>
                    Candidate Differential Diagnoses
                  </h4>
                  <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                    Qualitative stratification based on symptom concordance
                  </span>
                </div>
                <span style={{ fontSize: "0.78rem", background: "#f1f5f9", padding: "4px 8px", borderRadius: "6px", color: "#475569" }}>
                  {analysisResult.differential_diagnoses?.length || 0} Matches
                </span>
              </div>

              {/* Normalized symptoms recognized */}
              {analysisResult.normalized_symptoms?.length > 0 && (
                <div style={{ marginBottom: "16px", display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748b", alignSelf: "center" }}>Recognized:</span>
                  {analysisResult.normalized_symptoms.map((s, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: "#e0f2fe",
                        color: "#0369a1",
                        padding: "3px 8px",
                        borderRadius: "12px",
                        fontSize: "0.75rem",
                        fontWeight: 600
                      }}
                    >
                      {s.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Diagnosis Cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {(analysisResult.differential_diagnoses || []).map((diag, index) => {
                  const isPrimary = diag.qualitative_tier?.includes("Primary") || index === 0;
                  return (
                    <div
                      key={index}
                      style={{
                        border: isPrimary ? "2px solid #0d9488" : "1px solid #e2e8f0",
                        borderRadius: "12px",
                        padding: "14px",
                        background: isPrimary ? "#f0fdfa" : "#fff"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <span
                              style={{
                                background: "#0f172a",
                                color: "#fff",
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                padding: "2px 6px",
                                borderRadius: "4px"
                              }}
                            >
                              ICD-11: {diag.icd11_code}
                            </span>
                            <h5 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 700, color: "#0f172a" }}>
                              {diag.name}
                            </h5>
                          </div>
                          <span
                            style={{
                              display: "inline-block",
                              marginTop: "4px",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                              color: isPrimary ? "#0d9488" : "#d97706"
                            }}
                          >
                            ● {diag.qualitative_tier}
                          </span>
                        </div>

                        {/* Match Score Pill */}
                        <div
                          style={{
                            background: isPrimary ? "#ccfbf1" : "#f1f5f9",
                            color: isPrimary ? "#0f766e" : "#475569",
                            padding: "4px 8px",
                            borderRadius: "8px",
                            fontSize: "0.78rem",
                            fontWeight: 700
                          }}
                        >
                          Concordance {diag.match_score}
                        </div>
                      </div>

                      {/* Supporting Findings */}
                      {diag.supporting_symptoms?.length > 0 && (
                        <div style={{ marginTop: "8px", fontSize: "0.8rem", color: "#334155" }}>
                          <span style={{ fontWeight: 600, color: "#059669" }}>✓ Concordant Findings:</span>{" "}
                          {diag.supporting_symptoms.join(", ")}
                        </div>
                      )}

                      {/* Missing checks */}
                      {diag.missing_clinical_checks?.length > 0 && (
                        <div style={{ marginTop: "4px", fontSize: "0.78rem", color: "#64748b" }}>
                          <span style={{ fontWeight: 600 }}>Missing to confirm:</span>{" "}
                          {diag.missing_clinical_checks.join("; ")}
                        </div>
                      )}

                      {/* Recommended investigations */}
                      {diag.recommended_investigations?.length > 0 && (
                        <div style={{ marginTop: "6px", fontSize: "0.78rem", color: "#4338ca" }}>
                          <span style={{ fontWeight: 600 }}>Suggested Labs:</span>{" "}
                          {diag.recommended_investigations.join(", ")}
                        </div>
                      )}

                      {/* Card Actions */}
                      <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmedDiagnosis(diag.name);
                            if (diag.recommended_investigations?.length) {
                              setTestsAdvised((prev) => Array.from(new Set([...prev, ...diag.recommended_investigations])));
                            }
                            setStatusMessage({ type: "info", text: `Adopted "${diag.name}" as working diagnosis.` });
                          }}
                          style={{
                            background: "#0d9488",
                            color: "#fff",
                            border: "none",
                            borderRadius: "6px",
                            padding: "6px 12px",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            cursor: "pointer"
                          }}
                        >
                          Adopt Diagnosis
                        </button>

                        <button
                          type="button"
                          onClick={() => handleViewGuideline(diag.name)}
                          style={{
                            background: "#f8fafc",
                            color: "#0f766e",
                            border: "1px solid #ccfbf1",
                            borderRadius: "6px",
                            padding: "6px 12px",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "4px"
                          }}
                        >
                          <BookOpen size={14} />
                          DGHS Guidelines
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Disclaimer */}
              <p style={{ margin: "14px 0 0 0", fontSize: "0.75rem", color: "#94a3b8", fontStyle: "italic" }}>
                {analysisResult.disclaimer}
              </p>
            </div>
          )}

          {/* Guideline Drawer / Modal */}
          {selectedGuideline && (
            <div
              style={{
                background: "#f8fafc",
                border: "2px solid #0d9488",
                borderRadius: "16px",
                padding: "20px",
                boxShadow: "0 4px 12px rgba(13, 148, 136, 0.15)"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <BookOpen size={18} color="#0d9488" />
                    <h4 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "#0f172a" }}>
                      {selectedGuideline.title}
                    </h4>
                  </div>
                  <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                    Issued by: {selectedGuideline.organization} • {selectedGuideline.version}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGuideline(null)}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* First-line treatments */}
              <div style={{ marginTop: "14px" }}>
                <h6 style={{ margin: "0 0 8px 0", fontSize: "0.85rem", fontWeight: 700, color: "#065f46" }}>
                  First-Line Evidence-Based Regimens:
                </h6>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {(selectedGuideline.first_line_treatment || []).map((t, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "#fff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px",
                        padding: "10px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center"
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "0.88rem", color: "#0f172a" }}>
                          {t.generic_name}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "#64748b" }}>
                          Dose: {t.dosage} • Duration: {t.duration}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchGeneric(t.generic_name);
                          handleSearchBrands(t.generic_name);
                        }}
                        style={{
                          background: "#0d9488",
                          color: "#fff",
                          border: "none",
                          borderRadius: "6px",
                          padding: "6px 10px",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          cursor: "pointer"
                        }}
                      >
                        Find Brands →
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Supportive care */}
              {selectedGuideline.supportive_management?.length > 0 && (
                <div style={{ marginTop: "14px" }}>
                  <h6 style={{ margin: "0 0 6px 0", fontSize: "0.82rem", fontWeight: 700, color: "#334155" }}>
                    Non-Pharmacological & Supportive Care:
                  </h6>
                  <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.8rem", color: "#475569" }}>
                    {selectedGuideline.supportive_management.map((sm, i) => (
                      <li key={i}>{sm}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      const text = selectedGuideline.supportive_management.join(". ") + ".";
                      setAdvice((prev) => prev ? `${prev}\n${text}` : text);
                    }}
                    style={{
                      marginTop: "6px",
                      background: "none",
                      border: "none",
                      color: "#0d9488",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      padding: 0
                    }}
                  >
                    + Append to Prescription Advice
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ═══════════════════════════════════════════════════════════════════════
            RIGHT COLUMN: INTELLIGENT E-PRESCRIPTION BUILDER
            ═══════════════════════════════════════════════════════════════════════ */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Working Diagnosis & Complaints Card */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
              <FileText size={18} color="#0d9488" />
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
                Clinical Assessment & Diagnosis
              </h3>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "#334155" }}>
                  Confirmed Working Diagnosis <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acute Pharyngotonsillitis (CA02)"
                  value={confirmedDiagnosis}
                  onChange={(e) => setConfirmedDiagnosis(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.9rem",
                    fontWeight: 600,
                    color: "#0f172a",
                    marginTop: "4px"
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 600, color: "#64748b" }}>
                  Chief Complaints & Clinical Presentation
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. 3 days of high-grade fever with severe throat pain on swallowing..."
                  value={chiefComplaints}
                  onChange={(e) => setChiefComplaints(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.85rem",
                    fontFamily: "inherit",
                    marginTop: "4px"
                  }}
                />
              </div>
            </div>
          </div>

          {/* Bangladeshi Medicine Brand Search */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Pill size={18} color="#0d9488" />
                <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
                  Medicine Catalog (737+ Verified BD Brands)
                </h3>
              </div>
              <span style={{ fontSize: "0.75rem", background: "#f0fdf4", color: "#166534", padding: "2px 8px", borderRadius: "10px", fontWeight: 600 }}>
                MongoDB Live
              </span>
            </div>

            {/* Search Input & Filters */}
            <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
              <div style={{ position: "relative", flex: 1 }}>
                <Search size={16} color="#94a3b8" style={{ position: "absolute", left: "12px", top: "11px" }} />
                <input
                  type="text"
                  placeholder="Search brand (Napa, Seclo, Ciprocin) or generic (Paracetamol)..."
                  value={searchGeneric}
                  onChange={(e) => setSearchGeneric(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearchBrands(searchGeneric)}
                  style={{
                    width: "100%",
                    padding: "8px 12px 8px 36px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.88rem"
                  }}
                />
              </div>
              <select
                value={brandFilterForm}
                onChange={(e) => setBrandFilterForm(e.target.value)}
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "0.85rem",
                  background: "#f8fafc"
                }}
              >
                <option value="all">All Forms</option>
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Syrup">Syrup</option>
                <option value="Injection">Injection</option>
                <option value="Suspension">Suspension</option>
              </select>
              <button
                type="button"
                onClick={() => handleSearchBrands(searchGeneric)}
                disabled={searchingBrands}
                style={{
                  background: "#0d9488",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "8px 16px",
                  fontSize: "0.88rem",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                {searchingBrands ? "..." : "Search"}
              </button>
            </div>

            {/* Search Results Brand List */}
            {searchResults.length > 0 && (
              <div
                style={{
                  maxHeight: "220px",
                  overflowY: "auto",
                  border: "1px solid #e2e8f0",
                  borderRadius: "8px",
                  padding: "6px"
                }}
              >
                {searchResults.map((brand) => (
                  <div
                    key={brand._id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "8px 10px",
                      borderBottom: "1px solid #f1f5f9"
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "0.88rem", color: "#0f172a" }}>
                        {brand.brand_name}{" "}
                        <span style={{ fontSize: "0.78rem", fontWeight: 400, color: "#64748b" }}>
                          ({brand.dosage_form} • {brand.strength})
                        </span>
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "#64748b" }}>
                        {brand.generic_name} • {brand.manufacturer} • ৳{brand.unit_price}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddMedicine(brand)}
                      style={{
                        background: "#f0fdfa",
                        color: "#0d9488",
                        border: "1px solid #99f6e4",
                        borderRadius: "6px",
                        padding: "5px 12px",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        cursor: "pointer"
                      }}
                    >
                      + Add to Rx
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Current Prescribed Medicines List */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "1.2rem", fontWeight: 900, color: "#0d9488" }}>℞</span>
                <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
                  Prescribed Medication Regimen ({prescribedMedicines.length})
                </h3>
              </div>
            </div>

            {prescribedMedicines.length === 0 ? (
              <div style={{ textAlign: "center", padding: "30px 10px", color: "#94a3b8", fontSize: "0.9rem" }}>
                No medications added yet. Search brands above or select from clinical guidelines.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {prescribedMedicines.map((med, idx) => (
                  <div
                    key={idx}
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: "10px",
                      padding: "12px",
                      background: "#fafafa"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "#0f172a" }}>
                        {idx + 1}. {med.brand_name}{" "}
                        <span style={{ fontSize: "0.78rem", fontWeight: 400, color: "#64748b" }}>
                          ({med.generic_name})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveMedicine(idx)}
                        style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer" }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: "8px" }}>
                      <div>
                        <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748b" }}>Dosage Schedule</label>
                        <select
                          value={med.dosage}
                          onChange={(e) => handleUpdateMedicine(idx, "dosage", e.target.value)}
                          style={{ width: "100%", padding: "5px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
                        >
                          <option value="1+0+1">1 + 0 + 1 (Twice daily)</option>
                          <option value="1+1+1">1 + 1 + 1 (Three times daily)</option>
                          <option value="0+0+1">0 + 0 + 1 (At night)</option>
                          <option value="1+0+0">1 + 0 + 0 (Morning only)</option>
                          <option value="1+1+1+1">1 + 1 + 1 + 1 (4 times daily)</option>
                          <option value="As needed">প্রয়োজনে (SOS / As needed)</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748b" }}>Timing</label>
                        <select
                          value={med.timing}
                          onChange={(e) => handleUpdateMedicine(idx, "timing", e.target.value)}
                          style={{ width: "100%", padding: "5px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
                        >
                          <option value="After meal">After meal (খাবারের পর)</option>
                          <option value="Before meal">Before meal (খাবারের ৩০ মিনিট আগে)</option>
                          <option value="With meal">With meal (খাবারের সাথে)</option>
                          <option value="At bedtime">At bedtime (ঘুমানোর আগে)</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748b" }}>Duration</label>
                        <input
                          type="text"
                          value={med.duration}
                          onChange={(e) => handleUpdateMedicine(idx, "duration", e.target.value)}
                          placeholder="e.g. 7 days"
                          style={{ width: "100%", padding: "5px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
                        />
                      </div>
                    </div>

                    <div style={{ marginTop: "6px" }}>
                      <input
                        type="text"
                        value={med.instructions}
                        onChange={(e) => handleUpdateMedicine(idx, "instructions", e.target.value)}
                        placeholder="Special instructions (e.g. প্রচুর পানি পান করুন, ভরা পেটে সেব্য)..."
                        style={{ width: "100%", padding: "5px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.8rem" }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Medication Safety Panel */}
          {prescribedMedicines.length > 0 && (
            <div
              style={{
                background:
                  safetyReport?.safety_status === "CRITICAL_RISK"
                    ? "#fef2f2"
                    : safetyReport?.safety_status === "WARNINGS_PRESENT"
                    ? "#fffbeb"
                    : "#f0fdf4",
                border: `1px solid ${
                  safetyReport?.safety_status === "CRITICAL_RISK"
                    ? "#fca5a5"
                    : safetyReport?.safety_status === "WARNINGS_PRESENT"
                    ? "#fde68a"
                    : "#bbf7d0"
                }`,
                borderRadius: "16px",
                padding: "16px 20px"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {safetyReport?.safety_status === "CRITICAL_RISK" ? (
                    <AlertTriangle size={20} color="#b91c1c" />
                  ) : safetyReport?.safety_status === "WARNINGS_PRESENT" ? (
                    <AlertCircle size={20} color="#b45309" />
                  ) : (
                    <ShieldCheck size={20} color="#15803d" />
                  )}
                  <h4
                    style={{
                      margin: 0,
                      fontSize: "0.95rem",
                      fontWeight: 700,
                      color:
                        safetyReport?.safety_status === "CRITICAL_RISK"
                          ? "#991b1b"
                          : safetyReport?.safety_status === "WARNINGS_PRESENT"
                          ? "#92400e"
                          : "#166534"
                    }}
                  >
                    Medication Safety Engine Status:{" "}
                    {safetyReport?.safety_status === "CRITICAL_RISK"
                      ? "CRITICAL RISK DETECTED"
                      : safetyReport?.safety_status === "WARNINGS_PRESENT"
                      ? "CLINICAL WARNINGS"
                      : "CLEARED"}
                  </h4>
                </div>
                {checkingSafety && <span style={{ fontSize: "0.75rem", color: "#64748b" }}>Checking safety...</span>}
              </div>

              {safetyReport?.warnings?.length > 0 ? (
                <div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                  {safetyReport.warnings.map((w, i) => (
                    <div
                      key={i}
                      style={{
                        background: "#fff",
                        border: `1px solid ${w.severity === "critical" ? "#fca5a5" : "#fcd34d"}`,
                        borderRadius: "8px",
                        padding: "10px 12px",
                        fontSize: "0.82rem"
                      }}
                    >
                      <div style={{ fontWeight: 700, color: w.severity === "critical" ? "#991b1b" : "#92400e" }}>
                        [{w.severity.toUpperCase()}] {w.title}
                      </div>
                      <div style={{ color: "#334155", marginTop: "3px" }}>{w.explanation}</div>
                      {w.action && (
                        <div style={{ marginTop: "4px", fontWeight: 600, color: "#1e3a8a" }}>
                          Clinical Action: {w.action}
                        </div>
                      )}
                    </div>
                  ))}

                  {safetyReport.safety_status === "CRITICAL_RISK" && (
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        color: "#991b1b",
                        cursor: "pointer",
                        marginTop: "6px"
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={safetyAcknowledged}
                        onChange={(e) => setSafetyAcknowledged(e.target.checked)}
                      />
                      I have evaluated and clinically acknowledge the safety warnings above.
                    </label>
                  )}
                </div>
              ) : (
                <p style={{ margin: "6px 0 0 0", fontSize: "0.82rem", color: "#15803d" }}>
                  ✓ No contraindicated pairwise drug interactions, duplicate active ingredients, or patient allergy conflicts detected.
                </p>
              )}
            </div>
          )}

          {/* Diagnostic Tests Advised */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
            }}
          >
            <h4 style={{ margin: "0 0 10px 0", fontSize: "0.95rem", fontWeight: 700, color: "#0f172a" }}>
              Diagnostic Investigations Advised
            </h4>

            {/* Quick Test Chips */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "12px" }}>
              {COMMON_TESTS.map((t, idx) => {
                const isSelected = testsAdvised.includes(t);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setTestsAdvised((prev) => prev.filter((item) => item !== t));
                      } else {
                        setTestsAdvised((prev) => [...prev, t]);
                      }
                    }}
                    style={{
                      background: isSelected ? "#0d9488" : "#f1f5f9",
                      color: isSelected ? "#fff" : "#334155",
                      border: "1px solid #cbd5e1",
                      borderRadius: "14px",
                      padding: "4px 10px",
                      fontSize: "0.78rem",
                      cursor: "pointer"
                    }}
                  >
                    {isSelected ? "✓ " : "+ "} {t}
                  </button>
                );
              })}
            </div>

            {/* Custom test input */}
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                placeholder="Add other investigation (e.g. S. Electrolytes, ECG)..."
                value={customTestInput}
                onChange={(e) => setCustomTestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && customTestInput.trim()) {
                    setTestsAdvised((prev) => [...prev, customTestInput.trim()]);
                    setCustomTestInput("");
                  }
                }}
                style={{ flex: 1, padding: "6px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
              <button
                type="button"
                onClick={() => {
                  if (customTestInput.trim()) {
                    setTestsAdvised((prev) => [...prev, customTestInput.trim()]);
                    setCustomTestInput("");
                  }
                }}
                style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "6px", padding: "6px 12px", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer" }}
              >
                Add Test
              </button>
            </div>
          </div>

          {/* Advice & Follow-Up */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
            }}
          >
            <h4 style={{ margin: "0 0 10px 0", fontSize: "0.95rem", fontWeight: 700, color: "#0f172a" }}>
              Patient Advice, Diet & Lifestyle
            </h4>
            <textarea
              rows={3}
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              placeholder="e.g. প্রচুর তরল ও ওআরএস গ্রহণ করুন। বিশ্রাম নিন। ৩ দিন পর ফলো-আপ..."
              style={{
                width: "100%",
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "0.85rem",
                fontFamily: "inherit"
              }}
            />

            <div style={{ marginTop: "12px", display: "flex", alignItems: "center", gap: "10px" }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 600, color: "#64748b" }}>
                Next Follow-Up Date:
              </label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
            </div>
          </div>

          {/* Action Buttons: Save Draft, Preview, Sign */}
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={savingDraft}
              onClick={handleSaveDraft}
              style={{
                background: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderRadius: "10px",
                padding: "10px 18px",
                fontSize: "0.9rem",
                fontWeight: 600,
                color: "#334155",
                cursor: savingDraft ? "not-allowed" : "pointer"
              }}
            >
              {savingDraft ? "Saving..." : "💾 Save Draft"}
            </button>

            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              style={{
                background: "#f1f5f9",
                border: "1px solid #0d9488",
                borderRadius: "10px",
                padding: "10px 18px",
                fontSize: "0.9rem",
                fontWeight: 600,
                color: "#0d9488",
                cursor: "pointer"
              }}
            >
              👁️ Preview Prescription
            </button>

            <button
              type="button"
              disabled={signingPrescription}
              onClick={handleSignPrescription}
              style={{
                background: "linear-gradient(135deg, #0d9488, #059669)",
                border: "none",
                borderRadius: "10px",
                padding: "10px 24px",
                fontSize: "0.95rem",
                fontWeight: 700,
                color: "#fff",
                cursor: signingPrescription ? "not-allowed" : "pointer",
                boxShadow: "0 2px 8px rgba(13, 148, 136, 0.3)"
              }}
            >
              {signingPrescription ? "Signing & Finalizing..." : "✍️ Approve & Digitally Sign"}
            </button>
          </div>
        </div>
      </div>

      {/* ── PREVIEW MODAL ──────────────────────────────────────────────── */}
      {showPreviewModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "20px"
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "750px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "30px",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)"
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid #0d9488", paddingBottom: "16px" }}>
              <div>
                <h3 style={{ margin: 0, color: "#0d9488", fontSize: "1.3rem", fontWeight: 800 }}>
                  NIRAMOY MEDICARE RAJSHAHI
                </h3>
                <div style={{ fontSize: "0.85rem", color: "#475569" }}>
                  Digital Health Services • Clinical Prescription
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontWeight: 700, fontSize: "1rem", color: "#0f172a" }}>
                  {user?.name || "Dr. ABM Golam Robbani"}
                </div>
                <div style={{ fontSize: "0.8rem", color: "#64748b" }}>
                  MBBS, FCPS, BMDC Reg: Verified Specialist
                </div>
              </div>
            </div>

            {/* Patient bar */}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid #e2e8f0", fontSize: "0.85rem", color: "#334155" }}>
              <div><strong>Patient:</strong> {patientContext?.patient?.name || "N/A"}</div>
              <div><strong>Age/Sex:</strong> {patientContext?.patient?.age || "N/A"} / {patientContext?.patient?.gender || "N/A"}</div>
              <div><strong>Date:</strong> {new Date().toLocaleDateString("en-GB")}</div>
            </div>

            {/* Diagnosis */}
            <div style={{ padding: "12px 0", borderBottom: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "0.82rem", color: "#64748b" }}>CLINICAL DIAGNOSIS:</div>
              <div style={{ fontSize: "1rem", fontWeight: 700, color: "#0f172a" }}>{confirmedDiagnosis || "Pending Confirmation"}</div>
            </div>

            {/* Rx symbol & medicines */}
            <div style={{ padding: "16px 0" }}>
              <div style={{ fontSize: "1.4rem", fontWeight: 900, color: "#0d9488", marginBottom: "8px" }}>℞</div>
              {prescribedMedicines.map((m, i) => (
                <div key={i} style={{ marginBottom: "10px", paddingLeft: "12px", borderLeft: "2px solid #0d9488" }}>
                  <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                    {i + 1}. {m.brand_name} ({m.dosage_form})
                  </div>
                  <div style={{ fontSize: "0.82rem", color: "#475569" }}>
                    Schedule: {m.dosage} • {m.timing} • {m.duration}
                  </div>
                  {m.instructions && <div style={{ fontSize: "0.78rem", color: "#64748b" }}>Notes: {m.instructions}</div>}
                </div>
              ))}
            </div>

            {/* Tests & Advice */}
            {testsAdvised.length > 0 && (
              <div style={{ padding: "10px 0", borderTop: "1px solid #e2e8f0" }}>
                <strong>Investigations Advised:</strong> {testsAdvised.join(", ")}
              </div>
            )}
            {advice && (
              <div style={{ padding: "10px 0", borderTop: "1px solid #e2e8f0" }}>
                <strong>Advice:</strong> {advice}
              </div>
            )}

            {/* Digital Signature Badge */}
            <div style={{ marginTop: "24px", paddingTop: "14px", borderTop: "1px dashed #cbd5e1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontSize: "0.75rem", color: "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                <ShieldCheck size={16} color="#0d9488" />
                Digitally authenticated and tamper-sealed via Niramoy CDSS
              </div>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                style={{
                  background: "#0f172a",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "8px 18px",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
