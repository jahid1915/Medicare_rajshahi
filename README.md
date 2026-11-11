# Niramoy (নিরাময়) — Smart Healthcare Platform & Clinical AI Ecosystem

[![Node.js](https://img.shields.io/badge/Node.js-v22-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18.3-blue.svg)](https://reactjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.128-teal.svg)](https://fastapi.tiangolo.com/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.8-red.svg)](https://pytorch.org/)
[![MongoDB Atlas](https://img.shields.io/badge/MongoDB_Atlas-medicare__rajshahi-brightgreen.svg)](https://www.mongodb.com/atlas)
[![License](https://img.shields.io/badge/License-Proprietary-yellow.svg)]()

> **Bangladesh's Unified Digital Healthcare Platform** — Connecting patients, specialist physicians, diagnostic complexes, hospitals, pharmacies, emergency ambulance operators, and biomedical researchers through a secure, AI-powered ecosystem.

---

## 1. ECOSYSTEM PILLARS

1. **Patient-Centered Longitudinal Care:** Unified Personal Health Record (PHR), interactive specialist appointments, digital prescription history, and tamper-resistant Health QR.
2. **Clinical Decision Support System (CDSS):** Multilingual symptom analysis (Bangla/Banglish/English), ICD-11 differential diagnosis stratification, DGHS Bangladesh clinical protocols, and real-time medication safety checks.
3. **Hospital Operations & Digital Twin:** Real-time bed and ICU triage, admission surge forecasting, and specialist scheduling optimization.
4. **Verified Pharmacy & Medicine Intelligence:** Live catalog of 737+ Bangladeshi medicines across top manufacturers, generic-to-brand explorer, prescription order fulfillment, and stock-out prediction.
5. **Emergency Healthcare & Fleet Navigation:** 24/7 one-touch emergency ambulance dispatch, verified hospital emergency capabilities, and live blood bank inventory.
6. **Biomedical AI/ML Research Lab:** Python research platform for ambulatory ECG arrhythmia detection, sensor fusion with accelerometers, and minimal-feature early CKD risk screening.

---

## 2. REPOSITORY & RUNTIME ARCHITECTURE

The repository is structured as a decoupled monorepo pairing high-concurrency transactional workflows with dedicated scientific computing:

```
d:\Medi\
├── frontend/               # React 18 SPA (Vite 6, React Router 7, Lucide Icons)
│   ├── src/                # Modular feature components, portals & contexts
│   └── dist/               # Production build output
├── backend/                # Node.js 22 + Express 4.21 REST API Gateway (Port 5000)
│   ├── config/             # MongoDB connection, security & CORS
│   ├── models/             # 57 Mongoose BSON Schemas (MongoDB Atlas)
│   ├── routes/             # Scoped REST API endpoint controllers
│   ├── services/           # Business logic, CDSS engine, PDF generation
│   └── test/               # Node test runner integration suites
├── python-ai/              # Python 3.9+ FastAPI Microservice Layer (Port 8000)
│   ├── api/                # FastAPI REST endpoints & Pydantic schemas
│   ├── models/             # Clinical risk (CKD), ECG DSP / 1D-CNN, forecasting
│   ├── configs/            # YAML training & hyperparameter definitions
│   └── artifacts/          # Serialized model weights & scalers
├── data/                   # Structured regional directories & catalogs
├── docs/                   # Authoritative technical documentation
│   ├── architecture/       # System architecture, audit & status reports
│   ├── database/           # Schema specifications & collection inventories
│   ├── api/                # REST API & microservice endpoint reference
│   ├── security/           # Threat models, RBAC & governance policies
│   ├── deployment/         # DevOps, hosting & environment setup
│   └── ai/                 # AI/ML documentation, model cards & datasets
└── n8n-workflows/          # Declarative n8n workflow definitions
```

---

## 3. QUICK START & LOCAL DEVELOPMENT

### Prerequisites
- **Node.js** v20+ or v22+
- **Python** 3.9+ (with `pip`)
- **MongoDB Atlas** access (or local MongoDB 7.0+)

### 1. Install Dependencies
```bash
# Install root, backend, and frontend packages
npm run install:all

# Install Python AI dependencies
cd python-ai
pip install -r requirements.txt
cd ..
```

### 2. Environment Setup
Configure your environment variables in `backend/.env`:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<USER>:<PASS>@cluster0.xs7h8ld.mongodb.net/medicare_rajshahi?retryWrites=true&w=majority&appName=Cluster0&authSource=admin
JWT_SECRET=your_jwt_secret_key
PYTHON_AI_SERVICE_URL=http://127.0.0.1:8000
```

### 3. Launch Services

```bash
# Terminal 1: Start Backend API (Port 5000)
npm run dev:backend

# Terminal 2: Start Python AI Microservice (Port 8000)
cd python-ai
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 3: Start Frontend SPA (Port 3000)
npm run dev:frontend
```

---

## 4. SYSTEM DOCUMENTATION DIRECTORY

| Document | Location | Purpose |
| :--- | :--- | :--- |
| **System Architecture** | [`docs/architecture/SYSTEM_ARCHITECTURE.md`](docs/architecture/SYSTEM_ARCHITECTURE.md) | Enterprise design, data flows & subsystem integration |
| **Repository Audit** | [`docs/architecture/REPOSITORY_AUDIT.md`](docs/architecture/REPOSITORY_AUDIT.md) | Code quality, debt analysis & cleanup inventory |
| **Implementation Status** | [`docs/architecture/IMPLEMENTATION_STATUS.md`](docs/architecture/IMPLEMENTATION_STATUS.md) | Detailed feature matrix across Modules A–K |
| **Database Architecture** | [`docs/database/DATABASE_ARCHITECTURE.md`](docs/database/DATABASE_ARCHITECTURE.md) | Schema specifications for all 57 MongoDB collections |
| **API Documentation** | [`docs/api/API_DOCUMENTATION.md`](docs/api/API_DOCUMENTATION.md) | Node.js gateway and Python AI microservice endpoint reference |
| **Security Guidelines** | [`docs/security/SECURITY_GUIDELINES.md`](docs/security/SECURITY_GUIDELINES.md) | Threat modeling, RBAC, encryption & clinical governance |
| **Deployment Guide** | [`docs/deployment/DEPLOYMENT_GUIDE.md`](docs/deployment/DEPLOYMENT_GUIDE.md) | Multi-tier deployment instructions & health monitoring |
| **AI/ML Documentation** | [`docs/ai/AI_ML_DOCUMENTATION.md`](docs/ai/AI_ML_DOCUMENTATION.md) | Model architectures, pipelines & training methodology |
| **Model Cards** | [`docs/ai/MODEL_CARDS.md`](docs/ai/MODEL_CARDS.md) | Transparency cards for CKD, ECG, and Capacity models |
| **Dataset Register** | [`docs/ai/DATASET_REGISTER.md`](docs/ai/DATASET_REGISTER.md) | Benchmark dataset provenance & patient-level split manifests |
| **Research Roadmap** | [`docs/ai/RESEARCH_ROADMAP.md`](docs/ai/RESEARCH_ROADMAP.md) | Active research tracks, hypotheses & publication targets |
| **Database Audit Report** | [`docs/database_audit/DATABASE_AUDIT_REPORT.md`](docs/database_audit/DATABASE_AUDIT_REPORT.md) | Executive summary of 57 Atlas collections & 9,700 live documents |
| **Complete Data Source Matrix** | [`docs/database_audit/COMPLETE_DATA_SOURCE_MATRIX.md`](docs/database_audit/COMPLETE_DATA_SOURCE_MATRIX.md) | Component-to-collection trace for every visible screen |
| **Frontend-to-Database Trace** | [`docs/database_audit/FRONTEND_TO_DATABASE_TRACE.md`](docs/database_audit/FRONTEND_TO_DATABASE_TRACE.md) | End-to-end full stack execution traces per module |
| **Collection Catalog** | [`docs/database_audit/MONGODB_COLLECTION_CATALOG.md`](docs/database_audit/MONGODB_COLLECTION_CATALOG.md) | In-depth field and index schema inventory |
| **Entity Relationship Diagrams**| [`docs/database_audit/DATABASE_RELATIONSHIP_DIAGRAM.md`](docs/database_audit/DATABASE_RELATIONSHIP_DIAGRAM.md) | Visual Mermaid domain diagrams & foreign reference audit |
| **API-to-Database Mapping** | [`docs/database_audit/API_DATABASE_MAPPING.md`](docs/database_audit/API_DATABASE_MAPPING.md) | Complete mapping of 243 routes to controllers & collections |
| **External API Inventory** | [`docs/database_audit/EXTERNAL_API_INVENTORY.md`](docs/database_audit/EXTERNAL_API_INVENTORY.md) | Audit of SSLCOMMERZ, Google Maps, SMTP, and optional LLMs |
| **Static & JSON Inventory** | [`docs/database_audit/STATIC_AND_JSON_DATA_INVENTORY.md`](docs/database_audit/STATIC_AND_JSON_DATA_INVENTORY.md) | Proof of 0 runtime JSON DBs + analysis of static files |
| **Data Duplication Report** | [`docs/database_audit/DATA_DUPLICATION_REPORT.md`](docs/database_audit/DATA_DUPLICATION_REPORT.md) | Duplication analysis across doctors, medicines, and hospitals |
| **Performance & Query Audit** | [`docs/database_audit/DATABASE_PERFORMANCE_AUDIT.md`](docs/database_audit/DATABASE_PERFORMANCE_AUDIT.md) | Index coverage, query latency & aggregation evaluation |
| **Data Freshness Report** | [`docs/database_audit/DATA_FRESHNESS_REPORT.md`](docs/database_audit/DATA_FRESHNESS_REPORT.md) | Timestamps, cache policies, and data freshness metrics |
| **Completeness Matrix** | [`docs/database_audit/DATABASE_COMPLETENESS_MATRIX.md`](docs/database_audit/DATABASE_COMPLETENESS_MATRIX.md) | Completeness assessment of every platform feature |
| **Target Architecture** | [`docs/database_audit/TARGET_DATABASE_ARCHITECTURE.md`](docs/database_audit/TARGET_DATABASE_ARCHITECTURE.md) | Blueprint for authoritative MongoDB persistent architecture |
| **Data Migration Plan** | [`docs/database_audit/DATA_MIGRATION_PLAN.md`](docs/database_audit/DATA_MIGRATION_PLAN.md) | Non-destructive reconciliation proposal |
| **Audit Limitations** | [`docs/database_audit/AUDIT_LIMITATIONS.md`](docs/database_audit/AUDIT_LIMITATIONS.md) | Audit methodology, privacy protections, and guarantees |

---

## 5. VERIFIED VERIFICATION SUITES

```bash
# Run Python AI service unit tests
python python-ai/tests/test_services.py

# Run Node.js to Python AI gateway integration test
node backend/scripts/testPythonAiService.js

# Run End-to-End Clinical E-Prescription & CDSS workflow test
node backend/scripts/testE2EPrescriptionFlow.js

# Build production frontend bundle
npm run build:frontend
```

---

## 6. CLINICAL SAFETY & GOVERNANCE DISCLAIMER

> ⚠️ **IMPORTANT CLINICAL NOTICE:** Niramoy's AI Clinical Decision Support System (CDSS) and pre-diagnostic risk screening models are designed strictly to assist licensed medical practitioners and facilitate patient care navigation. AI tools **never** autonomously diagnose medical conditions, replace clinician oversight, modify treatments, or auto-sign prescriptions. All diagnostic evaluations, prescriptions, and emergency decisions remain under the sole clinical authority of authenticated, authorized healthcare professionals.

