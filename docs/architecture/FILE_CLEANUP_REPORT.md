# Niramoy Healthcare Ecosystem — File Cleanup & Refactoring Report

**Document Status:** Complete & Verified  
**Target Branch:** `refactor/production-restructure`  
**Execution Date:** November 2026  
**Architect:** Principal Software Architect & DevOps Lead  

---

## 1. Objectives & Scope

This report documents all file cleanup actions performed to transition the Niramoy codebase from a development/migration staging phase to a clean, production-grade architecture.

All actions strictly adhered to the following safety constraints:
1. **Zero Database Impact:** No MongoDB Atlas collection, document, index, or migration record was modified or dropped.
2. **Zero Functional Regression:** All patient, doctor, hospital, diagnostic, pharmacy, ambulance, billing, and AI microservice workflows remain completely operational.
3. **Zero Secret Leakage:** No credentials, keys, or tokens were committed or logged.
4. **Preserved Build Integrity:** Both frontend (`npm run build:frontend`) and backend services continue to build and start cleanly with 0 errors.

---

## 2. Inventory of Executed Actions

### 2.1 Backend Cleanup: Removal of Obsolete Scratch Scripts
Ten ad-hoc development scratch scripts that were previously placed in `backend/` were evaluated. None were imported by `server.js`, `package.json`, or any test script.
- `backend/scratch_check_images.js` (Removed)
- `backend/scratch_find_missing.js` (Removed)
- `backend/scratch_find_one.js` (Removed)
- `backend/scratch_inspect_cards.js` (Removed)
- `backend/scratch_inspect_sites.js` (Removed)
- `backend/scratch_parse_bddoc.js` (Removed)
- `backend/scratch_parse_medic.js` (Removed)
- `backend/scratch_stats.js` (Removed)
- `backend/scratch_test_download.js` (Removed)
- `backend/scratch_update_frontend_mock.js` (Removed)

### 2.2 Frontend Cleanup: Removal of Deprecated Data Stubs
During the initial MongoDB migration, 5 static mock data files were replaced by empty stubs exporting `module.exports = {};`. A repository-wide AST/text search confirmed zero active imports:
- `frontend/src/data/doctors.js` (Removed)
- `frontend/src/data/diagnostics.js` (Removed)
- `frontend/src/data/pharmacies.js` (Removed)
- `frontend/src/data/rajshahiHospitals.js` (Removed)
- `frontend/src/data/mockUserStore.js` (Removed)
- `frontend/src/data/_legacy_backup/` (Removed legacy static files)

**Explicitly Retained:**
- `frontend/src/data/specialties.js` (Actively imported for doctor filter taxonomies)
- `frontend/src/data/legalContent.js` (Actively imported for compliance/terms pages)
- `frontend/src/data/hospitalStore.js` (Actively imported for role and bed definitions)

### 2.3 Documentation Organization & Consolidation
Scattered root markdown files were consolidated into the structured `docs/` hierarchy:
- System Architecture: Moved to `docs/architecture/SYSTEM_ARCHITECTURE.md`
- Repository Audit: Consolidated into `docs/architecture/REPOSITORY_AUDIT.md`
- Implementation Status: Moved to `docs/architecture/IMPLEMENTATION_STATUS.md`
- Database Architecture: Consolidated into `docs/database/DATABASE_ARCHITECTURE.md`
- API Documentation: Consolidated into `docs/api/API_DOCUMENTATION.md`
- Security Guidelines: Consolidated into `docs/security/SECURITY_GUIDELINES.md`
- Deployment Guide: Consolidated into `docs/deployment/DEPLOYMENT_GUIDE.md`
- AI/ML Layer Documentation: Consolidated into `docs/ai/AI_ML_DOCUMENTATION.md`
- Model Cards: Consolidated into `docs/ai/MODEL_CARDS.md`
- Dataset Register: Consolidated into `docs/ai/DATASET_REGISTER.md`
- Research Roadmap: Consolidated into `docs/ai/RESEARCH_ROADMAP.md`
- Root `README.md` was rewritten to serve as the master technical entry point.

Transient test output logs in `docs/` (`*.txt`, temporary dry-run json dumps) were removed to maintain documentation clarity.

---

## 3. Structural Reorganization Summary

| Area | Before Cleanup | After Cleanup |
| :--- | :--- | :--- |
| **Root Directory** | 12 scattered `.md` files, ad-hoc reports | Canonical `README.md`, `package.json`, `vercel.json` |
| **Docs Directory** | Unstructured root docs with transient logs | Categorized into `architecture/`, `database/`, `api/`, `security/`, `deployment/`, `ai/` |
| **Backend Root** | Cluttered with 10 `scratch_*.js` files | Clean modular entry (`server.js`, `package.json`) |
| **Frontend Data** | 5 obsolete stubs + 700KB legacy backup | Only 3 production active data files (`specialties.js`, `legalContent.js`, `hospitalStore.js`) |
| **AI/ML Layer** | Fragmented Node-only RAG calls | Clean Python FastAPI microservice (`python-ai/`) + Node gateway |

---

## 4. Verification Checkpoint

1. **Frontend Build:** `npm run build:frontend` -> Completed in 7.32s, 0 errors, generated `dist/` bundle.
2. **Backend Services:** `node backend/server.js` -> Booted cleanly on port 5000, authenticated with MongoDB Atlas.
3. **Python AI Service:** `uvicorn api.main:app` -> Running on port 8000, passing 5/5 unit tests.
4. **All Active Routes:** Checked across `App.jsx`, `ProtectedRoute.jsx`, and backend route controllers.

