# NIRAMOY HEALTHCARE PLATFORM — SECURITY, PRIVACY & CLINICAL GOVERNANCE

**Document Version:** 2.0.0  
**Effective Date:** November 12, 2026  
**Compliance Standard:** Bangladesh Digital Security Act, BMDC Code of Ethics, ISO 27799 / HIPAA-aligned PHI Protection  
**Classification:** Confidential — System Security Specification  

---

## 1. THREAT MODEL & MITIGATION MATRIX

| Threat Vector | Severity | Vulnerability Description | Enforced Architectural Defense |
| :--- | :--- | :--- | :--- |
| **Unauthorized Patient Record Access** | `Critical` | Attacker attempts to query another user's prescriptions or lab reports via IDOR. | Enforce session-backed ownership verification in middleware: requests for patient records must match `req.user._id` or belong to an authorized doctor with an active consultation. |
| **Tampering with Medical Prescriptions** | `Critical` | Modifying prescribed dosages or medications post-issuance. | Once signed by a verified doctor, prescription records in `prescriptions` are cryptographically sealed and immutable. Updates are rejected at the database controller level. |
| **Cleartext PHI Exposure via Health QR** | `High` | Storing full medical history or sensitive IDs directly within the QR code. | Zero cleartext PHI in QR codes. The QR encodes an ephemeral, cryptographically random token (`crypto.randomBytes(32)`). Scanning triggers an authenticated consent verification workflow. |
| **Prompt Injection & LLM Jailbreaks** | `High` | Malicious user crafts inputs attempting to bypass clinical safety bounds or extract database secrets. | The AI Assistant uses strict tool-grounded execution. System prompts explicitly forbid ungrounded medical diagnoses, and database queries use sanitized, parameterized schemas. |
| **RAG Knowledge Base Poisoning** | `High` | Injecting unverified clinical treatments into the knowledge retrieval store. | Only authorized clinical reviewers can approve and ingest medical guidelines into `rag_knowledge_base`. Guidelines must cite DGHS, WHO, or peer-reviewed journals. |
| **Malicious Medical File Uploads** | `High` | Uploading executables or polyglot files disguised as laboratory reports or images. | File validation checks MIME types, magic bytes, and file size limits (max 10MB) via `multer`. Files are preprocessed with `sharp` or converted to standardized PDFs. |
| **AI Prescription Auto-Execution** | `Critical` | AI autonomously signing a prescription without human clinician review. | Strict architectural barrier: AI models only provide differential suggestions. Only an authenticated doctor with a valid BMDC registration can approve and digitally sign a prescription. |

---

## 2. ROLE-BASED ACCESS CONTROL (RBAC) SPECIFICATION

| Role Identifier | Permissions & Accessible Endpoints |
| :--- | :--- |
| **`patient`** | Manage personal profile, view own prescriptions, book appointments, order prescribed medicines, view personal lab reports, generate personal Health QR. |
| **`doctor`** / **`specialist_doctor`** | View assigned patient consultations, review patient health records via QR consent, use CDSS differential diagnosis assistant, issue & digitally sign prescriptions, set chamber schedules. |
| **`hospital_admin`** | Manage hospital department beds, update ICU/CCU availability, view facility appointment metrics. |
| **`pharmacy_owner`** / **`pharmacist`** | Fulfill incoming e-pharmacy orders, manage medicine stock levels, record batch expiries, process refills. |
| **`ambulance_driver`** | Update fleet vehicle availability, receive emergency dispatch alerts, update transit status. |
| **`researcher`** | Access anonymized datasets in Research Lab, train biomedical signal/risk models, view model performance benchmarks. Strictly zero access to identified patient records. |
| **`admin`** / **`superadmin`** | Platform user management, provider verification (BMDC registration checks), audit log review, platform finance oversight. |

---

## 3. DATA PRIVACY & CLINICAL ETHICS PROTOCOLS

1. **Zero Raw PHI in Third-Party APIs:** Patient names, phone numbers, addresses, and national IDs are never passed to external AI services. Clinical queries are anonymized before processing.
2. **Deterministic Safety Overrides:** If a drug-drug interaction or allergy conflict is detected by the Medication Safety Engine, it triggers a mandatory warning that requires explicit clinician review before finalization.
3. **Audit Log Persistence:** All sensitive access events (QR scans, doctor record views, prescription signings, password modifications) write append-only records to `auditlogs` with IP, timestamp, user agent, and user ID.
4. **Data Retention & Right to Revoke:** Patients can revoke doctor access to their health records at any time, instantly invalidating active QR tokens and shared sessions.

