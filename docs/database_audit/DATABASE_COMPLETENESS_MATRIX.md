# NIRAMOY HEALTHCARE PLATFORM — DATABASE COMPLETENESS MATRIX

**Status:** Complete Forensic Audit  

---

## 1. Feature-by-Feature Database Completeness Matrix

| Feature Module | Dynamic Data Required | MongoDB Collection Exists | Collection Populated | API Connected | Frontend Connected | External Source Needed | Migration Needed | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Doctor Listing** | Yes | Yes (`doctors`) | Yes (371 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Doctor Schedules** | Yes | Yes (`doctorschedules`)| Yes (2,136 docs)| Yes | Yes | None | No | **Verified Complete** |
| **Doctor Chambers** | Yes | Yes (`doctorbranches`) | Yes (428 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Hospital Directory**| Yes | Yes (`hospitals`) | Yes (378 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Bed Telemetry** | Yes | Yes (`hospitalresources`)| Yes (21 docs)| Yes | Yes | None | No | **Verified Complete** |
| **Diagnostic Centers**| Yes | Yes (`diagnostics`/`hospitals`)| Yes (171/191)| Yes | Yes | Google Maps | Yes (Unify collections)| **Partially Unified** |
| **Diagnostic Tests** | Yes | Yes (`tests`) | Yes (98 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Medicine Catalog** | Yes | Yes (`medicines`) | Yes (737 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Medicine Categories**| Yes | Yes (`medicinecategories`)| Yes (17 docs)| Yes | Yes | None | No | **Verified Complete** |
| **Pharmacy Directory**| Yes | Yes (`pharmacies`) | Yes (122 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Pharmacy Inventory**| Yes | Yes (`pharmacyinventories`)| Yes (139 docs)| Yes | Yes | None | Yes (Re-link IDs) | **Requires Re-link** |
| **Ambulance Service** | Yes | Yes (`ambulances`) | Yes (6 docs) | Yes | Yes | None | No | **Verified Complete** |
| **User Accounts** | Yes | Yes (`users`) | Yes (141 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Appointments** | Yes | Yes (`appointments`) | Yes (36 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Prescriptions** | Yes | Yes (`prescriptions`) | Yes (28 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Blood Bank Inventory**| Yes| Yes (`bloodinventories`)| Yes (155 docs)| Yes | Yes | None | No | **Verified Complete** |
| **Blood Transactions**| Yes | Yes (`bloodinventorytransactions`)| Yes (150 docs)| Yes | Yes | None | No | **Verified Complete** |
| **Clinical Guidelines**| Yes | Yes (`clinicalguidelines`)| Yes (7 docs) | Yes | Yes | None | No | **Verified Complete** |
| **Drug Interactions** | Yes | Yes (`druginteractions`)| Yes (8 docs) | Yes | Yes | None | No | **Verified Complete** |
| **RAG Knowledge Base** | Yes | Yes (`rag_knowledge_base`)| Yes (1,728 docs)| Yes | Yes | None | No | **Verified Complete** |
| **Payment Transactions**| Yes| Yes (`payments`) | Yes (39 docs) | Yes | Yes | SSLCOMMERZ | No | **Verified Complete** |
| **Refunds** | Yes | Yes (`refunds`) | No (0 docs) | Yes | Yes | SSLCOMMERZ | No | **Ready for Transactions** |
| **Audit Logs** | Yes | Yes (`auditlogs`) | Yes (134 docs) | Yes | Yes | None | No | **Verified Complete** |

---

## 2. Platform Forensic Totals Summary

| Architectural Entity | Verified Count | Notes |
| :--- | :--- | :--- |
| **Total Databases** | **1** | Authoritative MongoDB Atlas database `medicare_rajshahi` |
| **Total Collections** | **57** | All collections physically inspected in MongoDB Atlas |
| **Total Documents** | **9,700** | Count across all 57 collections |
| **Total Mongoose Models** | **57** | 100% 1-to-1 schema binding in `backend/models/` |
| **Total API Endpoints** | **243** | Registered across Express route controllers |
| **Total Runtime JSON Data Sources** | **0** | Zero application runtime dependencies on `.json` files |
| **Total Static Utility Data Files** | **3** | `specialties.js`, `legalContent.js`, `hospitalStore.js` |
| **Total External API Providers** | **3** | SSLCOMMERZ (Payments), Google Maps (Navigation), Gmail SMTP (OTP) |
| **Confirmed MongoDB-Backed Features** | **21** | Backed by live persistent Atlas documents |
| **Partially MongoDB-Backed Features** | **2** | Diagnostic Test Package Overlay, Document AI Mock Fixtures |
| **Features Needing Re-linking / Migration** | **2** | Pharmacy Inventory ObjectIds, Diagnostics Collection Unification |

