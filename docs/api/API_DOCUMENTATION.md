# NIRAMOY HEALTHCARE PLATFORM — API ARCHITECTURE & ENDPOINT SPECIFICATION

**Document Version:** 2.0.0  
**Effective Date:** November 12, 2026  
**Node.js Backend Gateway:** `http://localhost:5000/api`  
**Python AI Microservice Layer:** `http://localhost:8000/ai/v1`  
**Protocol:** REST over HTTPS / JSON / Server-Sent Events (SSE)  

---

## 1. NODE.JS REST GATEWAY (PORT 5000)

### 1.1 Authentication & Profile (`/api/auth`)
- `POST /api/auth/register` — Register a new patient, doctor, or organization account.
- `POST /api/auth/login` — Authoritative authentication against MongoDB Atlas with bcrypt validation and signed JWT.
- `GET /api/auth/me` — Retrieve current authenticated user profile, avatar, and permissions.
- `PUT /api/auth/profile` — Update personal demographics, contact info, and medical tags.
- `POST /api/auth/change-password` — Secure password update with previous password verification.

### 1.2 Doctors & Specialists (`/api/doctors`)
- `GET /api/doctors` — Paginated directory of 371 verified doctors (supports `specialty`, `search`, `city`, `sort`).
- `GET /api/doctors/:slug` — Detailed specialist profile, qualifications, chamber locations, fees, and schedules.
- `GET /api/doctors/meta/stats` — Real-time metadata stats (total specialists, hospital affiliations, specialties).
- `PUT /api/doctors/me` — Authenticated doctor profile update (designation, bio, chamber, avatar).

### 1.3 Hospitals & Diagnostics (`/api/hospitals`, `/api/diagnostics`, `/api/tests`)
- `GET /api/hospitals` — Directory of 378 verified hospitals and clinics in Rajshahi.
- `GET /api/hospitals/:slug` — Hospital details, facility capabilities, emergency hotlines, and bed availability.
- `GET /api/diagnostics` — 171 diagnostic complexes and pathology centers.
- `GET /api/tests` — 98 diagnostic tests with benchmark pricing and participating labs.

### 1.4 Clinical Intelligence & CDSS (`/api/clinical`)
- `POST /api/clinical/normalize-symptoms` — Multilingual symptom parser (Bangla, Banglish, English) with red-flag detection.
- `POST /api/clinical/analyze-symptoms` — AI differential diagnosis engine cross-referenced with ICD-11 conditions.
- `GET /api/clinical/guidelines/:conditionName` — DGHS Bangladesh & WHO evidence-based clinical management protocols.
- `GET /api/clinical/generics/:genericName/brands` — Real-time query of 737+ Bangladeshi pharmaceutical brands for a generic.
- `POST /api/clinical/safety-check` — Deterministic checks for drug-drug interactions, duplicate generics, and allergy conflicts.
- `GET /api/clinical/patient-context/:appointmentId` — Aggregated patient longitudinal history, vitals, allergies, and past Rx.
- `GET /api/clinical/draft/:appointmentId` — Retrieve active in-progress prescription draft.
- `POST /api/clinical/draft` — Save or update in-progress prescription draft in MongoDB Atlas.
- `POST /api/clinical/sign-prescription` — Clinician authorization, tamper-sealing, prescription finalization, and PDF generation.

### 1.5 Prescriptions & Reports (`/api/prescriptions`, `/api/health`)
- `POST /api/prescriptions` — Standard prescription creation.
- `GET /api/prescriptions/my-prescriptions` — Patient or doctor prescription history.
- `GET /api/prescriptions/:id` — Detailed prescription record.
- `GET /api/prescriptions/:id/pdf` — Stream cryptographically verified PDF prescription.
- `POST /api/health/share` — Generate an ephemeral, non-guessable QR access token.
- `GET /api/health/share/:token` — Attending clinician authorized view of patient longitudinal health documents.

### 1.6 Pharmacy & Medicines (`/api/medicines`, `/api/pharmacies`, `/api/pharmacy-orders`)
- `GET /api/medicines` — Searchable catalog of 737+ verified medicines with generic alternatives.
- `GET /api/medicines/:id` — Medicine details, manufacturer, dosage form, strength, price, and indications.
- `GET /api/pharmacies` — 122 licensed pharmacies in Rajshahi with real-time stock inventories.
- `POST /api/pharmacy-orders` — Place e-pharmacy order with prescription attachment.

### 1.7 Appointments & Payments (`/api/appointments`, `/api/payments`)
- `GET /api/appointments/available-slots` — Real-time slot availability for a doctor on a specific date.
- `POST /api/appointments/book` — Book consultation slot, reserve queue serial, and initiate payment session.
- `POST /api/payments/initiate` — SSLCOMMERZ checkout session initialization (bKash/Nagad/Card).
- `POST /api/payments/sslcommerz/ipn` — Instant Payment Notification webhook with signature verification.

### 1.8 Emergency & Blood Bank (`/api/ambulance`, `/api/blood`)
- `GET /api/ambulance` — 6 24/7 Rajshahi emergency fleet hotlines and dispatch coordinators.
- `GET /api/blood/inventory` — 155 real-time blood units stratified by blood group across 15 organizations.
- `POST /api/blood/requests` — Emergency blood request submission with automated donor alerts.

---

## 2. PYTHON AI/ML SERVICE LAYER (PORT 8000)

### 2.1 Clinical Risk Screening (`/ai/v1/clinical`)
- `POST /ai/v1/clinical/risk-screening`
  - **Body:** `{ age, gender, systolic_bp, diastolic_bp, blood_glucose_fbs, bmi, serum_creatinine, albuminuria, smoking_status }`
  - **Returns:** `{ ckd_risk_score, diabetes_risk_score, qualitative_tier, feature_attributions (SHAP), recommendations }`
- `POST /ai/v1/clinical/deterioration-risk`
  - **Body:** `{ vitals_series: [{ timestamp, heart_rate, resp_rate, bp_sys, spo2, temp }] }`
  - **Returns:** `{ deterioration_score, news2_score, risk_trajectory, clinical_alert }`

### 2.2 Biomedical Signal Intelligence (`/ai/v1/signal`)
- `POST /ai/v1/signal/ecg/analyze`
  - **Body:** `{ sampling_rate: 500, lead_ii: [float, ...], accel_z: [float, ...] }`
  - **Returns:** `{ heart_rate, r_peaks, signal_quality_index (SQI), motion_artifact_detected, classification: "Normal Sinus Rhythm" | "Atrial Fibrillation" | "PVC" }`

### 2.3 Operations & Hospital Intelligence (`/ai/v1/ops`)
- `POST /ai/v1/ops/predict-no-show`
  - **Body:** `{ lead_time_days, past_no_shows, age, appointment_type, distance_km }`
  - **Returns:** `{ no_show_probability, risk_level: "LOW" | "MODERATE" | "HIGH" }`
- `POST /ai/v1/ops/forecast-capacity`
  - **Body:** `{ hospital_id, current_occupancy, historical_admissions: [...] }`
  - **Returns:** `{ 7_day_bed_forecast, icu_surge_risk, recommended_contingency }`

### 2.4 Pharmacy Stock Forecasting (`/ai/v1/pharmacy`)
- `POST /ai/v1/pharmacy/forecast-demand`
  - **Body:** `{ medicine_id, historical_dispensations: [...], current_stock, expiry_dates: [...] }`
  - **Returns:** `{ predicted_30_day_demand, stock_out_risk_date, suggested_reorder_qty }`

### 2.5 Microservice Health (`/ai/v1/health`)
- `GET /ai/v1/health` — Service readiness, loaded model artifacts, and inference engine diagnostics.

