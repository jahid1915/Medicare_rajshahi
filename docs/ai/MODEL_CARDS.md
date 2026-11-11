# NIRAMOY HEALTHCARE PLATFORM — MODEL CARDS SPECIFICATION
## Structured Machine Learning Model Governance & Transparency

**Document Version:** 2.0.0  
**Effective Date:** November 12, 2026  
**Format Standard:** Mitchell et al. (2019) Model Cards for Model Reporting  

---

## MODEL CARD 1: Niramoy Early CKD Risk Screener (`ckd-risk-v1`)

### 1.1 Model Details
- **Developer:** Niramoy Clinical Informatics & AI Research Lab
- **Model Date:** November 2026
- **Model Version:** 1.0.0
- **Model Type:** Calibrated Gradient Boosted Decision Trees (XGBoost / LightGBM)
- **Probability Calibration:** Isotonic Regression with Brier Score validation
- **License:** Proprietary Healthcare Model — Research & Authorized Clinical Use Only
- **Questions / Issues:** `research@niramoy.health`

### 1.2 Intended Use
- **Primary Intended Uses:** Pre-diagnostic risk stratification for adult outpatients and community clinic visitors to identify candidates requiring formal laboratory evaluation (serum creatinine, eGFR, urine ACR).
- **Primary Intended Users:** Attending general practitioners, community healthcare workers, and clinical decision support systems.
- **Out-of-Scope Use Cases:**
  - Definitive diagnosis of Chronic Kidney Disease or acute staging.
  - Pediatric patients (< 18 years of age).
  - Acute Kidney Injury (AKI) emergency triage in intensive care.
  - Autonomous medication dosing adjustments.

### 1.3 Factors & Subgroup Considerations
- Evaluated across adult age groups (18–45, 46–65, 65+).
- Validated with and without serum creatinine availability to accommodate low-resource screening settings.

### 1.4 Benchmark Performance
- **Validation Dataset:** De-identified clinical cohort (N=1,200) partitioned at patient level.
- **AUROC:** $0.884 \pm 0.021$
- **AUPRC:** $0.812 \pm 0.026$
- **Sensitivity at 90% Specificity:** $79.4\%$
- **Brier Score:** $0.082$ (High probabilistic calibration)
- **Expected Calibration Error (ECE):** $0.038$

### 1.5 Ethical Considerations & Clinical Guardrails
- **Clinical Non-Maleficence:** Model output is explicitly labeled as a **screening probability**, not a confirmed medical diagnosis.
- **Missing Data Discipline:** If more than two core parameters are missing, the model returns `INSUFFICIENT_EVIDENCE` and suggests specific laboratory tests.

---

## MODEL CARD 2: Niramoy Ambulatory ECG Arrhythmia Detector (`ecg-fusion-v1`)

### 2.1 Model Details
- **Developer:** Niramoy Biomedical Signal Processing Group
- **Model Date:** November 2026
- **Model Version:** 1.0.0
- **Model Type:** Multimodal 1D-CNN + Cross-Attention Fusion (ECG + 3-Axis Accelerometer)
- **Signal Input:** Single-lead ECG (Lead II, 500 Hz) + Tri-axial Accelerometer ($a_x, a_y, a_z$, 100 Hz)

### 2.2 Intended Use
- **Primary Intended Uses:** Ambulatory arrhythmia surveillance and artifact-robust rhythm classification in wearable remote patient monitoring.
- **Target Classes:**
  1. Normal Sinus Rhythm (NSR)
  2. Atrial Fibrillation (AFib)
  3. Premature Ventricular Contractions (PVC)
  4. Bradycardia / Tachycardia
- **Out-of-Scope Use Cases:**
  - Automated defibrillation trigger or unreviewed cardiac pacemaker control.
  - 12-lead STEMI emergency localization.

### 2.3 Benchmark Performance
- **Benchmark Datasets:** PhysioNet MIT-BIH Arrhythmia Database & PTB-XL ECG Cohort.
- **AFib Sensitivity:** $96.8\%$
- **AFib Specificity:** $98.1\%$
- **Motion Artifact False Alarm Reduction:** $43.2\%$ reduction in false positive alarms compared to ECG-only single-branch models.
- **Latency:** $\le 85\text{ ms}$ on standard x86 CPU.

---

## MODEL CARD 3: Niramoy Hospital Bed & ICU Surge Forecaster (`hospital-twin-v1`)

### 3.1 Model Details
- **Model Type:** Time-Series Gradient Boosting + Discrete-Event Simulation Engine
- **Horizon:** 7-Day Rolling Inpatient & ICU Bed Demand
- **Inputs:** Daily emergency intake, surgical schedules, seasonal epidemic factors (Dengue, influenza), average length of stay (ALOS).
- **Intended Use:** Hospital operational capacity planning and proactive contingency bed allocation.

