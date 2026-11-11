# Niramoy Healthcare Ecosystem — Deletion Candidates & Audit

**Document Status:** Final Audit & Action Plan  
**Target Branch:** `refactor/production-restructure`  
**Date:** November 2026  
**Auditor:** Principal Software Architect & DevOps Lead  

---

## 1. Executive Summary

This document identifies files that are obsolete, redundant, transient, or superseded by the MongoDB Atlas single-source-of-truth migration.

In accordance with Section 2 ("CRITICAL SAFETY RULES") of the Restructuring Directive:
- **No file containing active runtime logic is deleted.**
- **No file referenced by current imports is deleted.**
- **No live MongoDB collection, document, index, or migration seed is deleted.**
- **No production environment secrets or deployment definitions are removed.**

---

## 2. Categorization of Deletion Candidates

### Category A: Ad-Hoc Scratch Scripts in `backend/`
These files were temporary, one-off diagnostic or scraping scripts created during early exploration. They are not referenced by `package.json`, any controllers, routes, services, or test suites.

| File Path | Description / Purpose | Safety Check | Recommendation |
| :--- | :--- | :--- | :--- |
| `backend/scratch_check_images.js` | One-off image path verifier | Zero imports found | **Safe to remove** |
| `backend/scratch_find_missing.js` | One-off doctor diff searcher | Zero imports found | **Safe to remove** |
| `backend/scratch_find_one.js` | One-off single doctor probe | Zero imports found | **Safe to remove** |
| `backend/scratch_inspect_cards.js` | One-off hospital card inspector | Zero imports found | **Safe to remove** |
| `backend/scratch_inspect_sites.js` | One-off website crawler test | Zero imports found | **Safe to remove** |
| `backend/scratch_parse_bddoc.js` | One-off BDDoctors parser | Zero imports found | **Safe to remove** |
| `backend/scratch_parse_medic.js` | One-off medicbd parser | Zero imports found | **Safe to remove** |
| `backend/scratch_stats.js` | One-off console table logger | Zero imports found | **Safe to remove** |
| `backend/scratch_test_download.js` | One-off image download tester | Zero imports found | **Safe to remove** |
| `backend/scratch_update_frontend_mock.js` | Deprecated mock generator | Zero imports found | **Safe to remove** |

---

### Category B: Deprecated Frontend Mock Stubs (`frontend/src/data/`)
These 3-line stub files were created when MongoDB Atlas replaced hardcoded data. They export empty objects (`module.exports = {};`). Zero components in `frontend/src` import them.

| File Path | Original Purpose | Current Content | Verification |
| :--- | :--- | :--- | :--- |
| `frontend/src/data/doctors.js` | Hardcoded doctor list | `module.exports = {}; // DEPRECATED` | 0 imports in repo |
| `frontend/src/data/diagnostics.js` | Hardcoded diagnostic list | `module.exports = {}; // DEPRECATED` | 0 imports in repo |
| `frontend/src/data/pharmacies.js` | Hardcoded pharmacy list | `module.exports = {}; // DEPRECATED` | 0 imports in repo |
| `frontend/src/data/rajshahiHospitals.js` | Hardcoded hospital list | `module.exports = {}; // DEPRECATED` | 0 imports in repo |
| `frontend/src/data/mockUserStore.js` | Hardcoded demo users | `module.exports = {}; // DEPRECATED` | 0 imports in repo |

> **CRITICAL PRESERVATION NOTICE:**  
> The following files in `frontend/src/data/` **ARE ACTIVELY USED AND MUST NOT BE DELETED**:
> - `specialties.js` (Used for taxonomy badges & doctor discovery)
> - `legalContent.js` (Used for Privacy Policy, Terms of Service, Medical Disclaimer)
> - `hospitalStore.js` (Used for role badges, bed generator, and document AI comparisons)

---

### Category C: Legacy Static Backups (`frontend/src/data/_legacy_backup/`)
Contains 700KB of obsolete static pre-migration JSON/JS files (`doctors.js`, `rajshahiHospitals.js`, etc.). These files contradict the Single-Source-of-Truth rule and are never referenced.

| Directory | Size | Action |
| :--- | :--- | :--- |
| `frontend/src/data/_legacy_backup/` | ~700 KB | **Safe to delete or archive** |

---

### Category D: Redundant Root Markdown Documentation
Consolidated into canonical `docs/` hierarchy. The root directory should only contain the authoritative `README.md`.

| Original Root File | Consolidated Target Location | Action |
| :--- | :--- | :--- |
| `PROJECT_ARCHITECTURE.md` | `docs/architecture/SYSTEM_ARCHITECTURE.md` | Consolidated; remove redundant root copy |
| `ARCHITECTURE_AUDIT.md` | `docs/architecture/REPOSITORY_AUDIT.md` | Consolidated; remove redundant root copy |
| `IMPLEMENTATION_STATUS.md` | `docs/architecture/IMPLEMENTATION_STATUS.md` | Consolidated; remove redundant root copy |
| `DATABASE_SCHEMA.md` | `docs/database/DATABASE_ARCHITECTURE.md` | Consolidated; remove redundant root copy |
| `API_DOCUMENTATION.md` | `docs/api/API_DOCUMENTATION.md` | Consolidated; remove redundant root copy |
| `SECURITY_AND_PRIVACY.md` | `docs/security/SECURITY_GUIDELINES.md` | Consolidated; remove redundant root copy |
| `DEPLOYMENT_GUIDE.md` | `docs/deployment/DEPLOYMENT_GUIDE.md` | Consolidated; remove redundant root copy |
| `AI_ML_DOCUMENTATION.md` | `docs/ai/AI_ML_DOCUMENTATION.md` | Consolidated; remove redundant root copy |
| `MODEL_CARDS.md` | `docs/ai/MODEL_CARDS.md` | Consolidated; remove redundant root copy |
| `DATASET_REGISTER.md` | `docs/ai/DATASET_REGISTER.md` | Consolidated; remove redundant root copy |
| `RESEARCH_ROADMAP.md` | `docs/ai/RESEARCH_ROADMAP.md` | Consolidated; remove redundant root copy |

---

### Category E: Transient Test Dumps & Logs in `docs/`
Transient files created by one-off crawler/test runs in previous debugging sessions.

| Transient File | Format | Purpose | Action |
| :--- | :--- | :--- | :--- |
| `docs/AI_AGENT_BROWSER_OUTPUT.txt` | TXT | Browser test stdout log | Archive / clean |
| `docs/AI_AGENT_BUILD_OUTPUT.txt` | TXT | Build log snapshot | Archive / clean |
| `docs/AI_AGENT_FOCUSED_TEST_OUTPUT.txt` | TXT | Test log snapshot | Archive / clean |
| `docs/AI_AGENT_TEST_OUTPUT.txt` | TXT | Full test log snapshot | Archive / clean |
| `docs/arogga-build.txt` | TXT | Arogga import build stdout | Archive / clean |
| `docs/arogga-dry-run.json` | JSON | Arogga import dry-run dump | Archive / clean |
| `docs/arogga-regression-tests.txt` | TXT | Regression test log | Archive / clean |
| `docs/medicine-display-backend-tests.txt` | TXT | Test output log | Archive / clean |
| `docs/medicine-display-build.txt` | TXT | Build output log | Archive / clean |

---

## 3. Preserved Files (Explicit Whitelist)

The following files were reviewed and are explicitly **protected**:
- All controllers, models, routes, services, middleware in `backend/`
- `backend/server.js`, `backend/config/db.js`
- `backend/seed/` and `backend/seeds/` (retained for test fixtures and bootstrap)
- `python-ai/` (Full microservice, models, preprocessing, schemas, and routes)
- `frontend/src/components/AdminPanel/` & `frontend/src/components/Admin/` (both active and wired)
- `frontend/src/services/` (all API client wrappers)
- `n8n-workflows/` (all orchestration workflows)
- Root configuration: `package.json`, `vercel.json`, `.gitignore`, `README.md`

