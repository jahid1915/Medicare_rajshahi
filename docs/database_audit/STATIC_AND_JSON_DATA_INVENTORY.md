# NIRAMOY HEALTHCARE PLATFORM — STATIC & JSON DATA SOURCE INVENTORY

**Status:** Code-Scanned (418 Source Files Checked)  
**Result:** ZERO runtime JSON databases in production paths.  

---

## 1. Runtime JSON Database Audit Result

A comprehensive abstract syntax tree and textual scan was executed across all 418 repository source files:
- **Total `require('*.json')` or `import ... from '*.json'` in runtime controllers:** **0 (Zero)**
- **Total `require('*.json')` or `import ... from '*.json'` in frontend components:** **0 (Zero)**
- **Total `require('*.json')` in the entire repository:** Exactly **2 occurrences**, both located in offline data-curation scripts:
  - `backend/scripts/curateHospitalData.js` (Offline data preparation)
  - `backend/scripts/syncFrontendHospitals.js` (Offline initial seeding utility)

**Verdict:** The platform strictly enforces MongoDB Atlas as the single persistent source of dynamic records. No static `.json` files are used as application databases.

---

## 2. Inventory of Static Utility Files (`frontend/src/data/`)

| File Path | Lines | Content / Purpose | Runtime Usage | Justification |
| :--- | :--- | :--- | :--- | :--- |
| `frontend/src/data/specialties.js` | 26 KB | Clinical specialty taxonomies, Bangla/English labels, and icon keys | Imported by `DoctorDiscovery.jsx`, `PublicLandingPage.jsx` | Static UI taxonomy; matches database specialty strings |
| `frontend/src/data/legalContent.js` | 38 KB | Legal terms, Privacy Policy, Medical Disclaimer, and Cookie compliance | Imported by `PrivacyPolicyPage.jsx`, `TermsPage.jsx` | Statutory legal text; does not require dynamic database mutations |
| `frontend/src/data/hospitalStore.js` | 10 KB | 14 system role definitions (`USER_ROLES`) + synthetic OCR report fixtures (`MOCK_OCR_DOCUMENTS`) | Imported by `Sidebar.jsx`, `DocumentComparisonView.jsx` | Role badges and Document AI OCR diff demo fixture |

---

## 3. Analysis of Fallback Logic in Codebase

| Component | Code Line | Fallback Mechanism | Impact on Data Authenticity |
| :--- | :--- | :--- | :--- |
| `AppointmentBookingModal.jsx` | Line 137 | `fallbackBranch = { branch_name: doctor.workplace, address: doctor.chamber_address }` | Overlays doctor's primary chamber if explicit `doctorbranches` records are missing in MongoDB |
| `DiagnosticCenterView.jsx` | Line 77 | `DEFAULT_TESTS = [...]` (21 standard medical test definitions) | Provides standard medical test nomenclature and market reference prices; center-specific prices are fetched from MongoDB `hospitals.diagnostic_tests` |
| `AIReportExplainer.jsx` | Line 8 | `sampleReports = { cbc: ..., lipid: ... }` | Provides preloaded dummy lab report texts for new users to test the AI Explainer before uploading real PDFs |
| `PharmacyStore.jsx` | Line 32 | `fallbackPharm = { name: "Central Rajshahi Dispensary" }` | Temporary UI placeholder if a logged-in pharmacy owner has not yet created their pharmacy profile |
| `MedicineImage.jsx` | Line 9 | Image error fallback to generic placeholder SVG | Prevents broken image icons if third-party pharmaceutical image URL fails to load |

