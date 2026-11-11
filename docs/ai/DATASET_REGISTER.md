# NIRAMOY HEALTHCARE PLATFORM — DATASET PROVENANCE & ACCESS REGISTER

**Document Version:** 2.0.0  
**Effective Date:** November 12, 2026  
**Data Governance Authority:** Niramoy Clinical Data Oversight Committee  
**Ethics Alignment:** Declaration of Helsinki, HIPAA Safe Harbor, Bangladesh National ICT Policy  

---

## 1. DATASET ETHICS & SYNTHETIC DATA POLICY

1. **Strict Real vs. Synthetic Separation:**
   - Synthetic data generators are maintained exclusively for **software pipeline and integration testing**.
   - Synthetic data is **never** used to report clinical validation performance or claim peer-reviewed accuracy metrics.
2. **Access Credentials & Privacy Preservation:**
   - Credentialed databases (PhysioNet, MIMIC-IV, eICU) require documented Data Use Agreements (DUA) and CITI Program human subjects training.
   - Datasets stored locally undergo complete Safe Harbor de-identification.

---

## 2. REGISTERED CLINICAL & BENCHMARK DATASETS

| Dataset ID | Name / Domain | Source / Repository | License / Terms | Primary Model / Track |
| :--- | :--- | :--- | :--- | :--- |
| **`DS-CKD-01`** | Chronic Kidney Disease Cohort | UCI Machine Learning / Apollo Hospitals | CC-BY 4.0 Open Access | Early CKD Risk Screening (`Track 5`) |
| **`DS-DIAB-01`** | Pima & South Asian Diabetes Registry | National Institute of Diabetes / OpenML | Public Domain | Early Diabetes Risk Model (`Module C`) |
| **`DS-ECG-01`** | PTB-XL Clinical 12-lead & Rhythm Cohort | PhysioNet Open Access Benchmark | PhysioNet Credentialed / Open | QRS Detection & Arrhythmia (`Track 2`) |
| **`DS-ECG-02`** | MIT-BIH Arrhythmia Benchmark | Harvard-MIT Division of Health Sciences | ODC-BY Open Access | Baseline Arrhythmia Classifier (`Track 2`) |
| **`DS-MED-BD`** | Bangladesh Pharmaceutical Catalog | DGDA Official Gazette & Verified BD Pharma | Authorized Public Healthcare Catalog | 737+ Medicine Registry (`Module H`) |
| **`DS-HOSP-RAJ`** | Rajshahi Regional Healthcare Inventory | Field Survey & Director General Health Services | Public Directory Data (Niramoy Atlas) | 378 Hospitals, 371 Doctors, 171 Diagnostics |
| **`DS-GUIDE-BD`** | DGHS Bangladesh National Clinical Protocols | Ministry of Health & Family Welfare (MOHFW) | Government Open Clinical Reference | Clinical Guidelines Engine (`Module C`) |

---

## 3. PARTITIONING & LEAKAGE PREVENTION PROTOCOL

- **Patient-Level Split Enforcement:** All training, validation, and test manifests are partitioned by unique `patient_id`. No single patient contributes records to both train and test splits.
- **Temporal Holdout Evaluation:** For operational forecasting (hospital capacity, pharmacy stock), evaluation splits are strictly temporal (train on months $1..t$, evaluate on $t+1..t+k$) to prevent future leakage.

