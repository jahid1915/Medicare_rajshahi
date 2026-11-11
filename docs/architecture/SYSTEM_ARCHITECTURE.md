# NIRAMOY HEALTHCARE PLATFORM — ENTERPRISE SYSTEM ARCHITECTURE
## Unified AI-Powered Healthcare Ecosystem for Bangladesh

**Document Version:** 2.0.0  
**Effective Date:** November 12, 2026  
**Status:** Living Architectural Specification  
**Authority:** Principal Healthcare Software Architect, AI/ML Research Engineer, Application Security Specialist  

---

## 1. EXECUTIVE VISION & PILLARS

**Niramoy (নিরাময়)** is an enterprise, multi-tenant, AI-powered healthcare ecosystem architected specifically for Bangladesh, centered initially in the Rajshahi division with an extensible foundation for national multi-hospital scale.

The platform unifies six interconnected operational and research pillars:

```
                            ┌────────────────────────────────────────┐
                            │          NIRAMOY ECOSYSTEM             │
                            └───────────────────┬────────────────────┘
                                                │
         ┌───────────────────┬──────────────────┼───────────────────┬───────────────────┐
         │                   │                  │                   │                   │
         ▼                   ▼                  ▼                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌───────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ 1. Patient-     │ │ 2. Clinical     │ │ 3. Hospital   │ │ 4. Pharmacy &   │ │ 5. Emergency &  │
│ Centered Care   │ │ Intelligence    │ │ Operations    │ │ Medication      │ │ Preventive Care │
│ - Unified PHR   │ │ - Prescription  │ │ - Bed Demand  │ │ - 737+ Verified │ │ - 24/7 Fleet    │
│ - Secure QR     │ │   Co-Pilot      │ │ - ICU Triage  │ │   BD Brands     │ │   Dispatch      │
│ - Report OCR    │ │ - Safety Engine │ │ - Queue Pred. │ │ - Interaction   │ │ - Red-Flag Triage│
│ - Appointments  │ │ - DGHS / WHO    │ │ - Digital     │ │   Checks        │ │ - Public Health │
│ - Telemedicine  │ │   Guidelines    │ │   Twin        │ │ - Stock Demand  │ │   Screening     │
└─────────────────┘ └─────────────────┘ └───────────────┘ └─────────────────┘ └─────────────────┘
                                                │
                                                ▼
                                    ┌───────────────────────┐
                                    │ 6. Biomedical AI/ML   │
                                    │    Research Lab       │
                                    │ - ECG / Sensor Fusion │
                                    │ - Early CKD Screening │
                                    │ - Deterioration Models│
                                    │ - Federated Learning  │
                                    └───────────────────────┘
```

---

## 2. HIGH-LEVEL DUAL-TIER TECHNICAL ARCHITECTURE

The platform implements a decoupled, polyglot architecture separating high-concurrency transactional workflows from CPU/GPU-intensive AI/ML training and inference:

```
+----------------------------------------------------------------------------------------------------+
|                                         CLIENT LAYER                                               |
|  +----------------------------------------------------------------------------------------------+  |
|  | Modern Responsive React 18.3 SPA (Vite 6, React Router 7, Tailwind/CSS System, Lucide Icons) |  |
|  | - Patient Portal & Longitudinal Health Record (PHR)                                          |  |
|  | - Doctor Workspace & AI Clinical Decision Support System (CDSS)                             |  |
|  | - Hospital Resource & Operations Dashboard (Beds, ICU, Digital Twin)                        |  |
|  | - Pharmacy Storefront & Pharmacist Order Management                                         |  |
|  | - Emergency Fleet & Ambulance Dispatch Workspace                                            |  |
|  | - Biomedical AI Research Lab & Experiment Tracker                                            |  |
|  +----------------------------------------------------------------------------------------------+  |
+-------------------------------------------------+--------------------------------------------------+
                                                  │ HTTPS / WSS / JWT
                                                  ▼
+----------------------------------------------------------------------------------------------------+
|                         TRANSACTIONAL GATEWAY & BACKEND (Node.js + Express)                        |
|  +----------------------------------------------------------------------------------------------+  |
|  | Port 5000 | Middleware: Helmet, CORS, RateLimiter, AuditLog, AuthCheck, ScopedRoleGuard      |  |
|  | Core Controllers & REST Handlers:                                                            |  |
|  | - /api/auth             (JWT, Bcrypt, Session State, Role Validation)                         |  |
|  | - /api/patients         (PHR, Profile, Family Consents, Longitudinal Timeline)                |  |
|  | - /api/doctors          (Directory, Chambers, Schedules, BMDC Verification)                   |  |
|  | - /api/appointments     (Booking Engine, Serials, Status Lifecycle)                           |  |
|  | - /api/clinical         (CDSS, Differential Diagnosis, DGHS Protocols, Safety Checks)         |  |
|  | - /api/prescriptions    (Immutable Rx Store, Digital Signing, PDFKit Engine)                  |  |
|  | - /api/medicines        (737+ Verified BD Catalog, Generic-to-Brand Explorer)                 |  |
|  | - /api/pharmacies       (Inventory Management, Orders, Prescription Ingestion)               |  |
|  | - /api/hospitals        (Facilities, Bed Allocations, ICU Availability)                      |  |
|  | - /api/ambulance        (Hotlines, Fleet Coordinates, Dispatch Records)                      |  |
|  | - /api/health           (Secure QR Profile Access, Verification Tokens, Consent Audit)        |  |
|  | - /api/ai               (Trilingual Chat Orchestrator, Stream SSE, RAG Proxy)                 |  |
|  | - /api/research         (Authorized Research Datasets, Experiment Gateway)                    |  |
|  +----------------------------------------------------------------------------------------------+  |
+--------------------------+----------------------------------------------+--------------------------+
                           │ Internal Scoped API                          │ Mongoose ODM (BSON)
                           ▼                                              ▼
+----------------------------------------------------+  +--------------------------------------------+
|         PYTHON AI/ML SERVICE LAYER (FastAPI)       |  |      PRIMARY DATABASE (MongoDB Atlas)      |
|  +----------------------------------------------+  |  |  +--------------------------------------+  |
|  | Port 8000 | Python 3.9+ | Pydantic Schemas   |  |  |  | Cluster: cluster0.xs7h8ld.mongodb.net|  |
|  | Microservice Engine:                         |  |  |  | Database: medicare_rajshahi         |  |
|  | [1] Clinical Risk: Early CKD & Diabetes     |  |  |  | Collections: 57 Collections          |  |
|  | [2] Signal Lab: ECG Analysis & Sensor Fusion|  |  |  | Documents: 7,000+ Production Records|  |
|  | [3] Ops Forecast: Bed Occupancy & No-Shows   |  |  |  | Vector Store: rag_knowledge_base     |  |
|  | [4] Pharmacy: Drug Demand & Expiry Risk      |  |  |  | Indexes: 82 Compound & Unique Indexes|  |
|  | [5] Report OCR: Value & Range Extraction     |  |  |  +--------------------------------------+  |
|  | [6] Research: Model Registry, Evaluation     |  |  +--------------------------------------------+
|  +----------------------------------------------+  |
+----------------------------------------------------+
```

---

## 3. CORE SUBSYSTEMS & INTEGRATION WORKFLOWS

### 3.1 Patient Longitudinal Health Record & Secure QR Flow
1. Patient health records (prescriptions, lab tests, vitals, chronic conditions) are persisted exclusively in MongoDB Atlas.
2. The Patient Health QR never embeds cleartext PHI (Protected Health Information).
3. The QR encodes an ephemeral, non-guessable, cryptographically signed token (`/health/share/:token`).
4. Scanning triggers an authorization gate: only attending clinicians with active consultations or explicitly consented providers can decrypt and inspect historical records.
5. All access attempts are recorded in `auditlogs` with IP, timestamp, user agent, and clinician ID.

### 3.2 Clinical Decision Support System (CDSS) & E-Prescription
1. Attending physician opens a patient consultation in Doctor Workspace.
2. Clinical context (age, gender, allergies, active medications, vitals) is fetched from MongoDB Atlas.
3. Doctor inputs symptoms in Bangla, Banglish, or English.
4. Symptom Normalization Engine maps colloquial terms to canonical clinical concepts (`SymptomMapping`).
5. Differential Diagnosis Engine cross-references concordant and conflicting findings against ICD-11 conditions (`ClinicalCondition`).
6. Clinical Guidelines Engine retrieves national evidence-based protocols (DGHS Bangladesh, WHO).
7. Generic-to-Brand Engine queries the live 737+ pharmaceutical catalog in MongoDB Atlas (`Medicine`).
8. Medication Safety Engine evaluates pairwise drug-drug interactions, duplicate active ingredients (therapeutic duplication), and patient-documented allergy conflicts.
9. Clinician confirms the diagnosis, adjusts medication schedule/timing, acknowledges any safety warnings, and digitally signs the prescription.
10. Immutable signed document is created in `prescriptions`, generating an authoritative PDF.

### 3.3 Python AI/ML Research & Inference Architecture
1. **Isolated Service Boundary:** The Python service operates on dedicated port 8000 and communicates via scoped mTLS / HMAC-authenticated REST contracts with the Node.js API.
2. **Reproducible Pipelines:** Every model architecture maintains dedicated configuration files (`configs/*.yaml`), standardized preprocessing, train/validation/test splits with patient-level leakage prevention, and MLflow-compatible experiment tracking.
3. **Graceful Fallback:** If the Python AI service is undergoing maintenance or experiencing heavy compute load, the Node.js backend degrades gracefully to deterministic rule-based algorithms, ensuring zero clinical downtime for appointments, prescriptions, or emergency dispatch.

---

## 4. SECURITY & CLINICAL GOVERNANCE BOUNDARIES

1. **Non-Negotiable Guardrail:** AI never finalizes a diagnosis, never auto-signs prescriptions, and never executes unreviewed emergency decisions.
2. **Data Minimization:** No identifiable patient information is transmitted to third-party proprietary LLMs without patient consent and tokenization.
3. **Single Source of Truth:** All persistent state resides in MongoDB Atlas (`medicare_rajshahi`). Zero reliance on static JSON file databases.
4. **Audit Immutability:** Prescriptions and critical financial transactions are tamper-sealed with hash verification and cannot be overwritten.

