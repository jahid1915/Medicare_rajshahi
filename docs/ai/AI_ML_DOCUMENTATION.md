# NIRAMOY HEALTHCARE PLATFORM — AI/ML PLATFORM & MODEL DOCUMENTATION

**Document Version:** 2.0.0  
**Effective Date:** November 12, 2026  
**Language & Engine:** Python 3.9+ / FastAPI / PyTorch / Scikit-learn / XGBoost  
**Directory:** `d:\Medi\python-ai\`  
**Service Endpoint:** `http://localhost:8000/ai/v1`  

---

## 1. PYTHON AI WORKSPACE ARCHITECTURE

The Python AI platform is structured as an isolated, production-grade microservice layer designed for reproducible model training, rigorous evaluation, and high-performance inference:

```
python-ai/
├── README.md                  # Microservice setup, runtime & environment guide
├── requirements.txt           # Verified Python dependencies
├── configs/                   # Hyperparameter & pipeline configurations (.yaml)
│   ├── ckd_screening.yaml
│   ├── ecg_arrhythmia.yaml
│   ├── appointment_no_show.yaml
│   └── pharmacy_demand.yaml
├── common/                    # Shared scientific utilities
│   ├── logging.py             # Structured JSON logger with request tracing
│   ├── metrics.py             # AUROC, AUPRC, Brier Score, ECE calibration
│   ├── preprocessing.py       # Robust scalers, missing value imputation
│   ├── data_validation.py     # Pydantic runtime schema validators
│   └── explainability.py      # TreeSHAP & feature attribution utilities
├── datasets/                  # Local and cached benchmark datasets
│   ├── README.md              # Data provenance, licensing, ethical access
│   └── manifests/             # Dataset split manifests (patient-level)
├── models/                    # Modular model packages
│   ├── clinical_risk/         # Early CKD & Diabetes screening models
│   ├── ecg/                   # QRS detection, Wavelet DSP & 1D-CNN
│   ├── hospital_forecasting/  # Bed & ICU occupancy simulation
│   └── pharmacy_forecasting/  # Medicine demand & stock-out prediction
├── training/                  # Reproducible training entrypoints
├── evaluation/                # Independent benchmark evaluation scripts
├── inference/                 # High-throughput inference engines
├── artifacts/                 # Versioned model weights, schemas & scalers
├── api/                       # FastAPI REST microservice
│   ├── main.py                # Server entrypoint with CORS & route mounting
│   ├── routes/                # Scoped route controllers
│   └── schemas/               # Request & response Pydantic schemas
└── tests/                     # Automated unit and smoke test suite
```

---

## 2. REPRODUCIBILITY & TRAINING DISCIPLINE

Every model in the Niramoy platform follows strict clinical machine learning protocols:
1. **Patient-Level Data Splitting:** Splitting is never conducted randomly across records. All cross-validation and test splits are partitioned strictly by `patient_id` to eliminate data leakage.
2. **Fixed Random Seeds:** Training pipelines enforce deterministic behavior using fixed seeds (`random_state=42`) across Python, NumPy, PyTorch, and Scikit-learn.
3. **Probability Calibration:** Because raw tree-based or deep model outputs can be overconfident, all risk predictors apply Platt Scaling (logistic calibration) or Isotonic Regression evaluated using the Brier Score and Expected Calibration Error (ECE).
4. **Transparent Explainability:** Tabular models output SHAP (SHapley Additive exPlanations) values to highlight the clinical parameters driving the risk calculation.
5. **No Hallucination Fallback:** If patient input data falls outside the model's validity domain or has critical missing values, the system returns an explicit `INSUFFICIENT_EVIDENCE` response rather than forcing an inaccurate prediction.

---

## 3. CORE MODEL SPECIFICATIONS

### 3.1 Bangladesh Early CKD Risk Model (`models.clinical_risk.ckd`)
- **Objective:** Screen adult individuals for early-stage Chronic Kidney Disease using low-cost clinical parameters.
- **Input Features (8):**
  1. `age` (Years, integer)
  2. `systolic_bp` (mmHg)
  3. `diastolic_bp` (mmHg)
  4. `bmi` ($\text{kg/m}^2$)
  5. `fasting_blood_glucose` (mmol/L)
  6. `urine_albumin_dipstick` (0, 1+, 2+, 3+)
  7. `serum_creatinine` (mg/dL, optional)
  8. `history_hypertension` (Binary 0/1)
- **Algorithm:** Calibrated Gradient Boosted Trees (XGBoost / LightGBM) + Isotonic Probability Calibration.
- **Primary Metrics:** AUROC, Sensitivity at 90% Specificity, Brier Score.

### 3.2 Biomedical ECG Arrhythmia & Sensor Fusion Model (`models.ecg`)
- **Objective:** Detect cardiac arrhythmias (Atrial Fibrillation, PVC, Bradycardia, Tachycardia) under real-world ambulatory motion.
- **Signal Preprocessing:**
  - Butterworth bandpass filter (0.5 Hz – 45 Hz) for baseline wander and high-frequency noise removal.
  - 50 Hz notch filter for South Asian AC powerline interference suppression.
  - Stationary Wavelet Transform (SWT, db4 wavelet) for QRS feature enhancement.
  - Pan-Tompkins R-peak detector for R-R interval and Heart Rate Variability (HRV) feature extraction.
- **Sensor Fusion Architecture:**
  - Branch 1: 1D-CNN temporal feature extractor on Lead-II ECG waveform (500 Hz).
  - Branch 2: 1D-CNN on tri-axial accelerometer signal ($a_x, a_y, a_z$).
  - Multimodal Cross-Attention fusion layer that weights ECG features inversely to motion intensity.
- **Primary Metrics:** Sensitivity, Specificity, F1-Score on MIT-BIH and PTB-XL benchmarks.

### 3.3 Hospital Digital Twin & Bed Occupancy Forecast (`models.hospital_forecasting`)
- **Objective:** Forecast 7-day bed and ICU demand for Rajshahi hospitals to prevent admission bottlenecks.
- **Input Features:** Daily patient arrivals, emergency triage volume, seasonal epidemic indicator (e.g. Dengue surge), discharge rates.
- **Algorithm:** Coupled Discrete-Event Simulation (SimPy) with Gradient Boosting residual forecaster.

### 3.4 Pharmacy Inventory Stock-Out Predictor (`models.pharmacy_forecasting`)
- **Objective:** Prevent stock-outs of vital medicines (antibiotics, insulin, IV fluids, analgesics) in retail and hospital pharmacies.
- **Input Features:** 90-day daily dispensation history, lead time, minimum reorder point, expiry batch distribution.
- **Algorithm:** LightGBM Poisson Regressor with dynamic safety stock optimization.

