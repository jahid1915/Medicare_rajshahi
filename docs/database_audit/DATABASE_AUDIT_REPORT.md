# NIRAMOY HEALTHCARE PLATFORM — DATABASE & DATA SOURCE FORENSIC AUDIT REPORT

**Audit Date:** November 2026  
**Auditor:** Principal Database Architect & Full-Stack Forensic Lead  
**Audit Mode:** STRICT READ-ONLY AUDIT (Zero modifications, zero deletions, zero test mutations)  
**Database Connection:** MongoDB Atlas Production Cluster (`medicare_rajshahi`)  
**Authorization:** Authorized via application configuration environment  

---

## 1. Executive Summary

This forensic data-flow audit was conducted to uncover the exact provenance and lifecycle of every piece of data displayed across the Niramoy digital healthcare ecosystem.

### Core Audit Findings at a Glance

| Forensic Metric | Value | Verification Status |
| :--- | :--- | :--- |
| **Connected Database** | `medicare_rajshahi` (MongoDB Atlas) | Verified Live Connection |
| **Total Collections in Atlas** | **57 collections** | 100% Inspected via MongoDB Driver |
| **Total Documents in Database** | **9,700 documents** | Verified Document Count |
| **Collections with Active Data** | **41 collections** | Contains 1 to 2,136 documents |
| **Collections with 0 Documents** | **16 collections** | Future modules (Refunds, Blood Donors, etc.) |
| **Registered Mongoose Models** | **57 models** | 100% 1-to-1 Schema-to-Collection Binding |
| **Runtime JSON Databases** | **0 (Zero)** | Confirmed 0 `require('*.json')` in runtime paths |
| **Client-Side In-Memory Cache** | **180 seconds TTL** | Verified in `frontend/src/services/api.js` |
| **Live Verified Specialists** | **371 Doctors** | Verified in `doctors` collection |
| **Active Clinical Schedules** | **2,136 Slots** | 0 Orphaned Schedules |
| **Registered Hospitals & Clinics** | **378 Facilities** | Verified in `hospitals` collection |
| **Verified Pharmaceutical Products** | **737 Medicines** | 0 Duplicates on Brand + Strength |

---

## 2. Definitive Answers to the 12 Database Architecture Questions

### Question 1: How many databases are accessible through the current application configuration?
- **Answer:** Exactly **1 authoritative database** is configured and accessed: `medicare_rajshahi` hosted on a MongoDB Atlas multi-tenant replica set cluster (`cluster0.xs7h8ld.mongodb.net`).
- **Evidence:** `backend/lib/mongodb.js`, `backend/.env`, and live connection verification in `forensicDatabaseAudit.js`.

### Question 2: Which database is used by the production backend?
- **Answer:** `medicare_rajshahi` on MongoDB Atlas.
- **Evidence:** Production configuration in Render and Vercel serverless gateway (`api/index.js`) references `process.env.MONGO_URI` pointing to `medicare_rajshahi`.

### Question 3: Which database is used by local development?
- **Answer:** The local development server also connects directly to `medicare_rajshahi` on MongoDB Atlas via `backend/.env`. There is no separate local Docker or local MongoDB instance configured.

### Question 4: Are multiple MongoDB clusters or databases being used?
- **Answer:** **No.** All application components, controllers, scripts, and microservices share the single cluster `cluster0.xs7h8ld.mongodb.net` and single database `medicare_rajshahi`.

### Question 5: Are different services connecting to different databases?
- **Answer:** **No.** The Node.js Express backend, Python AI microservice (via backend API gateway), and n8n workflows all operate against the single authoritative MongoDB Atlas store.

### Question 6: Are any collections duplicated across databases?
- **Answer:** **No.** There is only one database. However, within `medicare_rajshahi`, there is dual-collection storage for diagnostic facilities (`diagnostics` with 171 directory listings vs `hospitals` with 191 `facility_type: 'diagnostic_center'` records).

### Question 7: Are any Mongoose models pointing to unexpected collection names?
- **Answer:** **No.** All 57 Mongoose models in `backend/models/` follow standard Mongoose pluralization (`Doctor` ➔ `doctors`, `DoctorSchedule` ➔ `doctorschedules`, `Hospital` ➔ `hospitals`, `Pharmacy` ➔ `pharmacies`, `BloodInventory` ➔ `bloodinventories`). Every single collection in Atlas has an exact matching model.

### Question 8: Are collection names generated automatically?
- **Answer:** Yes, via Mongoose's default pluralization rules, except where explicitly specified (e.g. `rag_knowledge_base` has an explicit collection string option).

### Question 9: Are there unused collections?
- **Answer:** Yes. Exactly **16 collections** have 0 documents:
  `feepolicies`, `inventoryimports`, `donationappointments`, `refunds`, `invoices`, `ledgerentries`, `homecollectionrequests`, `bloodvolunteers`, `medicinereminders`, `adminloginattempts`, `medicineimages`, `ambulancetrackings`, `orders`, `pharmacyreviews`, `blooddonors`, `healthaccesses`.

### Question 10: Are there collections with records that are never displayed?
- **Answer:**
  1. `catalogimportrows` (650 documents): Used internally for bulk CSV/Excel ingestion logs; only visible in the Admin Catalog import viewer (`/admin/catalog`).
  2. `ragknowledgechunks` (1,720 documents): Internal vector/keyword chunks queried by the RAG search pipeline; never rendered directly as raw cards.
  3. `pharmacyinventories` (139 documents): Contains legacy inventory records from September 2026 referencing old medicine ObjectIds; currently suppressed from the public pharmacy store until re-indexed.

### Question 11: Are there frontend features whose information is missing from MongoDB?
- **Answer:**
  1. **Diagnostic Test Package Definitions:** `DiagnosticCenterView.jsx` maintains an internal catalog of 21 standard medical test definitions (`DEFAULT_TESTS` like CBC, Lipid Profile, etc.) with standard market prices, while center-specific pricing is dynamically overlaid from `Hospital.diagnostic_tests`.
  2. **Sample Clinical OCR Reports:** `hospitalStore.js` exports 4 synthetic OCR documents (`MOCK_OCR_DOCUMENTS`) used for the Document AI conflict detection demo.

### Question 12: Are there records that exist in MongoDB but are not visible on the website?
- **Answer:** Yes.
  - Doctors with `verified: false` or `is_active: false` (hidden from public discovery).
  - Draft prescriptions (`prescriptiondrafts`, 1 doc) not yet finalized by attending clinicians.
  - Internal audit logs (`auditlogs`, 134 docs) and user OTP tokens (`otpverifications`, 85 docs).

---

## 3. High-Level Data Architecture Diagram

```mermaid
flowchart TD
    subgraph Client ["Frontend Client (React + Vite)"]
        UI_Public["Public Portal (Doctors, Hospitals, Diagnostics, Medicines)"]
        UI_Doctor["Doctor Portal & CDSS Assistant"]
        UI_Patient["Patient Workspace & Health Pass"]
        UI_Admin["Super Admin Console & Operations"]
        MemCache["In-Memory Client Cache (180s TTL)"]
        LocStorage["localStorage (Tokens, Themes, Cart)"]
        SessStorage["sessionStorage (AI Session, Geolocation)"]
    end

    subgraph Gateway ["API Gateway (Express.js :5000)"]
        AuthMW["JWT Auth & RBAC Middleware"]
        RateLimiter["Rate Limiting & DDOS Guard"]
        Router["243 Express REST Endpoints"]
    end

    subgraph Microservices ["Microservices & Orchestration"]
        PyAI["Python AI Microservice (:8000)<br/>FastAPI + PyTorch + Scikit-Learn"]
        N8N["n8n Workflow Engine (:5678)<br/>Multi-Agent RAG Orchestrator"]
    end

    subgraph Database ["Authoritative Persistent Store"]
        Atlas[("MongoDB Atlas<br/>medicare_rajshahi<br/>57 Collections | 9,700 Documents")]
    end

    subgraph External ["External Third-Party APIs"]
        SSL["SSLCOMMERZ Gateway (Payments)"]
        GMaps["Google Maps API (Navigation)"]
        SMTP["Gmail SMTP (Email OTP)"]
        LLMs["Gemini / Grok LLMs (Optional)"]
    end

    UI_Public --> MemCache
    UI_Public --> Router
    UI_Doctor --> Router
    UI_Patient --> Router
    UI_Admin --> Router

    Router --> AuthMW --> RateLimiter
    Router --> Atlas
    Router --> PyAI
    Router --> N8N
    Router --> SSL
    Router --> SMTP
    UI_Public -.-> GMaps
    N8N --> LLMs
```

