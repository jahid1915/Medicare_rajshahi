# NIRAMOY HEALTHCARE PLATFORM — COMPREHENSIVE REPOSITORY AUDIT
## Production Architecture, Code Quality, Dependencies & Technical Debt Analysis

**Audit Version:** 2.0.0  
**Audit Date:** November 12, 2026  
**Auditor Roles:** Principal Software Architect, Senior Full-Stack Engineer, Application Security Engineer  
**Scope:** Repository-wide (`d:\Medi`), encompassing Frontend, Backend, Python AI Microservice, Database, Documentation, and DevOps configuration.  

---

## 1. EXISTING REPOSITORY OVERVIEW

The repository represents a full-stack, enterprise-grade healthcare platform for Bangladesh ("Niramoy"), centered in the Rajshahi division with national expansion architecture.

### Top-Level Structural Breakdown:
- **`frontend/`**: Single-Page Application (SPA) built with React 18.3.1, Vite 6.1.0, React Router 7.18.4, Recharts, Leaflet, and Lucide React.
- **`backend/`**: Node.js 22 + Express 4.21.2 REST API serving authenticated portals, clinical workflows, SSLCOMMERZ payments, PDF generation, and database interactions with MongoDB Atlas.
- **`python-ai/`**: Microservice layer built with Python 3.9+, FastAPI, PyTorch, Scikit-learn, and XGBoost, providing clinical risk screening (CKD), biomedical signal processing (ECG), hospital capacity simulation, and pharmacy demand forecasting.
- **`data/`**: Structured healthcare datasets (pharmacy directory spreadsheets, hospital records, diagnostic catalog).
- **`docs/`**: Historical and operational documentation.
- **`n8n-workflows/`**: Declarative workflow definitions for the external n8n automation engine.
- **`scripts/`**: DevOps scripts and administrative utilities.

---

## 2. DETAILED ARCHITECTURAL FINDINGS & CODE QUALITY ISSUES

### 2.1 File & Directory Duplication
1. **Frontend Admin Component Split:**
   - `frontend/src/components/Admin/` (Contains `AdminDashboard.jsx`, `AdminTransactions.jsx`, `EarlyWarningCenter.jsx`).
   - `frontend/src/components/AdminPanel/` (Contains `AdminConsole.jsx`, `AdminLayout.jsx`, `AdminLoginPage.jsx`, `admin.css`).
   - *Impact:* Confuses developers regarding the authoritative admin portal component.
2. **Scattered Temporary Scratch Scripts:**
   - 10 scratch scripts located directly in `backend/` root (`scratch_find_missing.js`, `scratch_check_images.js`, `scratch_stats.js`, `scratch_inspect_cards.js`, etc.).
   - Over 80 ad-hoc inspection and one-off audit scripts in `backend/scripts/` created during previous database migrations (`check_tests.js`, `count_hospitals.js`, `inspect_doctor_dups.js`, `init_state.raw`, `extracted_raw_links.json`, `testSync.js`, etc.).
   - *Impact:* Clutters the codebase, confuses onboarding developers, and creates ambiguity around which scripts are maintained in CI/CD.
3. **Deprecated Data Stubs in Frontend:**
   - `frontend/src/data/doctors.js`, `diagnostics.js`, `pharmacies.js`, `rajshahiHospitals.js`, `mockUserStore.js` consist solely of `module.exports = {}; // DEPRECATED & REPLACED BY MONGODB ATLAS`.
   - `frontend/src/data/_legacy_backup/` contains large static historical backup files (`doctors.js` 488KB, `rajshahiHospitals.js` 205KB).
   - *Impact:* Dead code that increases repository footprint without functional value.

### 2.2 Documentation Fragmentation
1. **Scattered Root Documentation:**
   - Over 10 markdown files placed directly in the repository root (`PROJECT_ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `IMPLEMENTATION_STATUS.md`, `API_DOCUMENTATION.md`, `AI_ML_DOCUMENTATION.md`, `MODEL_CARDS.md`, `DATASET_REGISTER.md`, `SECURITY_AND_PRIVACY.md`, `DEPLOYMENT_GUIDE.md`, `RESEARCH_ROADMAP.md`, `ARCHITECTURE_AUDIT.md`, `mongodb-audit-report.md`).
2. **Ephemeral Artifacts in `docs/`:**
   - Raw terminal outputs (`AI_AGENT_BUILD_OUTPUT.txt`, `arogga-build.txt`, `medicine-display-backend-tests.txt`), dry-run JSON logs (`arogga-dry-run.json`, `medicine-live-browser-report.json`), and temporary browser screenshots scattered across `docs/`.
   - *Impact:* Obscures essential technical specifications behind transient development logs.

### 2.3 Oversized Files & Separation of Concerns
1. **`frontend/src/components/Portal/DoctorWorkspace.jsx` (1,400+ lines):**
   - Merges appointment management, patient record viewer, clinical prescription form, calendar schedule, financial earnings, and settings into one massive file.
2. **`backend/routes/doctors.js` (800+ lines):**
   - Combines public doctor directory filtering, chamber branch calculations, appointment slot holds, and administrative verification into a monolithic route file.
3. **`backend/routes/clinical.js` (370+ lines):**
   - Successfully isolates CDSS differential diagnosis, guideline retrieval, and safety checks, serving as a model for modular refactoring.

### 2.4 Dependency & Package Health
1. **Backend Dependencies:**
   - All core dependencies (`express`, `mongoose`, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `sharp`, `tesseract.js`, `pdfkit`, `axios`) are actively imported and functional.
   - Root `package.json` links to frontend and backend via workspace scripts.
2. **Python Microservice Dependencies:**
   - Isolated in `python-ai/requirements.txt` with verified compatibility: `fastapi`, `uvicorn`, `pydantic`, `torch`, `scikit-learn`, `xgboost`, `scipy`, `pandas`, `numpy`.

### 2.5 Security & Sensitive Information Hygiene
1. **Credentials Management:**
   - `.env` files contain active MongoDB connection strings and secrets. These are correctly ignored by `.gitignore`, but require consistent `.env.example` templates with sanitized placeholders.
   - `passwords.md` in root contains administrative and user credential inventories for test environments. Must be protected from accidental public exposure.
2. **Client-Side Authorization:**
   - Frontend route protection (`ProtectedRoute.jsx`, `PortalLayout.jsx`) correctly validates JWT claims, but backend endpoints must strictly enforce ownership verification on every write operation.

---

## 3. AUDIT CONCLUSION & ACTION PLAN

| Priority | Category | Action Item | Target Phase |
| :--- | :--- | :--- | :--- |
| **P0** | **Documentation** | Consolidate all root markdown documents into structured canonical folders under `docs/` (`docs/architecture/`, `docs/database/`, `docs/api/`, `docs/security/`, `docs/deployment/`, `docs/ai/`) and create an authoritative root `README.md`. | Phase 6 / Stage C |
| **P0** | **File Hygiene** | Safely archive/delete verified one-off scratch scripts (`backend/scratch_*.js`) and raw test output txt/json files from `docs/`. | Phase 6 / Stage C |
| **P1** | **Data Stubs** | Safely remove deprecated empty stubs in `frontend/src/data/` (`doctors.js`, `diagnostics.js`, `pharmacies.js`) and archive `_legacy_backup/`. | Phase 6 / Stage C |
| **P1** | **Frontend Layout** | Consolidate `Admin/` and `AdminPanel/` into a single canonical `frontend/src/components/Admin/` module. | Phase 3 / Stage D |
| **P1** | **Backend Structure** | Standardize backend service modularity ensuring consistent error handling and controller/service separation. | Phase 4 / Stage D |
| **P0** | **Validation** | Verify complete build (`npm run build:frontend`), backend startup, Python AI endpoints, and MongoDB Atlas connectivity. | Phase 10 / Stage F |

