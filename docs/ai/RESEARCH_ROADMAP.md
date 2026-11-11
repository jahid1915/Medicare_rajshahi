# NIRAMOY HEALTHCARE PLATFORM — BIOMEDICAL AI/ML RESEARCH ROADMAP
## Research Tracks, Hypotheses, Methodologies & Publication Targets

**Document Version:** 2.0.0  
**Effective Date:** November 12, 2026  
**Lead Entity:** Niramoy Biomedical AI & Clinical Informatics Research Lab  
**Ethics & Governance:** Institutional Review Board (IRB) / Ethical Review Committee (ERC) Alignment  

---

## 1. RESEARCH VISION & ETHICAL MANDATE

The Niramoy Research Lab is established to conduct rigorous, peer-reviewed biomedical machine learning and clinical informatics research aimed at solving real-world healthcare disparities in Bangladesh and low-to-middle-income countries (LMICs).

**Core Ethical Principles:**
1. **Clinical Non-Maleficence:** No experimental research algorithm is deployed directly to clinical decision paths without prospective peer-reviewed validation.
2. **Patient Data De-Identification:** All research datasets undergo rigorous Safe Harbor de-identification (removal of 18 HIPAA identifiers) prior to ingest.
3. **Reproducibility & Open Science:** Model weights, training configurations, preprocessing scripts, and benchmark metrics are tracked with MLflow and versioned in `MODEL_CARDS.md`.
4. **Zero Fabrication Policy:** All research findings, metrics, and calibration curves reflect authentic empirical experiments.

---

## 2. ACTIVE RESEARCH TRACKS

### 🔬 RESEARCH TRACK 1: Explainable Multimodal CDSS for Resource-Constrained Healthcare
- **Clinical Problem:** Primary care practitioners in semi-urban and rural Bangladesh often face diagnostic uncertainty without immediate access to specialist consultations or advanced laboratory testing.
- **Scientific Hypothesis:** A hybrid clinical architecture combining an evidence-based Medical Knowledge Graph, ICD-11 semantic symptom normalization, and localized DGHS treatment protocols will significantly reduce diagnostic omissions while maintaining high interpretability compared to ungrounded LLMs.
- **Methodology:**
  - Multilingual semantic parsing (Bangla colloquial symptoms → canonical SNOMED-CT / ICD-11 concepts).
  - Graph-based deterministic differential ranking with concordant and conflicting clinical finding evaluations.
  - Integration with local Bangladesh pharmaceutical formulations (Square, Beximco, Incepta, Acme).
- **Target Venues:** *Journal of Medical Internet Research (JMIR)*, *BMC Medical Informatics and Decision Making*.

---

### 🔬 RESEARCH TRACK 2: Motion-Robust ECG Arrhythmia Detection via ECG–Accelerometer Sensor Fusion
- **Clinical Problem:** Ambulatory ECG monitoring in low-cost wearable devices suffers from catastrophic false positive rates due to motion artifacts (walking, running, body repositioning).
- **Scientific Hypothesis:** Multimodal temporal fusion of 1-lead ECG signals with synchronous 3-axis accelerometer data allows adaptive filtering and deep feature gating that suppresses motion-induced false arrhythmia alarms by >40% without compromising true arrhythmia recall.
- **Methodology:**
  - Stationary Wavelet Transform (SWT) for baseline wander and powerline interference suppression.
  - Pan-Tompkins and adaptive thresholding for QRS / R-peak detection.
  - Dual-branch 1D-CNN + BiLSTM architecture with cross-attention fusion between ECG and accelerometer channels.
  - Evaluation on benchmark datasets (PhysioNet Challenge, PTB-XL, MIT-BIH Arrhythmia Database).
- **Evaluation Metrics:** Class-wise Sensitivity, Specificity, F1-Score, Signal Quality Index (SQI), ROC-AUC.
- **Target Venues:** *IEEE Transactions on Biomedical Engineering (TBME)*, *Physiological Measurement*.

---

### 🔬 RESEARCH TRACK 3: Privacy-Preserving Federated Learning for Multi-Hospital Disease Risk Prediction
- **Clinical Problem:** Bangladeshi tertiary hospitals (e.g. RMCH, DMC, SSMC) operate in data silos due to institutional regulations and patient privacy concerns, preventing the aggregation of large-scale clinical cohorts.
- **Scientific Hypothesis:** Federated learning using FedAvg and FedProx with differential privacy noise injection ($\epsilon, \delta$) can train cross-institutional disease risk models that achieve performance parity ($\ge 95\%$ AUROC) with centralized training while mathematically guaranteeing zero raw patient record exchange.
- **Methodology:**
  - Local client training nodes simulating participating hospital clusters.
  - Central parameter aggregation server running secure aggregation protocols.
  - Evaluation of non-IID data distributions (varying patient demographics and disease prevalences across divisions).
- **Target Venues:** *Nature Scientific Reports*, *Artificial Intelligence in Medicine*.

---

### 🔬 RESEARCH TRACK 4: AI-Driven Hospital Digital Twin for Patient Flow and Resource Optimization
- **Clinical Problem:** Overcrowding and unpredictable patient surges in public medical college hospitals (RMCH) frequently cause critical ICU bed and emergency resource bottlenecks.
- **Scientific Hypothesis:** A coupled Discrete-Event Simulation (DES) driven by time-series admission forecasts (LightGBM / Temporal CNN) can predict ICU bed shortages with a 48-hour lead time, enabling proactive resource reallocation.
- **Methodology:**
  - Simulation of patient arrival distributions (Poisson process with seasonal and diurnal variations).
  - Queue modeling for Emergency Triage, Diagnostic Imaging, and Inpatient Wards.
  - What-If contingency simulation for epidemic surges (e.g. Dengue outbreaks).
- **Target Venues:** *International Journal of Medical Informatics*, *Health Systems*.

---

### 🔬 RESEARCH TRACK 5: Bangladesh Early CKD Risk Screening with Minimal Clinical Features
- **Clinical Problem:** Chronic Kidney Disease (CKD) is notoriously asymptomatic until late stages. In Bangladesh, mass population screening with serum creatinine or cystatin C is cost-prohibitive in rural areas.
- **Scientific Hypothesis:** A calibrated tree-based model (XGBoost / LightGBM) utilizing only non-invasive and low-cost clinical parameters (Age, Blood Pressure, BMI, Urine Albumin Dipstick, Fasting Blood Sugar, Smoking Status) can stratify high-risk CKD individuals with an AUROC $\ge 0.85$.
- **Methodology:**
  - Minimal feature selection to ensure screening feasibility at community clinic levels.
  - Isotonic and Platt probability calibration to prevent misleading risk estimates.
  - TreeSHAP feature attributions for transparent explanation to community health workers.
- **Target Venues:** *The Lancet Global Health*, *Kidney International Reports*.

