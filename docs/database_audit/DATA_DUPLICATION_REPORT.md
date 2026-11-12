# NIRAMOY HEALTHCARE PLATFORM — DATA DUPLICATION & INCONSISTENCY REPORT

**Status:** Verified via Database Aggregation Pipelines against Live MongoDB Atlas Cluster  

---

## 1. Duplication Audit Findings Across Core Collections

| Data Entity | Aggregation Key | Total Documents | Duplicate Groups Found | Duplicate Count | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Doctors** | `bmdc_reg_number` | 371 | 0 groups | **0** | **100% Unique** |
| **Doctors** | Normalized `name` | 371 | 0 groups | **0** | **100% Unique** |
| **Medicines** | `brand_name` + `strength` | 737 | 0 groups | **0** | **100% Unique** |
| **Hospitals** | Normalized `name` | 378 | 0 groups | **0** | **100% Unique** |
| **Pharmacies**| Normalized `name` + `area` | 122 | 0 groups | **0** | **100% Unique** |
| **Schedules** | `doctor_id` + `day_of_week` + `start_time` | 2,136 | 0 groups | **0** | **100% Unique** |

---

## 2. Inconsistencies & Structural Overlaps Discovered

### 2.1 Overlap Between `hospitals` and `diagnostics` Collections
- **Finding:**
  - Collection `diagnostics` contains **171 documents** (Google Maps directory entries with phone, ratings, reviews, and latitude/longitude).
  - Collection `hospitals` contains **191 documents** where `facility_type = 'diagnostic_center'`, including major clinical diagnostic centers (e.g. `Popular Diagnostic Center, Rajshahi`) with linked doctor arrays and embedded `diagnostic_tests` arrays.
- **Root Cause:**
  - The initial platform release used `diagnostics` for public directory browsing. Later, during the doctor and hospital consolidation, full-featured consultation complexes were modeled in `hospitals`.
- **Recommended Resolution:**
  - Unify all diagnostic complexes into `hospitals` with `facility_type: 'diagnostic_center'`, copying coordinates and ratings from `diagnostics` where missing, and deprecate the redundant collection.

### 2.2 Legacy ObjectIds in `pharmacyinventories`
- **Finding:**
  - The `pharmacyinventories` collection contains **139 records** created in September 2026.
  - All 139 records reference old `medicine_id` values from an early test seed, rather than the 737 verified medicines imported in October 2026.
  - In addition, 54 of the records reference obsolete `pharmacy_id` values.
- **Recommended Resolution:**
  - Re-map the inventory records to valid active IDs in `medicines` and `pharmacies` using the migration plan in `DATA_MIGRATION_PLAN.md`.

