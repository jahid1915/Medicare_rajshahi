# Niramoy Medi Folder Asset Audit & Cleanup Report

**Date:** 2026-10-28
**Repository Root:** `D:\Medi`

## 1. Executive Summary

An automated, high-precision asset audit was conducted across the entire Niramoy project directory (`D:\Medi`).
Every file was cross-referenced against the active MongoDB database collections (`Medicine`, `MedicineImage`, `Pharmacy`, `Doctor`, `Hospital`), the frontend React codebase, backend Node.js APIs, dynamic image serving routes, and SHA-256 binary hash tables.

| Metric | Count / Value |
| :--- | :--- |
| **Total Files Audited** | **6,800** |
| **Total Repository Size** | **1242.00 MB** |
| **Total Image Assets** | **3,406** (1221.04 MB) |
| **Exact Binary Duplicate Sets** | **51** |
| **Classified: KEEP** | **5,790** |
| **Classified: REVIEW** | **972** |
| **Classified: SAFE TO REMOVE** | **38** (47.01 MB) |

## 2. Directory & Asset Breakdown

| Directory / Component | Total Files | Total Size | Images | Image Size | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `.env` | 1 | 0.00 MB | 0 | 0.00 MB | Core workspace module |
| `.gitignore` | 1 | 0.00 MB | 0 | 0.00 MB | Core workspace module |
| `.kilo` | 1 | 0.00 MB | 0 | 0.00 MB | Core workspace module |
| `api` | 1 | 0.00 MB | 0 | 0.00 MB | Core workspace module |
| `arogga_medicine_categories` | 740 | 1097.58 MB | 705 | 1097.39 MB | Raw full-size screenshots (source archive for 17 categories) |
| `arogga_medicine_screenshots` | 69 | 93.21 MB | 65 | 93.19 MB | Raw screenshot batch (partially duplicate of categories) |
| `backend` | 4642 | 32.82 MB | 2226 | 24.07 MB | Node.js Express backend, APIs, models, and public/storage WebP images |
| `data` | 759 | 3.22 MB | 0 | 0.00 MB | Catalog JSON records, manifests, and pharmacy spreadsheets |
| `docs` | 32 | 1.11 MB | 5 | 0.84 MB | Project documentation, audit reports, and inventories |
| `eng.traineddata` | 1 | 4.96 MB | 0 | 0.00 MB | Core workspace module |
| `frontend` | 543 | 8.50 MB | 405 | 5.54 MB | React Vite frontend, public assets, and doctor portraits |
| `medicbd_import_report.csv` | 1 | 0.00 MB | 0 | 0.00 MB | Core workspace module |
| `medicbd_import_report.json` | 1 | 0.00 MB | 0 | 0.00 MB | Core workspace module |
| `mongodb-audit-report.json` | 1 | 0.17 MB | 0 | 0.00 MB | Core workspace module |
| `mongodb-audit-report.md` | 1 | 0.02 MB | 0 | 0.00 MB | Core workspace module |
| `NIRAMOY_AUDIT_REPORT.md` | 1 | 0.02 MB | 0 | 0.00 MB | Core workspace module |
| `NIRAMOY_COMPLETE_UI_AI_IMPLEMENTATION_REPORT.md` | 1 | 0.02 MB | 0 | 0.00 MB | Core workspace module |
| `package.json` | 1 | 0.00 MB | 0 | 0.00 MB | Core workspace module |
| `rajshahi_doctors.json` | 1 | 0.37 MB | 0 | 0.00 MB | Core workspace module |
| `refactor-app.js` | 1 | 0.00 MB | 0 | 0.00 MB | Core workspace module |
| `vercel.json` | 1 | 0.00 MB | 0 | 0.00 MB | Core workspace module |

## 3. Exact Binary Duplicates Identified

SHA-256 cryptographic hashing revealed 51 sets of duplicate files:

| Hash (SHA-256) | File Size | Copies | Duplicate Locations | Resolution Strategy |
| :--- | :--- | :--- | :--- | :--- |
| `ab34b4246e61...` | 1419.3 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/anestho-iv-0-5gm-injection-500mg.png`,<br>`arogga_medicine_screenshots/general_anesthesia/anestho-iv-0-5gm-injection-500mg.png` | Safe quarantine of redundant copy |
| `e028f8a567df...` | 1406.6 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/anestho-iv-1gm-injection-1gm.png`,<br>`arogga_medicine_screenshots/general_anesthesia/anestho-iv-1gm-injection-1gm.png` | Safe quarantine of redundant copy |
| `879f2f93a103...` | 1187.2 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/calypsol-injection-500mg.png`,<br>`arogga_medicine_screenshots/general_anesthesia/calypsol-injection-500mg.png` | Safe quarantine of redundant copy |
| `5534a29518d0...` | 1211.7 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/diprivan-1-injection-10mg-ml.png`,<br>`arogga_medicine_screenshots/general_anesthesia/diprivan-1-injection-10mg-ml.png` | Safe quarantine of redundant copy |
| `2bff6145b71b...` | 1052.6 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/fluothane-solution.png`,<br>`arogga_medicine_screenshots/general_anesthesia/fluothane-solution.png` | Safe quarantine of redundant copy |
| `620a54f799d4...` | 1192.1 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/flurane-inhalation-solution-100ml.png`,<br>`arogga_medicine_screenshots/general_anesthesia/flurane-inhalation-solution-100ml.png` | Safe quarantine of redundant copy |
| `8b805a60b1c0...` | 1136.4 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/forane-solution-100ml.png`,<br>`arogga_medicine_screenshots/general_anesthesia/forane-solution-100ml.png` | Safe quarantine of redundant copy |
| `eecde525cb75...` | 1209.2 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/fresofol-1-injection-10mg-ml-26548.png`,<br>`arogga_medicine_screenshots/general_anesthesia/fresofol-1-injection-10mg-ml-26548.png` | Safe quarantine of redundant copy |
| `d0e933d8201e...` | 1209.1 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/fresofol-1-injection-10mg-ml.png`,<br>`arogga_medicine_screenshots/general_anesthesia/fresofol-1-injection-10mg-ml.png` | Safe quarantine of redundant copy |
| `f73664c2f861...` | 1184.0 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/g-thiopentone-iv-injection-1gm.png`,<br>`arogga_medicine_screenshots/general_anesthesia/g-thiopentone-iv-injection-1gm.png` | Safe quarantine of redundant copy |
| `7d65faae3866...` | 1186.2 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/g-thiopentone-iv-injection-500mg.png`,<br>`arogga_medicine_screenshots/general_anesthesia/g-thiopentone-iv-injection-500mg.png` | Safe quarantine of redundant copy |
| `2ec98f077e6e...` | 1205.1 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/halosin-solution-1-87g-ml-25592.png`,<br>`arogga_medicine_screenshots/general_anesthesia/halosin-solution-1-87g-ml-25592.png` | Safe quarantine of redundant copy |
| `77326080aba7...` | 1200.7 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/halosin-solution-1-87g-ml.png`,<br>`arogga_medicine_screenshots/general_anesthesia/halosin-solution-1-87g-ml.png` | Safe quarantine of redundant copy |
| `df1dcfacf75f...` | 5.4 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/index.csv`,<br>`arogga_medicine_screenshots/general_anesthesia/index.csv` | Safe quarantine of redundant copy |
| `5e8bc11a692b...` | 1260.6 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/isoflow-100ml-solution-100.png`,<br>`arogga_medicine_screenshots/general_anesthesia/isoflow-100ml-solution-100.png` | Safe quarantine of redundant copy |
| `c957bd841f07...` | 1529.3 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/kain-injection-50mg-ml.png`,<br>`arogga_medicine_screenshots/general_anesthesia/kain-injection-50mg-ml.png` | Safe quarantine of redundant copy |
| `f5dcd7f12cc4...` | 1432.1 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/ketalar-injection-50mg-ml.png`,<br>`arogga_medicine_screenshots/general_anesthesia/ketalar-injection-50mg-ml.png` | Safe quarantine of redundant copy |
| `fc07ebaa5907...` | 1551.7 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/ketaride-injection-500mg-ml.png`,<br>`arogga_medicine_screenshots/general_anesthesia/ketaride-injection-500mg-ml.png` | Safe quarantine of redundant copy |
| `1c0aa11e82ee...` | 1184.7 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/ketmine-injection-50mg-ml.png`,<br>`arogga_medicine_screenshots/general_anesthesia/ketmine-injection-50mg-ml.png` | Safe quarantine of redundant copy |
| `48bc1d5f05bd...` | 1383.6 KB | 2 | `arogga_medicine_categories/17_general_anesthesia/pentothal-sodium-injection.png`,<br>`arogga_medicine_screenshots/general_anesthesia/pentothal-sodium-injection.png` | Safe quarantine of redundant copy |
| *...and 31 more sets* | - | - | - | See full audit-inventory.json |

## 4. Files Classified as SAFE TO REMOVE

The following **38 files** have been proven to have zero active runtime references and can be safely moved to quarantine:

| Relative Path | Size | Reason / Proof |
| :--- | :--- | :--- |
| `arogga_medicine_screenshots/general_anesthesia/anestho-iv-0-5gm-injection-500mg.png` | 1419.35 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/anestho-iv-1gm-injection-1gm.png` | 1406.56 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/calypsol-injection-500mg.png` | 1187.23 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/diprivan-1-injection-10mg-ml.png` | 1211.67 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/fluothane-solution.png` | 1052.63 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/flurane-inhalation-solution-100ml.png` | 1192.06 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/forane-solution-100ml.png` | 1136.36 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/fresofol-1-injection-10mg-ml-26548.png` | 1209.25 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/fresofol-1-injection-10mg-ml.png` | 1209.07 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/g-thiopentone-iv-injection-1gm.png` | 1184.04 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/g-thiopentone-iv-injection-500mg.png` | 1186.19 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/halosin-solution-1-87g-ml-25592.png` | 1205.15 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/halosin-solution-1-87g-ml.png` | 1200.68 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/index.csv` | 5.41 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/isoflow-100ml-solution-100.png` | 1260.64 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/kain-injection-50mg-ml.png` | 1529.30 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/ketalar-injection-50mg-ml.png` | 1432.08 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/ketaride-injection-500mg-ml.png` | 1551.71 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/ketmine-injection-50mg-ml.png` | 1184.73 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/pentothal-sodium-injection.png` | 1383.57 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/pofol-iv-injection-10mg-ml.png` | 1485.38 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/propofol-lipuro-injection-10mg-ml.png` | 1344.82 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/README.md` | 4.70 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/sevorane-inhaler.png` | 1142.51 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/terrell-solution-100ml.png` | 1193.70 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/thiopen-1g-injection-1gm.png` | 1500.60 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/thiopen-500-injection-500mg.png` | 1399.59 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/thioton-injection-500mg.png` | 1466.40 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/thioton-iv-injection-1gm.png` | 1160.01 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/thioton-iv-injection-500gm.png` | 1163.69 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/tps-iv-injection-1gm.png` | 1601.70 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/tps-iv-injection-500mg.png` | 1502.68 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/ufol-injection-10mg-ml.png` | 1381.60 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/uforane-100ml-solution-100.png` | 1274.36 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `arogga_medicine_screenshots/general_anesthesia/uforane-250ml-solution-100.png` | 1276.79 KB | Exact binary duplicate of source image preserved in arogga_medicine_categories/ |
| `eng.traineddata` | 5077.24 KB | Redundant duplicate of backend/eng.traineddata (5.2 MB) left in root after earlier CLI runs |
| `frontend/public/doctor-images/test_hamid.jpg` | 16.84 KB | Exact duplicate of abm-golam-robbani.jpg; unreferenced test fixture not in DB |
| `refactor-app.js` | 1.22 KB | Obsolete one-off developer scratch script; not imported or referenced anywhere |

## 5. Files Marked as REVIEW

| Relative Path | Size | Context / Recommendation |
| :--- | :--- | :--- |
| `arogga_medicine_categories/01_cerebrovascular_system/abetis-10-tablet-10mg.png` | 1814.44 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/abetis-20-tablet-20mg.png` | 1920.69 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/abetis-40-tablet-40mg.png` | 1801.50 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/anclog-75-tablet-75mg.png` | 1958.39 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/angilock-25-tablet-25mg.png` | 1870.33 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/angilock-50-tablet-50mg.png` | 1986.89 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/anin-50-tablet-50mg.png` | 1904.75 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/arnis-50-tablet-24mg-26mg.png` | 1714.89 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/carva-75-tablet-75mg.png` | 1695.92 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/clas-75-tablet-75mg.png` | 1760.11 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/clocard-75-tablet-75mg.png` | 1842.47 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/clopid-75-tablet-75mg.png` | 2034.29 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/clopid-as-tablet-75mg.png` | 1816.29 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/ecosprin-75-tablet-75mg.png` | 1762.78 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/ecosprin-81-tablet-81mg.png` | 1615.47 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/ecosprin-plus-tablet-75mg.png` | 1798.46 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/entresto-50-tablet-24mg-26mg.png` | 1809.03 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/index.csv` | 6.84 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/lopirel-75-tablet-75mg.png` | 1916.23 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/lopirel-plus-tablet-75mg.png` | 1860.08 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/losardil-50-tablet-50mg.png` | 1858.63 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/noclog-75-tablet-75mg.png` | 1975.12 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/odrel-75-tablet-75mg.png` | 1988.42 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/odrel-plus-tablet-75mg.png` | 1917.78 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| `arogga_medicine_categories/01_cerebrovascular_system/olmecar-20-tablet-20mg.png` | 1866.72 KB | User-uploaded raw full-size screenshot catalog (1,150 MB). Production catalog runs independently on GridFS webp images, but retained as source archive per prompt. |
| *...plus 947 more items (e.g. raw user-uploaded archives)* | - | See detailed report sections below |

## 6. Safe Quarantine & Verification Procedure

1. **Quarantine Creation:** Move candidate files to `_quarantine_medi_cleanup/` preserving directory structure.
2. **Frontend Build Verification:** Execute `npm run build --prefix frontend` to confirm no broken asset imports.
3. **Backend Test Suite:** Run `npm test --prefix backend` to verify all 84 test suites pass.
4. **API Endpoint Verification:** Confirm `/api/medicines` and `/api/medicines/storage/*` deliver genuine images.
5. **Security Scan:** Run backend security scan.

