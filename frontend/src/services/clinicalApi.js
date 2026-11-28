import { BASE_URL } from "./api";
import sessionManager from "../utils/sessionManager";

async function request(endpoint, { method = "GET", body } = {}) {
  const token = sessionManager.getTabToken();
  const sessionId = sessionManager.getTabSessionId();

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(sessionId ? { "X-Session-Id": sessionId } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || `API request failed with status ${res.status}`);
  }
  return json.data;
}

export const clinicalApi = {
  // Feature B & H: Normalize symptoms & detect red flags
  normalizeSymptoms: (text) => 
    request("/clinical/normalize-symptoms", { method: "POST", body: { text } }),

  // Feature B: AI Differential Diagnosis Analysis
  analyzeSymptoms: (symptoms, patientContext = {}) =>
    request("/clinical/analyze-symptoms", { method: "POST", body: { symptoms, patientContext } }),

  // Feature C: Clinical guidelines for specific condition
  getConditionGuidelines: (conditionName) =>
    request(`/clinical/guidelines/${encodeURIComponent(conditionName)}`),

  // Feature D & E: Matching BD brands for a generic
  getMatchingBrands: (genericName, filters = {}) => {
    const params = new URLSearchParams();
    if (filters.dosage_form) params.set("dosage_form", filters.dosage_form);
    if (filters.strength) params.set("strength", filters.strength);
    if (filters.manufacturer) params.set("manufacturer", filters.manufacturer);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return request(`/clinical/generics/${encodeURIComponent(genericName)}/brands${qs}`);
  },

  // Feature G: Safety engine (interactions, duplicates, allergies)
  checkMedicationSafety: (prescribedMedicines, patientContext = {}) =>
    request("/clinical/safety-check", { method: "POST", body: { prescribedMedicines, patientContext } }),

  // Feature A: Aggregate patient clinical history from MongoDB
  getPatientClinicalContext: (appointmentId) =>
    request(`/clinical/patient-context/${appointmentId}`),

  // Feature F: Fetch draft prescription
  getPrescriptionDraft: (appointmentId) =>
    request(`/clinical/draft/${appointmentId}`),

  // Feature F: Save / update draft
  savePrescriptionDraft: (draftData) =>
    request("/clinical/draft", { method: "POST", body: draftData }),

  // Feature F & I: Authorize and digitally sign prescription
  signPrescription: (prescriptionData) =>
    request("/clinical/sign-prescription", { method: "POST", body: prescriptionData })
};

export default clinicalApi;

